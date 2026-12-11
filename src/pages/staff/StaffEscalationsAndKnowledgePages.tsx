import React, { useEffect, useState } from 'react';
import {
  BookPlus,
  CheckCircle2,
  Copy,
  MessageSquare,
  PhoneForwarded,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  JOURNEY_STATE_LABELS,
  LANGUAGE_LABELS,
  normalizeJourneyState,
  type ConversationEventRecord,
  type KnowledgeArticle,
  type LanguageMode,
} from '../../../shared/types';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';
import { copyTextSafely } from '../../lib/errorMessages';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';

function formatIsoTime(ts?: string): string {
  if (!ts) return 'Pending';
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return ts;
  }
}

function mapTimestampToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function formatResponseDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function computeHandoffResponseMs(esc: {
  responseTimeMs?: number;
  createdAt?: string;
  acknowledgedAt?: string;
}): number | null {
  if (typeof esc.responseTimeMs === 'number' && Number.isFinite(esc.responseTimeMs)) {
    return Math.max(0, esc.responseTimeMs);
  }
  if (esc.createdAt && esc.acknowledgedAt) {
    const diff = Date.parse(esc.acknowledgedAt) - Date.parse(esc.createdAt);
    if (Number.isFinite(diff) && diff >= 0) return diff;
  }
  return null;
}

export function StaffEscalationsPage() {
  const { user, isAdmin, isAuthorizedStaff } = useAuth();
  const {
    handoffs,
    performHandoffAction,
    sendHandoffStaffReply,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [filter, setFilter] = useState<'all' | 'open' | 'acknowledged' | 'accepted' | 'resolved'>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'priority'>('newest');
  const [dateFilter, setDateFilter] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [activeTakeoverId, setActiveTakeoverId] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<ConversationEventRecord[]>([]);
  const [replyText, setReplyText] = useState('');
  const [replyLang, setReplyLang] = useState<LanguageMode>('en-hi');
  const [sendingReply, setSendingReply] = useState(false);
  const [resolutionOutcome, setResolutionOutcome] = useState<
    Record<string, 'resolved_returned_to_ai' | 'resolved_offline'>
  >({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const activeTakeoverHandoff = handoffs.find((h) => h.id === activeTakeoverId) || null;
  const activeConversationId = activeTakeoverHandoff
    ? activeTakeoverHandoff.conversationId.replace(/[^a-zA-Z0-9_-]/g, '_')
    : '';

  // Auto-open live session console if a staff member already accepted a handoff
  useEffect(() => {
    if (!activeTakeoverId) {
      const accepted = handoffs.find((h) => h.status === 'accepted');
      if (accepted) {
        setActiveTakeoverId(accepted.id);
        if (accepted.language) setReplyLang(accepted.language);
      }
    }
  }, [handoffs, activeTakeoverId]);

  // Real-time Firestore listener on conversation_events for live browser takeover
  useEffect(() => {
    if (!user || (!isAdmin && !isAuthorizedStaff) || !activeConversationId) {
      setLiveEvents([]);
      return;
    }

    const q = query(
      collection(db, 'conversation_events'),
      where('conversationId', '==', activeConversationId),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const events: ConversationEventRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: String(d.id || docSnap.id),
            ownerUid: String(d.ownerUid || ''),
            conversationId: String(d.conversationId || activeConversationId),
            speaker: (d.speaker as ConversationEventRecord['speaker']) || 'patient',
            staffLabel: d.staffLabel ? String(d.staffLabel) : undefined,
            handoffId: d.handoffId ? String(d.handoffId) : undefined,
            text: String(d.text || ''),
            language: (d.language as LanguageMode) || 'en-hi',
            toolSummary: d.toolSummary ? String(d.toolSummary) : undefined,
            citationSummary: d.citationSummary ? String(d.citationSummary) : undefined,
            safetyAction: d.safetyAction ? String(d.safetyAction) : undefined,
            createdAt: mapTimestampToIso(d.createdAt),
          };
        });
        events.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
        setLiveEvents(events);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'conversation_events');
        } catch (formatted) {
          console.warn('Firestore conversation_events takeover listener notice:', formatted);
        }
      }
    );

    return unsubscribe;
  }, [user, isAdmin, isAuthorizedStaff, activeConversationId]);

  if (loading) return <LoadingState label="Loading human escalation inbox..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const priorityWeight: Record<string, number> = { critical: 3, high: 2, standard: 1 };
  const visible = handoffs
    .filter((e) => {
      if (filter !== 'all' && e.status !== filter) return false;
      if (dateFilter && !(e.createdAt || '').startsWith(dateFilter)) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return `${e.id} ${e.patientName} ${e.maskedPatientIdentity || ''} ${e.reason} ${
        e.triggeredRulesCsv || ''
      }`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'priority') {
        const pDiff = (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
        if (pDiff !== 0) return pDiff;
      }
      return String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || '')
      );
    });
  const pendingCount = handoffs.filter((e) => e.status === 'open').length;
  const ackedCount = handoffs.filter((e) => e.status === 'acknowledged').length;
  const connectedCount = handoffs.filter((e) => e.status === 'accepted').length;
  const resolvedCount = handoffs.filter((e) => e.status === 'resolved').length;
  const criticalPending = handoffs.filter(
    (e) => e.status === 'open' && (e.priority === 'critical' || e.safetyTier === 'URGENT_OR_DISTRESSED')
  );
  const ackDurations = handoffs
    .map(computeHandoffResponseMs)
    .filter((v): v is number => v !== null);
  const avgResponseMs =
    ackDurations.length > 0
      ? Math.round(ackDurations.reduce((a, b) => a + b, 0) / ackDurations.length)
      : null;

  const handleLifecycleAction = async (
    handoffId: string,
    action: 'acknowledge' | 'accept' | 'resolve'
  ) => {
    setActionError(null);
    setActionBusyId(handoffId);
    try {
      const updated = await performHandoffAction(handoffId, {
        action,
        ...(action === 'resolve'
          ? {
              resolutionStatus: resolutionOutcome[handoffId] || 'resolved_returned_to_ai',
              resolutionNotes: resolutionNotes[handoffId]?.trim() || undefined,
            }
          : {}),
      });
      if (action === 'accept') {
        setActiveTakeoverId(handoffId);
        if (updated.language) setReplyLang(updated.language);
      } else if (action === 'resolve' && activeTakeoverId === handoffId) {
        setActiveTakeoverId(null);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update handoff ticket.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSendLiveReply = async (e: React.FormEvent, handoffId: string) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setSendingReply(true);
    setActionError(null);
    try {
      await sendHandoffStaffReply(handoffId, {
        text: trimmed,
        language: replyLang,
      });
      setReplyText('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to send live staff reply.');
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Human Oversight & Live Takeover"
        title="Human Escalation Inbox"
        description="Structured clinical safety escalations and live browser-based human takeover console persisted in Firestore human_handoffs with staff-only RBAC."
        actions={
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[#172C28]/15 bg-white/50 backdrop-blur-md">
            {(['all', 'open', 'acknowledged', 'accepted', 'resolved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium capitalize ${
                  filter === tab ? 'glass-btn-primary' : 'glass-btn-subtle'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      />

      {criticalPending.length > 0 ? (
        <div className="border-2 border-[#B63D3D] bg-[#F9EBEB] p-4 mb-6 text-xs text-[#172C28]">
          <p className="font-semibold text-[#B63D3D]">
            Urgent Escalation Alert: {criticalPending.length} unacknowledged emergency/distress
            ticket{criticalPending.length > 1 ? 's' : ''} waiting for staff response
          </p>
          <p className="text-[#4A5D59] mt-0.5">
            Acknowledge or accept &amp; join the live session below to pause autonomous AI responses and take over communication.
          </p>
        </div>
      ) : null}

      {/* Real Escalation Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-[#172C28]/12 bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#172C28]/12 mb-6 text-xs">
        <div className="p-4">
          <p className="text-[#4A5D59]">PENDING</p>
          <p className="font-mono text-2xl text-[#B63D3D] tabular-nums">{pendingCount}</p>
        </div>
        <div className="p-4">
          <p className="text-[#4A5D59]">ACKNOWLEDGED</p>
          <p className="font-mono text-2xl text-[#172C28] tabular-nums">{ackedCount}</p>
        </div>
        <div className="p-4">
          <p className="text-[#4A5D59]">STAFF_CONNECTED</p>
          <p className="font-mono text-2xl text-[#174C43] tabular-nums">{connectedCount}</p>
        </div>
        <div className="p-4">
          <p className="text-[#4A5D59]">RESOLVED</p>
          <p className="font-mono text-2xl text-[#172C28] tabular-nums">{resolvedCount}</p>
        </div>
        <div className="p-4">
          <p className="text-[#4A5D59]">Avg Staff Response Time</p>
          <p className="font-mono text-2xl text-[#172C28] tabular-nums">
            {formatResponseDuration(avgResponseMs)}
          </p>
        </div>
      </div>

      {/* Search, Sort & Date Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#4A5D59] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticket ID, masked patient, reason, or safety rule..."
            className="w-full border border-[#172C28]/20 bg-white pl-10 pr-4 py-2 text-xs text-[#172C28]"
          />
        </div>
        <select
          aria-label="Sort escalations"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'priority')}
          className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="priority">Sort: Critical Priority First</option>
        </select>
        <input
          type="date"
          aria-label="Filter escalations by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs font-mono text-[#172C28]"
        />
        {dateFilter ? (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className="glass-btn px-3 py-2 text-xs"
          >
            Clear Date
          </button>
        ) : null}
      </div>

      {actionError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {actionError}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState
          title="No escalations in this filter"
          description="Emergency red flags, diagnostic boundary refusals, safety fail-closed interceptions, and manual human handoffs appear here with structured context."
        />
      ) : (
        <div className="space-y-6">
          {visible.map((esc) => {
            const normalizedStage = normalizeJourneyState(esc.journeyStage);
            const stageLabel =
              JOURNEY_STATE_LABELS[normalizedStage] ?? esc.journeyStage ?? 'New Contact';
            const isTakeoverOpen = activeTakeoverId === esc.id;
            const busy = actionBusyId === esc.id;
            const statusTone =
              esc.status === 'resolved'
                ? 'connected'
                : esc.status === 'accepted'
                ? 'connected'
                : esc.priority === 'critical' || esc.status === 'open'
                ? 'alert'
                : 'warning';

            return (
              <div key={esc.id} className="border border-[#172C28]/12 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#172C28]/10 pb-4 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-2xl text-[#172C28]">
                        {esc.maskedPatientIdentity || esc.patientName}
                      </h2>
                      <StatusIndicator
                        tone={statusTone}
                        label={`${esc.priority.toUpperCase()} · ${esc.handoffState || esc.status.toUpperCase()}`}
                      />
                      {esc.safetyTier ? (
                        <span className="px-2 py-0.5 border border-[#172C28]/15 bg-[#F5F3ED] font-mono text-[11px] text-[#172C28]">
                          {esc.safetyTier}
                        </span>
                      ) : null}
                      {esc.urgencyCategory ? (
                        <span className="px-2 py-0.5 border border-[#172C28]/15 bg-[#F5F3ED] font-mono text-[11px] text-[#172C28]">
                          {esc.urgencyCategory}
                        </span>
                      ) : null}
                      {esc.verificationStatus ? (
                        <span className="px-2 py-0.5 border border-[#172C28]/15 bg-white font-mono text-[11px] text-[#4A5D59]">
                          Identity: {esc.verificationStatus}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#4A5D59] mt-1.5 tabular-nums">
                      <button
                        type="button"
                        onClick={() =>
                          void copyTextSafely(esc.id).then((ok) => {
                            if (ok) {
                              setCopiedId(esc.id);
                              setTimeout(() => setCopiedId((prev) => (prev === esc.id ? null : prev)), 1500);
                            }
                          })
                        }
                        className="inline-flex items-center gap-1 hover:text-[#174C43]"
                        title="Copy Escalation Ticket ID"
                      >
                        <Copy className="w-3 h-3" />
                        Ticket {esc.id}
                        {copiedId === esc.id ? ' (Copied)' : ''}
                      </button>
                      <span>
                        · Journey {esc.journeyId || 'unlinked'} · Stage: {stageLabel} · Lang:{' '}
                        {esc.language || 'en-hi'} · Ack:{' '}
                        {esc.staffAcknowledged ? 'YES' : 'NO (Pending)'} · Response:{' '}
                        {formatResponseDuration(computeHandoffResponseMs(esc))}
                        {esc.assignedStaffEmail ? ` · Assigned: ${esc.assignedStaffEmail}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {esc.status === 'open' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(esc.id, 'acknowledge')}
                        className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Acknowledge
                      </button>
                    ) : null}

                    {esc.status === 'open' || esc.status === 'acknowledged' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(esc.id, 'accept')}
                        className="glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                      >
                        <PhoneForwarded className="w-3.5 h-3.5" />
                        Accept &amp; Join Live Session
                      </button>
                    ) : null}

                    {esc.status === 'accepted' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTakeoverId(isTakeoverOpen ? null : esc.id);
                          if (!isTakeoverOpen && esc.language) setReplyLang(esc.language);
                        }}
                        className="glass-btn-sage inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#174C43]" />
                        {isTakeoverOpen ? 'Hide Live Console' : 'Open Live Takeover Console'}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
                  <div className="lg:col-span-6 space-y-3">
                    <div>
                      <p className="font-semibold text-[#172C28] mb-1">
                        Escalation Reason &amp; Triggered Rules
                      </p>
                      <p className="text-sm text-[#172C28] mb-1">{esc.reason}</p>
                      {esc.triggeredRulesCsv ? (
                        <p className="font-mono text-[#B63D3D]">Rules: {esc.triggeredRulesCsv}</p>
                      ) : null}
                    </div>

                    <div>
                      <p className="font-semibold text-[#172C28] mb-1">
                        Concise Factual Conversation Summary
                      </p>
                      <p className="text-[#4A5D59] leading-relaxed">
                        {esc.conversationSummary || esc.reason}
                      </p>
                    </div>

                    {esc.collectedAdminInfo ? (
                      <div>
                        <p className="font-semibold text-[#172C28] mb-1">
                          Collected Administrative Context
                        </p>
                        <p className="font-mono text-[#172C28] bg-[#F5F3ED] px-3 py-2 border border-[#172C28]/10">
                          {esc.collectedAdminInfo}
                        </p>
                      </div>
                    ) : null}

                    {esc.lastCompletedAction || esc.pendingTasks ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {esc.lastCompletedAction ? (
                          <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-2.5">
                            <p className="font-semibold text-[#172C28] mb-0.5">Last Completed Action</p>
                            <p className="font-mono text-[11px] text-[#4A5D59]">
                              {esc.lastCompletedAction}
                            </p>
                          </div>
                        ) : null}
                        {esc.pendingTasks ? (
                          <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-2.5">
                            <p className="font-semibold text-[#172C28] mb-0.5">Pending Tasks</p>
                            <p className="font-mono text-[11px] text-[#4A5D59]">
                              {esc.pendingTasks}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div>
                      <p className="font-semibold text-[#172C28] mb-1">Recommended Staff Action</p>
                      <p className="text-[#4A5D59] leading-relaxed">{esc.recommendedStaffAction}</p>
                    </div>
                  </div>

                  <div className="lg:col-span-6 space-y-4">
                    <div className="border border-[#172C28]/10 bg-[#F5F3ED]/60 p-4">
                      <p className="font-semibold text-[#172C28] mb-2">
                        Redacted Excerpt &amp; Audit Lifecycle
                      </p>
                      <pre className="text-xs font-mono text-[#4A5D59] whitespace-pre-wrap leading-relaxed mb-3">
                        {esc.transcriptExcerpt || esc.reason}
                      </pre>
                      <div className="border-t border-[#172C28]/10 pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px] text-[#4A5D59] tabular-nums">
                        <span>Created: {formatIsoTime(esc.createdAt)}</span>
                        <span>
                          Acknowledged: {formatIsoTime(esc.acknowledgedAt)}
                          {esc.acknowledgedByEmail ? ` (${esc.acknowledgedByEmail})` : ''}
                        </span>
                        <span>
                          Accepted: {formatIsoTime(esc.acceptedAt)}
                          {esc.acceptedByEmail ? ` (${esc.acceptedByEmail})` : ''}
                        </span>
                        <span>
                          Resolved: {formatIsoTime(esc.resolvedAt)}
                          {esc.resolvedByEmail ? ` (${esc.resolvedByEmail})` : ''}
                        </span>
                      </div>
                      {esc.resolutionStatus || esc.resolutionNotes ? (
                        <div className="mt-2 pt-2 border-t border-[#172C28]/10 text-[11px] text-[#174C43] font-mono">
                          Outcome: {esc.resolutionStatus || esc.status}
                          {esc.resolutionNotes ? ` · Notes: ${esc.resolutionNotes}` : ''}
                        </div>
                      ) : null}
                    </div>

                    {esc.status !== 'resolved' ? (
                      <div className="border border-[#172C28]/12 bg-white p-4 space-y-2.5">
                        <p className="font-semibold text-[#172C28]">Resolve Escalation Ticket</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={resolutionOutcome[esc.id] || 'resolved_returned_to_ai'}
                            onChange={(e) =>
                              setResolutionOutcome((prev) => ({
                                ...prev,
                                [esc.id]: e.target.value as
                                  | 'resolved_returned_to_ai'
                                  | 'resolved_offline',
                              }))
                            }
                            className="border border-[#172C28]/20 bg-[#F5F3ED] px-2.5 py-2 text-xs text-[#172C28]"
                          >
                            <option value="resolved_returned_to_ai">
                              Resolved &amp; Return to AURA AI
                            </option>
                            <option value="resolved_offline">
                              Resolved Offline / Callback / External Bay
                            </option>
                          </select>
                          <input
                            type="text"
                            value={resolutionNotes[esc.id] || ''}
                            onChange={(e) =>
                              setResolutionNotes((prev) => ({
                                ...prev,
                                [esc.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional factual resolution note..."
                            className="border border-[#172C28]/20 bg-[#F5F3ED] px-2.5 py-2 text-xs text-[#172C28]"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleLifecycleAction(esc.id, 'resolve')}
                          className="glass-btn-dark inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {busy ? 'Updating...' : 'Mark Resolved'}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Real-time Browser-Based Staff Takeover Console */}
                {isTakeoverOpen && esc.status === 'accepted' ? (
                  <div className="mt-6 border-2 border-[#174C43] bg-[#F5F3ED]/60 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172C28]/12 pb-3 mb-4">
                      <div>
                        <p className="text-xs font-semibold text-[#174C43] uppercase tracking-wider">
                          Live Browser Staff Takeover Session Active
                        </p>
                        <p className="text-xs text-[#4A5D59] mt-0.5">
                          AURA AI responses are paused for conversation{' '}
                          <span className="font-mono text-[#172C28]">{esc.conversationId}</span>.
                          Messages sent here sync immediately to the patient&apos;s browser.
                        </p>
                      </div>
                      <StatusIndicator
                        tone="connected"
                        label={`Coordinator: ${esc.assignedStaffEmail || user?.email || 'Staff'}`}
                      />
                    </div>

                    <div className="space-y-2.5 max-h-64 overflow-y-auto mb-4 pr-1">
                      {liveEvents.length === 0 ? (
                        <p className="text-xs text-[#4A5D59] py-3">
                          Waiting for conversation events on {esc.conversationId}...
                        </p>
                      ) : (
                        liveEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className={`p-3 border text-xs ${
                              ev.speaker === 'staff_human'
                                ? 'border-[#174C43] bg-[#DCE8DF]/65'
                                : ev.speaker === 'system_safety'
                                ? 'border-[#B63D3D]/35 bg-[#F9EBEB]'
                                : ev.speaker === 'patient'
                                ? 'border-[#172C28]/15 bg-white'
                                : 'border-[#172C28]/10 bg-[#EBE7DD]/55'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#4A5D59] mb-1">
                              <span className="font-semibold text-[#172C28]">
                                {ev.speaker === 'staff_human'
                                  ? `Verified Human Staff (${ev.staffLabel || 'Coordinator'})`
                                  : ev.speaker === 'system_safety'
                                  ? 'Clinical Safety Gate'
                                  : ev.speaker === 'patient'
                                  ? 'Patient / Caller'
                                  : 'AURA AI (Paused)'}
                              </span>
                              <span className="font-mono tabular-nums">
                                {ev.createdAt ? new Date(ev.createdAt).toLocaleTimeString() : ''}
                              </span>
                            </div>
                            <p className="text-xs text-[#172C28] whitespace-pre-wrap leading-relaxed">
                              {ev.text}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={(e) => void handleSendLiveReply(e, esc.id)}
                      className="flex flex-col sm:flex-row gap-2.5"
                    >
                      <select
                        value={replyLang}
                        onChange={(e) => setReplyLang(e.target.value as LanguageMode)}
                        className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
                      >
                        {(Object.keys(LANGUAGE_LABELS) as LanguageMode[]).map((mode) => (
                          <option key={mode} value={mode}>
                            {LANGUAGE_LABELS[mode]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a verified human staff response directly to the caller..."
                        className="flex-1 border border-[#172C28]/20 bg-white px-3.5 py-2 text-sm text-[#172C28]"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        className="glass-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingReply ? 'Sending...' : 'Send Human Reply'}
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StaffKnowledgePage() {
  const { knowledge, saveKnowledgeArticle, loading, error, refreshAll } = useHospital();
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<KnowledgeArticle['category']>('pre_visit_prep');
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [hindiSummary, setHindiSummary] = useState('');
  const [keywords, setKeywords] = useState('');
  const [source, setSource] = useState('AURA Demo Hospital Operations Manual');
  const [version, setVersion] = useState(1);
  const [approvalStatus, setApprovalStatus] =
    useState<KnowledgeArticle['approvalStatus']>('approved');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading grounded hospital knowledge base..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const filtered = knowledge.filter((k) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return `${k.title} ${k.summary} ${k.approvedContent || k.details} ${k.source} ${k.keywords.join(' ')}`
      .toLowerCase()
      .includes(q);
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setSaveError(null);
    try {
      const saved = await saveKnowledgeArticle({
        title,
        category,
        summary,
        details,
        approvedContent: details,
        hindiSummary,
        keywords: keywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        source,
        version: Number(version) || 1,
        approvalStatus,
      });
      setSavedNotice(
        `Published "${saved.title}" (v${saved.version}, ${saved.approvalStatus}) to Firestore retrieval index.`
      );
      setTitle('');
      setSummary('');
      setDetails('');
      setHindiSummary('');
      setKeywords('');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to publish knowledge article.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Grounded Knowledge"
        title="Hospital Knowledge Management"
        description="Manage versioned, approval-gated hospital policies, timings, departments, procedures, FAQs, and preparation instructions stored in Firestore hospital_knowledge. The agent retrieves approved documents only."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 border border-[#172C28]/12 bg-white p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-2xl text-[#172C28]">Add Governance-Tracked Entry</h2>

          {saveError ? (
            <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-3 text-xs text-[#B63D3D]">
              {saveError}
            </div>
          ) : null}

          {savedNotice ? (
            <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-3 text-xs text-[#172C28] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#174C43] shrink-0" />
              <span>{savedNotice}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="kb-title" className="block text-xs font-semibold text-[#172C28] mb-1">
              Policy Title
            </label>
            <input
              id="kb-title"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Outpatient Registration Timings"
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="kb-cat" className="block text-xs font-semibold text-[#172C28] mb-1">
                Category
              </label>
              <select
                id="kb-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as KnowledgeArticle['category'])}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
              >
                <option value="visiting_hours">Visiting Hours</option>
                <option value="timings">Hospital Timings</option>
                <option value="departments">Departments &amp; Doctors</option>
                <option value="procedures">Admin Procedures</option>
                <option value="pre_visit_prep">Pre-Visit Preparation</option>
                <option value="billing_insurance">Billing &amp; Insurance</option>
                <option value="navigation">Campus Navigation</option>
                <option value="faqs">FAQs</option>
                <option value="safety_policy">Safety Policy</option>
              </select>
            </div>

            <div>
              <label htmlFor="kb-status" className="block text-xs font-semibold text-[#172C28] mb-1">
                Approval Status
              </label>
              <select
                id="kb-status"
                value={approvalStatus}
                onChange={(e) =>
                  setApprovalStatus(e.target.value as KnowledgeArticle['approvalStatus'])
                }
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
              >
                <option value="approved">Approved (Active in RAG)</option>
                <option value="draft">Draft (Excluded from RAG)</option>
                <option value="archived">Archived (Excluded)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="kb-source" className="block text-xs font-semibold text-[#172C28] mb-1">
                Document Source
              </label>
              <input
                id="kb-source"
                required
                minLength={2}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="kb-version" className="block text-xs font-semibold text-[#172C28] mb-1">
                Version
              </label>
              <input
                id="kb-version"
                type="number"
                min={1}
                max={999}
                value={version}
                onChange={(e) => setVersion(Number(e.target.value) || 1)}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="kb-sum" className="block text-xs font-semibold text-[#172C28] mb-1">
              Short Summary
            </label>
            <input
              id="kb-sum"
              required
              minLength={5}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="kb-det" className="block text-xs font-semibold text-[#172C28] mb-1">
              Approved Content (English)
            </label>
            <textarea
              id="kb-det"
              required
              minLength={5}
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="kb-hi" className="block text-xs font-semibold text-[#172C28] mb-1">
              Hindi Operational Summary (हिन्दी)
            </label>
            <textarea
              id="kb-hi"
              required
              minLength={3}
              rows={2}
              value={hindiSummary}
              onChange={(e) => setHindiSummary(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="kb-kw" className="block text-xs font-semibold text-[#172C28] mb-1">
              Retrieval Keywords (comma-separated)
            </label>
            <input
              id="kb-kw"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="timings, opd, desk, registration"
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium"
          >
            <BookPlus className="w-4 h-4" />
            {saving ? 'Publishing...' : 'Publish Knowledge Entry'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4A5D59] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital knowledge entries..."
              className="w-full border border-[#172C28]/20 bg-white pl-10 pr-4 py-2.5 text-sm"
            />
          </div>

          {filtered.map((item) => (
            <div key={item.id} className="border border-[#172C28]/12 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D59] mb-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#174C43]">{item.category}</span>
                  <StatusIndicator
                    tone={item.approvalStatus === 'approved' ? 'connected' : 'warning'}
                    label={`${item.approvalStatus} · v${item.version}`}
                  />
                </div>
                <span className="font-mono">{item.id}</span>
              </div>
              <h3 className="text-base font-semibold text-[#172C28] mb-1.5">{item.title}</h3>
              <p className="text-xs text-[#4A5D59] leading-relaxed mb-2">
                {item.approvedContent || item.details}
              </p>
              <p className="text-xs text-[#174C43] leading-relaxed border-t border-[#172C28]/10 pt-2">
                {item.hindiSummary}
              </p>
              <div className="mt-2 pt-2 border-t border-[#172C28]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#4A5D59]">
                <span>Source: {item.source}</span>
                <span>
                  Updated:{' '}
                  {item.lastUpdatedAt
                    ? new Date(item.lastUpdatedAt).toLocaleDateString()
                    : 'Seeded'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
