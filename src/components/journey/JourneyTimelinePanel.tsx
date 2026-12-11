import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  GitBranch,
  History,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  JOURNEY_STATES,
  JOURNEY_STATE_LABELS,
  type ConsentFlags,
  type JourneyResumeResponse,
  type JourneyState,
  type PatientJourneyRecord,
} from '../../../shared/types';
import { copyTextSafely } from '../../lib/errorMessages';
import { StatusIndicator } from '../ui/StatusIndicator';

interface JourneyTimelinePanelProps {
  journey: PatientJourneyRecord;
  resumeSnapshot?: JourneyResumeResponse | null;
  mode?: 'patient' | 'staff';
  onToggleConsent?: (key: keyof ConsentFlags, nextValue: boolean) => Promise<void>;
  onJumpToVerify?: () => void;
  compact?: boolean;
}

const CONSENT_LABELS: { key: keyof ConsentFlags; label: string }[] = [
  { key: 'demoIdentityNoticeAcknowledged', label: 'Demo Identity Notice Acknowledged' },
  { key: 'administrativeAssistConsent', label: 'Administrative Reception Assistance' },
  {
    key: 'syntheticInAppNotificationsConsent',
    label: 'Synthetic In-App Notifications',
  },
  { key: 'humanHandoffConsent', label: 'Human Staff Escalation Handoff' },
];

const NINE_STAGE_TOUCHPOINTS: {
  label: string;
  states: JourneyState[];
}[] = [
  { label: '1. Registration', states: ['NEW_CONTACT', 'REGISTRATION_PENDING'] },
  { label: '2. Verification', states: ['IDENTITY_PENDING', 'VERIFIED'] },
  { label: '3. Intake', states: ['INTAKE_PENDING', 'INTAKE_COMPLETE'] },
  {
    label: '4. Booking',
    states: ['SCHEDULING', 'CONFIRMATION_PENDING', 'APPOINTMENT_BOOKED'],
  },
  { label: '5. Preparation', states: ['PREPARATION'] },
  { label: '6. Check-In', states: ['CHECKED_IN'] },
  { label: '7. Queue', states: ['WAITING_IN_QUEUE'] },
  { label: '8. Billing & Visit', states: ['VISIT_COMPLETED'] },
  { label: '9. Follow-Up', states: ['FOLLOWUP_PENDING', 'JOURNEY_COMPLETED'] },
];

export function JourneyTimelinePanel({
  journey,
  resumeSnapshot,
  mode = 'patient',
  onToggleConsent,
  onJumpToVerify,
  compact = false,
}: JourneyTimelinePanelProps) {
  const [updatingConsent, setUpdatingConsent] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isHandoffState =
    journey.currentState === 'HUMAN_HANDOFF_PENDING' ||
    journey.currentState === 'HUMAN_HANDOFF_ACKNOWLEDGED';

  const visitedStates = new Set(journey.completedMilestones.map((m) => m.toState));
  const pendingAction = resumeSnapshot?.preservedPendingAction ?? journey.pendingAction;
  const knownSummary = resumeSnapshot?.knownAdministrativeSummary;
  const missingFields = resumeSnapshot?.missingFields;

  const milestonesNewestFirst = [...journey.completedMilestones].reverse();

  const handleConsentClick = async (key: keyof ConsentFlags, current: boolean) => {
    if (!onToggleConsent) return;
    setUpdatingConsent(key);
    try {
      await onToggleConsent(key, !current);
    } finally {
      setUpdatingConsent(null);
    }
  };

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyTextSafely(value);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    }
  };

  return (
    <div className="border border-[#172C28]/12 bg-white">
      {/* Header Strip */}
      <div className="px-6 py-5 border-b border-[#172C28]/12 flex flex-wrap items-start justify-between gap-4 bg-[#F5F3ED]/45">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h2 className="font-display text-2xl text-[#172C28]">{journey.patientName}</h2>
            <span className="font-mono text-xs px-2 py-0.5 border border-[#172C28]/15 bg-white text-[#172C28] tabular-nums">
              v{journey.stateVersion}
            </span>
            {journey.subflow && journey.subflow !== 'none' ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 border border-[#174C43]/30 bg-[#DCE8DF]/60 text-[#174C43]">
                <GitBranch className="w-3 h-3" />
                subflow: {journey.subflow}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#4A5D59] tabular-nums">
            <span>{journey.mrn}</span>
            <span>·</span>
            <button
              type="button"
              onClick={() => void handleCopy('journeyId', journey.journeyId)}
              className="inline-flex items-center gap-1 hover:text-[#172C28] transition-colors"
              title="Copy Journey ID"
            >
              <span>{journey.journeyId}</span>
              {copiedId === 'journeyId' ? (
                <Check className="w-3 h-3 text-[#174C43]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
            <span>· Lang {journey.currentLanguage}</span>
            <span>· Updated {new Date(journey.timestamps?.updatedAt || journey.updatedAt).toLocaleString()}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <StatusIndicator
            tone={isHandoffState ? 'alert' : 'connected'}
            label={JOURNEY_STATE_LABELS[journey.currentState] ?? journey.currentState}
          />
          {journey.preHandoffState && isHandoffState ? (
            <span className="text-[11px] font-mono text-[#4A5D59]">
              Pre-handoff state: {JOURNEY_STATE_LABELS[journey.preHandoffState]}
            </span>
          ) : null}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Session Reverification Banner */}
        {resumeSnapshot?.reverificationRequired ? (
          <div className="border border-[#B63D3D]/35 bg-[#F9EBEB]/70 p-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-[#B63D3D] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-[#172C28]">
                  Session Reverification Required — Saved Context Preserved
                </p>
                <p className="text-[#4A5D59] mt-0.5">
                  {resumeSnapshot.reverificationReason ||
                    'A new conversation session was detected. Reverify demo identity without repeating previously stored administrative details.'}
                </p>
              </div>
            </div>
            {onJumpToVerify ? (
              <button
                type="button"
                onClick={onJumpToVerify}
                className="glass-btn-primary px-3.5 py-2 text-xs font-medium whitespace-nowrap"
              >
                Reverify Identity
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Preserved Pending Action Card */}
        {pendingAction ? (
          <div className="border border-[#174C43]/35 bg-[#DCE8DF]/40 p-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#174C43] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-[#172C28]">
                  Pending Task Active ({pendingAction.type.replace(/_/g, ' ')})
                  {pendingAction.preservedAcrossTopicChange
                    ? ' · Preserved Across Topic Change'
                    : ''}
                </p>
                <p className="text-[#174C43] mt-0.5">{pendingAction.summary}</p>
                {pendingAction.missingFields && pendingAction.missingFields.length > 0 ? (
                  <p className="text-[#4A5D59] font-mono text-[11px] mt-1">
                    Missing inputs: {pendingAction.missingFields.join(', ')}
                  </p>
                ) : null}
              </div>
            </div>
            <span className="font-mono text-[11px] text-[#4A5D59] uppercase">
              {pendingAction.subflow}
            </span>
          </div>
        ) : null}

        {/* 9-Stage Continuous Touchpoint Progress */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5D59]">
              9-Stage Outpatient Journey Progress
            </p>
            {isHandoffState ? (
              <span className="font-mono text-[11px] text-[#B63D3D]">
                Escalated / Human Review Active
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {NINE_STAGE_TOUCHPOINTS.map((stage) => {
              const stageActive =
                stage.states.includes(journey.currentState) ||
                (isHandoffState &&
                  journey.preHandoffState &&
                  stage.states.includes(journey.preHandoffState));
              const stageCompleted =
                !stageActive && stage.states.some((st) => visitedStates.has(st));
              const stageStateLabel = stageActive
                ? isHandoffState
                  ? 'escalated'
                  : 'active'
                : stageCompleted
                ? 'completed'
                : 'pending';
              return (
                <div
                  key={stage.label}
                  className={`p-2 border text-[11px] leading-tight ${
                    stageStateLabel === 'escalated'
                      ? 'border-[#B63D3D] bg-[#F9EBEB] text-[#B63D3D] font-semibold'
                      : stageStateLabel === 'active'
                      ? 'border-[#174C43] bg-[#DCE8DF] text-[#172C28] font-semibold'
                      : stageStateLabel === 'completed'
                      ? 'border-[#174C43]/30 bg-[#EDF3EE] text-[#174C43]'
                      : 'border-[#172C28]/10 bg-[#F5F3ED]/60 text-[#4A5D59]'
                  }`}
                >
                  <p className="truncate">{stage.label}</p>
                  <p className="font-mono text-[9px] uppercase mt-0.5 opacity-80">
                    {stageStateLabel}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 17-State Lifecycle Grid */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5D59] mb-2.5">
            17-State Durable Lifecycle
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {JOURNEY_STATES.map((state) => {
              const isCurrent = state === journey.currentState;
              const isVisited = visitedStates.has(state) && !isCurrent;
              const isHandoffCell =
                state === 'HUMAN_HANDOFF_PENDING' || state === 'HUMAN_HANDOFF_ACKNOWLEDGED';
              return (
                <div
                  key={state}
                  className={`px-2.5 py-2 border text-[11px] leading-tight flex items-center justify-between gap-1.5 ${
                    isCurrent
                      ? isHandoffCell
                        ? 'border-[#B63D3D] bg-[#F9EBEB] text-[#B63D3D] font-semibold'
                        : 'border-[#174C43] bg-[#DCE8DF] text-[#172C28] font-semibold'
                      : isVisited
                      ? 'border-[#174C43]/30 bg-[#EDF3EE] text-[#174C43]'
                      : 'border-[#172C28]/10 bg-[#F5F3ED]/60 text-[#4A5D59]'
                  }`}
                >
                  <span className="truncate">{JOURNEY_STATE_LABELS[state]}</span>
                  {isVisited ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Verified Info + Confirmation & Transaction + Consent Flags */}
        {!compact ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 border-t border-[#172C28]/10 pt-5 text-xs">
            {/* Column 1: Verified Administrative Info */}
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/45 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#172C28] mb-1">
                <UserCheck className="w-3.5 h-3.5 text-[#174C43]" />
                <span>Verified Administrative Info</span>
              </div>
              {knownSummary && knownSummary.length > 0 ? (
                <ul className="space-y-1 text-[#4A5D59]">
                  {knownSummary.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-1 text-[#4A5D59]">
                  <p>
                    Phone: <span className="font-mono">{journey.verifiedAdministrativeInfo.phoneRedacted}</span>
                    {' · '}DOB Verified:{' '}
                    <span className="font-mono">
                      {journey.verifiedAdministrativeInfo.dobVerified ? 'Yes' : 'No'}
                    </span>
                  </p>
                  {journey.verifiedAdministrativeInfo.intakeSummary ? (
                    <p>Intake: {journey.verifiedAdministrativeInfo.intakeSummary}</p>
                  ) : null}
                  {journey.verifiedAdministrativeInfo.activeAppointmentId ? (
                    <p className="font-mono text-[#174C43]">
                      Visit: {journey.verifiedAdministrativeInfo.department}{' '}
                      {journey.verifiedAdministrativeInfo.slotDate}{' '}
                      {journey.verifiedAdministrativeInfo.slotTime}
                      {journey.verifiedAdministrativeInfo.queueToken
                        ? ` · Token ${journey.verifiedAdministrativeInfo.queueToken}`
                        : ''}
                    </p>
                  ) : null}
                </div>
              )}
              {missingFields && missingFields.length > 0 ? (
                <p className="text-[11px] font-mono text-[#B63D3D] pt-1">
                  Missing: {missingFields.join(', ')}
                </p>
              ) : null}
            </div>

            {/* Column 2: Confirmation & Last Committed Transaction */}
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/45 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#172C28] mb-1">
                <FileCheck2 className="w-3.5 h-3.5 text-[#174C43]" />
                <span>Confirmation &amp; Transaction Guard</span>
              </div>
              <p className="text-[#4A5D59]">
                Confirmation:{' '}
                <span className="font-mono text-[#172C28]">
                  {journey.confirmationStatus.status}
                </span>
                {journey.confirmationStatus.stateVersionBound
                  ? ` (bound v${journey.confirmationStatus.stateVersionBound})`
                  : ''}
              </p>
              {journey.confirmationStatus.summary ? (
                <p className="text-[#4A5D59]">{journey.confirmationStatus.summary}</p>
              ) : null}
              <div className="border-t border-[#172C28]/10 pt-2">
                {journey.previousCommittedTransaction ? (
                  <>
                    <p className="font-semibold text-[#172C28]">Last Committed Transaction</p>
                    <p className="text-[#174C43]">
                      {journey.previousCommittedTransaction.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy('txKey', journey.previousCommittedTransaction!.idempotencyKey)
                      }
                      className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[#4A5D59] hover:text-[#172C28] max-w-full"
                    >
                      <span className="truncate">
                        Key: {journey.previousCommittedTransaction.idempotencyKey}
                      </span>
                      {copiedId === 'txKey' ? (
                        <Check className="w-3 h-3 text-[#174C43] shrink-0" />
                      ) : (
                        <Copy className="w-3 h-3 shrink-0" />
                      )}
                    </button>
                  </>
                ) : (
                  <p className="text-[#4A5D59]">No committed scheduling transaction yet.</p>
                )}
              </div>
            </div>

            {/* Column 3: Applicable Consent Flags */}
            <div className="border border-[#172C28]/10 bg-[#F5F3ED]/45 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#172C28] mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#174C43]" />
                <span>Applicable Consent Flags</span>
              </div>
              <div className="space-y-1.5">
                {CONSENT_LABELS.map(({ key, label }) => {
                  const enabled = Boolean(journey.applicableConsentFlags?.[key]);
                  const interactive = mode === 'patient' && Boolean(onToggleConsent);
                  return (
                    <label
                      key={key}
                      className={`flex items-center justify-between gap-2 text-[11px] ${
                        interactive ? 'cursor-pointer' : ''
                      }`}
                    >
                      <span className="text-[#4A5D59]">{label}</span>
                      {interactive ? (
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={updatingConsent === key}
                          onChange={() => void handleConsentClick(key, enabled)}
                          className="accent-[#174C43]"
                        />
                      ) : (
                        <span
                          className={`font-mono ${
                            enabled ? 'text-[#174C43]' : 'text-[#4A5D59]'
                          }`}
                        >
                          {enabled ? 'GRANTED' : 'OFF'}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Chronological Persisted Milestones Timeline */}
        <div className="border-t border-[#172C28]/10 pt-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#172C28]">
              <History className="w-3.5 h-3.5 text-[#174C43]" />
              <span>Persisted State Transitions ({milestonesNewestFirst.length})</span>
            </div>
            <span className="font-mono text-[11px] text-[#4A5D59] truncate max-w-md">
              {journey.lastSummary}
            </span>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {milestonesNewestFirst.map((ms) => (
              <div
                key={ms.id}
                className="border border-[#172C28]/12 bg-[#F5F3ED]/50 px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="text-[#172C28] font-semibold">
                      v{ms.stateVersion}: {ms.fromState} → {ms.toState}
                    </span>
                    {ms.subflow && ms.subflow !== 'none' ? (
                      <span className="text-[#174C43]">[{ms.subflow}]</span>
                    ) : null}
                  </div>
                  <span className="font-mono text-[11px] text-[#4A5D59] tabular-nums">
                    {ms.actor} · {new Date(ms.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-[#4A5D59] leading-relaxed">{ms.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
