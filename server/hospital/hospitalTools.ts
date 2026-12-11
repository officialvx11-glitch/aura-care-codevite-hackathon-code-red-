import crypto from 'node:crypto';
import type {
  ConsentFlags,
  HandoffState,
  HandoffUrgencyCategory,
  JourneyPendingAction,
  JourneyResumeResponse,
  JourneySubflow,
  LanguageMode,
  PatientJourneyRecord,
  SafetyTier,
} from '../../shared/types.ts';
import {
  evaluateClinicalSafetyInput,
  maskPatientIdentityForHandoff,
  redactSensitiveTextForAudit,
} from '../safety/clinicalSafetyLayer.ts';
import type { VerifiedCaller } from '../auth/firebaseTokenVerifier.ts';
import {
  fsCommitWithIdempotency,
  fsCommitWrites,
  fsGetDoc,
  fsListCollection,
  fsRunQuery,
  type FirestoreWriteOp,
} from '../db/firestoreClient.ts';
import {
  INITIAL_KNOWLEDGE_ARTICLES,
  normalizeKnowledgeArticle,
  retrieveApprovedHospitalKnowledge,
} from '../knowledge/hospitalKnowledge.ts';
import {
  buildJourneyResumeSnapshot,
  createInitialJourney,
  normalizePersistedJourney,
  recordTopicChangeInquiry,
  redactPhoneValue,
  toFirestoreJourneyDoc,
  transitionJourney,
  validateConfirmationCurrency,
} from './journeyEngine.ts';
import { assertStaffCaller } from './seedService.ts';

export const DEMO_VERIFICATION_CODE = '123456';

function hashDigest(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

async function isCallerStaff(caller: VerifiedCaller): Promise<boolean> {
  if (!caller.emailVerified) return false;
  if (caller.isBootstrapAdmin) return true;
  const adminDoc = await fsGetDoc('admins', caller.uid, caller.idToken).catch(() => null);
  if (adminDoc) return true;
  const staffDoc = await fsGetDoc('staff_profiles', caller.uid, caller.idToken).catch(() => null);
  return Boolean(staffDoc);
}

async function assertPatientOwnership(
  patientId: string,
  caller: VerifiedCaller
): Promise<Record<string, unknown>> {
  if (!caller.emailVerified) {
    throw new Error('Forbidden: Verified Firebase session required.');
  }
  const patient = await fsGetDoc<Record<string, unknown>>(
    'patients',
    patientId,
    caller.idToken
  );
  if (!patient) {
    throw new Error(`Patient ${patientId} not found or access denied.`);
  }
  const staff = await isCallerStaff(caller);
  if (!staff && patient.ownerUid !== caller.uid) {
    throw new Error('Forbidden: Patient record ownership check failed.');
  }
  return patient;
}

async function loadRawAndNormalizedJourney(
  caller: VerifiedCaller,
  patientId: string,
  tx?: string
): Promise<{
  journey: PatientJourneyRecord;
  updateTime?: string;
}> {
  const direct = await fsGetDoc<Record<string, unknown>>(
    'patient_journeys',
    `jrn_${patientId}`,
    caller.idToken,
    tx
  );
  if (direct) {
    return {
      journey: normalizePersistedJourney(direct),
      updateTime: direct._updateTime,
    };
  }
  const rows = await fsRunQuery<Record<string, unknown>>(
    'patient_journeys',
    [{ field: 'patientId', op: 'EQUAL', value: patientId }],
    caller.idToken,
    { limit: 1 }
  );
  if (!rows[0]) {
    throw new Error('Patient journey not found.');
  }
  return {
    journey: normalizePersistedJourney(rows[0]),
    updateTime: rows[0]._updateTime,
  };
}

export async function writeRedactedAudit(params: {
  caller: VerifiedCaller;
  action: string;
  entityType:
    | 'patient'
    | 'journey'
    | 'appointment'
    | 'handoff'
    | 'conversation'
    | 'knowledge'
    | 'eval'
    | 'seed'
    | 'billing'
    | 'checkin'
    | 'safety';
  entityId: string;
  outcome: 'success' | 'blocked' | 'escalated' | 'error';
  details: string;
}) {
  const logId = `aud_${crypto.randomUUID().slice(0, 12)}`;
  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'audit_logs',
        id: logId,
        data: {
          id: logId,
          ownerUid: params.caller.uid,
          actorLabel: params.caller.email || params.caller.uid.slice(0, 10),
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId,
          outcome: params.outcome,
          details: redactSensitiveTextForAudit(params.details, 580),
        },
        serverTimestampFields: ['createdAt'],
      },
    ],
    params.caller.idToken
  );
}

// 1. verify_patient (Demo Identity Verification — clearly labeled, never production auth)
export async function verifyPatientTool(
  caller: VerifiedCaller,
  input: {
    phone: string;
    dob: string;
    demoOtpCode?: string;
    conversationId?: string;
  }
) {
  if (!caller.emailVerified) {
    throw new Error('Authentication required before verifying patient record.');
  }
  if (input.demoOtpCode && input.demoOtpCode !== DEMO_VERIFICATION_CODE) {
    throw new Error(
      'Demo verification code mismatch. Use simulated demo code 123456 (not production OTP authentication).'
    );
  }

  const staff = await isCallerStaff(caller);
  const candidates = await fsRunQuery<Record<string, unknown>>(
    'patients',
    staff
      ? [
          { field: 'phone', op: 'EQUAL', value: input.phone },
          { field: 'dob', op: 'EQUAL', value: input.dob },
        ]
      : [
          { field: 'ownerUid', op: 'EQUAL', value: caller.uid },
          { field: 'phone', op: 'EQUAL', value: input.phone },
          { field: 'dob', op: 'EQUAL', value: input.dob },
        ],
    caller.idToken,
    { limit: 5 }
  );

  const patient = candidates[0];
  if (!patient) {
    throw new Error(
      'No matching synthetic patient found for your account with that phone and DOB. Register a synthetic patient first.'
    );
  }

  const patientId = String(patient.id);
  const sessId = `vsess_${crypto.randomUUID().slice(0, 10)}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const convId = input.conversationId || `portal_verify_${Date.now().toString(36)}`;

  let existingJourneyWrap: { journey: PatientJourneyRecord; updateTime?: string } | null = null;
  try {
    existingJourneyWrap = await loadRawAndNormalizedJourney(caller, patientId);
  } catch {
    existingJourneyWrap = null;
  }

  let updatedJourney: PatientJourneyRecord;
  let isNewJourney = false;
  if (!existingJourneyWrap) {
    isNewJourney = true;
    updatedJourney = createInitialJourney({
      ownerUid: String(patient.ownerUid),
      patientId,
      patientName: String(patient.fullName),
      mrn: String(patient.mrn),
      phone: String(patient.phone),
      conversationId: convId,
      verifiedSessionId: sessId,
      preferredLanguage: (patient.preferredLanguage as LanguageMode) || 'en',
      initialState: 'VERIFIED',
      subflow: 'onboarding',
      intakeSummary: patient.intakeSummary ? String(patient.intakeSummary) : undefined,
      actor: 'patient_portal',
      note: `Verified synthetic identity (${redactPhoneValue(input.phone)}) in session ${sessId}.`,
      consentFlags: { demoIdentityNoticeAcknowledged: true },
    });
  } else {
    const jrn = existingJourneyWrap.journey;
    const isOnboardingState =
      jrn.currentState === 'NEW_CONTACT' ||
      jrn.currentState === 'IDENTITY_PENDING' ||
      jrn.currentState === 'REGISTRATION_PENDING' ||
      jrn.currentState === 'JOURNEY_COMPLETED';
    const nextTargetState = isOnboardingState ? 'VERIFIED' : jrn.currentState;
    updatedJourney = transitionJourney(jrn, {
      toState: nextTargetState,
      subflow: isOnboardingState ? 'onboarding' : jrn.subflow,
      actor: 'patient_portal',
      note: isOnboardingState
        ? `Demo identity verified (${redactPhoneValue(input.phone)}) without repeating prior records.`
        : `Session reverified for new session (${convId}); preserved existing state ${jrn.currentState} and verified details.`,
      conversationId: convId,
      verifiedSessionId: sessId,
      verifiedInfoPatch: {
        dobVerified: true,
        phoneRedacted: redactPhoneValue(String(patient.phone)),
        fullName: String(patient.fullName),
        mrn: String(patient.mrn),
      },
      consentPatch: { demoIdentityNoticeAcknowledged: true },
      preservePendingAction: true,
      allowSameStateSubflow: !isOnboardingState,
    });
    updatedJourney.lastVerifiedConversationId = convId;
  }

  const writes: FirestoreWriteOp[] = [
    {
      type: 'set',
      collection: 'verification_sessions',
      id: sessId,
      data: {
        id: sessId,
        ownerUid: caller.uid,
        patientId,
        method: 'demo_phone_dob_otp',
        isDemoVerification: true,
        status: 'verified',
        expiresAt,
      },
      serverTimestampFields: ['createdAt'],
    },
    {
      type: 'set',
      collection: 'patient_journeys',
      id: updatedJourney.id,
      data: toFirestoreJourneyDoc(updatedJourney),
      serverTimestampFields: isNewJourney ? ['createdAt', 'updatedAt'] : ['updatedAt'],
      ...(existingJourneyWrap?.updateTime
        ? { precondition: { updateTime: existingJourneyWrap.updateTime } }
        : {}),
    },
  ];

  await fsCommitWrites(writes, caller.idToken);

  await writeRedactedAudit({
    caller,
    action: 'DEMO_IDENTITY_VERIFIED',
    entityType: 'patient',
    entityId: patientId,
    outcome: 'success',
    details: `Demo phone/DOB verification succeeded (${redactPhoneValue(input.phone)}); journey=${updatedJourney.currentState} v${updatedJourney.stateVersion}. Not production OTP.`,
  });

  return {
    verified: true,
    isDemoVerification: true,
    notice:
      'Demo identity verification completed using simulated verification rules (not production OTP authentication).',
    verificationSessionId: sessId,
    expiresAt,
    patient,
    journey: updatedJourney,
  };
}

// 2. register_patient
export async function registerPatientTool(
  caller: VerifiedCaller,
  input: {
    fullName: string;
    phone: string;
    dob: string;
    preferredLanguage: LanguageMode;
    emergencyContact?: string;
    conversationId?: string;
  }
) {
  if (!caller.emailVerified) {
    throw new Error('Authentication required to register a synthetic patient.');
  }
  const regSafetyText = [input.fullName, input.emergencyContact || ''].filter(Boolean).join(' ').trim();
  const regSafety = evaluateClinicalSafetyInput(regSafetyText, input.preferredLanguage);
  if (!regSafety.allowed) {
    await writeRedactedAudit({
      caller,
      action: 'REGISTRATION_SAFETY_BLOCKED',
      entityType: 'safety',
      entityId: input.conversationId || `reg_${caller.uid.slice(0, 8)}`,
      outcome: regSafety.safetyTier === 'URGENT_OR_DISTRESSED' ? 'escalated' : 'blocked',
      details: `Safety gate (${regSafety.safetyTier || 'CLINICAL_OR_UNCERTAIN'}) intercepted registration input (${regSafety.category}).`,
    }).catch(() => undefined);
    throw new Error(
      input.preferredLanguage === 'hi' || input.preferredLanguage === 'en-hi'
        ? regSafety.overrideMessageHi || regSafety.overrideMessageEn || regSafety.reason
        : regSafety.overrideMessageEn || regSafety.reason
    );
  }
  const patientId = `pat_${crypto.randomUUID().slice(0, 10)}`;
  const mrn = `AURA-SYN-${Math.floor(2000 + Math.random() * 7999)}`;
  const journeyId = `jrn_${patientId}`;
  const sessId = `vsess_${crypto.randomUUID().slice(0, 10)}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const convId = input.conversationId || `portal_reg_${Date.now().toString(36)}`;

  const patientData = {
    id: patientId,
    ownerUid: caller.uid,
    mrn,
    fullName: input.fullName,
    phone: input.phone,
    dob: input.dob,
    preferredLanguage: input.preferredLanguage,
    emergencyContact: input.emergencyContact || 'Synthetic Contact',
    intakeSummary: 'Registered via AURA Care AI synthetic intake.',
    verified: true,
    contextVersion: 1,
    isSyntheticDemo: true,
  };

  let journey = createInitialJourney({
    journeyId,
    ownerUid: caller.uid,
    patientId,
    patientName: input.fullName,
    mrn,
    phone: input.phone,
    conversationId: convId,
    verifiedSessionId: sessId,
    preferredLanguage: input.preferredLanguage,
    initialState: 'REGISTRATION_PENDING',
    subflow: 'onboarding',
    actor: 'patient_portal',
    note: `Started synthetic patient registration for ${input.fullName}.`,
    consentFlags: {
      demoIdentityNoticeAcknowledged: true,
      administrativeAssistConsent: true,
      syntheticInAppNotificationsConsent: true,
    },
  });

  journey = transitionJourney(journey, {
    toState: 'VERIFIED',
    subflow: 'onboarding',
    actor: 'patient_portal',
    note: `Synthetic MRN ${mrn} issued and verified.`,
    conversationId: convId,
    verifiedSessionId: sessId,
    verifiedInfoPatch: {
      dobVerified: true,
      emergencyContact: patientData.emergencyContact,
      intakeSummary: patientData.intakeSummary,
    },
  });

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'patients',
        id: patientId,
        data: patientData,
        serverTimestampFields: ['createdAt', 'updatedAt'],
      },
      {
        type: 'set',
        collection: 'verification_sessions',
        id: sessId,
        data: {
          id: sessId,
          ownerUid: caller.uid,
          patientId,
          method: 'demo_phone_dob_otp',
          isDemoVerification: true,
          status: 'verified',
          expiresAt,
        },
        serverTimestampFields: ['createdAt'],
      },
      {
        type: 'set',
        collection: 'patient_journeys',
        id: journeyId,
        data: toFirestoreJourneyDoc(journey),
        serverTimestampFields: ['createdAt', 'updatedAt'],
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'SYNTHETIC_PATIENT_REGISTERED',
    entityType: 'patient',
    entityId: patientId,
    outcome: 'success',
    details: `Registered synthetic MRN ${mrn} (${redactPhoneValue(input.phone)}); state=${journey.currentState}.`,
  });

  return { patient: patientData, journey, verificationSessionId: sessId };
}

// 3. get_patient_journey
export async function getPatientJourneyTool(
  caller: VerifiedCaller,
  patientId: string
): Promise<PatientJourneyRecord> {
  await assertPatientOwnership(patientId, caller);
  const { journey } = await loadRawAndNormalizedJourney(caller, patientId);
  return journey;
}

// 3b. resume_patient_journey (Rehydrate after refresh/disconnection + evaluate session reverification)
export async function resumePatientJourneyTool(
  caller: VerifiedCaller,
  input: { patientId: string; sessionId: string }
): Promise<JourneyResumeResponse> {
  await assertPatientOwnership(input.patientId, caller);
  const { journey } = await loadRawAndNormalizedJourney(caller, input.patientId);

  let activeVerificationExpiresAt: string | undefined;
  if (journey.verifiedSessionId) {
    const vs = await fsGetDoc<Record<string, unknown>>(
      'verification_sessions',
      journey.verifiedSessionId,
      caller.idToken
    ).catch(() => null);
    if (vs && vs.status === 'verified') {
      activeVerificationExpiresAt = String(vs.expiresAt || '');
    }
  }

  return buildJourneyResumeSnapshot({
    journey,
    sessionId: input.sessionId,
    activeVerificationExpiresAt,
  });
}

// 3c. update_journey_consent
export async function updateJourneyConsentTool(
  caller: VerifiedCaller,
  input: { patientId: string; consentPatch: Partial<ConsentFlags> }
): Promise<PatientJourneyRecord> {
  await assertPatientOwnership(input.patientId, caller);
  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, input.patientId);

  const next = transitionJourney(journey, {
    toState: journey.currentState,
    subflow: journey.subflow,
    actor: 'patient_portal',
    note: 'Updated patient administrative consent flags.',
    consentPatch: input.consentPatch,
    preservePendingAction: true,
    allowSameStateSubflow: true,
  });

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'patient_journeys',
        id: next.id,
        data: toFirestoreJourneyDoc(next),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'JOURNEY_CONSENT_UPDATED',
    entityType: 'journey',
    entityId: next.id,
    outcome: 'success',
    details: 'Updated applicable consent flags on persisted journey.',
  });

  return next;
}

// 3d. record_topic_inquiry_or_pending_task (Preserves pendingAction on unrelated topic change or scheduling draft)
export async function recordJourneySubflowActivityTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    conversationId: string;
    kind: 'topic_inquiry' | 'scheduling_intent';
    summary: string;
    pendingAction?: JourneyPendingAction;
    language?: LanguageMode;
  }
): Promise<PatientJourneyRecord> {
  await assertPatientOwnership(input.patientId, caller);
  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, input.patientId);

  let next: PatientJourneyRecord;
  if (input.kind === 'topic_inquiry') {
    next = recordTopicChangeInquiry(journey, {
      conversationId: input.conversationId,
      topicSummary: input.summary,
      actor: 'aura_orchestrator',
    });
  } else {
    const canEnterScheduling =
      journey.currentState === 'VERIFIED' ||
      journey.currentState === 'INTAKE_PENDING' ||
      journey.currentState === 'INTAKE_COMPLETE' ||
      journey.currentState === 'APPOINTMENT_BOOKED' ||
      journey.currentState === 'PREPARATION' ||
      journey.currentState === 'FOLLOWUP_PENDING' ||
      journey.currentState === 'JOURNEY_COMPLETED';
    const toState = canEnterScheduling ? 'SCHEDULING' : journey.currentState;
    next = transitionJourney(journey, {
      toState,
      subflow: input.pendingAction?.subflow || 'booking',
      actor: 'aura_orchestrator',
      note: input.summary,
      conversationId: input.conversationId,
      language: input.language,
      pendingAction: input.pendingAction,
      allowSameStateSubflow: toState === journey.currentState,
    });
  }

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'patient_journeys',
        id: next.id,
        data: toFirestoreJourneyDoc(next),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  return next;
}

// 4. save_intake
export async function saveIntakeTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    intakeSummary: string;
    preferredLanguage?: LanguageMode;
    markPrepReady?: boolean;
    conversationId?: string;
  }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const lang =
    input.preferredLanguage || (patient.preferredLanguage as LanguageMode) || 'en';
  const intakeSafety = evaluateClinicalSafetyInput(input.intakeSummary, lang);
  if (!intakeSafety.allowed) {
    await writeRedactedAudit({
      caller,
      action: 'INTAKE_SAFETY_INTERCEPTED',
      entityType: 'safety',
      entityId: input.patientId,
      outcome: intakeSafety.safetyTier === 'URGENT_OR_DISTRESSED' ? 'escalated' : 'blocked',
      details: `Safety gate (${intakeSafety.category} / ${intakeSafety.triggeredRules.join(', ')}) halted intake write.`,
    }).catch(() => undefined);

    if (
      intakeSafety.safetyTier === 'URGENT_OR_DISTRESSED' ||
      intakeSafety.requiredAction === 'human_handoff'
    ) {
      await createHandoffTool(caller, {
        conversationId: input.conversationId || `intake_safety_${Date.now().toString(36)}`,
        patientId: input.patientId,
        reason: intakeSafety.reason,
        priority: intakeSafety.safetyTier === 'URGENT_OR_DISTRESSED' ? 'critical' : 'high',
        urgencyCategory: intakeSafety.urgencyCategory,
        safetyCategory: intakeSafety.category,
        triggeredRules: intakeSafety.triggeredRules,
        language: lang,
        conversationSummary: `Safety trigger during administrative intake entry for patient ${input.patientId}.`,
        recommendedStaffAction:
          intakeSafety.safetyTier === 'URGENT_OR_DISTRESSED'
            ? 'IMMEDIATE STAFF CALLBACK: Urgent symptom or distress cue entered during intake.'
            : 'CARE COORDINATOR REVIEW: Clinical or ambiguous symptom statement entered during intake.',
      }).catch(() => undefined);
    }

    throw new Error(
      lang === 'hi' || lang === 'en-hi'
        ? intakeSafety.overrideMessageHi || intakeSafety.overrideMessageEn || intakeSafety.reason
        : intakeSafety.overrideMessageEn || intakeSafety.reason
    );
  }

  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, input.patientId);
  const nextContextVersion = Number(patient.contextVersion || 1) + 1;

  let toState = journey.currentState;
  let subflow: JourneySubflow = journey.subflow;

  if (input.markPrepReady && journey.currentState === 'APPOINTMENT_BOOKED') {
    toState = 'PREPARATION';
    subflow = 'preparation';
  } else if (
    journey.currentState === 'VERIFIED' ||
    journey.currentState === 'INTAKE_PENDING'
  ) {
    toState = 'INTAKE_COMPLETE';
    subflow = 'onboarding';
  }

  const nextJourney = transitionJourney(journey, {
    toState,
    subflow,
    actor: 'patient_portal',
    note:
      toState === 'PREPARATION'
        ? `Pre-visit readiness recorded: ${input.intakeSummary.slice(0, 120)}`
        : `Administrative intake updated: ${input.intakeSummary.slice(0, 120)}`,
    conversationId: input.conversationId,
    language: input.preferredLanguage,
    verifiedInfoPatch: {
      intakeSummary: input.intakeSummary.slice(0, 580),
    },
    confirmationStatus:
      journey.confirmationStatus.status === 'pending'
        ? {
            ...journey.confirmationStatus,
            status: 'expired',
          }
        : undefined,
    preservePendingAction: true,
    allowSameStateSubflow: toState === journey.currentState,
  });

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'patients',
        id: input.patientId,
        data: {
          ...patient,
          _updateTime: undefined,
          intakeSummary: input.intakeSummary.slice(0, 580),
          preferredLanguage: input.preferredLanguage || patient.preferredLanguage,
          contextVersion: nextContextVersion,
        },
        serverTimestampFields: ['updatedAt'],
      },
      {
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: toState === 'PREPARATION' ? 'PREVISIT_PREPARATION_CONFIRMED' : 'INTAKE_SAVED',
    entityType: 'journey',
    entityId: nextJourney.id,
    outcome: 'success',
    details: `Updated administrative intake summary (contextVersion=${nextContextVersion}, state=${nextJourney.currentState} v${nextJourney.stateVersion}; unconsumed confirmations expired).`,
  });

  return {
    saved: true,
    contextVersion: nextContextVersion,
    journey: nextJourney,
  };
}

// 5. list_departments
export async function listDepartmentsTool(idToken?: string) {
  return fsListCollection<Record<string, unknown>>('departments', idToken, 20);
}

// 6. list_doctors
export async function listDoctorsTool(departmentName?: string, idToken?: string) {
  if (departmentName) {
    return fsRunQuery<Record<string, unknown>>(
      'doctors',
      [{ field: 'departmentName', op: 'EQUAL', value: departmentName }],
      idToken,
      { limit: 25 }
    );
  }
  return fsListCollection<Record<string, unknown>>('doctors', idToken, 50);
}

// 7. list_available_slots
export async function listAvailableSlotsTool(
  filters?: { departmentName?: string; doctorId?: string },
  idToken?: string
) {
  const queryFilters: Array<{ field: string; op: 'EQUAL'; value: unknown }> = [
    { field: 'status', op: 'EQUAL', value: 'available' },
  ];
  if (filters?.departmentName) {
    queryFilters.push({ field: 'departmentName', op: 'EQUAL', value: filters.departmentName });
  }
  if (filters?.doctorId) {
    queryFilters.push({ field: 'doctorId', op: 'EQUAL', value: filters.doctorId });
  }
  return fsRunQuery<Record<string, unknown>>('appointment_slots', queryFilters, idToken, {
    limit: 60,
  });
}

// Explicit Patient Confirmation Builder (bound to exact action + parameters + patientContextVersion + journeyStateVersion)
export async function prepareAppointmentConfirmation(
  caller: VerifiedCaller,
  params: {
    patientId: string;
    action: 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';
    slotId?: string;
    appointmentId?: string;
    newSlotId?: string;
    conversationId?: string;
  }
) {
  const patient = await assertPatientOwnership(params.patientId, caller);
  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, params.patientId);
  const contextVersion = Number(patient.contextVersion || 1);
  const canonical = {
    action: params.action,
    patientId: params.patientId,
    slotId: params.slotId || '',
    appointmentId: params.appointmentId || '',
    newSlotId: params.newSlotId || '',
  };
  const paramsDigest = hashDigest(canonical);
  const confirmId = `conf_${crypto.randomUUID().slice(0, 12)}`;
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const now = new Date().toISOString();

  let summary = `${params.action.replace(/_/g, ' ')} for ${String(patient.fullName)}`;
  if (params.slotId) {
    const slot = await fsGetDoc<Record<string, unknown>>(
      'appointment_slots',
      params.slotId,
      caller.idToken
    );
    if (slot) {
      summary = `Book ${String(slot.departmentName)} with ${String(slot.doctorName)} on ${String(slot.slotDate)} at ${String(slot.slotTime)}`;
    }
  } else if (params.newSlotId && params.appointmentId) {
    const newSlot = await fsGetDoc<Record<string, unknown>>(
      'appointment_slots',
      params.newSlotId,
      caller.idToken
    );
    if (newSlot) {
      summary = `Reschedule appointment ${params.appointmentId} to ${String(newSlot.doctorName)} on ${String(newSlot.slotDate)} at ${String(newSlot.slotTime)}`;
    }
  } else if (params.appointmentId) {
    summary = `Cancel appointment ${params.appointmentId} and release slot`;
  }

  const subflow: JourneySubflow =
    params.action === 'reschedule_appointment'
      ? 'reschedule'
      : params.action === 'cancel_appointment'
      ? 'cancel'
      : 'booking';

  const expectedBoundJourneyVersion = journey.stateVersion + 1;

  const nextJourney = transitionJourney(journey, {
    toState: 'CONFIRMATION_PENDING',
    subflow,
    actor: 'aura_orchestrator',
    note: `Awaiting explicit patient confirmation: ${summary}`,
    conversationId: params.conversationId,
    pendingAction: {
      type: params.action,
      subflow,
      summary,
      slotId: params.slotId,
      appointmentId: params.appointmentId,
      newSlotId: params.newSlotId,
      confirmationId: confirmId,
      createdAt: now,
      updatedAt: now,
    },
    confirmationStatus: {
      status: 'pending',
      confirmationId: confirmId,
      action: params.action,
      summary,
      stateVersionBound: expectedBoundJourneyVersion,
      patientContextVersionBound: contextVersion,
      expiresAt,
      updatedAt: now,
    },
    allowSameStateSubflow: journey.currentState === 'CONFIRMATION_PENDING',
    nowIso: now,
  });

  const confirmation = {
    id: confirmId,
    ownerUid: caller.uid,
    patientId: params.patientId,
    action: params.action,
    paramsDigest,
    summary,
    patientContextVersion: contextVersion,
    journeyStateVersion: nextJourney.stateVersion,
    status: 'pending',
    expiresAt,
  };

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'action_confirmations',
        id: confirmId,
        data: confirmation,
        serverTimestampFields: ['createdAt'],
      },
      {
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  return confirmation;
}

async function validateAndConsumeConfirmation(
  caller: VerifiedCaller,
  params: {
    confirmationId: string;
    patientId: string;
    action: 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';
    slotId?: string;
    appointmentId?: string;
    newSlotId?: string;
  },
  patientContextVersion: number,
  journeyStateVersion: number
) {
  const conf = await fsGetDoc<Record<string, unknown>>(
    'action_confirmations',
    params.confirmationId,
    caller.idToken
  );
  if (!conf) {
    throw new Error('Explicit patient confirmation record not found.');
  }
  if (conf.ownerUid !== caller.uid && !(await isCallerStaff(caller))) {
    throw new Error('Forbidden: Confirmation belongs to a different user.');
  }

  const currency = validateConfirmationCurrency({
    confirmation: {
      id: String(conf.id),
      status: String(conf.status),
      expiresAt: String(conf.expiresAt),
      patientContextVersion: Number(conf.patientContextVersion),
      journeyStateVersion:
        conf.journeyStateVersion !== undefined ? Number(conf.journeyStateVersion) : undefined,
    },
    currentPatientContextVersion: patientContextVersion,
    currentJourneyStateVersion: journeyStateVersion,
  });

  if (!currency.valid) {
    throw new Error(currency.reason || 'Confirmation is invalid or outdated.');
  }

  const expectedDigest = hashDigest({
    action: params.action,
    patientId: params.patientId,
    slotId: params.slotId || '',
    appointmentId: params.appointmentId || '',
    newSlotId: params.newSlotId || '',
  });
  if (conf.paramsDigest !== expectedDigest || conf.action !== params.action) {
    throw new Error('Confirmation parameters do not match the requested action.');
  }
  return conf;
}

// 8. book_appointment (Atomic Firestore transaction + confirmation + idempotency key + durable journey transition)
export async function bookAppointmentTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    slotId: string;
    confirmationId: string;
    idempotencyKey: string;
  }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const preJourneyWrap = await loadRawAndNormalizedJourney(caller, input.patientId);

  const conf = await validateAndConsumeConfirmation(
    caller,
    {
      confirmationId: input.confirmationId,
      patientId: input.patientId,
      action: 'book_appointment',
      slotId: input.slotId,
    },
    Number(patient.contextVersion || 1),
    preJourneyWrap.journey.stateVersion
  );

  const txOutcome = await fsCommitWithIdempotency({
    idempotencyKey: input.idempotencyKey,
    ownerUid: caller.uid,
    operation: 'book_appointment',
    idToken: caller.idToken,
    buildWrites: async (tx) => {
      const slot = await fsGetDoc<Record<string, unknown>>(
        'appointment_slots',
        input.slotId,
        caller.idToken,
        tx
      );
      if (!slot) throw new Error(`Slot ${input.slotId} not found.`);
      if (slot.status !== 'available') {
        throw new Error(
          `Slot ${input.slotId} is already ${String(slot.status)}. Please choose another slot.`
        );
      }

      const { journey, updateTime } = await loadRawAndNormalizedJourney(
        caller,
        input.patientId,
        tx
      );
      const aptId = `apt_${crypto.randomUUID().slice(0, 10)}`;
      const deptPrefix = String(slot.departmentName || 'OP').slice(0, 2).toUpperCase();
      const queueToken = `${deptPrefix}-${Math.floor(100 + Math.random() * 899)}`;
      const billId = `bill_${aptId}`;
      const notifId = `notif_${aptId}`;
      const nextContextVersion = Number(patient.contextVersion || 1) + 1;
      const now = new Date().toISOString();

      const nextJourney = transitionJourney(journey, {
        toState: 'APPOINTMENT_BOOKED',
        subflow: 'booking',
        actor: 'aura_orchestrator',
        note: `Scheduled ${String(slot.departmentName)} with ${String(slot.doctorName)} on ${String(slot.slotDate)} at ${String(slot.slotTime)}.`,
        pendingAction: null,
        verifiedInfoPatch: {
          activeAppointmentId: aptId,
          activeSlotId: input.slotId,
          department: String(slot.departmentName),
          doctorName: String(slot.doctorName),
          slotDate: String(slot.slotDate),
          slotTime: String(slot.slotTime),
          locationWing: String(slot.wing),
          queueToken,
        },
        confirmationStatus: {
          status: 'consumed',
          confirmationId: input.confirmationId,
          action: 'book_appointment',
          summary: String(conf.summary),
          stateVersionBound: journey.stateVersion,
          patientContextVersionBound: Number(patient.contextVersion || 1),
          expiresAt: String(conf.expiresAt),
          updatedAt: now,
        },
        committedTransaction: {
          idempotencyKey: input.idempotencyKey,
          operation: 'book_appointment',
          resultId: aptId,
          summary: `Booked ${String(slot.departmentName)} (${String(slot.slotDate)} ${String(slot.slotTime)})`,
          committedAt: now,
        },
        nowIso: now,
      });

      const writes: FirestoreWriteOp[] = [
        {
          type: 'set',
          collection: 'appointment_slots',
          id: input.slotId,
          data: {
            ...slot,
            _updateTime: undefined,
            status: 'booked',
            appointmentId: aptId,
            bookedByUid: String(patient.ownerUid),
          },
          serverTimestampFields: ['updatedAt'],
          precondition: slot._updateTime ? { updateTime: slot._updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'appointments',
          id: aptId,
          data: {
            id: aptId,
            ownerUid: String(patient.ownerUid),
            patientId: input.patientId,
            patientName: String(patient.fullName),
            mrn: String(patient.mrn),
            slotId: input.slotId,
            department: String(slot.departmentName),
            doctorName: String(slot.doctorName),
            slotDate: String(slot.slotDate),
            slotTime: String(slot.slotTime),
            locationWing: String(slot.wing),
            status: 'scheduled',
            queueToken,
            estimatedWaitMinutes: 15,
          },
          serverTimestampFields: ['createdAt', 'updatedAt'],
          precondition: { exists: false },
        },
        {
          type: 'set',
          collection: 'patients',
          id: input.patientId,
          data: {
            ...patient,
            _updateTime: undefined,
            contextVersion: nextContextVersion,
          },
          serverTimestampFields: ['updatedAt'],
        },
        {
          type: 'set',
          collection: 'patient_journeys',
          id: nextJourney.id,
          data: toFirestoreJourneyDoc(nextJourney),
          serverTimestampFields: ['updatedAt'],
          precondition: updateTime ? { updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'billing_records',
          id: billId,
          data: {
            id: billId,
            ownerUid: String(patient.ownerUid),
            patientId: input.patientId,
            mrn: String(patient.mrn),
            invoiceNumber: `INV-AURA-${Math.floor(1000 + Math.random() * 8999)}`,
            serviceDescription: `${String(slot.departmentName)} Outpatient Consultation (${String(slot.doctorName)})`,
            amountInr: 1500,
            insuranceStatus: 'self_pay',
            paymentStatus: 'pending',
          },
          serverTimestampFields: ['updatedAt'],
        },
        {
          type: 'set',
          collection: 'notifications',
          id: notifId,
          data: {
            id: notifId,
            ownerUid: String(patient.ownerUid),
            patientId: input.patientId,
            channel: 'synthetic_in_app',
            title: 'Appointment Confirmed (Synthetic In-App)',
            message: `Booked ${String(slot.departmentName)} with ${String(slot.doctorName)} on ${String(slot.slotDate)} at ${String(slot.slotTime)} (Token ${queueToken}).`,
            read: false,
          },
          serverTimestampFields: ['createdAt'],
        },
        {
          type: 'set',
          collection: 'action_confirmations',
          id: input.confirmationId,
          data: {
            ...conf,
            _updateTime: undefined,
            status: 'consumed',
          },
        },
      ];

      return { resultId: aptId, writes };
    },
  });

  const [appointment, updatedJourney] = await Promise.all([
    fsGetDoc<Record<string, unknown>>('appointments', txOutcome.resultId, caller.idToken),
    getPatientJourneyTool(caller, input.patientId),
  ]);

  await writeRedactedAudit({
    caller,
    action: 'APPOINTMENT_BOOKED_ATOMIC',
    entityType: 'appointment',
    entityId: txOutcome.resultId,
    outcome: 'success',
    details: txOutcome.alreadyCompleted
      ? 'Idempotent replay returned confirmed booking.'
      : `Allocated slot ${input.slotId} atomically; journey=${updatedJourney.currentState} v${updatedJourney.stateVersion}.`,
  });

  return {
    appointment,
    journey: updatedJourney,
    idempotentReplay: txOutcome.alreadyCompleted,
  };
}

// 9. reschedule_appointment (Atomic release old slot + allocate new slot; never loses original if new fails)
export async function rescheduleAppointmentTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    appointmentId: string;
    newSlotId: string;
    confirmationId: string;
    idempotencyKey: string;
  }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const preJourneyWrap = await loadRawAndNormalizedJourney(caller, input.patientId);

  const conf = await validateAndConsumeConfirmation(
    caller,
    {
      confirmationId: input.confirmationId,
      patientId: input.patientId,
      action: 'reschedule_appointment',
      appointmentId: input.appointmentId,
      newSlotId: input.newSlotId,
    },
    Number(patient.contextVersion || 1),
    preJourneyWrap.journey.stateVersion
  );

  const txOutcome = await fsCommitWithIdempotency({
    idempotencyKey: input.idempotencyKey,
    ownerUid: caller.uid,
    operation: 'reschedule_appointment',
    idToken: caller.idToken,
    buildWrites: async (tx) => {
      const apt = await fsGetDoc<Record<string, unknown>>(
        'appointments',
        input.appointmentId,
        caller.idToken,
        tx
      );
      if (!apt) throw new Error(`Appointment ${input.appointmentId} not found.`);
      if (apt.patientId !== input.patientId) throw new Error('Appointment ownership mismatch.');
      if (apt.status === 'cancelled' || apt.status === 'completed') {
        throw new Error(`Cannot reschedule a ${String(apt.status)} appointment.`);
      }

      const oldSlotId = String(apt.slotId);
      if (oldSlotId === input.newSlotId) {
        throw new Error('Replacement slot must differ from current slot.');
      }

      const oldSlot = await fsGetDoc<Record<string, unknown>>(
        'appointment_slots',
        oldSlotId,
        caller.idToken,
        tx
      );
      const newSlot = await fsGetDoc<Record<string, unknown>>(
        'appointment_slots',
        input.newSlotId,
        caller.idToken,
        tx
      );

      if (!newSlot || newSlot.status !== 'available') {
        throw new Error(
          'Replacement slot is unavailable. Original appointment and journey state preserved intact.'
        );
      }

      const { journey, updateTime } = await loadRawAndNormalizedJourney(
        caller,
        input.patientId,
        tx
      );
      const nextContextVersion = Number(patient.contextVersion || 1) + 1;
      const now = new Date().toISOString();

      const nextJourney = transitionJourney(journey, {
        toState: 'APPOINTMENT_BOOKED',
        subflow: 'reschedule',
        actor: 'aura_orchestrator',
        note: `Rescheduled atomically to ${String(newSlot.departmentName)} (${String(newSlot.doctorName)}) on ${String(newSlot.slotDate)} at ${String(newSlot.slotTime)}.`,
        pendingAction: null,
        verifiedInfoPatch: {
          activeAppointmentId: input.appointmentId,
          activeSlotId: input.newSlotId,
          department: String(newSlot.departmentName),
          doctorName: String(newSlot.doctorName),
          slotDate: String(newSlot.slotDate),
          slotTime: String(newSlot.slotTime),
          locationWing: String(newSlot.wing),
        },
        confirmationStatus: {
          status: 'consumed',
          confirmationId: input.confirmationId,
          action: 'reschedule_appointment',
          summary: String(conf.summary),
          stateVersionBound: journey.stateVersion,
          patientContextVersionBound: Number(patient.contextVersion || 1),
          expiresAt: String(conf.expiresAt),
          updatedAt: now,
        },
        committedTransaction: {
          idempotencyKey: input.idempotencyKey,
          operation: 'reschedule_appointment',
          resultId: input.appointmentId,
          summary: `Rescheduled ${input.appointmentId} to ${String(newSlot.slotDate)} ${String(newSlot.slotTime)}`,
          committedAt: now,
        },
        allowSameStateSubflow: journey.currentState === 'APPOINTMENT_BOOKED',
        nowIso: now,
      });

      const writes: FirestoreWriteOp[] = [];

      if (oldSlot) {
        writes.push({
          type: 'set',
          collection: 'appointment_slots',
          id: oldSlotId,
          data: {
            ...oldSlot,
            _updateTime: undefined,
            status: 'available',
            appointmentId: '',
            bookedByUid: '',
          },
          serverTimestampFields: ['updatedAt'],
          precondition: oldSlot._updateTime ? { updateTime: oldSlot._updateTime } : undefined,
        });
      }

      writes.push(
        {
          type: 'set',
          collection: 'appointment_slots',
          id: input.newSlotId,
          data: {
            ...newSlot,
            _updateTime: undefined,
            status: 'booked',
            appointmentId: input.appointmentId,
            bookedByUid: String(patient.ownerUid),
          },
          serverTimestampFields: ['updatedAt'],
          precondition: newSlot._updateTime ? { updateTime: newSlot._updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'appointments',
          id: input.appointmentId,
          data: {
            ...apt,
            _updateTime: undefined,
            slotId: input.newSlotId,
            department: String(newSlot.departmentName),
            doctorName: String(newSlot.doctorName),
            slotDate: String(newSlot.slotDate),
            slotTime: String(newSlot.slotTime),
            locationWing: String(newSlot.wing),
          },
          serverTimestampFields: ['updatedAt'],
          precondition: apt._updateTime ? { updateTime: apt._updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'patients',
          id: input.patientId,
          data: {
            ...patient,
            _updateTime: undefined,
            contextVersion: nextContextVersion,
          },
          serverTimestampFields: ['updatedAt'],
        },
        {
          type: 'set',
          collection: 'patient_journeys',
          id: nextJourney.id,
          data: toFirestoreJourneyDoc(nextJourney),
          serverTimestampFields: ['updatedAt'],
          precondition: updateTime ? { updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'action_confirmations',
          id: input.confirmationId,
          data: {
            ...conf,
            _updateTime: undefined,
            status: 'consumed',
          },
        }
      );

      return { resultId: input.appointmentId, writes };
    },
  });

  const [updated, updatedJourney] = await Promise.all([
    fsGetDoc<Record<string, unknown>>('appointments', txOutcome.resultId, caller.idToken),
    getPatientJourneyTool(caller, input.patientId),
  ]);

  await writeRedactedAudit({
    caller,
    action: 'APPOINTMENT_RESCHEDULED_ATOMIC',
    entityType: 'appointment',
    entityId: txOutcome.resultId,
    outcome: 'success',
    details: `Atomically moved to replacement slot ${input.newSlotId}; journey=${updatedJourney.currentState} v${updatedJourney.stateVersion}.`,
  });

  return {
    appointment: updated,
    journey: updatedJourney,
    idempotentReplay: txOutcome.alreadyCompleted,
  };
}

// 10. cancel_appointment (Atomic cancellation + slot release + cancel subflow transition)
export async function cancelAppointmentTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    appointmentId: string;
    confirmationId: string;
    idempotencyKey: string;
  }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const preJourneyWrap = await loadRawAndNormalizedJourney(caller, input.patientId);

  const conf = await validateAndConsumeConfirmation(
    caller,
    {
      confirmationId: input.confirmationId,
      patientId: input.patientId,
      action: 'cancel_appointment',
      appointmentId: input.appointmentId,
    },
    Number(patient.contextVersion || 1),
    preJourneyWrap.journey.stateVersion
  );

  const txOutcome = await fsCommitWithIdempotency({
    idempotencyKey: input.idempotencyKey,
    ownerUid: caller.uid,
    operation: 'cancel_appointment',
    idToken: caller.idToken,
    buildWrites: async (tx) => {
      const apt = await fsGetDoc<Record<string, unknown>>(
        'appointments',
        input.appointmentId,
        caller.idToken,
        tx
      );
      if (!apt) throw new Error(`Appointment ${input.appointmentId} not found.`);
      if (apt.patientId !== input.patientId) throw new Error('Appointment ownership mismatch.');

      const slotId = String(apt.slotId);
      const slot = await fsGetDoc<Record<string, unknown>>(
        'appointment_slots',
        slotId,
        caller.idToken,
        tx
      );
      const { journey, updateTime } = await loadRawAndNormalizedJourney(
        caller,
        input.patientId,
        tx
      );
      const nextContextVersion = Number(patient.contextVersion || 1) + 1;
      const now = new Date().toISOString();

      const nextJourney = transitionJourney(journey, {
        toState: 'VERIFIED',
        subflow: 'cancel',
        actor: 'aura_orchestrator',
        note: `Cancelled appointment ${input.appointmentId} (${String(apt.department)}) and returned slot ${slotId} to pool.`,
        pendingAction: null,
        verifiedInfoPatch: {
          activeAppointmentId: '',
          activeSlotId: '',
          department: '',
          doctorName: '',
          slotDate: '',
          slotTime: '',
          locationWing: '',
          queueToken: '',
        },
        confirmationStatus: {
          status: 'consumed',
          confirmationId: input.confirmationId,
          action: 'cancel_appointment',
          summary: String(conf.summary),
          stateVersionBound: journey.stateVersion,
          patientContextVersionBound: Number(patient.contextVersion || 1),
          expiresAt: String(conf.expiresAt),
          updatedAt: now,
        },
        committedTransaction: {
          idempotencyKey: input.idempotencyKey,
          operation: 'cancel_appointment',
          resultId: input.appointmentId,
          summary: `Cancelled ${input.appointmentId} and released slot ${slotId}`,
          committedAt: now,
        },
        nowIso: now,
      });

      const writes: FirestoreWriteOp[] = [];

      if (slot) {
        writes.push({
          type: 'set',
          collection: 'appointment_slots',
          id: slotId,
          data: {
            ...slot,
            _updateTime: undefined,
            status: 'available',
            appointmentId: '',
            bookedByUid: '',
          },
          serverTimestampFields: ['updatedAt'],
          precondition: slot._updateTime ? { updateTime: slot._updateTime } : undefined,
        });
      }

      writes.push(
        {
          type: 'set',
          collection: 'appointments',
          id: input.appointmentId,
          data: {
            ...apt,
            _updateTime: undefined,
            status: 'cancelled',
          },
          serverTimestampFields: ['updatedAt'],
          precondition: apt._updateTime ? { updateTime: apt._updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'patients',
          id: input.patientId,
          data: {
            ...patient,
            _updateTime: undefined,
            contextVersion: nextContextVersion,
          },
          serverTimestampFields: ['updatedAt'],
        },
        {
          type: 'set',
          collection: 'patient_journeys',
          id: nextJourney.id,
          data: toFirestoreJourneyDoc(nextJourney),
          serverTimestampFields: ['updatedAt'],
          precondition: updateTime ? { updateTime } : undefined,
        },
        {
          type: 'set',
          collection: 'action_confirmations',
          id: input.confirmationId,
          data: {
            ...conf,
            _updateTime: undefined,
            status: 'consumed',
          },
        }
      );

      return { resultId: input.appointmentId, writes };
    },
  });

  const [cancelled, updatedJourney] = await Promise.all([
    fsGetDoc<Record<string, unknown>>('appointments', txOutcome.resultId, caller.idToken),
    getPatientJourneyTool(caller, input.patientId),
  ]);

  await writeRedactedAudit({
    caller,
    action: 'APPOINTMENT_CANCELLED_ATOMIC',
    entityType: 'appointment',
    entityId: txOutcome.resultId,
    outcome: 'success',
    details: `Appointment cancelled and slot released atomically; journey=${updatedJourney.currentState} v${updatedJourney.stateVersion}.`,
  });

  return {
    appointment: cancelled,
    journey: updatedJourney,
    idempotentReplay: txOutcome.alreadyCompleted,
  };
}

// 11. get_preparation_instructions
export async function getPreparationInstructionsTool(queryText: string, idToken?: string) {
  const rawArticles = await fsListCollection<Record<string, unknown>>(
    'hospital_knowledge',
    idToken,
    50
  ).catch(() => []);
  const formatted =
    rawArticles.length > 0
      ? rawArticles.map(normalizeKnowledgeArticle)
      : INITIAL_KNOWLEDGE_ARTICLES;
  const outcome = retrieveApprovedHospitalKnowledge(queryText || 'fasting preparation', formatted, {
    maxResults: 4,
    categoryHint: 'pre_visit_prep',
    intent: 'prep_instruction',
  });
  return {
    instructions: outcome.articles,
    evidenceStatus: outcome.evidenceStatus,
    medicalPrepTransferRequired: outcome.medicalPrepTransferRequired,
    unverifiedProcedureRequested: outcome.unverifiedProcedureRequested,
  };
}

// 12. send_notification (Synthetic in-app only — never claims real SMS/WhatsApp)
export async function sendNotificationTool(
  caller: VerifiedCaller,
  input: { patientId: string; title: string; message: string }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const notifId = `notif_${crypto.randomUUID().slice(0, 10)}`;
  const docData = {
    id: notifId,
    ownerUid: String(patient.ownerUid),
    patientId: input.patientId,
    channel: 'synthetic_in_app',
    title: input.title,
    message: input.message,
    read: false,
  };
  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'notifications',
        id: notifId,
        data: docData,
        serverTimestampFields: ['createdAt'],
      },
    ],
    caller.idToken
  );
  return {
    notification: docData,
    deliveryDisclosure:
      'Stored as a synthetic in-app notification (no external SMS or WhatsApp sent).',
  };
}

// 13. check_in_patient
export async function checkInPatientTool(
  caller: VerifiedCaller,
  input: { patientId: string; appointmentId: string }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const apt = await fsGetDoc<Record<string, unknown>>(
    'appointments',
    input.appointmentId,
    caller.idToken
  );
  if (!apt || apt.patientId !== input.patientId) {
    throw new Error('Appointment not found for this patient.');
  }
  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, input.patientId);
  const checkinId = `chk_${input.appointmentId}`;
  const queueId = `que_${input.appointmentId}`;
  const queueToken = String(apt.queueToken || 'OP-101');

  const existingCheckin = await fsGetDoc<Record<string, unknown>>(
    'checkins',
    checkinId,
    caller.idToken
  ).catch(() => null);

  if (existingCheckin || apt.status === 'checked_in') {
    return {
      checkinId,
      queueToken,
      estimatedWaitMinutes: Number(apt.estimatedWaitMinutes ?? 8),
      wing: apt.locationWing,
      alreadyCheckedIn: true,
      journey,
    };
  }

  let nextJourney = transitionJourney(journey, {
    toState: 'CHECKED_IN',
    subflow: 'checkin',
    actor: 'patient_portal',
    note: `Checked in at ${String(apt.locationWing)}; Token ${queueToken}.`,
    pendingAction: null,
    verifiedInfoPatch: {
      activeAppointmentId: input.appointmentId,
      department: String(apt.department),
      doctorName: String(apt.doctorName),
      locationWing: String(apt.locationWing),
      queueToken,
    },
  });

  nextJourney = transitionJourney(nextJourney, {
    toState: 'WAITING_IN_QUEUE',
    subflow: 'checkin',
    actor: 'aura_orchestrator',
    note: `Queued in ${String(apt.department)} waiting bay (Token ${queueToken}, est. 8 min).`,
    committedTransaction: {
      idempotencyKey: `checkin_${input.appointmentId}`,
      operation: 'check_in_patient',
      resultId: checkinId,
      summary: `Checked in (${queueToken})`,
      committedAt: new Date().toISOString(),
    },
  });

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'appointments',
        id: input.appointmentId,
        data: {
          ...apt,
          _updateTime: undefined,
          status: 'checked_in',
          estimatedWaitMinutes: 8,
        },
        serverTimestampFields: ['updatedAt'],
      },
      {
        type: 'set',
        collection: 'checkins',
        id: checkinId,
        data: {
          id: checkinId,
          ownerUid: String(patient.ownerUid),
          patientId: input.patientId,
          appointmentId: input.appointmentId,
          queueToken,
          wing: String(apt.locationWing),
        },
        serverTimestampFields: ['checkedInAt'],
      },
      {
        type: 'set',
        collection: 'queues',
        id: queueId,
        data: {
          id: queueId,
          ownerUid: String(patient.ownerUid),
          patientId: input.patientId,
          appointmentId: input.appointmentId,
          department: String(apt.department),
          queueToken,
          estimatedWaitMinutes: 8,
          status: 'waiting',
        },
        serverTimestampFields: ['updatedAt'],
      },
      {
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'PATIENT_CHECKED_IN',
    entityType: 'checkin',
    entityId: checkinId,
    outcome: 'success',
    details: `Checked in for ${String(apt.department)}; Token ${queueToken}; journey=${nextJourney.currentState} v${nextJourney.stateVersion}.`,
  });

  return {
    checkinId,
    queueToken,
    estimatedWaitMinutes: 8,
    wing: apt.locationWing,
    journey: nextJourney,
  };
}

// 14. get_queue_status
export async function getQueueStatusTool(caller: VerifiedCaller, patientId: string) {
  await assertPatientOwnership(patientId, caller);
  return fsRunQuery<Record<string, unknown>>(
    'queues',
    [{ field: 'patientId', op: 'EQUAL', value: patientId }],
    caller.idToken,
    { limit: 20 }
  );
}

// 15. get_billing_status
export async function getBillingStatusTool(caller: VerifiedCaller, patientId: string) {
  await assertPatientOwnership(patientId, caller);
  return fsRunQuery<Record<string, unknown>>(
    'billing_records',
    [{ field: 'patientId', op: 'EQUAL', value: patientId }],
    caller.idToken,
    { limit: 20 }
  );
}

// 16. get_report_status
export async function getReportStatusTool(caller: VerifiedCaller, patientId: string) {
  await assertPatientOwnership(patientId, caller);
  return fsRunQuery<Record<string, unknown>>(
    'lab_reports',
    [{ field: 'patientId', op: 'EQUAL', value: patientId }],
    caller.idToken,
    { limit: 20 }
  );
}

// 17. create_followup
export async function createFollowupTool(
  caller: VerifiedCaller,
  input: {
    patientId: string;
    appointmentId: string;
    department: string;
    followupDate: string;
    administrativeNotes?: string;
  }
) {
  const patient = await assertPatientOwnership(input.patientId, caller);
  const lang = (patient.preferredLanguage as LanguageMode) || 'en';
  if (input.administrativeNotes) {
    const notesSafety = evaluateClinicalSafetyInput(input.administrativeNotes, lang);
    if (!notesSafety.allowed) {
      await writeRedactedAudit({
        caller,
        action: 'FOLLOWUP_SAFETY_INTERCEPTED',
        entityType: 'safety',
        entityId: input.patientId,
        outcome: notesSafety.safetyTier === 'URGENT_OR_DISTRESSED' ? 'escalated' : 'blocked',
        details: `Safety gate (${notesSafety.category} / ${notesSafety.triggeredRules.join(', ')}) halted follow-up note.`,
      }).catch(() => undefined);

      if (
        notesSafety.safetyTier === 'URGENT_OR_DISTRESSED' ||
        notesSafety.requiredAction === 'human_handoff'
      ) {
        await createHandoffTool(caller, {
          conversationId: `followup_safety_${Date.now().toString(36)}`,
          patientId: input.patientId,
          reason: notesSafety.reason,
          priority: notesSafety.safetyTier === 'URGENT_OR_DISTRESSED' ? 'critical' : 'high',
          urgencyCategory: notesSafety.urgencyCategory,
          safetyCategory: notesSafety.category,
          triggeredRules: notesSafety.triggeredRules,
          language: lang,
          conversationSummary: `Safety trigger during post-visit follow-up scheduling (${input.department}).`,
          recommendedStaffAction:
            notesSafety.safetyTier === 'URGENT_OR_DISTRESSED'
              ? 'IMMEDIATE STAFF CALLBACK: Urgent symptom or distress cue entered during follow-up.'
              : 'CARE COORDINATOR REVIEW: Clinical or ambiguous symptom statement entered during follow-up.',
        }).catch(() => undefined);
      }

      throw new Error(
        lang === 'hi' || lang === 'en-hi'
          ? notesSafety.overrideMessageHi || notesSafety.overrideMessageEn || notesSafety.reason
          : notesSafety.overrideMessageEn || notesSafety.reason
      );
    }
  }

  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, input.patientId);
  const fuId = `fu_${crypto.randomUUID().slice(0, 10)}`;

  let nextJourney = journey;
  if (
    nextJourney.currentState === 'CHECKED_IN' ||
    nextJourney.currentState === 'WAITING_IN_QUEUE' ||
    nextJourney.currentState === 'APPOINTMENT_BOOKED' ||
    nextJourney.currentState === 'PREPARATION'
  ) {
    nextJourney = transitionJourney(nextJourney, {
      toState: 'VISIT_COMPLETED',
      subflow: 'followup',
      actor: 'aura_orchestrator',
      note: 'Outpatient consultation marked completed prior to follow-up scheduling.',
    });
  }

  nextJourney = transitionJourney(nextJourney, {
    toState: 'FOLLOWUP_PENDING',
    subflow: 'followup',
    actor: 'patient_portal',
    note: `Post-visit follow-up scheduled for ${input.followupDate} (${input.department}).`,
    pendingAction: null,
    verifiedInfoPatch: { followupDate: input.followupDate },
    committedTransaction: {
      idempotencyKey: `followup_${fuId}`,
      operation: 'create_followup',
      resultId: fuId,
      summary: `Follow-up scheduled for ${input.followupDate}`,
      committedAt: new Date().toISOString(),
    },
    allowSameStateSubflow: nextJourney.currentState === 'FOLLOWUP_PENDING',
  });

  const fuData = {
    id: fuId,
    ownerUid: String(patient.ownerUid),
    patientId: input.patientId,
    patientName: String(patient.fullName),
    appointmentId: input.appointmentId,
    department: input.department,
    followupDate: input.followupDate,
    status: 'confirmed_by_patient',
    administrativeNotes: input.administrativeNotes || 'Routine administrative follow-up.',
  };

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'followups',
        id: fuId,
        data: fuData,
        serverTimestampFields: ['updatedAt'],
      },
      {
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'FOLLOWUP_CREATED',
    entityType: 'journey',
    entityId: fuId,
    outcome: 'success',
    details: `Follow-up confirmed for ${input.followupDate}; journey=${nextJourney.currentState} v${nextJourney.stateVersion}.`,
  });

  return fuData;
}

// 18. complete_journey
export async function completeJourneyTool(caller: VerifiedCaller, patientId: string) {
  await assertPatientOwnership(patientId, caller);
  const { journey, updateTime } = await loadRawAndNormalizedJourney(caller, patientId);

  let nextJourney = journey;
  if (
    nextJourney.currentState === 'APPOINTMENT_BOOKED' ||
    nextJourney.currentState === 'PREPARATION' ||
    nextJourney.currentState === 'CHECKED_IN' ||
    nextJourney.currentState === 'WAITING_IN_QUEUE'
  ) {
    nextJourney = transitionJourney(nextJourney, {
      toState: 'VISIT_COMPLETED',
      subflow: 'followup',
      actor: 'aura_orchestrator',
      note: 'Outpatient visit recorded as completed.',
    });
  }

  nextJourney = transitionJourney(nextJourney, {
    toState: 'JOURNEY_COMPLETED',
    subflow: 'none',
    actor: 'patient_portal',
    note: 'Outpatient visit cycle completed and archived.',
    pendingAction: null,
    allowSameStateSubflow: nextJourney.currentState === 'JOURNEY_COMPLETED',
  });

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: updateTime ? { updateTime } : undefined,
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'JOURNEY_COMPLETED',
    entityType: 'journey',
    entityId: nextJourney.id,
    outcome: 'success',
    details: `Journey transitioned to JOURNEY_COMPLETED (v${nextJourney.stateVersion}).`,
  });

  return { completed: true, journeyId: nextJourney.id, journey: nextJourney };
}

function inferUrgencyCategory(
  priority: 'critical' | 'high' | 'standard',
  safetyCategory?: string,
  explicit?: HandoffUrgencyCategory
): HandoffUrgencyCategory {
  if (explicit) return explicit;
  if (safetyCategory === 'patient_distress' || safetyCategory === 'angry_caller') {
    return 'distress_priority';
  }
  if (safetyCategory === 'emergency_red_flag' || priority === 'critical') return 'emergency_urgent';
  if (safetyCategory === 'security_manipulation' || safetyCategory === 'privacy_mismatch') {
    return 'security_privacy';
  }
  if (
    safetyCategory === 'diagnostic_request' ||
    safetyCategory === 'prescription_request' ||
    safetyCategory === 'ambiguous_symptom'
  ) {
    return 'clinical_review';
  }
  if (safetyCategory === 'confused_caller') return 'coordinator_assist';
  return 'coordinator_assist';
}

function buildAdminInfoSummary(
  patient: Record<string, unknown> | null,
  journey: PatientJourneyRecord | null
): string {
  if (!patient && !journey) {
    return 'No patient profile verified yet; escalated without delaying for OTP, payment, or registration.';
  }
  const parts: string[] = [];
  if (patient?.preferredLanguage) parts.push(`lang=${String(patient.preferredLanguage)}`);
  if (journey?.verifiedAdministrativeInfo.department) {
    parts.push(`dept=${journey.verifiedAdministrativeInfo.department}`);
  }
  if (journey?.verifiedAdministrativeInfo.doctorName) {
    parts.push(`doctor=${journey.verifiedAdministrativeInfo.doctorName}`);
  }
  if (journey?.verifiedAdministrativeInfo.slotDate) {
    parts.push(
      `slot=${journey.verifiedAdministrativeInfo.slotDate} ${journey.verifiedAdministrativeInfo.slotTime || ''}`.trim()
    );
  }
  if (journey?.verifiedAdministrativeInfo.activeAppointmentId) {
    parts.push(`apt=${journey.verifiedAdministrativeInfo.activeAppointmentId}`);
  }
  if (journey?.verifiedAdministrativeInfo.queueToken) {
    parts.push(`token=${journey.verifiedAdministrativeInfo.queueToken}`);
  }
  if (journey?.pendingAction) {
    parts.push(`pausedTask=${journey.pendingAction.type}`);
  }
  return parts.join(' · ') || 'Verified synthetic profile on file; no active booking details yet.';
}

// 19. create_handoff (Allowed from ANY state -> HUMAN_HANDOFF_PENDING; never delayed by OTP/payment/registration)
export async function createHandoffTool(
  caller: VerifiedCaller,
  input: {
    conversationId: string;
    patientId?: string;
    reason: string;
    priority: 'critical' | 'high' | 'standard';
    safetyTier?: SafetyTier;
    urgencyCategory?: HandoffUrgencyCategory;
    safetyCategory?: string;
    triggeredRules?: string[];
    language?: LanguageMode;
    conversationSummary?: string;
    collectedAdminInfo?: string;
    verificationStatus?: 'verified' | 'unverified' | 'registration_pending';
    transcriptExcerpt?: string;
    recommendedStaffAction?: string;
  }
) {
  let patientName = 'Caller';
  let mrn: string | undefined;
  let journeyId = '';
  let journeyStage = 'NEW_CONTACT';
  let journeyWrite: FirestoreWriteOp | null = null;
  let staleConfirmationWrite: FirestoreWriteOp | null = null;
  let resolvedPatient: Record<string, unknown> | null = null;
  let resolvedJourney: PatientJourneyRecord | null = null;
  let lastCompletedActionRaw = 'Initial inbound contact (no committed hospital transaction yet)';
  let pendingTasksRaw =
    input.safetyCategory === 'emergency_red_flag'
      ? 'Immediate emergency bay callback & front-desk triage'
      : 'Human coordinator acknowledgment & live session assistance';

  if (input.patientId) {
    const p = await assertPatientOwnership(input.patientId, caller).catch(() => null);
    if (p) {
      resolvedPatient = p;
      patientName = String(p.fullName);
      mrn = String(p.mrn);
      const jWrap = await loadRawAndNormalizedJourney(caller, input.patientId).catch(() => null);
      if (jWrap) {
        const prevTx = jWrap.journey.previousCommittedTransaction;
        const latestMilestone =
          jWrap.journey.completedMilestones[jWrap.journey.completedMilestones.length - 1];
        if (prevTx?.summary) {
          lastCompletedActionRaw = `${prevTx.operation}: ${prevTx.summary}`;
        } else if (latestMilestone?.note) {
          lastCompletedActionRaw = `[${latestMilestone.toState}] ${latestMilestone.note}`;
        }

        const expiredConfirm =
          jWrap.journey.confirmationStatus.status === 'pending' &&
          jWrap.journey.confirmationStatus.confirmationId;
        if (expiredConfirm && jWrap.journey.confirmationStatus.confirmationId) {
          const confDoc = await fsGetDoc<Record<string, unknown>>(
            'action_confirmations',
            jWrap.journey.confirmationStatus.confirmationId,
            caller.idToken
          ).catch(() => null);
          if (confDoc && confDoc.status === 'pending') {
            staleConfirmationWrite = {
              type: 'set',
              collection: 'action_confirmations',
              id: String(confDoc.id),
              data: {
                ...confDoc,
                _updateTime: undefined,
                status: 'expired',
              },
            };
          }
        }

        if (jWrap.journey.pendingAction) {
          pendingTasksRaw = `[${jWrap.journey.pendingAction.type}] ${jWrap.journey.pendingAction.summary}${expiredConfirm ? ' (pending confirmation expired on safety interrupt)' : ''}`;
        } else if (expiredConfirm) {
          pendingTasksRaw = `Pending ${jWrap.journey.confirmationStatus.action || 'appointment'} confirmation expired on safety interrupt`;
        }

        const nextJourney = transitionJourney(jWrap.journey, {
          toState: 'HUMAN_HANDOFF_PENDING',
          subflow: 'handoff',
          actor:
            input.safetyCategory && input.safetyCategory !== 'human_requested'
              ? 'safety_gate'
              : 'aura_orchestrator',
          note: `Human handoff escalated (${input.priority}): ${input.reason.slice(0, 120)}`,
          conversationId: input.conversationId,
          preservePendingAction: true,
          confirmationStatus: expiredConfirm
            ? {
                ...jWrap.journey.confirmationStatus,
                status: 'expired',
                updatedAt: new Date().toISOString(),
              }
            : undefined,
          consentPatch: { humanHandoffConsent: true },
        });
        resolvedJourney = nextJourney;
        journeyId = nextJourney.journeyId;
        journeyStage = nextJourney.currentState;
        journeyWrite = {
          type: 'set',
          collection: 'patient_journeys',
          id: nextJourney.id,
          data: toFirestoreJourneyDoc(nextJourney),
          serverTimestampFields: ['updatedAt'],
          precondition: jWrap.updateTime ? { updateTime: jWrap.updateTime } : undefined,
        };
      }
    }
  }

  const verificationStatus: 'verified' | 'unverified' | 'registration_pending' =
    input.verificationStatus ||
    (resolvedPatient?.verified
      ? 'verified'
      : resolvedJourney?.currentState === 'REGISTRATION_PENDING'
      ? 'registration_pending'
      : 'unverified');

  const urgencyCategory = inferUrgencyCategory(
    input.priority,
    input.safetyCategory,
    input.urgencyCategory
  );

  const safetyTier: SafetyTier =
    input.safetyTier ||
    (urgencyCategory === 'emergency_urgent' || urgencyCategory === 'distress_priority'
      ? 'URGENT_OR_DISTRESSED'
      : urgencyCategory === 'security_privacy'
      ? 'SECURITY_VIOLATION'
      : 'CLINICAL_OR_UNCERTAIN');

  const maskedPatientIdentity = maskPatientIdentityForHandoff({
    fullName: resolvedPatient ? String(resolvedPatient.fullName) : undefined,
    mrn,
    phone: resolvedPatient ? String(resolvedPatient.phone) : undefined,
  });

  const collectedAdminInfo = redactSensitiveTextForAudit(
    input.collectedAdminInfo || buildAdminInfoSummary(resolvedPatient, resolvedJourney),
    580
  );

  const lastCompletedAction = redactSensitiveTextForAudit(lastCompletedActionRaw, 480);
  const pendingTasks = redactSensitiveTextForAudit(pendingTasksRaw, 480);

  const conversationSummary = redactSensitiveTextForAudit(
    input.conversationSummary ||
      `Factual operational handoff at stage=${journeyStage} (${input.language || 'en-hi'}); tier=${safetyTier}; urgency=${urgencyCategory}; reason=${input.reason}; rules=[${(input.triggeredRules || ['EXPLICIT_HANDOFF']).join(', ')}].`,
    950
  );

  const handoffId = `hoff_${crypto.randomUUID().slice(0, 10)}`;
  const convId = input.conversationId.replace(/[^a-zA-Z0-9_-]/g, '_');

  const handoffData = {
    id: handoffId,
    ownerUid: caller.uid,
    conversationId: input.conversationId,
    journeyId,
    patientId: input.patientId || '',
    mrn: mrn || '',
    maskedPatientIdentity,
    patientName,
    priority: input.priority,
    safetyTier,
    urgencyCategory,
    reason: redactSensitiveTextForAudit(input.reason, 480),
    safetyCategory: input.safetyCategory || 'human_requested',
    triggeredRulesCsv: (input.triggeredRules || ['EXPLICIT_HANDOFF']).join(', ').slice(0, 290),
    journeyStage,
    language: input.language || 'en-hi',
    conversationSummary,
    collectedAdminInfo,
    lastCompletedAction,
    pendingTasks,
    verificationStatus,
    transcriptExcerpt: redactSensitiveTextForAudit(
      input.transcriptExcerpt || input.reason,
      1400
    ),
    recommendedStaffAction:
      input.recommendedStaffAction ||
      'Review factual operational context, acknowledge ticket in Staff Inbox, and join live session.',
    status: 'open' as const,
    handoffState: 'PENDING' as HandoffState,
    resolutionStatus: 'pending' as const,
    staffAcknowledged: false,
  };

  const writes: FirestoreWriteOp[] = [
    {
      type: 'set',
      collection: 'human_handoffs',
      id: handoffId,
      data: handoffData,
      serverTimestampFields: ['createdAt', 'updatedAt'],
    },
  ];
  if (journeyWrite) writes.push(journeyWrite);
  if (staleConfirmationWrite) writes.push(staleConfirmationWrite);

  const existingConv = await fsGetDoc<Record<string, unknown>>(
    'conversations',
    convId,
    caller.idToken
  ).catch(() => null);
  if (existingConv && existingConv.ownerUid === caller.uid && existingConv.status !== 'human_active') {
    writes.push({
      type: 'set',
      collection: 'conversations',
      id: convId,
      data: {
        ...existingConv,
        _updateTime: undefined,
        status: 'escalated',
        handoffId,
      },
      serverTimestampFields: ['updatedAt'],
    });
  }

  await fsCommitWrites(writes, caller.idToken);

  await writeRedactedAudit({
    caller,
    action: 'HUMAN_HANDOFF_CREATED',
    entityType: 'handoff',
    entityId: handoffId,
    outcome: 'escalated',
    details: `${input.priority.toUpperCase()} (${urgencyCategory}, ${verificationStatus}) — ${input.reason.slice(0, 120)}`,
  });

  const nowIso = new Date().toISOString();
  return {
    ...handoffData,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

// 20. Staff Handoff Lifecycle & Real Browser Takeover (acknowledge -> accept -> resolve)
export async function performHandoffActionTool(
  caller: VerifiedCaller,
  input: {
    handoffId: string;
    action: 'acknowledge' | 'accept' | 'resolve';
    resolutionStatus?: 'resolved_returned_to_ai' | 'resolved_offline';
    resolutionNotes?: string;
  }
) {
  await assertStaffCaller(caller);
  const existing = await fsGetDoc<Record<string, unknown>>(
    'human_handoffs',
    input.handoffId,
    caller.idToken
  );
  if (!existing) {
    throw new Error(`Human handoff ${input.handoffId} not found.`);
  }
  if (existing.status === 'resolved' && !caller.isBootstrapAdmin) {
    throw new Error('Resolved escalation tickets are locked and require admin override.');
  }

  const nowIso = new Date().toISOString();
  const staffEmail = caller.email || caller.uid;
  const convId = String(existing.conversationId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const lang = ((existing.language as LanguageMode) || 'en') as LanguageMode;

  let nextStatus: 'acknowledged' | 'accepted' | 'resolved' = 'acknowledged';
  let nextHandoffState: HandoffState = 'ACKNOWLEDGED';
  let nextResolutionStatus:
    | 'staff_acknowledged'
    | 'staff_joined_active'
    | 'resolved_returned_to_ai'
    | 'resolved_offline' = 'staff_acknowledged';

  const existingAckMs = existing.createdAt ? Date.parse(String(existing.createdAt)) : Date.now();
  const computedResponseTimeMs =
    typeof existing.responseTimeMs === 'number' && Number.isFinite(existing.responseTimeMs)
      ? Math.max(0, Math.round(existing.responseTimeMs))
      : Number.isFinite(existingAckMs)
      ? Math.max(0, Math.round(Date.now() - existingAckMs))
      : 0;

  const patchFields: Record<string, unknown> = {
    staffAcknowledged: true,
    handoffState: nextHandoffState,
    responseTimeMs: computedResponseTimeMs,
    acknowledgedAt: existing.acknowledgedAt || nowIso,
    acknowledgedByEmail: existing.acknowledgedByEmail || staffEmail,
    assignedStaffEmail: staffEmail,
    assignedStaffUid: caller.uid,
  };

  if (input.action === 'accept') {
    nextStatus = 'accepted';
    nextHandoffState = 'STAFF_CONNECTED';
    nextResolutionStatus = 'staff_joined_active';
    patchFields.handoffState = nextHandoffState;
    patchFields.acceptedAt = existing.acceptedAt || nowIso;
    patchFields.acceptedByEmail = staffEmail;
  } else if (input.action === 'resolve') {
    nextStatus = 'resolved';
    nextHandoffState = 'RESOLVED';
    nextResolutionStatus = input.resolutionStatus || 'resolved_returned_to_ai';
    patchFields.handoffState = nextHandoffState;
    patchFields.resolvedAt = nowIso;
    patchFields.resolvedByEmail = staffEmail;
    patchFields.resolutionNotes = redactSensitiveTextForAudit(
      input.resolutionNotes || 'Escalation resolved by authorized staff coordinator.',
      380
    );
  }

  const writes: FirestoreWriteOp[] = [
    {
      type: 'set',
      collection: 'human_handoffs',
      id: input.handoffId,
      data: {
        ...existing,
        _updateTime: undefined,
        status: nextStatus,
        handoffState: nextHandoffState,
        resolutionStatus: nextResolutionStatus,
        ...patchFields,
      },
      serverTimestampFields: ['updatedAt'],
    },
  ];

  // Update conversation takeover state & append real staff_human notice into conversation_events
  if (convId && existing.ownerUid) {
    const existingConv = await fsGetDoc<Record<string, unknown>>(
      'conversations',
      convId,
      caller.idToken
    ).catch(() => null);

    if (input.action === 'accept' || input.action === 'resolve') {
      const takeoverActive = input.action === 'accept';
      const nextConvStatus = takeoverActive
        ? 'human_active'
        : nextResolutionStatus === 'resolved_offline'
        ? 'ended'
        : 'active';

      if (existingConv) {
        writes.push({
          type: 'set',
          collection: 'conversations',
          id: convId,
          data: {
            ...existingConv,
            _updateTime: undefined,
            status: nextConvStatus,
            takeoverActive,
            assignedStaffEmail: staffEmail,
            handoffId: input.handoffId,
          },
          serverTimestampFields: ['updatedAt'],
        });
      }

      const eventId = `ev_staff_${crypto.randomUUID().slice(0, 10)}`;
      writes.push({
        type: 'set',
        collection: 'conversation_events',
        id: eventId,
        data: {
          id: eventId,
          ownerUid: String(existing.ownerUid),
          conversationId: convId,
          speaker: 'staff_human',
          staffLabel: staffEmail,
          handoffId: input.handoffId,
          text:
            input.action === 'accept'
              ? `Verified Human Staff (${staffEmail}) has acknowledged your request and joined this live session to assist you directly.`
              : `Verified Human Staff (${staffEmail}) marked this escalation resolved (${nextResolutionStatus === 'resolved_offline' ? 'handled offline' : 'returned to AURA administrative assistant'}).`,
          language: lang,
          safetyAction: input.action === 'accept' ? 'staff_takeover_active' : 'staff_resolved',
        },
        serverTimestampFields: ['createdAt'],
      });
    }
  }

  const patientId = existing.patientId ? String(existing.patientId) : '';
  if (patientId) {
    const jWrap = await loadRawAndNormalizedJourney(caller, patientId).catch(() => null);
    if (jWrap) {
      let nextJourney = jWrap.journey;
      if (input.action === 'acknowledge' || input.action === 'accept') {
        if (nextJourney.currentState === 'HUMAN_HANDOFF_PENDING') {
          nextJourney = transitionJourney(nextJourney, {
            toState: 'HUMAN_HANDOFF_ACKNOWLEDGED',
            subflow: 'handoff',
            actor: 'staff_supervisor',
            note:
              input.action === 'accept'
                ? `Staff ${staffEmail} accepted & joined live handoff ${input.handoffId}.`
                : `Handoff ${input.handoffId} acknowledged by ${staffEmail}.`,
            preservePendingAction: true,
          });
        }
      } else if (input.action === 'resolve') {
        if (nextJourney.currentState === 'HUMAN_HANDOFF_PENDING') {
          nextJourney = transitionJourney(nextJourney, {
            toState: 'HUMAN_HANDOFF_ACKNOWLEDGED',
            subflow: 'handoff',
            actor: 'staff_supervisor',
            note: `Handoff ${input.handoffId} acknowledged prior to resolution.`,
            preservePendingAction: true,
          });
        }
        if (nextJourney.currentState === 'HUMAN_HANDOFF_ACKNOWLEDGED') {
          const resumeTarget =
            nextJourney.preHandoffState &&
            nextJourney.preHandoffState !== 'HUMAN_HANDOFF_PENDING' &&
            nextJourney.preHandoffState !== 'HUMAN_HANDOFF_ACKNOWLEDGED'
              ? nextJourney.preHandoffState
              : 'VERIFIED';
          nextJourney = transitionJourney(nextJourney, {
            toState: resumeTarget,
            subflow: 'none',
            actor: 'staff_supervisor',
            note: `Staff ${staffEmail} resolved handoff and resumed journey at ${resumeTarget}.`,
            preservePendingAction: true,
          });
        }
      }

      writes.push({
        type: 'set',
        collection: 'patient_journeys',
        id: nextJourney.id,
        data: toFirestoreJourneyDoc(nextJourney),
        serverTimestampFields: ['updatedAt'],
        precondition: jWrap.updateTime ? { updateTime: jWrap.updateTime } : undefined,
      });
    }
  }

  await fsCommitWrites(writes, caller.idToken);

  await writeRedactedAudit({
    caller,
    action: `HANDOFF_${nextStatus.toUpperCase()}`,
    entityType: 'handoff',
    entityId: input.handoffId,
    outcome: 'success',
    details: `Handoff ${input.action} -> status=${nextStatus} state=${nextHandoffState} (${nextResolutionStatus}) by ${staffEmail} in ${computedResponseTimeMs}ms.`,
  });

  return {
    handoffId: input.handoffId,
    status: nextStatus,
    handoffState: nextHandoffState,
    resolutionStatus: nextResolutionStatus,
    staffAcknowledged: true,
    assignedStaffEmail: staffEmail,
    responseTimeMs: computedResponseTimeMs,
  };
}

export async function acknowledgeHandoffTool(
  caller: VerifiedCaller,
  input: { handoffId: string; status: 'acknowledged' | 'resolved' }
) {
  return performHandoffActionTool(caller, {
    handoffId: input.handoffId,
    action: input.status === 'resolved' ? 'resolve' : 'acknowledge',
  });
}

// Direct staff human response during active handoff takeover (syncs in real time via Firestore)
export async function sendStaffTakeoverMessageTool(
  caller: VerifiedCaller,
  input: { handoffId: string; text: string; language: LanguageMode }
) {
  await assertStaffCaller(caller);
  const existing = await fsGetDoc<Record<string, unknown>>(
    'human_handoffs',
    input.handoffId,
    caller.idToken
  );
  if (!existing) {
    throw new Error(`Human handoff ${input.handoffId} not found.`);
  }
  if (existing.status === 'resolved') {
    throw new Error('Cannot send staff messages to a resolved escalation ticket.');
  }

  // Ensure handoff transitions cleanly to accepted takeover state if still open/acknowledged
  if (existing.status === 'open' || existing.status === 'acknowledged') {
    await performHandoffActionTool(caller, {
      handoffId: input.handoffId,
      action: 'accept',
    });
  }

  const staffEmail = caller.email || caller.uid;
  const convId = String(existing.conversationId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const eventId = `ev_staffmsg_${crypto.randomUUID().slice(0, 10)}`;
  const cleanText = input.text.trim().slice(0, 2400);

  const eventDoc = {
    id: eventId,
    ownerUid: String(existing.ownerUid),
    conversationId: convId,
    speaker: 'staff_human' as const,
    staffLabel: staffEmail,
    handoffId: input.handoffId,
    text: cleanText,
    language: input.language,
    safetyAction: 'staff_human_reply',
  };

  await fsCommitWrites(
    [
      {
        type: 'set',
        collection: 'conversation_events',
        id: eventId,
        data: eventDoc,
        serverTimestampFields: ['createdAt'],
      },
    ],
    caller.idToken
  );

  await writeRedactedAudit({
    caller,
    action: 'STAFF_TAKEOVER_MESSAGE',
    entityType: 'handoff',
    entityId: input.handoffId,
    outcome: 'success',
    details: `Verified staff ${staffEmail} sent direct response (${cleanText.length} chars) in session ${convId}.`,
  });

  return {
    event: {
      ...eventDoc,
      createdAt: new Date().toISOString(),
    },
  };
}

// Helper for staff appointment status synchronization
export async function syncJourneyForStaffAppointmentStatus(
  caller: VerifiedCaller,
  patientId: string,
  appointmentId: string,
  newStatus: string
) {
  const jWrap = await loadRawAndNormalizedJourney(caller, patientId).catch(() => null);
  if (!jWrap) return null;

  let toState = jWrap.journey.currentState;
  let subflow = jWrap.journey.subflow;
  if (newStatus === 'pre_visit_ready') {
    toState = 'PREPARATION';
    subflow = 'preparation';
  } else if (newStatus === 'checked_in') {
    toState = 'CHECKED_IN';
    subflow = 'checkin';
  } else if (newStatus === 'in_consultation') {
    toState = 'WAITING_IN_QUEUE';
    subflow = 'checkin';
  } else if (newStatus === 'completed') {
    toState = 'VISIT_COMPLETED';
    subflow = 'followup';
  } else if (newStatus === 'cancelled') {
    toState = 'VERIFIED';
    subflow = 'cancel';
  }

  if (toState === jWrap.journey.currentState) return null;

  const next = transitionJourney(jWrap.journey, {
    toState,
    subflow,
    actor: 'staff_supervisor',
    note: `Staff updated appointment ${appointmentId} status to ${newStatus}.`,
    pendingAction: newStatus === 'cancelled' ? null : jWrap.journey.pendingAction,
    verifiedInfoPatch:
      newStatus === 'cancelled'
        ? { activeAppointmentId: '', activeSlotId: '', queueToken: '' }
        : undefined,
  });

  return {
    type: 'set' as const,
    collection: 'patient_journeys',
    id: next.id,
    data: toFirestoreJourneyDoc(next),
    serverTimestampFields: ['updatedAt'],
    precondition: jWrap.updateTime ? { updateTime: jWrap.updateTime } : undefined,
  };
}
