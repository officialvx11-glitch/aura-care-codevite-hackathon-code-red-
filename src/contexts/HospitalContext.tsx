import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import type {
  ActionConfirmationRecord,
  AppointmentSlotRecord,
  CheckinRecord,
  ConsentFlags,
  ConversationEventRecord,
  ConversationRecord,
  DepartmentRecord,
  DoctorRecord,
  EscalationSummaryRecord,
  EvaluationRunRecord,
  HandoffState,
  HandoffUrgencyCategory,
  HealthResponsePayload,
  InAppNotificationRecord,
  IntegrationStatusItem,
  JourneyResumeResponse,
  KnowledgeArticle,
  LabReportRecord,
  LanguageMode,
  PatientJourneyRecord,
  PostVisitFollowupRecord,
  QueueEntryRecord,
  SafetyTier,
  VerificationSessionRecord,
} from '../../shared/types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';

export interface FirestorePatient {
  id: string;
  ownerUid: string;
  mrn: string;
  fullName: string;
  phone: string;
  dob: string;
  preferredLanguage: LanguageMode;
  emergencyContact?: string;
  intakeSummary?: string;
  verified: boolean;
  contextVersion: number;
  isSyntheticDemo: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type FirestoreJourney = PatientJourneyRecord;

export interface FirestoreAppointment {
  id: string;
  ownerUid: string;
  patientId: string;
  patientName: string;
  mrn: string;
  slotId: string;
  department: string;
  doctorName: string;
  slotDate: string;
  slotTime: string;
  locationWing: string;
  status:
    | 'scheduled'
    | 'pre_visit_ready'
    | 'checked_in'
    | 'in_consultation'
    | 'completed'
    | 'cancelled';
  queueToken?: string;
  estimatedWaitMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreBillingRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  mrn: string;
  invoiceNumber: string;
  serviceDescription: string;
  amountInr: number;
  insuranceStatus: 'cashless_approved' | 'co_pay_due' | 'self_pay' | 'settled';
  paymentStatus: 'paid' | 'pending' | 'partially_paid';
  updatedAt?: string;
}

export interface FirestoreHumanHandoff {
  id: string;
  ownerUid: string;
  conversationId: string;
  journeyId?: string;
  patientId?: string;
  mrn?: string;
  patientName: string;
  maskedPatientIdentity?: string;
  priority: 'critical' | 'high' | 'standard';
  urgencyCategory?: HandoffUrgencyCategory;
  safetyTier?: SafetyTier;
  reason: string;
  safetyCategory?: string;
  triggeredRulesCsv?: string;
  journeyStage?: string;
  verificationStatus?: 'verified' | 'unverified' | 'pending';
  language?: LanguageMode;
  conversationSummary?: string;
  collectedAdminInfo?: string;
  lastCompletedAction?: string;
  pendingTasks?: string;
  transcriptExcerpt?: string;
  recommendedStaffAction: string;
  status: 'open' | 'acknowledged' | 'accepted' | 'resolved';
  handoffState?: HandoffState;
  resolutionStatus?: EscalationSummaryRecord['resolutionStatus'];
  staffAcknowledged?: boolean;
  responseTimeMs?: number;
  acknowledgedAt?: string;
  acknowledgedByEmail?: string;
  acceptedAt?: string;
  acceptedByEmail?: string;
  assignedStaffEmail?: string;
  assignedStaffUid?: string;
  resolvedAt?: string;
  resolvedByEmail?: string;
  resolutionNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreAuditLog {
  id: string;
  ownerUid: string;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId: string;
  outcome: 'success' | 'blocked' | 'escalated' | 'error';
  details: string;
  createdAt?: string;
}

interface HospitalContextValue {
  departments: DepartmentRecord[];
  doctors: DoctorRecord[];
  slots: AppointmentSlotRecord[];
  knowledge: KnowledgeArticle[];
  patients: FirestorePatient[];
  journeys: FirestoreJourney[];
  appointments: FirestoreAppointment[];
  queues: QueueEntryRecord[];
  checkins: CheckinRecord[];
  billingRecords: FirestoreBillingRecord[];
  labReports: LabReportRecord[];
  notifications: InAppNotificationRecord[];
  followups: PostVisitFollowupRecord[];
  conversations: ConversationRecord[];
  conversationEvents: ConversationEventRecord[];
  handoffs: FirestoreHumanHandoff[];
  auditLogs: FirestoreAuditLog[];
  verificationSessions: VerificationSessionRecord[];
  evaluationResults: EvaluationRunRecord[];
  integrations: IntegrationStatusItem[];
  healthSnapshot: HealthResponsePayload | null;
  isServerStaff: boolean;
  loading: boolean;
  error: string | null;
  activePatientId: string;
  setActivePatientId: (id: string) => void;
  firestoreSyncedCount: number;
  getAuthHeaders: () => Promise<Record<string, string>>;
  refreshAll: () => Promise<void>;
  seedDemoHospital: () => Promise<{ alreadySeeded: boolean; counts: Record<string, number> }>;
  verifyPatient: (input: {
    phone: string;
    dob: string;
    demoOtpCode?: string;
  }) => Promise<{ verified: boolean; notice: string; patient: FirestorePatient }>;
  registerPatient: (input: {
    fullName: string;
    phone: string;
    dob: string;
    preferredLanguage: LanguageMode;
    emergencyContact?: string;
  }) => Promise<{ patient: FirestorePatient; journey: FirestoreJourney }>;
  saveIntake: (input: {
    patientId: string;
    intakeSummary: string;
    preferredLanguage?: LanguageMode;
    markPrepReady?: boolean;
    conversationId?: string;
  }) => Promise<{ saved: boolean; contextVersion: number }>;
  resumeJourney: (patientId: string, sessionId: string) => Promise<JourneyResumeResponse>;
  updateJourneyConsent: (
    patientId: string,
    flags: Partial<ConsentFlags>
  ) => Promise<PatientJourneyRecord>;
  prepareConfirmation: (input: {
    patientId: string;
    action: 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';
    slotId?: string;
    appointmentId?: string;
    newSlotId?: string;
  }) => Promise<ActionConfirmationRecord>;
  bookAppointment: (input: {
    patientId: string;
    slotId: string;
    confirmationId: string;
    idempotencyKey: string;
  }) => Promise<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>;
  rescheduleAppointment: (input: {
    patientId: string;
    appointmentId: string;
    newSlotId: string;
    confirmationId: string;
    idempotencyKey: string;
  }) => Promise<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>;
  cancelAppointment: (input: {
    patientId: string;
    appointmentId: string;
    confirmationId: string;
    idempotencyKey: string;
  }) => Promise<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>;
  checkInPatient: (input: { patientId: string; appointmentId: string }) => Promise<{
    checkinId: string;
    queueToken: string;
    estimatedWaitMinutes: number;
    wing: string;
  }>;
  updateAppointmentStatus: (
    appointmentId: string,
    status: FirestoreAppointment['status']
  ) => Promise<void>;
  updateQueueStatus: (
    queueId: string,
    input: { status: QueueEntryRecord['status']; estimatedWaitMinutes?: number }
  ) => Promise<void>;
  settleBilling: (billingId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  createFollowup: (input: {
    patientId: string;
    appointmentId: string;
    department: string;
    followupDate: string;
    administrativeNotes?: string;
  }) => Promise<PostVisitFollowupRecord>;
  completeJourney: (patientId: string) => Promise<void>;
  createHandoff: (input: {
    conversationId: string;
    patientId?: string;
    reason: string;
    priority?: 'critical' | 'high' | 'standard';
    safetyTier?: SafetyTier;
    urgencyCategory?: HandoffUrgencyCategory;
    language?: LanguageMode;
  }) => Promise<FirestoreHumanHandoff>;
  acknowledgeHandoff: (
    handoffId: string,
    status: 'acknowledged' | 'resolved'
  ) => Promise<void>;
  performHandoffAction: (
    handoffId: string,
    input: {
      action: 'acknowledge' | 'accept' | 'resolve';
      resolutionStatus?: 'resolved_returned_to_ai' | 'resolved_offline';
      resolutionNotes?: string;
    }
  ) => Promise<FirestoreHumanHandoff>;
  sendHandoffStaffReply: (
    handoffId: string,
    input: { text: string; language?: LanguageMode }
  ) => Promise<{ eventId: string }>;
  saveKnowledgeArticle: (input: {
    id?: string;
    title: string;
    category: KnowledgeArticle['category'];
    summary: string;
    details: string;
    approvedContent?: string;
    hindiSummary: string;
    keywords: string[];
    source?: string;
    version?: number;
    approvalStatus?: KnowledgeArticle['approvalStatus'];
    procedureTag?: string;
  }) => Promise<KnowledgeArticle>;
}

const HospitalContext = createContext<HospitalContextValue | null>(null);

function toIsoStringSafe(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function normalizeKnowledgeList(raw: Record<string, unknown>[]): KnowledgeArticle[] {
  return raw.map((a) => {
    const details = String(a.details || a.approvedContent || '');
    const rawStatus = String(a.approvalStatus || 'approved');
    const approvalStatus =
      rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'approved';
    const lastUpdatedAt = String(a.lastUpdatedAt || a.updatedAt || '');
    return {
      id: String(a.id || ''),
      title: String(a.title || ''),
      category: (a.category as KnowledgeArticle['category']) || 'visiting_hours',
      summary: String(a.summary || ''),
      details,
      approvedContent: String(a.approvedContent || details),
      hindiSummary: String(a.hindiSummary || ''),
      keywords: Array.isArray(a.keywords)
        ? a.keywords.map(String)
        : String(a.keywordsCsv || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      source: String(a.source || 'AURA Demo Hospital Operations Manual'),
      version: Number(a.version) > 0 ? Number(a.version) : 1,
      approvalStatus,
      procedureTag: a.procedureTag ? String(a.procedureTag) : undefined,
      lastUpdatedAt,
      updatedAt: String(a.updatedAt || lastUpdatedAt),
    };
  });
}

export function HospitalProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, isAdmin, isAuthorizedStaff } = useAuth();

  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [slots, setSlots] = useState<AppointmentSlotRecord[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeArticle[]>([]);

  const [patients, setPatients] = useState<FirestorePatient[]>([]);
  const [journeys, setJourneys] = useState<FirestoreJourney[]>([]);
  const [appointments, setAppointments] = useState<FirestoreAppointment[]>([]);
  const [queues, setQueues] = useState<QueueEntryRecord[]>([]);
  const [checkins, setCheckins] = useState<CheckinRecord[]>([]);
  const [billingRecords, setBillingRecords] = useState<FirestoreBillingRecord[]>([]);
  const [labReports, setLabReports] = useState<LabReportRecord[]>([]);
  const [notifications, setNotifications] = useState<InAppNotificationRecord[]>([]);
  const [followups, setFollowups] = useState<PostVisitFollowupRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [conversationEvents, setConversationEvents] = useState<ConversationEventRecord[]>([]);
  const [handoffs, setHandoffs] = useState<FirestoreHumanHandoff[]>([]);
  const [auditLogs, setAuditLogs] = useState<FirestoreAuditLog[]>([]);
  const [verificationSessions, setVerificationSessions] = useState<VerificationSessionRecord[]>([]);
  const [evaluationResults, setEvaluationResults] = useState<EvaluationRunRecord[]>([]);

  const [integrations, setIntegrations] = useState<IntegrationStatusItem[]>([]);
  const [healthSnapshot, setHealthSnapshot] = useState<HealthResponsePayload | null>(null);
  const [isServerStaff, setIsServerStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePatientId, setActivePatientId] = useState('');
  const [firestoreSyncedCount, setFirestoreSyncedCount] = useState(0);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (user) {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [user]);

  const refreshAll = useCallback(async () => {
    setError(null);
    try {
      const healthPromise = fetch('/api/health');

      if (!user) {
        const [catalogRes, healthRes] = await Promise.all([
          fetch('/api/hospital/catalog'),
          healthPromise,
        ]);
        if (!catalogRes.ok) {
          const errJson = await catalogRes.json().catch(() => ({}));
          throw new Error(errJson.error || `Catalog error (${catalogRes.status})`);
        }
        const catalog = await catalogRes.json();
        setDepartments(catalog.departments || []);
        setDoctors(catalog.doctors || []);
        setSlots(catalog.slots || []);
        setKnowledge(normalizeKnowledgeList(catalog.knowledge || []));

        setPatients([]);
        setJourneys([]);
        setAppointments([]);
        setQueues([]);
        setCheckins([]);
        setBillingRecords([]);
        setLabReports([]);
        setNotifications([]);
        setFollowups([]);
        setConversations([]);
        setConversationEvents([]);
        setHandoffs([]);
        setAuditLogs([]);
        setVerificationSessions([]);
        setEvaluationResults([]);
        setIsServerStaff(false);

        if (healthRes.ok) {
          const healthJson = (await healthRes.json()) as HealthResponsePayload;
          setIntegrations(healthJson.integrations || []);
          setHealthSnapshot(healthJson);
        }
        return;
      }

      const token = await user.getIdToken();
      const [wsRes, healthRes] = await Promise.all([
        fetch('/api/hospital/workspace', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        healthPromise,
      ]);

      if (!wsRes.ok) {
        const errJson = await wsRes.json().catch(() => ({}));
        throw new Error(errJson.error || `Workspace error (${wsRes.status})`);
      }
      const ws = await wsRes.json();
      setDepartments(ws.departments || []);
      setDoctors(ws.doctors || []);
      setSlots(ws.slots || []);
      setKnowledge(normalizeKnowledgeList(ws.knowledge || []));

      const loadedPatients: FirestorePatient[] = ws.patients || [];
      setPatients(loadedPatients);
      setJourneys(ws.journeys || []);
      setAppointments(ws.appointments || []);
      setQueues(ws.queues || []);
      setCheckins(ws.checkins || []);
      setBillingRecords(ws.billingRecords || []);
      setLabReports(ws.labReports || []);
      setNotifications(ws.notifications || []);
      setFollowups(ws.followups || []);
      setConversations(ws.conversations || []);
      setConversationEvents(ws.conversationEvents || []);
      setHandoffs(ws.handoffs || []);
      setAuditLogs(ws.auditLogs || []);
      setVerificationSessions(ws.verificationSessions || []);
      setEvaluationResults(ws.evaluationResults || []);
      setIsServerStaff(Boolean(ws.isStaff));

      setActivePatientId((prev) => {
        if (prev && loadedPatients.some((p) => p.id === prev)) return prev;
        return loadedPatients[0]?.id || '';
      });

      if (healthRes.ok) {
        const healthJson = (await healthRes.json()) as HealthResponsePayload;
        setIntegrations(healthJson.integrations || []);
        setHealthSnapshot(healthJson);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AURA Firestore backend.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    void refreshAll();
  }, [authReady, refreshAll]);

  // Real-time Firestore listener on patient_journeys for live sync counter
  useEffect(() => {
    if (!authReady || !user) {
      setFirestoreSyncedCount(0);
      return;
    }
    const q =
      isAdmin || isAuthorizedStaff
        ? query(collection(db, 'patient_journeys'), orderBy('updatedAt', 'desc'), limit(25))
        : query(collection(db, 'patient_journeys'), where('ownerUid', '==', user.uid), limit(25));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setFirestoreSyncedCount(snapshot.size);
      },
      (err) => {
        console.warn('Firestore patient_journeys listener notice:', err.message);
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, isAuthorizedStaff]);

  // Real-time Firestore listener on human_handoffs for live escalation status & browser takeover
  useEffect(() => {
    if (!authReady || !user) return;
    const q =
      isAdmin || isAuthorizedStaff
        ? query(collection(db, 'human_handoffs'), orderBy('updatedAt', 'desc'), limit(30))
        : query(collection(db, 'human_handoffs'), where('ownerUid', '==', user.uid), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: FirestoreHumanHandoff[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            ...(d as unknown as FirestoreHumanHandoff),
            id: String(d.id || docSnap.id),
            createdAt: toIsoStringSafe(d.createdAt),
            updatedAt: toIsoStringSafe(d.updatedAt),
            acknowledgedAt: toIsoStringSafe(d.acknowledgedAt),
            acceptedAt: toIsoStringSafe(d.acceptedAt),
            resolvedAt: toIsoStringSafe(d.resolvedAt),
          };
        });
        next.sort((a, b) =>
          String(b.updatedAt || b.createdAt || '').localeCompare(
            String(a.updatedAt || a.createdAt || '')
          )
        );
        setHandoffs(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'human_handoffs');
        } catch (formatted) {
          console.warn('Firestore human_handoffs listener notice:', formatted);
        }
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, isAuthorizedStaff]);

  // Real-time Firestore listener on audit_logs (for live Safety Event History & Audit Trail)
  useEffect(() => {
    if (!authReady || !user) return;
    const q =
      isAdmin || isAuthorizedStaff
        ? query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(40))
        : query(collection(db, 'audit_logs'), where('ownerUid', '==', user.uid), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: FirestoreAuditLog[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: String(d.id || docSnap.id),
            ownerUid: String(d.ownerUid || ''),
            actorLabel: String(d.actorLabel || ''),
            action: String(d.action || ''),
            entityType: String(d.entityType || 'safety'),
            entityId: String(d.entityId || ''),
            outcome: (d.outcome as FirestoreAuditLog['outcome']) || 'success',
            details: String(d.details || ''),
            createdAt: toIsoStringSafe(d.createdAt),
          };
        });
        next.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setAuditLogs(next);
      },
      (err) => {
        console.warn('Firestore audit_logs listener notice:', err.message);
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, isAuthorizedStaff]);

  // Real-time Firestore listener on conversations for live takeover & call monitoring
  useEffect(() => {
    if (!authReady || !user) return;
    const q =
      isAdmin || isAuthorizedStaff
        ? query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'), limit(30))
        : query(collection(db, 'conversations'), where('ownerUid', '==', user.uid), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: ConversationRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            ...(d as unknown as ConversationRecord),
            id: String(d.id || docSnap.id),
            createdAt: toIsoStringSafe(d.createdAt) || '',
            updatedAt: toIsoStringSafe(d.updatedAt) || '',
          };
        });
        next.sort((a, b) =>
          String(b.updatedAt || b.createdAt || '').localeCompare(
            String(a.updatedAt || a.createdAt || '')
          )
        );
        setConversations(next);
      },
      (err) => {
        console.warn('Firestore conversations listener notice:', err.message);
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, isAuthorizedStaff]);

  // Real-time Firestore listener on notifications
  useEffect(() => {
    if (!authReady || !user) return;
    const q =
      isAdmin || isAuthorizedStaff
        ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30))
        : query(collection(db, 'notifications'), where('ownerUid', '==', user.uid), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: InAppNotificationRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            ...(d as unknown as InAppNotificationRecord),
            id: String(d.id || docSnap.id),
            createdAt: toIsoStringSafe(d.createdAt) || '',
          };
        });
        next.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setNotifications(next);
      },
      (err) => {
        console.warn('Firestore notifications listener notice:', err.message);
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin, isAuthorizedStaff]);

  const callTool = async <T = Record<string, unknown>>(
    toolName: string,
    payload: Record<string, unknown>
  ): Promise<T> => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/tools/${encodeURIComponent(toolName)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || `Tool ${toolName} failed (${res.status})`);
    }
    return json as T;
  };

  const seedDemoHospital: HospitalContextValue['seedDemoHospital'] = async () => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/seed', { method: 'POST', headers });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Demo seed failed');
    await refreshAll();
    return json;
  };

  const verifyPatient: HospitalContextValue['verifyPatient'] = async (input) => {
    const res = await callTool<{ verified: boolean; notice: string; patient: FirestorePatient }>(
      'verify_patient',
      input
    );
    setActivePatientId(res.patient.id);
    await refreshAll();
    return res;
  };

  const registerPatient: HospitalContextValue['registerPatient'] = async (input) => {
    const res = await callTool<{ patient: FirestorePatient; journey: FirestoreJourney }>(
      'register_patient',
      input
    );
    setActivePatientId(res.patient.id);
    await refreshAll();
    return res;
  };

  const saveIntake: HospitalContextValue['saveIntake'] = async (input) => {
    const res = await callTool<{ saved: boolean; contextVersion: number }>('save_intake', input);
    await refreshAll();
    return res;
  };

  const resumeJourney: HospitalContextValue['resumeJourney'] = async (patientId, sessionId) => {
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/journeys/${encodeURIComponent(patientId)}/resume?sessionId=${encodeURIComponent(sessionId)}`,
      { headers }
    );
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Unable to resume persisted patient journey');
    return json as JourneyResumeResponse;
  };

  const updateJourneyConsent: HospitalContextValue['updateJourneyConsent'] = async (
    patientId,
    flags
  ) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/journeys/${encodeURIComponent(patientId)}/consent`, {
      method: 'POST',
      headers,
      body: JSON.stringify(flags),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Unable to update consent flags');
    await refreshAll();
    return json.journey as PatientJourneyRecord;
  };

  const prepareConfirmation: HospitalContextValue['prepareConfirmation'] = async (input) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/tools/prepare_confirmation', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Unable to prepare explicit confirmation');
    return {
      ...json.confirmation,
      slotId: input.slotId,
      appointmentId: input.appointmentId,
      newSlotId: input.newSlotId,
    };
  };

  const bookAppointment: HospitalContextValue['bookAppointment'] = async (input) => {
    const res = await callTool<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>(
      'book_appointment',
      input
    );
    await refreshAll();
    return res;
  };

  const rescheduleAppointment: HospitalContextValue['rescheduleAppointment'] = async (input) => {
    const res = await callTool<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>(
      'reschedule_appointment',
      input
    );
    await refreshAll();
    return res;
  };

  const cancelAppointment: HospitalContextValue['cancelAppointment'] = async (input) => {
    const res = await callTool<{ appointment: FirestoreAppointment; idempotentReplay: boolean }>(
      'cancel_appointment',
      input
    );
    await refreshAll();
    return res;
  };

  const checkInPatient: HospitalContextValue['checkInPatient'] = async (input) => {
    const res = await callTool<{
      checkinId: string;
      queueToken: string;
      estimatedWaitMinutes: number;
      wing: string;
    }>('check_in_patient', input);
    await refreshAll();
    return res;
  };

  const updateAppointmentStatus: HospitalContextValue['updateAppointmentStatus'] = async (
    appointmentId,
    status
  ) => {
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/hospital/appointments/${encodeURIComponent(appointmentId)}/status`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      }
    );
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Status update failed');
    await refreshAll();
  };

  const updateQueueStatus: HospitalContextValue['updateQueueStatus'] = async (queueId, input) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/hospital/queues/${encodeURIComponent(queueId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Queue update failed');
    await refreshAll();
  };

  const settleBilling: HospitalContextValue['settleBilling'] = async (billingId) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/hospital/billing/${encodeURIComponent(billingId)}/settle`, {
      method: 'POST',
      headers,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Billing update failed');
    await refreshAll();
  };

  const markNotificationRead: HospitalContextValue['markNotificationRead'] = async (
    notificationId
  ) => {
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/hospital/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'POST', headers }
    );
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error || 'Failed to mark notification read');
    }
    await refreshAll();
  };

  const createFollowup: HospitalContextValue['createFollowup'] = async (input) => {
    const res = await callTool<{ followup: PostVisitFollowupRecord }>('create_followup', input);
    await refreshAll();
    return res.followup;
  };

  const completeJourney: HospitalContextValue['completeJourney'] = async (patientId) => {
    await callTool('complete_journey', { patientId });
    await refreshAll();
  };

  const createHandoff: HospitalContextValue['createHandoff'] = async (input) => {
    const res = await callTool<{ handoff: FirestoreHumanHandoff }>('create_handoff', input);
    await refreshAll();
    return res.handoff;
  };

  const performHandoffAction: HospitalContextValue['performHandoffAction'] = async (
    handoffId,
    input
  ) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/handoffs/${encodeURIComponent(handoffId)}/action`, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Handoff lifecycle update failed');
    await refreshAll();
    return json.handoff as FirestoreHumanHandoff;
  };

  const sendHandoffStaffReply: HospitalContextValue['sendHandoffStaffReply'] = async (
    handoffId,
    input
  ) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/handoffs/${encodeURIComponent(handoffId)}/message`, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Unable to send staff takeover message');
    await refreshAll();
    return json as { eventId: string };
  };

  const acknowledgeHandoff: HospitalContextValue['acknowledgeHandoff'] = async (
    handoffId,
    status
  ) => {
    await performHandoffAction(handoffId, {
      action: status === 'resolved' ? 'resolve' : 'acknowledge',
    });
  };

  const saveKnowledgeArticle: HospitalContextValue['saveKnowledgeArticle'] = async (input) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/hospital/knowledge', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Knowledge save failed');
    await refreshAll();
    const nowIso = new Date().toISOString();
    return {
      ...json.article,
      approvedContent: json.article.approvedContent || input.approvedContent || input.details,
      source: json.article.source || input.source || 'AURA Demo Hospital Operations Manual',
      version: json.article.version || input.version || 1,
      approvalStatus: json.article.approvalStatus || input.approvalStatus || 'approved',
      keywords: input.keywords,
      lastUpdatedAt: json.article.lastUpdatedAt || nowIso,
      updatedAt: nowIso,
    };
  };

  return (
    <HospitalContext.Provider
      value={{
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
        integrations,
        healthSnapshot,
        isServerStaff,
        loading,
        error,
        activePatientId,
        setActivePatientId,
        firestoreSyncedCount,
        getAuthHeaders,
        refreshAll,
        seedDemoHospital,
        verifyPatient,
        registerPatient,
        saveIntake,
        resumeJourney,
        updateJourneyConsent,
        prepareConfirmation,
        bookAppointment,
        rescheduleAppointment,
        cancelAppointment,
        checkInPatient,
        updateAppointmentStatus,
        updateQueueStatus,
        settleBilling,
        markNotificationRead,
        createFollowup,
        completeJourney,
        createHandoff,
        acknowledgeHandoff,
        performHandoffAction,
        sendHandoffStaffReply,
        saveKnowledgeArticle,
      }}
    >
      {children}
    </HospitalContext.Provider>
  );
}

export function useHospital() {
  const ctx = useContext(HospitalContext);
  if (!ctx) throw new Error('useHospital must be used inside HospitalProvider');
  return ctx;
}
