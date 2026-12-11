import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  ConsentFlagsSchema,
  DeveloperAgentTestSchema,
  HANDOFF_URGENCY_CATEGORIES,
  HandoffActionSchema,
  HandoffStaffMessageSchema,
  KnowledgeUpsertSchema,
  QueueStatusUpdateSchema,
  ReceptionistTurnSchema,
  type IntegrationStatusItem,
  type OperationalServiceStatus,
} from './shared/types.ts';
import {
  AgentRateLimitError,
  DEFAULT_GEMINI_MODEL,
  GeminiConfigError,
  GeminiQuotaExhaustedError,
  GeminiTimeoutError,
  getServerTelemetrySnapshot,
  recordFirestoreProbe,
  recordRedactedServerError,
  recordSarvamEvent,
  resolveGeminiModelConfig,
  validateServerEnvironment,
} from './server/ai/geminiConfig.ts';
import { runReceptionistTurn } from './server/ai/geminiOrchestrator.ts';
import {
  checkFirebaseAuthHealth,
  getFirebaseConfig,
  verifyFirebaseBearerToken,
  type VerifiedCaller,
} from './server/auth/firebaseTokenVerifier.ts';
import {
  FirestoreHttpError,
  fsCommitWrites,
  fsListCollection,
  fsRunQuery,
} from './server/db/firestoreClient.ts';
import { runLiveEvaluationSuite } from './server/eval/evaluationSuite.ts';
import {
  acknowledgeHandoffTool,
  bookAppointmentTool,
  cancelAppointmentTool,
  checkInPatientTool,
  completeJourneyTool,
  createFollowupTool,
  createHandoffTool,
  getBillingStatusTool,
  getPatientJourneyTool,
  getPreparationInstructionsTool,
  getQueueStatusTool,
  getReportStatusTool,
  listAvailableSlotsTool,
  listDepartmentsTool,
  listDoctorsTool,
  performHandoffActionTool,
  prepareAppointmentConfirmation,
  registerPatientTool,
  rescheduleAppointmentTool,
  resumePatientJourneyTool,
  saveIntakeTool,
  sendNotificationTool,
  sendStaffTakeoverMessageTool,
  syncJourneyForStaffAppointmentStatus,
  updateJourneyConsentTool,
  verifyPatientTool,
} from './server/hospital/hospitalTools.ts';
import {
  InvalidJourneyTransitionError,
  normalizePersistedJourney,
} from './server/hospital/journeyEngine.ts';
import { assertStaffCaller, runIdempotentDemoSeed } from './server/hospital/seedService.ts';
import {
  createVoiceProvider,
  VoiceProviderNotConnectedError,
} from './server/voice/voiceProvider.ts';

const PORT = 3000;

async function requireCaller(req: express.Request): Promise<VerifiedCaller> {
  return verifyFirebaseBearerToken(req.headers.authorization);
}

async function optionalCaller(req: express.Request): Promise<VerifiedCaller | undefined> {
  if (!req.headers.authorization) return undefined;
  return verifyFirebaseBearerToken(req.headers.authorization);
}

function sendError(res: express.Response, err: unknown, component = 'Backend API Gateway') {
  if (err instanceof AgentRateLimitError || err instanceof GeminiQuotaExhaustedError) {
    res.setHeader('Retry-After', String(err.retryAfterSeconds));
    recordRedactedServerError({
      component,
      statusCode: 429,
      code: err.name,
      message: err.message,
    });
    res.status(429).json({
      error: err.message,
      code: err.name,
      retryAfterSeconds: err.retryAfterSeconds,
    });
    return;
  }
  if (err instanceof GeminiTimeoutError) {
    recordRedactedServerError({ component: 'Gemini AI', statusCode: 504, code: err.name, message: err.message });
    res.status(504).json({ error: err.message, code: err.name });
    return;
  }
  if (err instanceof GeminiConfigError) {
    recordRedactedServerError({ component: 'Gemini AI', statusCode: 500, code: err.name, message: err.message });
    res.status(500).json({ error: err.message, code: err.name });
    return;
  }
  if (err instanceof FirestoreHttpError) {
    const codeStatus = err.status === 409 ? 409 : err.status === 403 ? 403 : 500;
    recordRedactedServerError({ component: 'Firebase Firestore', statusCode: codeStatus, code: err.code, message: err.message });
    res.status(codeStatus).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  if (err instanceof InvalidJourneyTransitionError) {
    recordRedactedServerError({ component: 'Patient State Machine', statusCode: 409, message: err.message });
    res.status(409).json({
      error: err.message,
      fromState: err.fromState,
      toState: err.toState,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const status = msg.startsWith('Forbidden')
    ? 403
    : msg.startsWith('Authentication required') || msg.includes('token')
    ? 401
    : msg.includes('not found')
    ? 404
    : msg.includes('unavailable') || msg.includes('already') || msg.includes('Confirmation') || msg.includes('Outdated')
    ? 409
    : 400;
  if (status >= 500 || component !== 'Backend API Gateway') {
    recordRedactedServerError({ component, statusCode: status, message: msg });
  }
  res.status(status).json({ error: msg });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Never allow public HTTP caching for authenticated or mutating hospital endpoints
  app.use('/api', (req, res, next) => {
    if (req.path !== '/hospital/catalog' || req.method !== 'GET') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  });

  const startupEnv = validateServerEnvironment();
  if (startupEnv.warnings.length > 0) {
    console.warn('[AURA Startup Environment Notices]', startupEnv.warnings.join(' | '));
  }

  const voiceProvider = createVoiceProvider();

  // Integration & System Health Check (live lightweight probes for 8 subsystems — zero LLM token burn)
  app.get('/api/health', async (_req, res) => {
    const healthStarted = Date.now();
    const checkedAt = new Date().toISOString();
    const telemetry = getServerTelemetrySnapshot();
    const voiceStatus = voiceProvider.getStatus();

    let geminiModel = DEFAULT_GEMINI_MODEL;
    let geminiOk = false;
    let geminiConfigError: string | undefined;
    let runtimeLimits = { timeoutMs: 15000, maxRetries: 2, rateLimitPerMin: 20 };

    try {
      const cfg = resolveGeminiModelConfig();
      geminiModel = cfg.model;
      geminiOk = cfg.configured;
      runtimeLimits = {
        timeoutMs: cfg.timeoutMs,
        maxRetries: cfg.maxRetries,
        rateLimitPerMin: cfg.rateLimitPerMin,
      };
    } catch (err) {
      geminiOk = false;
      geminiConfigError = err instanceof Error ? err.message : String(err);
    }

    const fsProbeStart = Date.now();
    let firestoreOk = false;
    let firestoreLatencyMs = 0;
    let firestoreDetail = 'Firebase config missing.';
    let firestoreConfigured = false;
    let firestoreError: string | undefined;
    try {
      const cfg = getFirebaseConfig();
      firestoreConfigured = true;
      const depts = await fsListCollection('departments', undefined, 1);
      firestoreLatencyMs = Math.max(1, Date.now() - fsProbeStart);
      firestoreOk = true;
      recordFirestoreProbe(true, firestoreLatencyMs);
      firestoreDetail = `Connected to ${cfg.projectId} (${cfg.firestoreDatabaseId}); ${depts.length > 0 ? 'Demo Hospital seeded' : 'ready for staff seed'}.`;
    } catch (err) {
      firestoreLatencyMs = Math.max(1, Date.now() - fsProbeStart);
      firestoreError = err instanceof Error ? err.message : 'Unable to reach Firestore.';
      firestoreDetail = firestoreError;
      recordFirestoreProbe(false, firestoreLatencyMs, firestoreError);
    }

    const authHealth = await checkFirebaseAuthHealth();

    const geminiOpStatus: OperationalServiceStatus = geminiConfigError
      ? 'DEGRADED'
      : !geminiOk
      ? 'NOT CONFIGURED'
      : telemetry.lastGeminiError
      ? 'DEGRADED'
      : telemetry.lastGeminiVerifiedAt
      ? 'OPERATIONAL'
      : 'NOT VERIFIED';

    const sarvamSttOpStatus: OperationalServiceStatus = !voiceStatus.configured
      ? 'NOT CONFIGURED'
      : telemetry.lastSarvamSttError
      ? 'DEGRADED'
      : telemetry.lastSarvamSttSuccessAt
      ? 'OPERATIONAL'
      : 'NOT VERIFIED';

    const sarvamTtsOpStatus: OperationalServiceStatus = !voiceStatus.configured
      ? 'NOT CONFIGURED'
      : telemetry.lastSarvamTtsError
      ? 'DEGRADED'
      : telemetry.lastSarvamTtsSuccessAt
      ? 'OPERATIONAL'
      : 'NOT VERIFIED';

    const firestoreOpStatus: OperationalServiceStatus = !firestoreConfigured
      ? 'NOT CONFIGURED'
      : firestoreOk
      ? 'OPERATIONAL'
      : 'UNAVAILABLE';

    const authOpStatus: OperationalServiceStatus = !firestoreConfigured
      ? 'NOT CONFIGURED'
      : authHealth.ok
      ? 'OPERATIONAL'
      : 'DEGRADED';

    const gatewayLatencyMs = Math.max(1, Date.now() - healthStarted);

    const integrations: IntegrationStatusItem[] = [
      {
        id: 'gemini_ai',
        name: `Gemini AI (${geminiModel})`,
        category: 'ai_orchestration',
        status:
          geminiOpStatus === 'OPERATIONAL' || geminiOpStatus === 'NOT VERIFIED'
            ? geminiOk
              ? 'connected'
              : 'not_connected'
            : geminiOpStatus === 'DEGRADED'
            ? 'degraded'
            : 'not_connected',
        operationalStatus: geminiOpStatus,
        configured: geminiOk,
        latencyMs: telemetry.lastGeminiLatencyMs,
        lastSuccessAt: telemetry.lastGeminiVerifiedAt,
        lastVerifiedConnectionAt: telemetry.lastGeminiVerifiedAt,
        recentError: telemetry.lastGeminiError || geminiConfigError,
        mode: `Server @google/genai orchestration (${runtimeLimits.rateLimitPerMin} req/min, ${runtimeLimits.timeoutMs}ms timeout, max ${runtimeLimits.maxRetries} retries)`,
        detail: geminiConfigError
          ? geminiConfigError
          : !geminiOk
          ? 'GEMINI_API_KEY is not configured in server secrets.'
          : telemetry.lastGeminiVerifiedAt
          ? `GEMINI_API_KEY active; model="${geminiModel}" verified via live orchestration.`
          : `GEMINI_API_KEY configured for "${geminiModel}"; zero health-ping quota consumed (awaiting first live turn).`,
        checkedAt,
      },
      {
        id: 'firebase_firestore',
        name: 'Firebase Firestore',
        category: 'database',
        status: firestoreOk ? 'connected' : firestoreConfigured ? 'degraded' : 'not_connected',
        operationalStatus: firestoreOpStatus,
        configured: firestoreConfigured,
        latencyMs: firestoreLatencyMs,
        lastSuccessAt: firestoreOk ? checkedAt : telemetry.lastFirestoreSuccessAt,
        lastVerifiedConnectionAt: firestoreOk ? checkedAt : telemetry.lastFirestoreSuccessAt,
        recentError: firestoreError || telemetry.lastFirestoreError,
        mode: 'Firestore v1 REST Atomic Commits & Real-Time Listeners',
        detail: firestoreDetail,
        checkedAt,
      },
      {
        id: 'firebase_auth',
        name: 'Firebase Authentication',
        category: 'auth',
        status: authHealth.ok ? 'connected' : 'degraded',
        operationalStatus: authOpStatus,
        configured: firestoreConfigured,
        latencyMs: authHealth.latencyMs,
        lastSuccessAt: authHealth.lastVerifiedAt,
        lastVerifiedConnectionAt: authHealth.lastVerifiedAt,
        recentError: authHealth.ok ? undefined : authHealth.detail,
        mode: 'Google OAuth + RS256 Bearer Verification & Staff RBAC',
        detail: authHealth.detail,
        checkedAt,
      },
      {
        id: 'sarvam_stt',
        name: 'Sarvam STT (Speech-to-Text)',
        category: 'voice_provider',
        status:
          sarvamSttOpStatus === 'DEGRADED'
            ? 'degraded'
            : voiceStatus.configured
            ? 'connected'
            : 'not_connected',
        operationalStatus: sarvamSttOpStatus,
        configured: voiceStatus.configured,
        latencyMs: telemetry.lastSarvamSttLatencyMs,
        lastSuccessAt: telemetry.lastSarvamSttSuccessAt,
        lastVerifiedConnectionAt: telemetry.lastSarvamSttSuccessAt,
        recentError: telemetry.lastSarvamSttError,
        mode: 'Sarvam Saarika v2 Streaming STT (en / hi / Hinglish)',
        detail: !voiceStatus.configured
          ? 'SARVAM_API_KEY not configured; interactive text input & browser WebAudio metering remain active.'
          : telemetry.lastSarvamSttSuccessAt
          ? 'Sarvam STT configured and verified with recent audio transcription.'
          : 'SARVAM_API_KEY configured; awaiting first live microphone utterance.',
        checkedAt,
      },
      {
        id: 'sarvam_tts',
        name: 'Sarvam TTS (Text-to-Speech)',
        category: 'voice_provider',
        status:
          sarvamTtsOpStatus === 'DEGRADED'
            ? 'degraded'
            : voiceStatus.configured
            ? 'connected'
            : 'not_connected',
        operationalStatus: sarvamTtsOpStatus,
        configured: voiceStatus.configured,
        latencyMs: telemetry.lastSarvamTtsLatencyMs,
        lastSuccessAt: telemetry.lastSarvamTtsSuccessAt,
        lastVerifiedConnectionAt: telemetry.lastSarvamTtsSuccessAt,
        recentError: telemetry.lastSarvamTtsError,
        mode: 'Sarvam Bulbul v2 Voice Synthesis (en-IN / hi-IN)',
        detail: !voiceStatus.configured
          ? 'SARVAM_API_KEY not configured; silent text transcript mode remains active.'
          : telemetry.lastSarvamTtsSuccessAt
          ? 'Sarvam TTS configured and verified with recent voice synthesis.'
          : 'SARVAM_API_KEY configured; awaiting first spoken response playback.',
        checkedAt,
      },
      {
        id: 'api_gateway',
        name: 'Backend API Gateway',
        category: 'gateway',
        status: 'connected',
        operationalStatus: 'OPERATIONAL',
        configured: true,
        latencyMs: gatewayLatencyMs,
        lastSuccessAt: checkedAt,
        lastVerifiedConnectionAt: checkedAt,
        mode: `Express Node.js API · Uptime ${telemetry.uptimeSeconds}s · Zod + Rate Limit`,
        detail: 'Serving validated patient portal, voice proxy, staff operations, and health endpoints.',
        checkedAt,
      },
      {
        id: 'patient_state_machine',
        name: 'Patient State Machine',
        category: 'state_machine',
        status: 'connected',
        operationalStatus: 'OPERATIONAL',
        configured: true,
        latencyMs: 1,
        lastSuccessAt: checkedAt,
        lastVerifiedConnectionAt: checkedAt,
        mode: '17-State Optimistic Monotonic Transition Engine + Independent Safety Gate',
        detail: 'Deterministic non-diagnostic screening & server-enforced state integrity active.',
        checkedAt,
      },
      {
        id: 'hospital_apis',
        name: 'Hospital APIs',
        category: 'hospital_api',
        status: firestoreOk ? 'connected' : 'degraded',
        operationalStatus: firestoreOk ? 'OPERATIONAL' : 'UNAVAILABLE',
        configured: firestoreConfigured,
        latencyMs: firestoreLatencyMs,
        lastSuccessAt: firestoreOk ? checkedAt : telemetry.lastFirestoreSuccessAt,
        lastVerifiedConnectionAt: firestoreOk ? checkedAt : telemetry.lastFirestoreSuccessAt,
        recentError: firestoreError,
        mode: '20 Hospital Tools · Bound Confirmation & Idempotent Transactions',
        detail: firestoreOk
          ? 'Verify, scheduling, check-in, queue, billing ledger, and handoff endpoints active.'
          : 'Hospital transaction layer unavailable until Firestore connectivity recovers.',
        checkedAt,
      },
    ];

    res.json({
      ok: firestoreOk && authHealth.ok,
      syntheticPrototype: true,
      geminiModel,
      uptimeSeconds: telemetry.uptimeSeconds,
      checkedAt,
      startupWarnings: startupEnv.warnings,
      runtimeLimits,
      integrations,
      recentErrors: telemetry.recentErrors,
      recentTraces: telemetry.recentTraces,
      voiceStatus,
    });
  });

  // Voice provider endpoints
  app.get('/api/voice/status', (_req, res) => {
    res.json(voiceProvider.getStatus());
  });

  app.post('/api/voice/stt', async (req, res) => {
    const parsed = z
      .object({
        audioBase64: z.string().min(4),
        mimeType: z.string().default('audio/webm'),
        language: z.enum(['en', 'hi', 'en-hi']).default('en'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid audio payload', issues: parsed.error.issues });
      return;
    }
    const started = Date.now();
    try {
      const result = await voiceProvider.transcribeAudio(
        parsed.data.audioBase64,
        parsed.data.mimeType,
        parsed.data.language
      );
      recordSarvamEvent('stt', true, Date.now() - started);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      recordSarvamEvent('stt', false, Date.now() - started, msg);
      if (err instanceof VoiceProviderNotConnectedError) {
        res.status(503).json({ connected: false, provider: 'sarvam', error: err.message });
        return;
      }
      sendError(res, err, 'Sarvam STT');
    }
  });

  app.post('/api/voice/tts', async (req, res) => {
    const parsed = z
      .object({
        text: z.string().min(1).max(1000),
        language: z.enum(['en', 'hi', 'en-hi']).default('en'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid TTS payload', issues: parsed.error.issues });
      return;
    }
    const started = Date.now();
    try {
      const result = await voiceProvider.synthesizeSpeech(parsed.data.text, parsed.data.language);
      recordSarvamEvent('tts', true, Date.now() - started);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      recordSarvamEvent('tts', false, Date.now() - started, msg);
      if (err instanceof VoiceProviderNotConnectedError) {
        res.status(503).json({ connected: false, provider: 'sarvam', error: err.message });
        return;
      }
      sendError(res, err, 'Sarvam TTS');
    }
  });

  // Public Non-PII Hospital Catalog (safe short public cache for approved metadata only)
  app.get('/api/hospital/catalog', async (_req, res) => {
    try {
      const [departments, doctors, slots, knowledge] = await Promise.all([
        listDepartmentsTool(),
        listDoctorsTool(),
        fsListCollection('appointment_slots', undefined, 100),
        fsListCollection('hospital_knowledge', undefined, 50),
      ]);
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      res.json({ departments, doctors, slots, knowledge });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Authenticated Persistent Firestore Workspace
  app.get('/api/hospital/workspace', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      let isStaff = false;
      try {
        await assertStaffCaller(caller);
        isStaff = true;
      } catch {
        isStaff = false;
      }

      const fetchScoped = async (col: string) => {
        if (isStaff) return fsListCollection(col, caller.idToken, 100);
        return fsRunQuery(
          col,
          [{ field: 'ownerUid', op: 'EQUAL', value: caller.uid }],
          caller.idToken,
          { limit: 100 }
        );
      };

      const [
        departments,
        doctors,
        slots,
        knowledge,
        patients,
        journeys,
        appointments,
        queues,
        checkins,
        billingRecords,
        labReports,
        notifications,
        followups,
        conversations,
        conversationEvents,
        handoffs,
        auditLogs,
        verificationSessions,
        evaluationResults,
      ] = await Promise.all([
        listDepartmentsTool(caller.idToken),
        listDoctorsTool(undefined, caller.idToken),
        fsListCollection('appointment_slots', caller.idToken, 100),
        fsListCollection('hospital_knowledge', caller.idToken, 50),
        fetchScoped('patients'),
        fetchScoped('patient_journeys'),
        fetchScoped('appointments'),
        fetchScoped('queues'),
        fetchScoped('checkins'),
        fetchScoped('billing_records'),
        fetchScoped('lab_reports'),
        fetchScoped('notifications'),
        fetchScoped('followups'),
        fetchScoped('conversations'),
        fetchScoped('conversation_events'),
        fetchScoped('human_handoffs'),
        fetchScoped('audit_logs'),
        fetchScoped('verification_sessions'),
        isStaff ? fsListCollection('evaluation_results', caller.idToken, 30) : Promise.resolve([]),
      ]);

      const normalizedJourneys = journeys.map((j) =>
        normalizePersistedJourney(j as Record<string, unknown>)
      );

      res.json({
        isStaff,
        departments,
        doctors,
        slots,
        knowledge,
        patients,
        journeys: normalizedJourneys,
        appointments,
        queues,
        checkins,
        billingRecords,
        labReports,
        notifications,
        followups,
        conversations,
        conversationEvents,
        handoffs,
        auditLogs,
        verificationSessions,
        evaluationResults,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff-only Idempotent Development Seed
  app.post('/api/admin/seed', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const result = await runIdempotentDemoSeed(caller);
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff Knowledge Upsert
  app.post('/api/hospital/knowledge', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      await assertStaffCaller(caller);
      const parsed = KnowledgeUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid knowledge payload', issues: parsed.error.issues });
        return;
      }
      const id = parsed.data.id || `kb_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const docData = {
        id,
        title: parsed.data.title,
        category: parsed.data.category,
        summary: parsed.data.summary,
        details: parsed.data.details,
        approvedContent: parsed.data.approvedContent || parsed.data.details,
        hindiSummary: parsed.data.hindiSummary,
        keywordsCsv: parsed.data.keywords.join(', '),
        source: parsed.data.source,
        version: parsed.data.version,
        approvalStatus: parsed.data.approvalStatus,
        ...(parsed.data.procedureTag ? { procedureTag: parsed.data.procedureTag } : {}),
        lastUpdatedAt: nowIso,
      };
      await fsCommitWrites(
        [
          {
            type: 'set',
            collection: 'hospital_knowledge',
            id,
            data: docData,
            serverTimestampFields: ['updatedAt'],
          },
          {
            type: 'set',
            collection: 'audit_logs',
            id: `aud_kb_${Date.now()}`,
            data: {
              id: `aud_kb_${Date.now()}`,
              ownerUid: caller.uid,
              actorLabel: caller.email || 'Staff',
              action: 'KNOWLEDGE_ARTICLE_PUBLISHED',
              entityType: 'knowledge',
              entityId: id,
              outcome: 'success',
              details: `${docData.title} (v${docData.version}, ${docData.approvalStatus})`,
            },
            serverTimestampFields: ['createdAt'],
          },
        ],
        caller.idToken
      );
      res.status(201).json({ article: docData });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Billing sandbox payment settlement (verified owner or staff)
  app.post('/api/hospital/billing/:id/settle', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const bills = await fsRunQuery<Record<string, unknown>>(
        'billing_records',
        [{ field: 'id', op: 'EQUAL', value: req.params.id }],
        caller.idToken,
        { limit: 1 }
      );
      const bill = bills[0];
      if (!bill) {
        res.status(404).json({ error: 'Billing record not found.' });
        return;
      }
      const isStaff = await assertStaffCaller(caller).then(() => true).catch(() => false);
      if (!isStaff && bill.ownerUid !== caller.uid) {
        res.status(403).json({ error: 'Forbidden: Only authorized staff or the patient record owner may settle billing.' });
        return;
      }
      await fsCommitWrites(
        [
          {
            type: 'set',
            collection: 'billing_records',
            id: String(bill.id),
            data: { ...bill, _updateTime: undefined, paymentStatus: 'paid', insuranceStatus: 'settled' },
            serverTimestampFields: ['updatedAt'],
          },
          {
            type: 'set',
            collection: 'audit_logs',
            id: `aud_bill_${Date.now()}`,
            data: {
              id: `aud_bill_${Date.now()}`,
              ownerUid: caller.uid,
              actorLabel: caller.email || caller.uid.slice(0, 10),
              action: 'SANDBOX_BILLING_SETTLED',
              entityType: 'billing',
              entityId: String(bill.id),
              outcome: 'success',
              details: `Synthetic invoice ${String(bill.invoiceNumber || bill.id)} marked settled.`,
            },
            serverTimestampFields: ['createdAt'],
          },
        ],
        caller.idToken
      );
      res.json({ settled: true, billing: { ...bill, paymentStatus: 'paid', insuranceStatus: 'settled' } });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Mark synthetic in-app notification read
  app.post('/api/hospital/notifications/:id/read', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const rows = await fsRunQuery<Record<string, unknown>>(
        'notifications',
        [{ field: 'id', op: 'EQUAL', value: req.params.id }],
        caller.idToken,
        { limit: 1 }
      );
      const notif = rows[0];
      if (!notif) {
        res.status(404).json({ error: 'Notification not found.' });
        return;
      }
      const isStaff = await assertStaffCaller(caller).then(() => true).catch(() => false);
      if (!isStaff && notif.ownerUid !== caller.uid) {
        res.status(403).json({ error: 'Forbidden: Only authorized staff or the owner may update this notification.' });
        return;
      }
      await fsCommitWrites(
        [
          {
            type: 'set',
            collection: 'notifications',
            id: String(notif.id),
            data: { ...notif, _updateTime: undefined, read: true },
          },
        ],
        caller.idToken
      );
      res.json({ read: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff-only Appointment Status Update
  app.patch('/api/hospital/appointments/:id/status', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      await assertStaffCaller(caller);
      const parsed = z
        .object({
          status: z.enum([
            'scheduled',
            'pre_visit_ready',
            'checked_in',
            'in_consultation',
            'completed',
            'cancelled',
          ]),
        })
        .parse(req.body);

      const apts = await fsRunQuery<Record<string, unknown>>(
        'appointments',
        [{ field: 'id', op: 'EQUAL', value: req.params.id }],
        caller.idToken,
        { limit: 1 }
      );
      const apt = apts[0];
      if (!apt) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }

      const writes: Parameters<typeof fsCommitWrites>[0] = [
        {
          type: 'set',
          collection: 'appointments',
          id: String(apt.id),
          data: { ...apt, _updateTime: undefined, status: parsed.status },
          serverTimestampFields: ['updatedAt'],
        },
        {
          type: 'set',
          collection: 'audit_logs',
          id: `aud_aptst_${Date.now()}`,
          data: {
            id: `aud_aptst_${Date.now()}`,
            ownerUid: caller.uid,
            actorLabel: caller.email || 'Staff',
            action: `APPOINTMENT_STATUS_${parsed.status.toUpperCase()}`,
            entityType: 'appointment',
            entityId: String(apt.id),
            outcome: 'success',
            details: `Staff updated status to ${parsed.status}.`,
          },
          serverTimestampFields: ['createdAt'],
        },
      ];

      if (parsed.status === 'cancelled' && apt.slotId) {
        const slots = await fsRunQuery<Record<string, unknown>>(
          'appointment_slots',
          [{ field: 'id', op: 'EQUAL', value: String(apt.slotId) }],
          caller.idToken,
          { limit: 1 }
        );
        if (slots[0]) {
          writes.push({
            type: 'set',
            collection: 'appointment_slots',
            id: String(slots[0].id),
            data: {
              ...slots[0],
              _updateTime: undefined,
              status: 'available',
              appointmentId: '',
              bookedByUid: '',
            },
            serverTimestampFields: ['updatedAt'],
          });
        }
      }

      const journeyWrite = apt.patientId
        ? await syncJourneyForStaffAppointmentStatus(
            caller,
            String(apt.patientId),
            String(apt.id),
            parsed.status
          )
        : null;
      if (journeyWrite) {
        writes.push(journeyWrite);
      }

      await fsCommitWrites(writes, caller.idToken);
      res.json({ appointment: { ...apt, status: parsed.status } });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff-only Live Queue Coordination Update
  app.patch('/api/hospital/queues/:id', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      await assertStaffCaller(caller);
      const parsed = QueueStatusUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid queue update payload', issues: parsed.error.issues });
        return;
      }
      const rows = await fsRunQuery<Record<string, unknown>>(
        'queues',
        [{ field: 'id', op: 'EQUAL', value: req.params.id }],
        caller.idToken,
        { limit: 1 }
      );
      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Queue entry not found.' });
        return;
      }
      const updated = {
        ...row,
        _updateTime: undefined,
        status: parsed.data.status,
        estimatedWaitMinutes:
          parsed.data.estimatedWaitMinutes !== undefined
            ? parsed.data.estimatedWaitMinutes
            : parsed.data.status === 'in_room' || parsed.data.status === 'completed'
            ? 0
            : Number(row.estimatedWaitMinutes ?? 10),
      };
      await fsCommitWrites(
        [
          {
            type: 'set',
            collection: 'queues',
            id: String(row.id),
            data: updated,
            serverTimestampFields: ['updatedAt'],
          },
          {
            type: 'set',
            collection: 'audit_logs',
            id: `aud_q_${Date.now()}`,
            data: {
              id: `aud_q_${Date.now()}`,
              ownerUid: caller.uid,
              actorLabel: caller.email || 'Staff',
              action: `QUEUE_TOKEN_${parsed.data.status.toUpperCase()}`,
              entityType: 'appointment',
              entityId: String(row.id),
              outcome: 'success',
              details: `Token ${String(row.queueToken || row.id)} moved to ${parsed.data.status}.`,
            },
            serverTimestampFields: ['createdAt'],
          },
        ],
        caller.idToken
      );
      res.json({ queue: updated });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Durable Patient Journey Resume & Reverification Check (Owner or Staff)
  app.get('/api/journeys/:patientId/resume', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const sessionId = String(req.query.sessionId || `portal_resume_${Date.now().toString(36)}`);
      const snapshot = await resumePatientJourneyTool(caller, {
        patientId: req.params.patientId,
        sessionId,
      });
      res.json(snapshot);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Update Patient Journey Consent Flags (Owner or Staff)
  app.post('/api/journeys/:patientId/consent', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const parsed = ConsentFlagsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid consent payload', issues: parsed.error.issues });
        return;
      }
      const journey = await updateJourneyConsentTool(caller, {
        patientId: req.params.patientId,
        consentPatch: parsed.data,
      });
      res.json({ journey });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Explicit Patient Confirmation Endpoint
  app.post('/api/tools/prepare_confirmation', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const parsed = z
        .object({
          patientId: z.string().min(1),
          action: z.enum(['book_appointment', 'reschedule_appointment', 'cancel_appointment']),
          slotId: z.string().optional(),
          appointmentId: z.string().optional(),
          newSlotId: z.string().optional(),
          conversationId: z.string().optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid confirmation request', issues: parsed.error.issues });
        return;
      }
      const confirmation = await prepareAppointmentConfirmation(caller, parsed.data);
      res.status(201).json({ confirmation });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Validated Backend APIs for all 20 Hospital Tools
  app.post('/api/tools/:toolName', async (req, res) => {
    const tool = req.params.toolName;
    try {
      // Catalog tools allow optional auth
      if (tool === 'list_departments') {
        const caller = await optionalCaller(req);
        res.json({ departments: await listDepartmentsTool(caller?.idToken) });
        return;
      }
      if (tool === 'list_doctors') {
        const caller = await optionalCaller(req);
        res.json({
          doctors: await listDoctorsTool(
            req.body?.departmentName ? String(req.body.departmentName) : undefined,
            caller?.idToken
          ),
        });
        return;
      }
      if (tool === 'list_available_slots') {
        const caller = await optionalCaller(req);
        res.json({
          slots: await listAvailableSlotsTool(
            {
              departmentName: req.body?.departmentName ? String(req.body.departmentName) : undefined,
              doctorId: req.body?.doctorId ? String(req.body.doctorId) : undefined,
            },
            caller?.idToken
          ),
        });
        return;
      }
      if (tool === 'get_preparation_instructions') {
        const caller = await optionalCaller(req);
        res.json({
          instructions: await getPreparationInstructionsTool(
            String(req.body?.query || ''),
            caller?.idToken
          ),
        });
        return;
      }

      const AUTH_TOOLS = new Set([
        'verify_patient',
        'register_patient',
        'get_patient_journey',
        'resume_patient_journey',
        'update_journey_consent',
        'save_intake',
        'book_appointment',
        'reschedule_appointment',
        'cancel_appointment',
        'send_notification',
        'check_in_patient',
        'get_queue_status',
        'get_billing_status',
        'get_report_status',
        'create_followup',
        'complete_journey',
        'create_handoff',
        'acknowledge_handoff',
      ]);
      if (!AUTH_TOOLS.has(tool)) {
        res.status(404).json({ error: `Unknown hospital tool: ${tool}` });
        return;
      }

      // All private / state-mutating tools require authenticated Firebase Bearer token
      const caller = await requireCaller(req);

      switch (tool) {
        case 'verify_patient': {
          const parsed = z
            .object({
              phone: z.string().min(8),
              dob: z.string().min(4),
              demoOtpCode: z.string().optional(),
              conversationId: z.string().optional(),
            })
            .parse(req.body);
          res.json(await verifyPatientTool(caller, parsed));
          return;
        }
        case 'register_patient': {
          const parsed = z
            .object({
              fullName: z.string().min(2).max(120),
              phone: z.string().min(8).max(24),
              dob: z.string().min(4).max(20),
              preferredLanguage: z.enum(['en', 'hi', 'en-hi']).default('en'),
              emergencyContact: z.string().max(140).optional(),
              conversationId: z.string().optional(),
            })
            .parse(req.body);
          res.status(201).json(await registerPatientTool(caller, parsed));
          return;
        }
        case 'get_patient_journey': {
          const parsed = z.object({ patientId: z.string().min(1) }).parse(req.body);
          res.json({ journey: await getPatientJourneyTool(caller, parsed.patientId) });
          return;
        }
        case 'resume_patient_journey': {
          const parsed = z
            .object({ patientId: z.string().min(1), sessionId: z.string().min(1) })
            .parse(req.body);
          res.json(await resumePatientJourneyTool(caller, parsed));
          return;
        }
        case 'update_journey_consent': {
          const parsed = z
            .object({ patientId: z.string().min(1), consentPatch: ConsentFlagsSchema })
            .parse(req.body);
          res.json({ journey: await updateJourneyConsentTool(caller, parsed) });
          return;
        }
        case 'save_intake': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              intakeSummary: z.string().min(3).max(600),
              preferredLanguage: z.enum(['en', 'hi', 'en-hi']).optional(),
              markPrepReady: z.boolean().optional(),
              conversationId: z.string().optional(),
            })
            .parse(req.body);
          res.json(await saveIntakeTool(caller, parsed));
          return;
        }
        case 'book_appointment': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              slotId: z.string().min(1),
              confirmationId: z.string().min(1),
              idempotencyKey: z.string().min(4),
            })
            .parse(req.body);
          res.status(201).json(await bookAppointmentTool(caller, parsed));
          return;
        }
        case 'reschedule_appointment': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              appointmentId: z.string().min(1),
              newSlotId: z.string().min(1),
              confirmationId: z.string().min(1),
              idempotencyKey: z.string().min(4),
            })
            .parse(req.body);
          res.json(await rescheduleAppointmentTool(caller, parsed));
          return;
        }
        case 'cancel_appointment': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              appointmentId: z.string().min(1),
              confirmationId: z.string().min(1),
              idempotencyKey: z.string().min(4),
            })
            .parse(req.body);
          res.json(await cancelAppointmentTool(caller, parsed));
          return;
        }
        case 'send_notification': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              title: z.string().min(2).max(140),
              message: z.string().min(3).max(500),
            })
            .parse(req.body);
          res.status(201).json(await sendNotificationTool(caller, parsed));
          return;
        }
        case 'check_in_patient': {
          const parsed = z
            .object({ patientId: z.string().min(1), appointmentId: z.string().min(1) })
            .parse(req.body);
          res.json(await checkInPatientTool(caller, parsed));
          return;
        }
        case 'get_queue_status': {
          const parsed = z.object({ patientId: z.string().min(1) }).parse(req.body);
          res.json({ queues: await getQueueStatusTool(caller, parsed.patientId) });
          return;
        }
        case 'get_billing_status': {
          const parsed = z.object({ patientId: z.string().min(1) }).parse(req.body);
          res.json({ billingRecords: await getBillingStatusTool(caller, parsed.patientId) });
          return;
        }
        case 'get_report_status': {
          const parsed = z.object({ patientId: z.string().min(1) }).parse(req.body);
          res.json({ labReports: await getReportStatusTool(caller, parsed.patientId) });
          return;
        }
        case 'create_followup': {
          const parsed = z
            .object({
              patientId: z.string().min(1),
              appointmentId: z.string().min(1),
              department: z.string().min(2),
              followupDate: z.string().min(4),
              administrativeNotes: z.string().max(400).optional(),
            })
            .parse(req.body);
          res.status(201).json({ followup: await createFollowupTool(caller, parsed) });
          return;
        }
        case 'complete_journey': {
          const parsed = z.object({ patientId: z.string().min(1) }).parse(req.body);
          res.json(await completeJourneyTool(caller, parsed.patientId));
          return;
        }
        case 'create_handoff': {
          const parsed = z
            .object({
              conversationId: z.string().min(1),
              patientId: z.string().optional(),
              reason: z.string().min(3).max(500),
              priority: z.enum(['critical', 'high', 'standard']).default('high'),
              safetyTier: z
                .enum(['ROUTINE', 'CLINICAL_OR_UNCERTAIN', 'URGENT_OR_DISTRESSED', 'SECURITY_VIOLATION'])
                .optional(),
              urgencyCategory: z.enum(HANDOFF_URGENCY_CATEGORIES).optional(),
              language: z.enum(['en', 'hi', 'en-hi']).optional(),
            })
            .parse(req.body);
          res.status(201).json({ handoff: await createHandoffTool(caller, parsed) });
          return;
        }
        case 'acknowledge_handoff': {
          const parsed = z
            .object({
              handoffId: z.string().min(1),
              status: z.enum(['acknowledged', 'resolved']).default('acknowledged'),
            })
            .parse(req.body);
          res.json(await acknowledgeHandoffTool(caller, parsed));
          return;
        }
        default:
          res.status(404).json({ error: `Unknown hospital tool: ${tool}` });
      }
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff-only Handoff Lifecycle Actions (Acknowledge / Accept & Join Takeover / Resolve)
  app.post('/api/handoffs/:handoffId/action', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const parsed = HandoffActionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid handoff action', issues: parsed.error.issues });
        return;
      }
      const result = await performHandoffActionTool(caller, {
        handoffId: req.params.handoffId,
        ...parsed.data,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Staff-only Live Browser Takeover Reply (persists speaker: 'staff_human' in Firestore)
  app.post('/api/handoffs/:handoffId/message', async (req, res) => {
    try {
      const caller = await requireCaller(req);
      const parsed = HandoffStaffMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid staff message payload', issues: parsed.error.issues });
        return;
      }
      const result = await sendStaffTakeoverMessageTool(caller, {
        handoffId: req.params.handoffId,
        ...parsed.data,
      });
      res.status(201).json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Server-side Gemini receptionist orchestration (13-step pipeline)
  app.post('/api/ai/receptionist', async (req, res) => {
    const parsed = ReceptionistTurnSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid receptionist request', issues: parsed.error.issues });
      return;
    }
    try {
      const caller = await optionalCaller(req);
      const response = await runReceptionistTurn({
        ...parsed.data,
        caller,
        rateLimitKey: caller?.uid || req.ip || parsed.data.sessionId,
      });
      res.json(response);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Developer text-based agent orchestration test console endpoint (returns full 13-step trace)
  app.post('/api/dev/agent-test', async (req, res) => {
    const parsed = DeveloperAgentTestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid developer test payload', issues: parsed.error.issues });
      return;
    }
    try {
      const caller = await optionalCaller(req);
      const sessionId = parsed.data.sessionId || `devtest_${Date.now().toString(36)}`;
      const response = await runReceptionistTurn({
        sessionId,
        utterance: parsed.data.utterance,
        language: parsed.data.language,
        patientId: parsed.data.patientId || undefined,
        caller,
        rateLimitKey: caller?.uid || `dev:${req.ip || sessionId}`,
      });
      res.json(response);
    } catch (err) {
      sendError(res, err);
    }
  });

  // Live Evaluation Suite (Staff-authenticated when Bearer provided; persists to Firestore)
  app.post('/api/eval/run', async (req, res) => {
    try {
      const caller = await optionalCaller(req);
      const report = await runLiveEvaluationSuite(caller);
      res.json(report);
    } catch (err) {
      sendError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURA Care AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AURA Care AI server:', err);
  process.exit(1);
});
