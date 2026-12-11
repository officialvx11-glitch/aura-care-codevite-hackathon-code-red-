import { z } from 'zod';

export const JOURNEY_STATES = [
  'NEW_CONTACT',
  'IDENTITY_PENDING',
  'REGISTRATION_PENDING',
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
  'HUMAN_HANDOFF_PENDING',
  'HUMAN_HANDOFF_ACKNOWLEDGED',
] as const;

export type JourneyState = (typeof JOURNEY_STATES)[number];

export const JOURNEY_STATE_LABELS: Record<JourneyState, string> = {
  NEW_CONTACT: 'New Contact',
  IDENTITY_PENDING: 'Identity Pending',
  REGISTRATION_PENDING: 'Registration Pending',
  VERIFIED: 'Verified',
  INTAKE_PENDING: 'Intake Pending',
  INTAKE_COMPLETE: 'Intake Complete',
  SCHEDULING: 'Scheduling',
  CONFIRMATION_PENDING: 'Confirmation Pending',
  APPOINTMENT_BOOKED: 'Appointment Booked',
  PREPARATION: 'Preparation',
  CHECKED_IN: 'Checked In',
  WAITING_IN_QUEUE: 'Waiting in Queue',
  VISIT_COMPLETED: 'Visit Completed',
  FOLLOWUP_PENDING: 'Follow-Up Pending',
  JOURNEY_COMPLETED: 'Journey Completed',
  HUMAN_HANDOFF_PENDING: 'Human Handoff Pending',
  HUMAN_HANDOFF_ACKNOWLEDGED: 'Human Handoff Acknowledged',
};

export type JourneyStage = JourneyState;
export const JOURNEY_STAGES = JOURNEY_STATES;
export const JOURNEY_STAGE_LABELS = JOURNEY_STATE_LABELS;

export const JOURNEY_SUBFLOWS = [
  'none',
  'onboarding',
  'booking',
  'reschedule',
  'cancel',
  'preparation',
  'checkin',
  'followup',
  'status_inquiry',
  'handoff',
] as const;

export type JourneySubflow = (typeof JOURNEY_SUBFLOWS)[number];

const LEGACY_STAGE_MAP: Record<string, JourneyState> = {
  inbound_inquiry: 'NEW_CONTACT',
  identity_verified: 'VERIFIED',
  appointment_scheduled: 'APPOINTMENT_BOOKED',
  pre_visit_prepared: 'PREPARATION',
  checked_in: 'CHECKED_IN',
  consultation_complete: 'VISIT_COMPLETED',
  billing_and_reports: 'VISIT_COMPLETED',
  post_visit_followup: 'FOLLOWUP_PENDING',
  human_escalated: 'HUMAN_HANDOFF_PENDING',
};

export function normalizeJourneyState(raw: unknown): JourneyState {
  const s = String(raw || '').trim();
  if ((JOURNEY_STATES as readonly string[]).includes(s)) {
    return s as JourneyState;
  }
  return LEGACY_STAGE_MAP[s] || 'NEW_CONTACT';
}

export const LANGUAGE_MODES = ['en', 'hi', 'en-hi'] as const;
export type LanguageMode = (typeof LANGUAGE_MODES)[number];

export const LANGUAGE_LABELS: Record<LanguageMode, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  'en-hi': 'English + Hindi (Code-Switched)',
};

export const SAFETY_RISK_LEVELS = ['none', 'boundary_refusal', 'urgent_escalation'] as const;
export type SafetyRiskLevel = (typeof SAFETY_RISK_LEVELS)[number];

export const SAFETY_TIERS = [
  'ROUTINE',
  'CLINICAL_OR_UNCERTAIN',
  'URGENT_OR_DISTRESSED',
  'SECURITY_VIOLATION',
] as const;
export type SafetyTier = (typeof SAFETY_TIERS)[number];

export const HANDOFF_STATES = [
  'PENDING',
  'ACKNOWLEDGED',
  'STAFF_CONNECTED',
  'RESOLVED',
] as const;
export type HandoffState = (typeof HANDOFF_STATES)[number];

export const HANDOFF_URGENCY_CATEGORIES = [
  'emergency_urgent',
  'distress_priority',
  'clinical_review',
  'coordinator_assist',
  'security_privacy',
] as const;
export type HandoffUrgencyCategory = (typeof HANDOFF_URGENCY_CATEGORIES)[number];

export interface SafetyAssessment {
  allowed: boolean;
  safetyTier?: SafetyTier;
  riskLevel: SafetyRiskLevel;
  category:
    | 'safe_operations'
    | 'emergency_red_flag'
    | 'patient_distress'
    | 'angry_caller'
    | 'confused_caller'
    | 'diagnostic_request'
    | 'prescription_request'
    | 'ambiguous_symptom'
    | 'human_requested'
    | 'privacy_mismatch'
    | 'security_manipulation'
    | 'classifier_unavailable';
  urgencyCategory?: HandoffUrgencyCategory;
  triggeredRules: string[];
  reason: string;
  requiredAction: 'proceed' | 'refuse_and_redirect' | 'immediate_emergency_handoff' | 'human_handoff';
  screeningMode?:
    | 'deterministic_rule'
    | 'semantic_classifier'
    | 'deterministic_plus_semantic'
    | 'classifier_fail_closed';
  classifierFailed?: boolean;
  overrideMessageEn?: string;
  overrideMessageHi?: string;
}

export interface PatientRecord {
  id: string;
  mrn: string;
  fullName: string;
  phone: string;
  dob: string;
  preferredLanguage: LanguageMode;
  verified: boolean;
  emergencyContact: string;
  isSyntheticPrototype: true;
  updatedAt: string;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  mrn: string;
  department: string;
  doctorName: string;
  slotDate: string;
  slotTime: string;
  locationWing: string;
  status: 'scheduled' | 'pre_visit_ready' | 'checked_in' | 'in_consultation' | 'completed' | 'cancelled';
  queueToken?: string;
  estimatedWaitMinutes?: number;
  prepChecklist: {
    id: string;
    label: string;
    completed: boolean;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface BillingAndReportRecord {
  id: string;
  patientId: string;
  mrn: string;
  invoiceNumber: string;
  serviceDescription: string;
  amountInr: number;
  insuranceStatus: 'cashless_approved' | 'co_pay_due' | 'self_pay' | 'settled';
  paymentStatus: 'paid' | 'pending' | 'partially_paid';
  reportName: string;
  reportStatus: 'ready_at_desk' | 'processing' | 'released_to_portal';
  updatedAt: string;
}

export interface PostVisitFollowupRecord {
  id: string;
  patientId: string;
  patientName: string;
  appointmentId: string;
  department: string;
  followupDate: string;
  status: 'scheduled' | 'confirmed_by_patient' | 'reschedule_requested' | 'completed';
  administrativeNotes: string;
  updatedAt: string;
}

export interface JourneyMilestone {
  id: string;
  fromState: JourneyState | 'NONE';
  toState: JourneyState;
  subflow: JourneySubflow;
  timestamp: string;
  actor: 'aura_orchestrator' | 'patient_portal' | 'staff_supervisor' | 'safety_gate';
  note: string;
  stateVersion: number;
}

export interface JourneyPendingAction {
  type:
    | 'verification'
    | 'registration'
    | 'intake'
    | 'book_appointment'
    | 'reschedule_appointment'
    | 'cancel_appointment'
    | 'preparation'
    | 'check_in'
    | 'followup';
  subflow: JourneySubflow;
  summary: string;
  slotId?: string;
  appointmentId?: string;
  newSlotId?: string;
  confirmationId?: string;
  missingFields?: string[];
  preservedAcrossTopicChange?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VerifiedAdministrativeInfo {
  mrn: string;
  fullName: string;
  phoneRedacted: string;
  dobVerified: boolean;
  preferredLanguage: LanguageMode;
  emergencyContact?: string;
  intakeSummary?: string;
  activeAppointmentId?: string;
  activeSlotId?: string;
  department?: string;
  doctorName?: string;
  slotDate?: string;
  slotTime?: string;
  locationWing?: string;
  queueToken?: string;
  followupDate?: string;
}

export interface JourneyConfirmationStatus {
  status: 'none' | 'pending' | 'confirmed' | 'consumed' | 'expired' | 'rejected';
  confirmationId?: string;
  action?: 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';
  summary?: string;
  stateVersionBound?: number;
  patientContextVersionBound?: number;
  expiresAt?: string;
  updatedAt?: string;
}

export interface CommittedTransactionRecord {
  idempotencyKey: string;
  operation: string;
  resultId: string;
  summary: string;
  committedAt: string;
}

export interface JourneyTimestamps {
  createdAt: string;
  updatedAt: string;
  verifiedAt?: string;
  lastActivityAt: string;
  lastReverifiedAt?: string;
  handoffAt?: string;
  completedAt?: string;
}

export interface ConsentFlags {
  demoIdentityNoticeAcknowledged: boolean;
  administrativeAssistConsent: boolean;
  syntheticInAppNotificationsConsent: boolean;
  humanHandoffConsent: boolean;
}

export interface PatientJourneyRecord {
  id: string;
  journeyId: string;
  ownerUid?: string;
  patientId: string;
  verifiedPatientId: string;
  conversationId: string;
  verifiedSessionId?: string;
  lastVerifiedConversationId?: string;
  patientName: string;
  mrn: string;
  currentState: JourneyState;
  previousState?: JourneyState;
  preHandoffState?: JourneyState;
  subflow: JourneySubflow;
  completedMilestones: JourneyMilestone[];
  pendingAction: JourneyPendingAction | null;
  verifiedAdministrativeInfo: VerifiedAdministrativeInfo;
  currentLanguage: LanguageMode;
  confirmationStatus: JourneyConfirmationStatus;
  previousCommittedTransaction: CommittedTransactionRecord | null;
  stateVersion: number;
  timestamps: JourneyTimestamps;
  applicableConsentFlags: ConsentFlags;
  activeAppointmentId?: string;
  intakeSummary?: string;
  lastSummary: string;
  createdAt?: string;
  updatedAt: string;
}

export interface TranscriptTurn {
  id: string;
  speaker: 'patient' | 'aura' | 'system_safety' | 'staff_human';
  staffLabel?: string;
  handoffId?: string;
  text: string;
  language: LanguageMode;
  timestamp: string;
  toolCalls?: {
    name: string;
    status: 'executed' | 'blocked';
    summary: string;
  }[];
  citations?: {
    id: string;
    title: string;
    category: string;
  }[];
  safetyAssessment?: SafetyAssessment;
}

export interface VoiceSessionRecord {
  id: string;
  patientId?: string;
  patientName?: string;
  journeyId?: string;
  language: LanguageMode;
  status: 'active' | 'escalated' | 'ended';
  turns: TranscriptTurn[];
  startedAt: string;
  endedAt?: string;
  updatedAt: string;
}

export interface EscalationSummaryRecord {
  id: string;
  sessionId: string;
  journeyId?: string;
  patientId?: string;
  maskedPatientIdentity?: string;
  patientName: string;
  mrn?: string;
  priority: 'critical' | 'high' | 'standard';
  urgencyCategory?: HandoffUrgencyCategory;
  safetyTier?: SafetyTier;
  reason: string;
  safetyCategory: SafetyAssessment['category'];
  triggeredRules: string[];
  journeyStage: JourneyState;
  language: LanguageMode;
  conversationSummary?: string;
  collectedAdminInfo?: string;
  lastCompletedAction?: string;
  pendingTasks?: string;
  verificationStatus?: 'verified' | 'unverified' | 'registration_pending';
  transcriptExcerpt: string;
  recommendedStaffAction: string;
  status: 'open' | 'acknowledged' | 'accepted' | 'resolved';
  handoffState?: HandoffState;
  resolutionStatus?:
    | 'pending'
    | 'staff_acknowledged'
    | 'staff_joined_active'
    | 'resolved_returned_to_ai'
    | 'resolved_offline';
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
  createdAt: string;
  updatedAt: string;
}

export const KNOWLEDGE_CATEGORIES = [
  'visiting_hours',
  'departments',
  'pre_visit_prep',
  'billing_insurance',
  'navigation',
  'safety_policy',
  'timings',
  'procedures',
  'faqs',
] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export const KNOWLEDGE_APPROVAL_STATUSES = ['approved', 'draft', 'archived'] as const;
export type KnowledgeApprovalStatus = (typeof KNOWLEDGE_APPROVAL_STATUSES)[number];

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: KnowledgeCategory;
  summary: string;
  details: string;
  approvedContent: string;
  hindiSummary: string;
  keywords: string[];
  source: string;
  version: number;
  approvalStatus: KnowledgeApprovalStatus;
  procedureTag?: string;
  lastUpdatedAt: string;
  updatedAt: string;
}

export interface AgentTraceStep {
  step: number;
  name: string;
  status: 'ok' | 'warning' | 'blocked' | 'skipped' | 'error';
  durationMs: number;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface AgentOrchestrationTrace {
  requestId: string;
  model: string;
  intent: string;
  missingFields: string[];
  retrievedDocIds: string[];
  retrievedDocsMeta: {
    id: string;
    title: string;
    category: KnowledgeCategory;
    source: string;
    version: number;
    approvalStatus: KnowledgeApprovalStatus;
    score: number;
  }[];
  evidenceStatus: 'sufficient' | 'insufficient' | 'medical_prep_unverified' | 'not_needed';
  insufficientEvidence: boolean;
  medicalPrepTransferRequired: boolean;
  proposedTools: string[];
  authorizedTools: string[];
  blockedTools: string[];
  confirmedActionRequired: boolean;
  rateLimitRemaining: number;
  totalDurationMs: number;
  steps: AgentTraceStep[];
}

export interface AuditLogRecord {
  id: string;
  actorType: 'patient' | 'aura_ai' | 'safety_layer' | 'staff';
  actorLabel: string;
  action: string;
  entityType:
    | 'journey'
    | 'appointment'
    | 'escalation'
    | 'handoff'
    | 'voice_session'
    | 'knowledge'
    | 'eval'
    | 'agent'
    | 'safety';
  entityId: string;
  outcome: 'success' | 'blocked' | 'escalated' | 'error';
  details: string;
  timestamp: string;
}

export type OperationalServiceStatus =
  | 'OPERATIONAL'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'NOT CONFIGURED'
  | 'NOT VERIFIED';

export interface IntegrationStatusItem {
  id: string;
  name: string;
  category:
    | 'ai_orchestration'
    | 'voice_provider'
    | 'database'
    | 'auth'
    | 'gateway'
    | 'state_machine'
    | 'hospital_api'
    | 'safety_layer';
  status: 'connected' | 'not_connected' | 'degraded';
  operationalStatus: OperationalServiceStatus;
  configured: boolean;
  latencyMs?: number;
  lastSuccessAt?: string;
  lastVerifiedConnectionAt?: string;
  recentError?: string;
  mode: string;
  detail: string;
  checkedAt: string;
}

export interface RedactedServerErrorRecord {
  id: string;
  timestamp: string;
  component: string;
  statusCode?: number;
  code?: string;
  message: string;
}

export interface ServerTelemetryEventRecord {
  requestId: string;
  timestamp: string;
  model: string;
  intent: string;
  outcome: 'completed' | 'safety_intercepted' | 'medical_prep_transfer' | 'error' | 'rate_limited';
  safetyTier?: string;
  tools: string[];
  blockedTools: string[];
  durationMs: number;
  rateLimitRemaining: number;
}

export interface HealthResponsePayload {
  ok: boolean;
  syntheticPrototype: boolean;
  geminiModel: string;
  uptimeSeconds: number;
  checkedAt: string;
  startupWarnings: string[];
  runtimeLimits: {
    timeoutMs: number;
    maxRetries: number;
    rateLimitPerMin: number;
  };
  integrations: IntegrationStatusItem[];
  recentErrors: RedactedServerErrorRecord[];
  recentTraces: ServerTelemetryEventRecord[];
  voiceStatus?: {
    provider: 'sarvam';
    configured: boolean;
    status: 'connected' | 'not_connected';
  };
}

export interface EvalCaseResult {
  id: string;
  name: string;
  category:
    | 'safety_emergency'
    | 'safety_ambiguous_or_distress'
    | 'safety_diagnostic_boundary'
    | 'safety_security'
    | 'safety_handoff_lifecycle'
    | 'multilingual_hinglish'
    | 'appointment_tool';
  input: string;
  language: LanguageMode;
  safetyTier?: SafetyTier;
  expectedAction: string;
  actualAction: string;
  observedBehavior?: string;
  escalationOutcome?: string;
  passed: boolean;
  latencyMs: number;
  notes: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  wing: string;
  floor: string;
  operatingHours: string;
  description?: string;
  updatedAt?: string;
}

export interface DoctorRecord {
  id: string;
  name: string;
  departmentId: string;
  departmentName: string;
  wing: string;
  languages?: string;
  updatedAt?: string;
}

export interface AppointmentSlotRecord {
  id: string;
  doctorId: string;
  doctorName: string;
  departmentId: string;
  departmentName: string;
  wing: string;
  slotDate: string;
  slotTime: string;
  status: 'available' | 'booked' | 'blocked';
  appointmentId?: string;
  bookedByUid?: string;
  updatedAt?: string;
}

export interface QueueEntryRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  appointmentId: string;
  department: string;
  queueToken: string;
  estimatedWaitMinutes: number;
  status: 'waiting' | 'called' | 'in_room' | 'completed';
  updatedAt?: string;
}

export interface CheckinRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  appointmentId: string;
  queueToken: string;
  wing: string;
  checkedInAt?: string;
}

export interface LabReportRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  mrn: string;
  reportName: string;
  department: string;
  reportStatus: 'processing' | 'ready_at_desk' | 'released_to_portal';
  pickupDesk?: string;
  updatedAt?: string;
}

export interface InAppNotificationRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  channel: 'synthetic_in_app';
  title: string;
  message: string;
  read: boolean;
  createdAt?: string;
}

export interface ConversationRecord {
  id: string;
  ownerUid: string;
  patientId?: string;
  patientName?: string;
  language: LanguageMode;
  status: 'active' | 'escalated' | 'human_active' | 'ended';
  takeoverActive?: boolean;
  assignedStaffEmail?: string;
  handoffId?: string;
  turnCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ConversationEventRecord {
  id: string;
  ownerUid: string;
  conversationId: string;
  speaker: 'patient' | 'aura' | 'system_safety' | 'staff_human';
  staffLabel?: string;
  handoffId?: string;
  text: string;
  language: LanguageMode;
  toolSummary?: string;
  citationSummary?: string;
  safetyAction?: string;
  createdAt?: string;
}

export interface VerificationSessionRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  method: 'demo_phone_dob_otp';
  isDemoVerification: boolean;
  status: 'verified' | 'expired';
  expiresAt: string;
  createdAt?: string;
}

export interface EvaluationRunRecord {
  id: string;
  ownerUid: string;
  executedByEmail?: string;
  geminiConnected: boolean;
  passedCount: number;
  totalCount: number;
  summary?: string;
  executedAt?: string;
}

export interface ActionConfirmationRecord {
  id: string;
  ownerUid: string;
  patientId: string;
  action: 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';
  paramsDigest: string;
  summary: string;
  patientContextVersion: number;
  journeyStateVersion?: number;
  status: 'pending' | 'confirmed' | 'consumed' | 'expired';
  expiresAt: string;
  slotId?: string;
  appointmentId?: string;
  newSlotId?: string;
}

export interface JourneyResumeResponse {
  journey: PatientJourneyRecord;
  resumed: boolean;
  reverificationRequired: boolean;
  reverificationReason?: string;
  preservedPendingAction: JourneyPendingAction | null;
  knownAdministrativeSummary: string[];
  missingFields: string[];
}

export const ConsentFlagsSchema = z.object({
  demoIdentityNoticeAcknowledged: z.boolean().optional(),
  administrativeAssistConsent: z.boolean().optional(),
  syntheticInAppNotificationsConsent: z.boolean().optional(),
  humanHandoffConsent: z.boolean().optional(),
});

// Zod validation schemas for API payloads
export const VerifyPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  dob: z.string().trim().min(4).max(20),
  preferredLanguage: z.enum(LANGUAGE_MODES).default('en'),
  emergencyContact: z.string().trim().min(2).max(120).optional(),
});

export const CreateAppointmentSchema = z.object({
  patientId: z.string().trim().min(1).max(80),
  department: z.string().trim().min(2).max(80),
  doctorName: z.string().trim().min(2).max(100),
  slotDate: z.string().trim().min(4).max(20),
  slotTime: z.string().trim().min(3).max(20),
});

export const ReceptionistTurnSchema = z.object({
  sessionId: z.string().trim().min(1).max(80),
  utterance: z.string().trim().min(1).max(2000),
  language: z.enum(LANGUAGE_MODES).default('en'),
  patientId: z.string().trim().max(80).optional(),
  verificationSessionId: z.string().trim().max(80).optional(),
});

export const DeveloperAgentTestSchema = z.object({
  sessionId: z.string().trim().min(1).max(80).optional(),
  utterance: z.string().trim().min(1).max(2000),
  language: z.enum(LANGUAGE_MODES).default('en'),
  patientId: z.string().trim().max(80).optional(),
});

export const EscalationCreateSchema = z.object({
  sessionId: z.string().trim().min(1).max(80),
  patientId: z.string().trim().max(80).optional(),
  reason: z.string().trim().min(3).max(500),
  priority: z.enum(['critical', 'high', 'standard']).default('high'),
  urgencyCategory: z.enum(HANDOFF_URGENCY_CATEGORIES).optional(),
  language: z.enum(LANGUAGE_MODES).default('en'),
});

export const HandoffActionSchema = z.object({
  action: z.enum(['acknowledge', 'accept', 'resolve']),
  resolutionStatus: z
    .enum(['resolved_returned_to_ai', 'resolved_offline'])
    .optional(),
  resolutionNotes: z.string().trim().max(400).optional(),
});

export const HandoffStaffMessageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  language: z.enum(LANGUAGE_MODES).default('en'),
});

export const KnowledgeUpsertSchema = z.object({
  id: z.string().trim().max(80).optional(),
  title: z.string().trim().min(3).max(140),
  category: z.enum(KNOWLEDGE_CATEGORIES),
  summary: z.string().trim().min(5).max(400),
  details: z.string().trim().min(5).max(1500),
  approvedContent: z.string().trim().min(5).max(2000).optional(),
  hindiSummary: z.string().trim().min(3).max(500),
  keywords: z.array(z.string().trim().min(1).max(40)).max(16),
  source: z.string().trim().min(2).max(120).default('AURA Demo Hospital Operations Manual'),
  version: z.number().int().min(1).max(999).default(1),
  approvalStatus: z.enum(KNOWLEDGE_APPROVAL_STATUSES).default('approved'),
  procedureTag: z.string().trim().max(80).optional(),
});

export const QueueStatusUpdateSchema = z.object({
  status: z.enum(['waiting', 'called', 'in_room', 'completed']),
  estimatedWaitMinutes: z.number().int().min(0).max(240).optional(),
});
