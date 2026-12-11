import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Database, RefreshCw, Search } from 'lucide-react';
import { JOURNEY_STATE_LABELS } from '../../../shared/types';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';

function formatResponseMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function getTicketResponseMs(h: {
  responseTimeMs?: number;
  createdAt?: string;
  acknowledgedAt?: string;
}): number | null {
  if (typeof h.responseTimeMs === 'number' && Number.isFinite(h.responseTimeMs)) {
    return Math.max(0, h.responseTimeMs);
  }
  if (h.createdAt && h.acknowledgedAt) {
    const diff = Date.parse(h.acknowledgedAt) - Date.parse(h.createdAt);
    if (Number.isFinite(diff) && diff >= 0) return diff;
  }
  return null;
}

export function StaffOverviewPage() {
  const {
    departments,
    patients,
    slots,
    journeys,
    appointments,
    queues,
    handoffs,
    auditLogs,
    conversations,
    integrations,
    isServerStaff,
    firestoreSyncedCount,
    seedDemoHospital,
    loading,
    error,
    refreshAll,
  } = useHospital();
  const { user, isAdmin, staffRole } = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading hospital operations overview..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const openHandoffs = handoffs.filter((h) => h.handoffState !== 'RESOLVED' && h.status !== 'resolved');
  const unacknowledgedHandoffs = handoffs.filter(
    (h) => (h.handoffState || 'PENDING') === 'PENDING' && h.status === 'open'
  );
  const criticalUnacked = unacknowledgedHandoffs.filter(
    (h) => h.priority === 'critical' || h.safetyTier === 'URGENT_OR_DISTRESSED'
  );
  const responseSamples = handoffs
    .map(getTicketResponseMs)
    .filter((v): v is number => v !== null);
  const avgResponseMs =
    responseSamples.length > 0
      ? Math.round(responseSamples.reduce((acc, v) => acc + v, 0) / responseSamples.length)
      : null;
  const safetyAuditEvents = auditLogs.filter(
    (a) => a.entityType === 'safety' || a.outcome === 'blocked' || a.outcome === 'escalated'
  );
  const activeConvs = conversations.filter((c) => c.status !== 'ended');
  const operationalIntegrations = integrations.filter(
    (i) => i.operationalStatus === 'OPERATIONAL' || i.status === 'connected'
  ).length;
  const configuredIntegrations = integrations.filter((i) => i.configured).length;

  // Derived distributions strictly from persisted Firestore records
  const deptCounts = Object.entries(
    appointments.reduce<Record<string, number>>((acc, apt) => {
      const key = apt.department || 'Unassigned';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxDeptCount = deptCounts[0]?.[1] || 1;

  const stageCounts = Object.entries(
    journeys.reduce<Record<string, number>>((acc, j) => {
      const label = JOURNEY_STATE_LABELS[j.currentState] || j.currentState;
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxStageCount = stageCounts[0]?.[1] || 1;

  const queueCounts = {
    waiting: queues.filter((q) => q.status === 'waiting').length,
    called: queues.filter((q) => q.status === 'called').length,
    in_room: queues.filter((q) => q.status === 'in_room').length,
    completed: queues.filter((q) => q.status === 'completed').length,
  };

  const handleSeed = async () => {
    setSeeding(true);
    setSeedError(null);
    setSeedNotice(null);
    try {
      const res = await seedDemoHospital();
      setSeedNotice(
        res.alreadySeeded
          ? `AURA Demo Hospital already seeded in Firestore (${res.counts.departments} departments · ${res.counts.doctors} doctors · ${res.counts.patients} patients · ${res.counts.slots} slots).`
          : `Seeded AURA Demo Hospital into Firestore (${res.counts.departments} departments · ${res.counts.doctors} doctors · ${res.counts.patients} patients · ${res.counts.slots} slots).`
      );
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to run development seed.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker={`Staff Operations · Signed in as ${user?.email ?? 'Staff'} (${
          isAdmin ? 'Admin' : isServerStaff ? staffRole : 'Restricted Non-Staff'
        })`}
        title="Operations Overview"
        description="Real-time hospital reception overview derived directly from Firebase Firestore collections and backend integration checks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding Firestore...' : 'Seed AURA Demo Hospital'}
            </button>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="glass-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh State
            </button>
          </div>
        }
      />

      {!isServerStaff ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          Your signed-in Google account is not currently registered as authorized hospital staff in{' '}
          <span className="font-mono">staff_profiles</span> or{' '}
          <span className="font-mono">admins</span>. Server RBAC and Firestore security rules block
          staff seed, handoff acknowledgment, and knowledge publishing for non-staff accounts.
        </div>
      ) : null}

      {seedError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {seedError}
        </div>
      ) : null}

      {seedNotice ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28]">
          {seedNotice}
        </div>
      ) : null}

      {criticalUnacked.length > 0 ? (
        <div className="border-2 border-[#B63D3D] bg-[#F9EBEB] p-4 mb-6 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-semibold text-[#B63D3D]">
              High-Priority Safety Alert: {criticalUnacked.length} unacknowledged urgent/distressed
              escalation{criticalUnacked.length > 1 ? 's' : ''}
            </p>
            <p className="text-[#172C28] mt-0.5">
              Latest: {criticalUnacked[0].maskedPatientIdentity || criticalUnacked[0].patientName} —{' '}
              {criticalUnacked[0].reason}
            </p>
          </div>
          <Link
            to="/staff/escalations"
            className="glass-btn-danger px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            Acknowledge in Inbox
          </Link>
        </div>
      ) : null}

      {/* Real Operational Counters (derived strictly from Firestore collections) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#172C28]/12 bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#172C28]/12 mb-8">
        <div className="p-6">
          <p className="text-xs text-[#4A5D59] mb-1">Active Journeys</p>
          <p className="font-mono text-3xl text-[#172C28] tabular-nums">{journeys.length}</p>
          <p className="text-xs text-[#4A5D59] mt-1 font-mono tabular-nums">
            Firestore listener: {firestoreSyncedCount}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#4A5D59] mb-1">Pending Handoffs &amp; Ack Time</p>
          <p className="font-mono text-3xl text-[#B63D3D] tabular-nums">
            {openHandoffs.length}
          </p>
          <p className="text-xs text-[#4A5D59] mt-1 font-mono tabular-nums">
            Unacked: {unacknowledgedHandoffs.length} · Avg Ack: {formatResponseMs(avgResponseMs)}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#4A5D59] mb-1">Catalog &amp; Safety Events</p>
          <p className="font-mono text-3xl text-[#172C28] tabular-nums">{patients.length}</p>
          <p className="text-xs text-[#4A5D59] mt-1 font-mono tabular-nums">
            {departments.length} depts · {slots.length} slots · {safetyAuditEvents.length} safety
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs text-[#4A5D59] mb-1">Operational Subsystems</p>
          <p className="font-mono text-3xl text-[#174C43] tabular-nums">
            {operationalIntegrations}/{integrations.length}
          </p>
          <p className="text-xs text-[#4A5D59] mt-1 font-mono tabular-nums">
            {configuredIntegrations} configured · {appointments.length} visits · {activeConvs.length} calls
          </p>
        </div>
      </div>

      {/* Operational Distribution Visualizations (computed strictly from Firestore collections) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 border border-[#172C28]/12 bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#172C28]/12 mb-8">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4A5D59]">
              Appointments by Department
            </h2>
            <span className="font-mono text-xs text-[#172C28] tabular-nums">
              {appointments.length} total
            </span>
          </div>
          {deptCounts.length === 0 ? (
            <p className="text-xs text-[#4A5D59] py-4">
              No persisted appointments available yet.
            </p>
          ) : (
            <div className="space-y-3">
              {deptCounts.map(([dept, count]) => (
                <div key={dept} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#172C28] truncate pr-2">{dept}</span>
                    <span className="font-mono tabular-nums text-[#174C43]">{count}</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F5F3ED] border border-[#172C28]/10">
                    <div
                      className="h-full bg-[#174C43]"
                      style={{ width: `${Math.max(8, Math.round((count / maxDeptCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4A5D59]">
              Journey Stage Distribution
            </h2>
            <span className="font-mono text-xs text-[#172C28] tabular-nums">
              {journeys.length} tracked
            </span>
          </div>
          {stageCounts.length === 0 ? (
            <p className="text-xs text-[#4A5D59] py-4">
              No active patient journeys persisted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {stageCounts.map(([label, count]) => (
                <div key={label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#172C28] truncate pr-2">{label}</span>
                    <span className="font-mono tabular-nums text-[#232725]">{count}</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F5F3ED] border border-[#172C28]/10">
                    <div
                      className="h-full bg-[#0B1814]"
                      style={{ width: `${Math.max(8, Math.round((count / maxStageCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4A5D59]">
                Live Queue Status
              </h2>
              <span className="font-mono text-xs text-[#172C28] tabular-nums">
                {queues.length} tokens
              </span>
            </div>
            {queues.length === 0 ? (
              <p className="text-xs text-[#4A5D59] py-4">
                No outpatient check-in tokens in queue right now.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="border border-[#172C28]/12 bg-[#F5F3ED]/60 p-3">
                  <p className="text-[#4A5D59]">Waiting</p>
                  <p className="font-mono text-xl text-[#172C28] tabular-nums mt-0.5">
                    {queueCounts.waiting}
                  </p>
                </div>
                <div className="border border-[#172C28]/12 bg-[#F5F3ED]/60 p-3">
                  <p className="text-[#4A5D59]">Called</p>
                  <p className="font-mono text-xl text-[#C5AB7C] tabular-nums mt-0.5">
                    {queueCounts.called}
                  </p>
                </div>
                <div className="border border-[#172C28]/12 bg-[#F5F3ED]/60 p-3">
                  <p className="text-[#4A5D59]">In Room</p>
                  <p className="font-mono text-xl text-[#174C43] tabular-nums mt-0.5">
                    {queueCounts.in_room}
                  </p>
                </div>
                <div className="border border-[#172C28]/12 bg-[#F5F3ED]/60 p-3">
                  <p className="text-[#4A5D59]">Completed</p>
                  <p className="font-mono text-xl text-[#4A5D59] tabular-nums mt-0.5">
                    {queueCounts.completed}
                  </p>
                </div>
              </div>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-[#172C28]/10 flex items-center justify-between">
            <Link
              to="/staff/appointments"
              className="text-xs font-medium text-[#174C43] inline-flex items-center gap-1 hover:underline"
            >
              Manage Queue Tokens <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/staff/health"
              className="text-xs font-mono text-[#4A5D59] hover:text-[#172C28]"
            >
              8-Service Health
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Priority Escalations */}
        <div className="lg:col-span-6 border border-[#172C28]/12 bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-4 mb-4">
            <h2 className="font-display text-2xl text-[#172C28]">Human Escalation Queue</h2>
            <Link
              to="/staff/escalations"
              className="text-xs font-medium text-[#174C43] inline-flex items-center gap-1 hover:underline"
            >
              Open Inbox <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {handoffs.length === 0 ? (
            <p className="text-sm text-[#4A5D59] py-6">
              No human escalation tickets currently queued.
            </p>
          ) : (
            <div className="divide-y divide-[#172C28]/10">
              {handoffs.slice(0, 4).map((esc) => (
                <div key={esc.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-[#172C28]">
                      {esc.maskedPatientIdentity || esc.patientName}
                    </span>
                    <StatusIndicator
                      tone={esc.priority === 'critical' ? 'alert' : 'warning'}
                      label={`${esc.priority} · ${esc.status}`}
                    />
                  </div>
                  <p className="text-xs text-[#4A5D59]">{esc.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Journeys */}
        <div className="lg:col-span-6 border border-[#172C28]/12 bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-4 mb-4">
            <h2 className="font-display text-2xl text-[#172C28]">Recent Patient Journeys</h2>
            <Link
              to="/staff/journeys"
              className="text-xs font-medium text-[#174C43] inline-flex items-center gap-1 hover:underline"
            >
              Full Timeline <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {journeys.length === 0 ? (
            <p className="text-sm text-[#4A5D59] py-6">
              No synthetic patient journeys yet. Click Seed AURA Demo Hospital above to initialize
              the fictional dataset.
            </p>
          ) : (
            <div className="divide-y divide-[#172C28]/10">
              {journeys.slice(0, 4).map((j) => (
                <div key={j.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-[#172C28]">{j.patientName}</span>
                    <span className="font-mono text-xs text-[#174C43] tabular-nums">
                      {JOURNEY_STATE_LABELS[j.currentState] ?? j.currentState} · v{j.stateVersion}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A5D59] truncate">{j.lastSummary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Safety Event History from Firestore audit_logs */}
      <div className="mt-8 border border-[#172C28]/12 bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-4 mb-4">
          <div>
            <h2 className="font-display text-2xl text-[#172C28]">Safety Event History</h2>
            <p className="text-xs text-[#4A5D59]">
              Live Firestore safety blocks, escalations, security rejections, and fail-closed events.
            </p>
          </div>
          <Link
            to="/staff/audit"
            className="text-xs font-medium text-[#174C43] inline-flex items-center gap-1 hover:underline"
          >
            Full Audit Log <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {safetyAuditEvents.length === 0 ? (
          <p className="text-sm text-[#4A5D59] py-4">
            No safety interceptions or escalations recorded in Firestore yet.
          </p>
        ) : (
          <div className="divide-y divide-[#172C28]/10">
            {safetyAuditEvents.slice(0, 6).map((ev) => (
              <div
                key={ev.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="font-mono font-semibold text-[#172C28]">{ev.action}</span>
                    <StatusIndicator
                      tone={ev.outcome === 'escalated' || ev.outcome === 'blocked' ? 'alert' : 'warning'}
                      label={ev.outcome}
                    />
                  </div>
                  <p className="text-[#4A5D59] truncate">{ev.details}</p>
                </div>
                <span className="font-mono text-[11px] text-[#4A5D59] shrink-0 tabular-nums">
                  {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : 'Recorded'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function StaffActiveCallsPage() {
  const navigate = useNavigate();
  const {
    conversations,
    conversationEvents,
    createHandoff,
    performHandoffAction,
    loading,
    error,
    refreshAll,
  } = useHospital();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'escalated' | 'human_active' | 'ended'>('all');

  if (loading) return <LoadingState label="Loading Firestore conversations..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const filteredConversations = conversations.filter((conv) => {
    if (statusFilter !== 'all' && conv.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const events = conversationEvents.filter((ev) => ev.conversationId === conv.id);
    const haystack = `${conv.patientName || ''} ${conv.id} ${conv.language} ${events
      .map((e) => e.text)
      .join(' ')}`.toLowerCase();
    return haystack.includes(q);
  });

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Live Voice Monitoring"
        title="Active & Recent Voice Calls"
        description="Inspect persisted multilingual conversation sessions and event turns from Firestore."
        actions={
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="glass-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Sessions
          </button>
        }
      />

      {conversations.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#4A5D59] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, conversation ID, language, or transcript..."
              className="w-full border border-[#172C28]/20 bg-white pl-10 pr-4 py-2 text-xs text-[#172C28]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[#172C28]/15 bg-white/50 backdrop-blur-md">
            {(['all', 'active', 'escalated', 'human_active', 'ended'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium capitalize ${
                  statusFilter === tab ? 'glass-btn-primary' : 'glass-btn-subtle'
                }`}
              >
                {tab.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {conversations.length === 0 ? (
        <EmptyState
          title="No voice calls recorded in Firestore yet"
          description="Sign in and start a conversation in the Patient Voice Receptionist to inspect persisted transcripts and tool calls here."
          action={
            <Link
              to="/patient/voice"
              className="glass-btn-primary inline-block px-4 py-2 text-xs font-medium"
            >
              Open Voice Receptionist
            </Link>
          }
        />
      ) : filteredConversations.length === 0 ? (
        <EmptyState
          title="No matching voice conversations"
          description="Try clearing the search query or switching to All sessions."
        />
      ) : (
        <div className="space-y-6">
          {filteredConversations.map((conv) => {
            const events = conversationEvents.filter((ev) => ev.conversationId === conv.id);
            return (
              <div key={conv.id} className="border border-[#172C28]/12 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#172C28]/10 pb-4 mb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="font-display text-2xl text-[#172C28]">
                        {conv.patientName || 'Unverified Caller'}
                      </h2>
                      <StatusIndicator
                        tone={
                          conv.status === 'escalated'
                            ? 'alert'
                            : conv.status === 'human_active'
                            ? 'warning'
                            : 'connected'
                        }
                        label={
                          conv.status === 'human_active'
                            ? `HUMAN ACTIVE (${conv.assignedStaffEmail || 'Staff'})`
                            : conv.status
                        }
                      />
                    </div>
                    <p className="text-xs font-mono text-[#4A5D59] mt-1 tabular-nums">
                      Conversation {conv.id} · Lang {conv.language} · {conv.turnCount} turns
                    </p>
                  </div>

                  {conv.status !== 'escalated' && conv.status !== 'human_active' ? (
                    <button
                      type="button"
                      onClick={() =>
                        void (async () => {
                          const h = await createHandoff({
                            conversationId: conv.id,
                            patientId: conv.patientId || undefined,
                            reason: 'Supervisor intervened in active voice call.',
                            priority: 'high',
                            urgencyCategory: 'coordinator_assist',
                            language: conv.language,
                          });
                          await performHandoffAction(h.id, { action: 'accept' });
                          navigate('/staff/escalations');
                        })()
                      }
                      className="glass-btn-danger-soft px-3.5 py-2 text-xs font-medium"
                    >
                      Take Over Call
                    </button>
                  ) : (
                    <Link
                      to="/staff/escalations"
                      className="glass-btn-sage px-3.5 py-2 text-xs font-medium"
                    >
                      Open Takeover Console
                    </Link>
                  )}
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {events.length === 0 ? (
                    <p className="text-xs text-[#4A5D59]">No turns indexed yet.</p>
                  ) : (
                    events.map((turn) => (
                      <div
                        key={turn.id}
                        className={`text-xs border p-3 ${
                          turn.speaker === 'staff_human'
                            ? 'border-[#174C43] bg-[#DCE8DF]/65'
                            : turn.speaker === 'system_safety'
                            ? 'border-[#B63D3D]/35 bg-[#F9EBEB]'
                            : 'border-[#172C28]/10 bg-[#F5F3ED]/60'
                        }`}
                      >
                        <span className="font-semibold text-[#172C28] uppercase mr-2">
                          {turn.speaker === 'staff_human'
                            ? `Verified Human Staff (${turn.staffLabel || 'Coordinator'})`
                            : turn.speaker}
                          :
                        </span>
                        <span className="text-[#172C28]">{turn.text}</span>
                        {turn.toolSummary ? (
                          <p className="font-mono text-[11px] text-[#174C43] mt-1">
                            Tools: {turn.toolSummary}
                          </p>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

