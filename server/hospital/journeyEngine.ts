import crypto from 'node:crypto';
import {
  JOURNEY_STATES,
  JOURNEY_STATE_LABELS,
  normalizeJourneyState,
  type CommittedTransactionRecord,
  type ConsentFlags,
  type JourneyConfirmationStatus,
  type JourneyMilestone,
  type JourneyPendingAction,
  type JourneyResumeResponse,
  type JourneyState,
  type JourneySubflow,
  type LanguageMode,
  type PatientJourneyRecord,
  type VerifiedAdministrativeInfo,
} from '../../shared/types.ts';

export class InvalidJourneyTransitionError extends Error {
  fromState: JourneyState;
  toState: JourneyState;
  constructor(fromState: JourneyState, toState: JourneyState, reason?: string) {
    super(
      reason ||
        `Invalid patient journey state transition from ${fromState} to ${toState}.`
    );
    this.name = 'InvalidJourneyTransitionError';
    this.fromState = fromState;
    this.toState = toState;
  }
}

/**
 * Explicit server-side transition matrix covering all 17 states and non-linear subflows
 * (cancellation, rescheduling, status inquiries, session reverification, and universal human handoff).
 */
export const VALID_TRANSITIONS: Record<JourneyState, readonly JourneyState[]> = {
  NEW_CONTACT: [
    'IDENTITY_PENDING',
    'REGISTRATION_PENDING',
    'VERIFIED',
    'HUMAN_HANDOFF_PENDING',
  ],
  IDENTITY_PENDING: [
    'VERIFIED',
    'REGISTRATION_PENDING',
    'INTAKE_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  REGISTRATION_PENDING: [
    'VERIFIED',
    'IDENTITY_PENDING',
    'INTAKE_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  VERIFIED: [
    'IDENTITY_PENDING',
    'INTAKE_PENDING',
    'INTAKE_COMPLETE',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'APPOINTMENT_BOOKED',
    'PREPARATION',
    'CHECKED_IN',
    'WAITING_IN_QUEUE',
    'VISIT_COMPLETED',
    'FOLLOWUP_PENDING',
    'JOURNEY_COMPLETED',
    'HUMAN_HANDOFF_PENDING',
  ],
  INTAKE_PENDING: [
    'INTAKE_COMPLETE',
    'SCHEDULING',
    'VERIFIED',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  INTAKE_COMPLETE: [
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'PREPARATION',
    'CHECKED_IN',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  SCHEDULING: [
    'CONFIRMATION_PENDING',
    'APPOINTMENT_BOOKED',
    'VERIFIED',
    'INTAKE_COMPLETE',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  CONFIRMATION_PENDING: [
    'APPOINTMENT_BOOKED',
    'SCHEDULING',
    'VERIFIED',
    'INTAKE_COMPLETE',
    'PREPARATION',
    'CHECKED_IN',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  APPOINTMENT_BOOKED: [
    'PREPARATION',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'CHECKED_IN',
    'WAITING_IN_QUEUE',
    'VISIT_COMPLETED',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  PREPARATION: [
    'CHECKED_IN',
    'WAITING_IN_QUEUE',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'VISIT_COMPLETED',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  CHECKED_IN: [
    'WAITING_IN_QUEUE',
    'VISIT_COMPLETED',
    'CONFIRMATION_PENDING',
    'SCHEDULING',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  WAITING_IN_QUEUE: [
    'VISIT_COMPLETED',
    'CHECKED_IN',
    'SCHEDULING',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  VISIT_COMPLETED: [
    'FOLLOWUP_PENDING',
    'JOURNEY_COMPLETED',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  FOLLOWUP_PENDING: [
    'JOURNEY_COMPLETED',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  JOURNEY_COMPLETED: [
    'IDENTITY_PENDING',
    'SCHEDULING',
    'FOLLOWUP_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
  HUMAN_HANDOFF_PENDING: [
    'HUMAN_HANDOFF_ACKNOWLEDGED',
    'HUMAN_HANDOFF_PENDING',
  ],
  HUMAN_HANDOFF_ACKNOWLEDGED: [
    'VERIFIED',
    'INTAKE_PENDING',
    'INTAKE_COMPLETE',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'APPOINTMENT_BOOKED',
    'PREPARATION',
    'CHECKED_IN',
    'WAITING_IN_QUEUE',
    'VISIT_COMPLETED',
    'FOLLOWUP_PENDING',
    'JOURNEY_COMPLETED',
    'IDENTITY_PENDING',
    'HUMAN_HANDOFF_PENDING',
  ],
};

export function canTransition(
  fromState: JourneyState,
  toState: JourneyState,
  options?: { allowSameStateSubflow?: boolean }
): boolean {
  if (toState === 'HUMAN_HANDOFF_PENDING') {
    return true;
  }
  if (fromState === toState) {
    return Boolean(options?.allowSameStateSubflow);
  }
  return VALID_TRANSITIONS[fromState]?.includes(toState) ?? false;
}

export function assertValidTransition(
  fromState: JourneyState,
  toState: JourneyState,
  options?: { allowSameStateSubflow?: boolean; reason?: string }
): void {
  if (!canTransition(fromState, toState, options)) {
    throw new InvalidJourneyTransitionError(
      fromState,
      toState,
      options?.reason ||
        `Transition ${fromState} -> ${toState} is not permitted by the server state machine.`
    );
  }
}

export function redactPhoneValue(phone: string): string {
  const digits = phone.trim();
  if (!digits) return '***';
  return digits.length > 4 ? `***-${digits.slice(-4)}` : '***';
}

export function defaultConsentFlags(
  partial?: Partial<ConsentFlags>
): ConsentFlags {
  return {
    demoIdentityNoticeAcknowledged: partial?.demoIdentityNoticeAcknowledged ?? false,
    administrativeAssistConsent: partial?.administrativeAssistConsent ?? true,
    syntheticInAppNotificationsConsent: partial?.syntheticInAppNotificationsConsent ?? true,
    humanHandoffConsent: partial?.humanHandoffConsent ?? false,
  };
}

export function createInitialJourney(params: {
  journeyId?: string;
  ownerUid?: string;
  patientId: string;
  patientName: string;
  mrn: string;
  phone?: string;
  conversationId?: string;
  verifiedSessionId?: string;
  preferredLanguage?: LanguageMode;
  initialState?: JourneyState;
  subflow?: JourneySubflow;
  intakeSummary?: string;
  activeAppointmentId?: string;
  actor?: JourneyMilestone['actor'];
  note?: string;
  consentFlags?: Partial<ConsentFlags>;
  nowIso?: string;
}): PatientJourneyRecord {
  const now = params.nowIso || new Date().toISOString();
  const journeyId = params.journeyId || `jrn_${params.patientId}`;
  const state = params.initialState || 'NEW_CONTACT';
  const subflow = params.subflow || 'onboarding';
  const lang = params.preferredLanguage || 'en';

  const initialMilestone: JourneyMilestone = {
    id: `ms_${crypto.randomUUID().slice(0, 8)}`,
    fromState: 'NONE',
    toState: state,
    subflow,
    timestamp: now,
    actor: params.actor || 'aura_orchestrator',
    note: params.note || `Initialized journey at ${JOURNEY_STATE_LABELS[state]}.`,
    stateVersion: 1,
  };

  return {
    id: journeyId,
    journeyId,
    ownerUid: params.ownerUid || '',
    patientId: params.patientId,
    verifiedPatientId: params.patientId,
    conversationId: params.conversationId || '',
    verifiedSessionId: params.verifiedSessionId || '',
    lastVerifiedConversationId: params.conversationId || '',
    patientName: params.patientName,
    mrn: params.mrn,
    currentState: state,
    previousState: undefined,
    preHandoffState: undefined,
    subflow,
    completedMilestones: [initialMilestone],
    pendingAction: null,
    verifiedAdministrativeInfo: {
      mrn: params.mrn,
      fullName: params.patientName,
      phoneRedacted: redactPhoneValue(params.phone || ''),
      dobVerified: state !== 'NEW_CONTACT' && state !== 'IDENTITY_PENDING' && state !== 'REGISTRATION_PENDING',
      preferredLanguage: lang,
      intakeSummary: params.intakeSummary || '',
      activeAppointmentId: params.activeAppointmentId || '',
    },
    currentLanguage: lang,
    confirmationStatus: {
      status: 'none',
    },
    previousCommittedTransaction: null,
    stateVersion: 1,
    timestamps: {
      createdAt: now,
      updatedAt: now,
      verifiedAt:
        state !== 'NEW_CONTACT' && state !== 'IDENTITY_PENDING' && state !== 'REGISTRATION_PENDING'
          ? now
          : undefined,
      lastActivityAt: now,
    },
    applicableConsentFlags: defaultConsentFlags(params.consentFlags),
    activeAppointmentId: params.activeAppointmentId || '',
    intakeSummary: params.intakeSummary || '',
    lastSummary: params.note || `Initialized patient journey (${state}).`,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Normalizes any persisted Firestore journey document (including older 9-stage records)
 * into the full 17-state PatientJourneyRecord contract without losing history.
 */
export function normalizePersistedJourney(
  raw: Record<string, unknown>
): PatientJourneyRecord {
  const now = new Date().toISOString();
  const currentState = normalizeJourneyState(raw.currentState ?? raw.currentStage);
  const journeyId = String(raw.journeyId || raw.id || `jrn_${String(raw.patientId || 'unknown')}`);
  const patientId = String(raw.verifiedPatientId || raw.patientId || '');
  const patientName = String(raw.patientName || 'Patient');
  const mrn = String(raw.mrn || '');
  const lang = ((raw.currentLanguage || raw.preferredLanguage || 'en') as LanguageMode);

  const rawMilestones = Array.isArray(raw.completedMilestones)
    ? (raw.completedMilestones as JourneyMilestone[])
    : [];

  const completedMilestones: JourneyMilestone[] =
    rawMilestones.length > 0
      ? rawMilestones.map((m, idx) => ({
          id: String(m.id || `ms_${idx + 1}`),
          fromState: m.fromState === 'NONE' ? 'NONE' : normalizeJourneyState(m.fromState),
          toState: normalizeJourneyState(m.toState),
          subflow: (m.subflow as JourneySubflow) || 'none',
          timestamp: String(m.timestamp || raw.updatedAt || now),
          actor: m.actor || 'aura_orchestrator',
          note: String(m.note || ''),
          stateVersion: Number(m.stateVersion || idx + 1),
        }))
      : [
          {
            id: 'ms_migrated_1',
            fromState: 'NONE',
            toState: currentState,
            subflow: 'none',
            timestamp: String(raw.updatedAt || raw.createdAt || now),
            actor: 'aura_orchestrator',
            note: String(raw.lastSummary || `Journey active at ${currentState}`),
            stateVersion: Number(raw.stateVersion || 1),
          },
        ];

  const rawInfo = (raw.verifiedAdministrativeInfo || {}) as Partial<VerifiedAdministrativeInfo>;
  const verifiedAdministrativeInfo: VerifiedAdministrativeInfo = {
    mrn: String(rawInfo.mrn || mrn),
    fullName: String(rawInfo.fullName || patientName),
    phoneRedacted: String(rawInfo.phoneRedacted || '***'),
    dobVerified:
      typeof rawInfo.dobVerified === 'boolean'
        ? rawInfo.dobVerified
        : currentState !== 'NEW_CONTACT' && currentState !== 'IDENTITY_PENDING',
    preferredLanguage: (rawInfo.preferredLanguage as LanguageMode) || lang,
    emergencyContact: rawInfo.emergencyContact ? String(rawInfo.emergencyContact) : undefined,
    intakeSummary:
      rawInfo.intakeSummary !== undefined
        ? String(rawInfo.intakeSummary)
        : raw.intakeSummary
        ? String(raw.intakeSummary)
        : undefined,
    activeAppointmentId:
      rawInfo.activeAppointmentId !== undefined
        ? String(rawInfo.activeAppointmentId)
        : raw.activeAppointmentId
        ? String(raw.activeAppointmentId)
        : undefined,
    activeSlotId: rawInfo.activeSlotId ? String(rawInfo.activeSlotId) : undefined,
    department: rawInfo.department ? String(rawInfo.department) : undefined,
    doctorName: rawInfo.doctorName ? String(rawInfo.doctorName) : undefined,
    slotDate: rawInfo.slotDate ? String(rawInfo.slotDate) : undefined,
    slotTime: rawInfo.slotTime ? String(rawInfo.slotTime) : undefined,
    locationWing: rawInfo.locationWing ? String(rawInfo.locationWing) : undefined,
    queueToken: rawInfo.queueToken ? String(rawInfo.queueToken) : undefined,
    followupDate: rawInfo.followupDate ? String(rawInfo.followupDate) : undefined,
  };

  const rawTs = (raw.timestamps || {}) as Partial<PatientJourneyRecord['timestamps']>;
  const timestamps = {
    createdAt: String(rawTs.createdAt || raw.createdAt || now),
    updatedAt: String(rawTs.updatedAt || raw.updatedAt || now),
    verifiedAt: rawTs.verifiedAt ? String(rawTs.verifiedAt) : undefined,
    lastActivityAt: String(rawTs.lastActivityAt || raw.updatedAt || now),
    lastReverifiedAt: rawTs.lastReverifiedAt ? String(rawTs.lastReverifiedAt) : undefined,
    handoffAt: rawTs.handoffAt ? String(rawTs.handoffAt) : undefined,
    completedAt: rawTs.completedAt ? String(rawTs.completedAt) : undefined,
  };

  const rawConf = (raw.confirmationStatus || {}) as Partial<JourneyConfirmationStatus>;
  const confirmationStatus: JourneyConfirmationStatus = {
    status: rawConf.status || 'none',
    confirmationId: rawConf.confirmationId ? String(rawConf.confirmationId) : undefined,
    action: rawConf.action,
    summary: rawConf.summary ? String(rawConf.summary) : undefined,
    stateVersionBound:
      rawConf.stateVersionBound !== undefined ? Number(rawConf.stateVersionBound) : undefined,
    patientContextVersionBound:
      rawConf.patientContextVersionBound !== undefined
        ? Number(rawConf.patientContextVersionBound)
        : undefined,
    expiresAt: rawConf.expiresAt ? String(rawConf.expiresAt) : undefined,
    updatedAt: rawConf.updatedAt ? String(rawConf.updatedAt) : undefined,
  };

  const rawTx = raw.previousCommittedTransaction as CommittedTransactionRecord | null | undefined;
  const previousCommittedTransaction: CommittedTransactionRecord | null =
    rawTx && typeof rawTx === 'object' && rawTx.idempotencyKey
      ? {
          idempotencyKey: String(rawTx.idempotencyKey),
          operation: String(rawTx.operation),
          resultId: String(rawTx.resultId),
          summary: String(rawTx.summary),
          committedAt: String(rawTx.committedAt),
        }
      : null;

  const rawPending = raw.pendingAction as JourneyPendingAction | null | undefined;
  const pendingAction: JourneyPendingAction | null =
    rawPending && typeof rawPending === 'object' && rawPending.type
      ? rawPending
      : null;

  const rawConsent = (raw.applicableConsentFlags || {}) as Partial<ConsentFlags>;

  return {
    id: journeyId,
    journeyId,
    ownerUid: raw.ownerUid ? String(raw.ownerUid) : undefined,
    patientId,
    verifiedPatientId: patientId,
    conversationId: String(raw.conversationId || ''),
    verifiedSessionId: raw.verifiedSessionId ? String(raw.verifiedSessionId) : undefined,
    lastVerifiedConversationId: raw.lastVerifiedConversationId
      ? String(raw.lastVerifiedConversationId)
      : undefined,
    patientName,
    mrn,
    currentState,
    previousState: raw.previousState ? normalizeJourneyState(raw.previousState) : undefined,
    preHandoffState: raw.preHandoffState ? normalizeJourneyState(raw.preHandoffState) : undefined,
    subflow: (raw.subflow as JourneySubflow) || 'none',
    completedMilestones,
    pendingAction,
    verifiedAdministrativeInfo,
    currentLanguage: lang,
    confirmationStatus,
    previousCommittedTransaction,
    stateVersion: Number(raw.stateVersion || 1),
    timestamps,
    applicableConsentFlags: defaultConsentFlags(rawConsent),
    activeAppointmentId: raw.activeAppointmentId ? String(raw.activeAppointmentId) : undefined,
    intakeSummary: raw.intakeSummary ? String(raw.intakeSummary) : undefined,
    lastSummary: String(raw.lastSummary || ''),
    createdAt: raw.createdAt ? String(raw.createdAt) : timestamps.createdAt,
    updatedAt: String(raw.updatedAt || timestamps.updatedAt),
  };
}

export interface TransitionInput {
  toState: JourneyState;
  subflow?: JourneySubflow;
  actor: JourneyMilestone['actor'];
  note: string;
  conversationId?: string;
  verifiedSessionId?: string;
  language?: LanguageMode;
  pendingAction?: JourneyPendingAction | null;
  preservePendingAction?: boolean;
  verifiedInfoPatch?: Partial<VerifiedAdministrativeInfo>;
  confirmationStatus?: JourneyConfirmationStatus;
  committedTransaction?: CommittedTransactionRecord;
  consentPatch?: Partial<ConsentFlags>;
  allowSameStateSubflow?: boolean;
  nowIso?: string;
}

/**
 * Pure server-side state transition function.
 * - Validates transition legality
 * - Increments stateVersion monotonically
 * - Appends bounded completedMilestones (max 30 retained in doc)
 * - Optionally preserves pendingAction when answering side-topic questions
 * - Records preHandoffState whenever escalating from any state to HUMAN_HANDOFF_PENDING
 */
export function transitionJourney(
  journey: PatientJourneyRecord,
  input: TransitionInput
): PatientJourneyRecord {
  const fromState = journey.currentState;
  const toState = input.toState;

  assertValidTransition(fromState, toState, {
    allowSameStateSubflow: input.allowSameStateSubflow,
  });

  const now = input.nowIso || new Date().toISOString();
  const nextVersion = journey.stateVersion + 1;
  const nextSubflow = input.subflow ?? journey.subflow;

  const milestone: JourneyMilestone = {
    id: `ms_${nextVersion}_${crypto.randomUUID().slice(0, 6)}`,
    fromState,
    toState,
    subflow: nextSubflow,
    timestamp: now,
    actor: input.actor,
    note: input.note.slice(0, 280),
    stateVersion: nextVersion,
  };

  const nextMilestones = [...journey.completedMilestones, milestone].slice(-30);

  let nextPending: JourneyPendingAction | null = journey.pendingAction;
  if (input.pendingAction !== undefined && !input.preservePendingAction) {
    nextPending = input.pendingAction;
  } else if (input.preservePendingAction && journey.pendingAction) {
    nextPending = {
      ...journey.pendingAction,
      preservedAcrossTopicChange: true,
      updatedAt: now,
    };
  }

  const nextInfo: VerifiedAdministrativeInfo = {
    ...journey.verifiedAdministrativeInfo,
    ...(input.verifiedInfoPatch || {}),
  };
  if (input.language) {
    nextInfo.preferredLanguage = input.language;
  }

  const nextTimestamps = {
    ...journey.timestamps,
    updatedAt: now,
    lastActivityAt: now,
    verifiedAt:
      journey.timestamps.verifiedAt ||
      (toState === 'VERIFIED' ? now : undefined),
    lastReverifiedAt:
      toState === 'VERIFIED' && fromState === 'IDENTITY_PENDING'
        ? now
        : journey.timestamps.lastReverifiedAt,
    handoffAt: toState === 'HUMAN_HANDOFF_PENDING' ? now : journey.timestamps.handoffAt,
    completedAt: toState === 'JOURNEY_COMPLETED' ? now : journey.timestamps.completedAt,
  };

  const preHandoffState =
    toState === 'HUMAN_HANDOFF_PENDING'
      ? fromState === 'HUMAN_HANDOFF_PENDING'
        ? journey.preHandoffState || fromState
        : fromState
      : toState === 'HUMAN_HANDOFF_ACKNOWLEDGED'
      ? journey.preHandoffState
      : journey.preHandoffState;

  const nextConfirmationStatus: JourneyConfirmationStatus = input.confirmationStatus
    ? { ...input.confirmationStatus, updatedAt: now }
    : journey.confirmationStatus;

  const nextTx = input.committedTransaction
    ? input.committedTransaction
    : journey.previousCommittedTransaction;

  return {
    ...journey,
    conversationId: input.conversationId || journey.conversationId,
    verifiedSessionId: input.verifiedSessionId || journey.verifiedSessionId,
    lastVerifiedConversationId:
      toState === 'VERIFIED' && (input.conversationId || journey.conversationId)
        ? input.conversationId || journey.conversationId
        : journey.lastVerifiedConversationId,
    currentState: toState,
    previousState: fromState !== toState ? fromState : journey.previousState,
    preHandoffState,
    subflow: nextSubflow,
    completedMilestones: nextMilestones,
    pendingAction: nextPending,
    verifiedAdministrativeInfo: nextInfo,
    currentLanguage: input.language || journey.currentLanguage,
    confirmationStatus: nextConfirmationStatus,
    previousCommittedTransaction: nextTx,
    stateVersion: nextVersion,
    timestamps: nextTimestamps,
    applicableConsentFlags: {
      ...journey.applicableConsentFlags,
      ...(input.consentPatch || {}),
    },
    activeAppointmentId:
      nextInfo.activeAppointmentId ?? journey.activeAppointmentId,
    intakeSummary: nextInfo.intakeSummary ?? journey.intakeSummary,
    lastSummary: input.note.slice(0, 580),
    updatedAt: now,
  };
}

/**
 * Handles unrelated topic changes or status inquiries WITHOUT discarding the patient's pending task
 * or active confirmation.
 */
export function recordTopicChangeInquiry(
  journey: PatientJourneyRecord,
  params: {
    conversationId: string;
    topicSummary: string;
    actor?: JourneyMilestone['actor'];
    nowIso?: string;
  }
): PatientJourneyRecord {
  const now = params.nowIso || new Date().toISOString();
  return transitionJourney(journey, {
    toState: journey.currentState,
    subflow: 'status_inquiry',
    actor: params.actor || 'aura_orchestrator',
    note: journey.pendingAction
      ? `Handled inquiry (${params.topicSummary.slice(0, 80)}) while preserving pending task: ${journey.pendingAction.summary.slice(0, 80)}.`
      : `Handled inquiry: ${params.topicSummary.slice(0, 120)}.`,
    conversationId: params.conversationId,
    preservePendingAction: true,
    allowSameStateSubflow: true,
    nowIso: now,
  });
}

/**
 * Evaluates whether a resuming session requires fresh demo identity verification.
 * Rules:
 * - If conversationId changed since `lastVerifiedConversationId`, or no `verifiedSessionId` exists,
 *   or an active verification session is missing/expired -> require reverification while keeping
 *   all previously verified administrative info and milestones intact.
 */
export function evaluateSessionReverification(params: {
  journey: PatientJourneyRecord;
  sessionId: string;
  activeVerificationExpiresAt?: string;
  nowMs?: number;
}): {
  reverificationRequired: boolean;
  reason?: string;
} {
  const now = params.nowMs ?? Date.now();
  const { journey, sessionId, activeVerificationExpiresAt } = params;

  if (!journey.verifiedAdministrativeInfo.dobVerified || !journey.verifiedPatientId) {
    return {
      reverificationRequired: true,
      reason: 'Patient identity has not been verified yet.',
    };
  }

  if (
    journey.lastVerifiedConversationId &&
    sessionId &&
    journey.lastVerifiedConversationId !== sessionId
  ) {
    return {
      reverificationRequired: true,
      reason: `New conversation session (${sessionId}) started; demo identity reverification required without repeating saved details.`,
    };
  }

  if (activeVerificationExpiresAt) {
    const exp = new Date(activeVerificationExpiresAt).getTime();
    if (!Number.isFinite(exp) || exp <= now) {
      return {
        reverificationRequired: true,
        reason: 'Previous demo verification session expired; fresh verification required.',
      };
    }
    return { reverificationRequired: false };
  }

  if (!journey.verifiedSessionId) {
    return {
      reverificationRequired: true,
      reason: 'No active verification session bound to this journey.',
    };
  }

  return { reverificationRequired: false };
}

/**
 * Rejects confirmations that are expired, already consumed, or bound to an older stateVersion / contextVersion.
 */
export function validateConfirmationCurrency(params: {
  confirmation: {
    id: string;
    status: string;
    expiresAt: string;
    patientContextVersion: number;
    journeyStateVersion?: number;
  };
  currentPatientContextVersion: number;
  currentJourneyStateVersion: number;
  nowMs?: number;
}): { valid: boolean; reason?: string } {
  const now = params.nowMs ?? Date.now();
  const { confirmation } = params;

  if (confirmation.status !== 'pending' && confirmation.status !== 'confirmed') {
    return {
      valid: false,
      reason: `Confirmation ${confirmation.id} is no longer active (status: ${confirmation.status}).`,
    };
  }
  const expMs = new Date(confirmation.expiresAt).getTime();
  if (!Number.isFinite(expMs) || expMs <= now) {
    return {
      valid: false,
      reason: `Confirmation ${confirmation.id} has expired. Please request a fresh confirmation.`,
    };
  }
  if (Number(confirmation.patientContextVersion) !== Number(params.currentPatientContextVersion)) {
    return {
      valid: false,
      reason: `Outdated confirmation: patient context changed (bound v${confirmation.patientContextVersion}, current v${params.currentPatientContextVersion}).`,
    };
  }
  if (
    confirmation.journeyStateVersion !== undefined &&
    Number(confirmation.journeyStateVersion) !== Number(params.currentJourneyStateVersion)
  ) {
    return {
      valid: false,
      reason: `Outdated confirmation: journey state advanced (bound state v${confirmation.journeyStateVersion}, current v${params.currentJourneyStateVersion}).`,
    };
  }
  return { valid: true };
}

export function summarizeKnownAndMissingInfo(journey: PatientJourneyRecord): {
  known: string[];
  missing: string[];
} {
  const info = journey.verifiedAdministrativeInfo;
  const known: string[] = [];
  const missing: string[] = [];

  if (info.fullName) known.push(`Full Name: ${info.fullName}`);
  else missing.push('fullName');

  if (info.mrn) known.push(`Synthetic MRN: ${info.mrn}`);

  if (info.phoneRedacted && info.phoneRedacted !== '***') {
    known.push(`Phone: ${info.phoneRedacted}`);
  } else {
    missing.push('phone');
  }

  if (info.dobVerified) known.push('DOB: verified (do not re-ask)');
  else missing.push('dob');

  if (info.preferredLanguage) known.push(`Language: ${info.preferredLanguage}`);

  if (info.intakeSummary) {
    known.push(`Intake Notes: ${info.intakeSummary}`);
  } else if (
    journey.currentState === 'VERIFIED' ||
    journey.currentState === 'INTAKE_PENDING'
  ) {
    missing.push('intakeSummary');
  }

  if (info.activeAppointmentId) {
    known.push(
      `Active Appointment: ${info.department || ''} ${info.doctorName || ''} (${info.slotDate || ''} ${info.slotTime || ''})`.trim()
    );
  }

  return { known, missing };
}

export function buildJourneyResumeSnapshot(params: {
  journey: PatientJourneyRecord;
  sessionId: string;
  activeVerificationExpiresAt?: string;
}): JourneyResumeResponse {
  const rev = evaluateSessionReverification({
    journey: params.journey,
    sessionId: params.sessionId,
    activeVerificationExpiresAt: params.activeVerificationExpiresAt,
  });
  const { known, missing } = summarizeKnownAndMissingInfo(params.journey);

  return {
    journey: params.journey,
    resumed: true,
    reverificationRequired: rev.reverificationRequired,
    reverificationReason: rev.reason,
    preservedPendingAction: params.journey.pendingAction,
    knownAdministrativeSummary: known,
    missingFields: missing,
  };
}

/**
 * Converts a PatientJourneyRecord into the exact Firestore document payload validated by firestore.rules.
 * Top-level `createdAt` and `updatedAt` are omitted when handled via Firestore serverTimestampFields.
 */
export function toFirestoreJourneyDoc(
  journey: PatientJourneyRecord
): Record<string, unknown> {
  const cleanInfo: Record<string, unknown> = {
    mrn: journey.verifiedAdministrativeInfo.mrn.slice(0, 40),
    fullName: journey.verifiedAdministrativeInfo.fullName.slice(0, 120),
    phoneRedacted: journey.verifiedAdministrativeInfo.phoneRedacted.slice(0, 24),
    dobVerified: Boolean(journey.verifiedAdministrativeInfo.dobVerified),
    preferredLanguage: journey.verifiedAdministrativeInfo.preferredLanguage,
  };
  if (journey.verifiedAdministrativeInfo.emergencyContact) {
    cleanInfo.emergencyContact = journey.verifiedAdministrativeInfo.emergencyContact.slice(0, 140);
  }
  if (journey.verifiedAdministrativeInfo.intakeSummary) {
    cleanInfo.intakeSummary = journey.verifiedAdministrativeInfo.intakeSummary.slice(0, 600);
  }
  if (journey.verifiedAdministrativeInfo.activeAppointmentId) {
    cleanInfo.activeAppointmentId = journey.verifiedAdministrativeInfo.activeAppointmentId.slice(0, 128);
  }
  if (journey.verifiedAdministrativeInfo.activeSlotId) {
    cleanInfo.activeSlotId = journey.verifiedAdministrativeInfo.activeSlotId.slice(0, 128);
  }
  if (journey.verifiedAdministrativeInfo.department) {
    cleanInfo.department = journey.verifiedAdministrativeInfo.department.slice(0, 80);
  }
  if (journey.verifiedAdministrativeInfo.doctorName) {
    cleanInfo.doctorName = journey.verifiedAdministrativeInfo.doctorName.slice(0, 100);
  }
  if (journey.verifiedAdministrativeInfo.slotDate) {
    cleanInfo.slotDate = journey.verifiedAdministrativeInfo.slotDate.slice(0, 20);
  }
  if (journey.verifiedAdministrativeInfo.slotTime) {
    cleanInfo.slotTime = journey.verifiedAdministrativeInfo.slotTime.slice(0, 20);
  }
  if (journey.verifiedAdministrativeInfo.locationWing) {
    cleanInfo.locationWing = journey.verifiedAdministrativeInfo.locationWing.slice(0, 80);
  }
  if (journey.verifiedAdministrativeInfo.queueToken) {
    cleanInfo.queueToken = journey.verifiedAdministrativeInfo.queueToken.slice(0, 24);
  }
  if (journey.verifiedAdministrativeInfo.followupDate) {
    cleanInfo.followupDate = journey.verifiedAdministrativeInfo.followupDate.slice(0, 20);
  }

  const cleanTs: Record<string, unknown> = {
    createdAt: journey.timestamps.createdAt.slice(0, 40),
    updatedAt: journey.timestamps.updatedAt.slice(0, 40),
    lastActivityAt: journey.timestamps.lastActivityAt.slice(0, 40),
  };
  if (journey.timestamps.verifiedAt) cleanTs.verifiedAt = journey.timestamps.verifiedAt.slice(0, 40);
  if (journey.timestamps.lastReverifiedAt) {
    cleanTs.lastReverifiedAt = journey.timestamps.lastReverifiedAt.slice(0, 40);
  }
  if (journey.timestamps.handoffAt) cleanTs.handoffAt = journey.timestamps.handoffAt.slice(0, 40);
  if (journey.timestamps.completedAt) cleanTs.completedAt = journey.timestamps.completedAt.slice(0, 40);

  const cleanConf: Record<string, unknown> = {
    status: journey.confirmationStatus.status,
  };
  if (journey.confirmationStatus.confirmationId) {
    cleanConf.confirmationId = journey.confirmationStatus.confirmationId.slice(0, 128);
  }
  if (journey.confirmationStatus.action) {
    cleanConf.action = journey.confirmationStatus.action;
  }
  if (journey.confirmationStatus.summary) {
    cleanConf.summary = journey.confirmationStatus.summary.slice(0, 300);
  }
  if (journey.confirmationStatus.stateVersionBound !== undefined) {
    cleanConf.stateVersionBound = Math.max(1, Math.floor(journey.confirmationStatus.stateVersionBound));
  }
  if (journey.confirmationStatus.patientContextVersionBound !== undefined) {
    cleanConf.patientContextVersionBound = Math.max(
      1,
      Math.floor(journey.confirmationStatus.patientContextVersionBound)
    );
  }
  if (journey.confirmationStatus.expiresAt) {
    cleanConf.expiresAt = journey.confirmationStatus.expiresAt.slice(0, 40);
  }
  if (journey.confirmationStatus.updatedAt) {
    cleanConf.updatedAt = journey.confirmationStatus.updatedAt.slice(0, 40);
  }

  const doc: Record<string, unknown> = {
    id: journey.id,
    journeyId: journey.journeyId,
    ownerUid: journey.ownerUid || '',
    patientId: journey.patientId,
    verifiedPatientId: journey.verifiedPatientId,
    conversationId: (journey.conversationId || '').slice(0, 128),
    verifiedSessionId: (journey.verifiedSessionId || '').slice(0, 128),
    lastVerifiedConversationId: (journey.lastVerifiedConversationId || '').slice(0, 128),
    patientName: journey.patientName.slice(0, 120),
    mrn: journey.mrn.slice(0, 40),
    currentState: journey.currentState,
    currentStage: journey.currentState,
    previousState: journey.previousState || '',
    preHandoffState: journey.preHandoffState || '',
    subflow: journey.subflow,
    completedMilestones: journey.completedMilestones.slice(-30).map((m) => ({
      id: String(m.id).slice(0, 64),
      fromState: String(m.fromState).slice(0, 40),
      toState: String(m.toState).slice(0, 40),
      subflow: String(m.subflow).slice(0, 40),
      timestamp: String(m.timestamp).slice(0, 40),
      actor: String(m.actor).slice(0, 40),
      note: String(m.note).slice(0, 280),
      stateVersion: Number(m.stateVersion || 1),
    })),
    pendingAction: journey.pendingAction
      ? {
          type: journey.pendingAction.type,
          subflow: journey.pendingAction.subflow,
          summary: journey.pendingAction.summary.slice(0, 300),
          ...(journey.pendingAction.slotId ? { slotId: journey.pendingAction.slotId.slice(0, 128) } : {}),
          ...(journey.pendingAction.appointmentId
            ? { appointmentId: journey.pendingAction.appointmentId.slice(0, 128) }
            : {}),
          ...(journey.pendingAction.newSlotId
            ? { newSlotId: journey.pendingAction.newSlotId.slice(0, 128) }
            : {}),
          ...(journey.pendingAction.confirmationId
            ? { confirmationId: journey.pendingAction.confirmationId.slice(0, 128) }
            : {}),
          ...(journey.pendingAction.preservedAcrossTopicChange !== undefined
            ? { preservedAcrossTopicChange: Boolean(journey.pendingAction.preservedAcrossTopicChange) }
            : {}),
          createdAt: journey.pendingAction.createdAt.slice(0, 40),
          updatedAt: journey.pendingAction.updatedAt.slice(0, 40),
        }
      : null,
    verifiedAdministrativeInfo: cleanInfo,
    currentLanguage: journey.currentLanguage,
    preferredLanguage: journey.currentLanguage,
    confirmationStatus: cleanConf,
    previousCommittedTransaction: journey.previousCommittedTransaction
      ? {
          idempotencyKey: journey.previousCommittedTransaction.idempotencyKey.slice(0, 120),
          operation: journey.previousCommittedTransaction.operation.slice(0, 80),
          resultId: journey.previousCommittedTransaction.resultId.slice(0, 128),
          summary: journey.previousCommittedTransaction.summary.slice(0, 280),
          committedAt: journey.previousCommittedTransaction.committedAt.slice(0, 40),
        }
      : null,
    stateVersion: Math.max(1, Math.floor(journey.stateVersion)),
    timestamps: cleanTs,
    applicableConsentFlags: {
      demoIdentityNoticeAcknowledged: Boolean(
        journey.applicableConsentFlags.demoIdentityNoticeAcknowledged
      ),
      administrativeAssistConsent: Boolean(
        journey.applicableConsentFlags.administrativeAssistConsent
      ),
      syntheticInAppNotificationsConsent: Boolean(
        journey.applicableConsentFlags.syntheticInAppNotificationsConsent
      ),
      humanHandoffConsent: Boolean(journey.applicableConsentFlags.humanHandoffConsent),
    },
    activeAppointmentId: (journey.activeAppointmentId || '').slice(0, 128),
    intakeSummary: (journey.intakeSummary || '').slice(0, 600),
    lastSummary: (journey.lastSummary || '').slice(0, 600),
  };

  return doc;
}

export function isValidJourneyStateName(val: string): val is JourneyState {
  return (JOURNEY_STATES as readonly string[]).includes(val);
}
