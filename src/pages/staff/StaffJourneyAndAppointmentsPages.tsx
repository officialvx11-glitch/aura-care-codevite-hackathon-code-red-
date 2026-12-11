import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  JOURNEY_STATES,
  JOURNEY_STATE_LABELS,
  type JourneyState,
  type QueueEntryRecord,
} from '../../../shared/types';
import { JourneyTimelinePanel } from '../../components/journey/JourneyTimelinePanel';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useHospital, type FirestoreAppointment } from '../../contexts/HospitalContext';

export function StaffJourneysPage() {
  const { journeys, loading, error, refreshAll } = useHospital();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<JourneyState | 'ALL'>('ALL');
  const [subflowFilter, setSubflowFilter] = useState<'all' | 'handoff_only' | 'reverification'>('all');

  if (loading) return <LoadingState label="Loading Firestore patient journeys..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const filtered = journeys.filter((j) => {
    if (stateFilter !== 'ALL' && j.currentState !== stateFilter) return false;
    if (
      subflowFilter === 'handoff_only' &&
      j.subflow !== 'handoff' &&
      j.currentState !== 'HUMAN_HANDOFF_PENDING' &&
      j.currentState !== 'HUMAN_HANDOFF_ACKNOWLEDGED'
    ) {
      return false;
    }
    if (
      subflowFilter === 'reverification' &&
      j.currentState !== 'IDENTITY_PENDING' &&
      j.verifiedAdministrativeInfo?.dobVerified !== false
    ) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${j.patientName} ${j.mrn} ${j.journeyId} ${j.currentState} ${j.lastSummary}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Durable State Machine"
        title="Patient Journey Timeline"
        description="Server-validated 17-state patient journeys persisted in Firestore patient_journeys with monotonic versions, subflows, reverification status, and milestone audit logs."
      />

      {journeys.length === 0 ? (
        <EmptyState
          title="No patient journeys tracked"
          description="Seed AURA Demo Hospital from Operations Overview or register a patient to create a persistent patient journey."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#4A5D59] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by patient name, MRN, or journey ID..."
                className="w-full border border-[#172C28]/20 bg-white pl-10 pr-4 py-2 text-xs text-[#172C28]"
              />
            </div>
            <select
              aria-label="Filter journeys by state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as JourneyState | 'ALL')}
              className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
            >
              <option value="ALL">All States ({journeys.length})</option>
              {JOURNEY_STATES.map((st) => (
                <option key={st} value={st}>
                  {JOURNEY_STATE_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter journeys by coordination flag"
              value={subflowFilter}
              onChange={(e) =>
                setSubflowFilter(e.target.value as 'all' | 'handoff_only' | 'reverification')
              }
              className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
            >
              <option value="all">All Coordination Flags</option>
              <option value="handoff_only">Active Human Handoff</option>
              <option value="reverification">Identity / Verification Pending</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matching journeys"
              description="Try clearing the state filter or search query."
            />
          ) : (
            <div className="space-y-6">
              {filtered.map((j) => (
                <JourneyTimelinePanel key={j.id} journey={j} mode="staff" />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const APPOINTMENTS_PER_PAGE = 10;

export function StaffAppointmentsPage() {
  const {
    appointments,
    departments,
    queues,
    updateAppointmentStatus,
    updateQueueStatus,
    loading,
    error,
    refreshAll,
  } = useHospital();
  const [activeTab, setActiveTab] = useState<'appointments' | 'queue'>('appointments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FirestoreAppointment['status'] | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [queueBusyId, setQueueBusyId] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading hospital appointment ledger..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const statuses: FirestoreAppointment['status'][] = [
    'scheduled',
    'pre_visit_ready',
    'checked_in',
    'in_consultation',
    'completed',
    'cancelled',
  ];

  const departmentNames = Array.from(
    new Set([
      ...departments.map((d) => d.name),
      ...appointments.map((a) => a.department).filter(Boolean),
    ])
  ).sort();

  const filteredAppointments = appointments
    .filter((apt) => {
      if (statusFilter !== 'all' && apt.status !== statusFilter) return false;
      if (deptFilter !== 'all' && apt.department !== deptFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${apt.patientName} ${apt.mrn} ${apt.doctorName} ${apt.department} ${apt.queueToken || ''}`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => {
      const cmp = `${a.slotDate} ${a.slotTime}`.localeCompare(`${b.slotDate} ${b.slotTime}`);
      return sortOrder === 'asc' ? cmp : -cmp;
    });

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / APPOINTMENTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginatedAppointments = filteredAppointments.slice(
    (currentPage - 1) * APPOINTMENTS_PER_PAGE,
    currentPage * APPOINTMENTS_PER_PAGE
  );

  const filteredQueues = queues.filter((qEntry) => {
    if (deptFilter !== 'all' && qEntry.department !== deptFilter) return false;
    const queryText = search.trim().toLowerCase();
    if (!queryText) return true;
    const linkedApt = appointments.find((a) => a.id === qEntry.appointmentId);
    return `${qEntry.queueToken} ${qEntry.department} ${qEntry.status} ${linkedApt?.patientName || ''} ${linkedApt?.mrn || ''}`
      .toLowerCase()
      .includes(queryText);
  });

  const handleStatusChange = async (
    appointmentId: string,
    status: FirestoreAppointment['status']
  ) => {
    setStatusError(null);
    try {
      await updateAppointmentStatus(appointmentId, status);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update appointment status.');
    }
  };

  const handleQueueAction = async (
    queueId: string,
    status: QueueEntryRecord['status'],
    estimatedWaitMinutes?: number
  ) => {
    setStatusError(null);
    setQueueBusyId(queueId);
    try {
      await updateQueueStatus(queueId, { status, estimatedWaitMinutes });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update queue status.');
    } finally {
      setQueueBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Staff Platform · Scheduling & Queue Desk"
        title="Appointment & Queue Management"
        description="Filter outpatient appointments, paginate schedules, and manage real-time clinic check-in tokens across AURA Demo Hospital."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-xl border border-[#172C28]/15 bg-white/50 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setActiveTab('appointments')}
              className={`px-3.5 py-1.5 text-xs font-medium ${
                activeTab === 'appointments' ? 'glass-btn-primary' : 'glass-btn-subtle'
              }`}
            >
              Appointments ({appointments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`px-3.5 py-1.5 text-xs font-medium ${
                activeTab === 'queue' ? 'glass-btn-primary' : 'glass-btn-subtle'
              }`}
            >
              Queue Coordination ({queues.length})
            </button>
          </div>
        }
      />

      {statusError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {statusError}
        </div>
      ) : null}

      {/* Shared Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#4A5D59] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={
              activeTab === 'appointments'
                ? 'Search patient, MRN, consultant, or queue token...'
                : 'Search queue token, patient, or department...'
            }
            className="w-full border border-[#172C28]/20 bg-white pl-10 pr-4 py-2 text-xs text-[#172C28]"
          />
        </div>

        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
          className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
        >
          <option value="all">All Departments</option>
          {departmentNames.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        {activeTab === 'appointments' ? (
          <>
            <select
              aria-label="Filter appointments by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as FirestoreAppointment['status'] | 'all');
                setPage(1);
              }}
              className="border border-[#172C28]/20 bg-white px-3 py-2 text-xs text-[#172C28]"
            >
              <option value="all">All Statuses</option>
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="glass-btn px-3 py-2 text-xs font-mono"
            >
              Slot: {sortOrder === 'asc' ? 'Earliest' : 'Latest'}
            </button>
          </>
        ) : null}
      </div>

      {activeTab === 'appointments' ? (
        appointments.length === 0 ? (
          <EmptyState
            title="No appointments in Firestore schedule"
            description="Seed AURA Demo Hospital or book an appointment from the Patient Portal."
          />
        ) : filteredAppointments.length === 0 ? (
          <EmptyState
            title="No matching appointments"
            description="Adjust the department, status, or search filter to inspect appointments."
          />
        ) : (
          <div className="space-y-4">
            <div className="border border-[#172C28]/12 bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#172C28]/12 text-xs text-[#4A5D59] bg-[#F5F3ED]/60">
                    <th className="py-3.5 px-4 font-semibold">Patient</th>
                    <th className="py-3.5 px-4 font-semibold">Department &amp; Consultant</th>
                    <th className="py-3.5 px-4 font-semibold">Slot</th>
                    <th className="py-3.5 px-4 font-semibold">Queue Token</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172C28]/10 text-sm">
                  {paginatedAppointments.map((apt) => {
                    const q = queues.find((entry) => entry.appointmentId === apt.id);
                    return (
                      <tr key={apt.id} className="hover:bg-[#F5F3ED]/40">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#172C28]">{apt.patientName}</p>
                          <p className="text-xs font-mono text-[#4A5D59]">{apt.mrn}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-[#172C28]">{apt.department}</p>
                          <p className="text-xs text-[#4A5D59]">
                            {apt.doctorName} · {apt.locationWing}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#172C28]">
                          {apt.slotDate} {apt.slotTime}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#174C43]">
                          {q ? `${q.queueToken} (${q.status.replace('_', ' ')})` : apt.queueToken ?? '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Status for ${apt.patientName}`}
                            value={apt.status}
                            onChange={(e) =>
                              void handleStatusChange(
                                apt.id,
                                e.target.value as FirestoreAppointment['status']
                              )
                            }
                            className="border border-[#172C28]/20 bg-[#F5F3ED] px-2.5 py-1.5 text-xs text-[#172C28]"
                          >
                            {statuses.map((st) => (
                              <option key={st} value={st}>
                                {st.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A5D59]">
              <span className="font-mono tabular-nums">
                Showing {(currentPage - 1) * APPOINTMENTS_PER_PAGE + 1}–
                {Math.min(currentPage * APPOINTMENTS_PER_PAGE, filteredAppointments.length)} of{' '}
                {filteredAppointments.length} appointments
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="glass-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-45"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="font-mono tabular-nums px-2">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="glass-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-45"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      ) : queues.length === 0 ? (
        <EmptyState
          title="No active queue tokens"
          description="Queue entries appear automatically when patients complete outpatient arrival check-in."
        />
      ) : filteredQueues.length === 0 ? (
        <EmptyState
          title="No matching queue tokens"
          description="Try clearing the department or token search filter."
        />
      ) : (
        <div className="border border-[#172C28]/12 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#172C28]/12 text-xs text-[#4A5D59] bg-[#F5F3ED]/60">
                <th className="py-3.5 px-4 font-semibold">Queue Token</th>
                <th className="py-3.5 px-4 font-semibold">Patient</th>
                <th className="py-3.5 px-4 font-semibold">Department</th>
                <th className="py-3.5 px-4 font-semibold">Est. Wait</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Queue Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172C28]/10 text-sm">
              {filteredQueues.map((qEntry) => {
                const linkedApt = appointments.find((a) => a.id === qEntry.appointmentId);
                const busy = queueBusyId === qEntry.id;
                return (
                  <tr key={qEntry.id} className="hover:bg-[#F5F3ED]/40">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#174C43] tabular-nums">
                      {qEntry.queueToken}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#172C28]">
                        {linkedApt?.patientName || 'Checked-In Patient'}
                      </p>
                      <p className="text-xs font-mono text-[#4A5D59]">
                        {linkedApt?.mrn || qEntry.patientId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#172C28]">{qEntry.department}</td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#4A5D59]">
                      {qEntry.estimatedWaitMinutes} min
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusIndicator
                        tone={
                          qEntry.status === 'completed' || qEntry.status === 'in_room'
                            ? 'connected'
                            : 'warning'
                        }
                        label={qEntry.status.replace('_', ' ')}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {qEntry.status === 'waiting' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQueueAction(qEntry.id, 'called', 5)}
                            className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                          >
                            Call Token
                          </button>
                        ) : null}
                        {qEntry.status === 'waiting' || qEntry.status === 'called' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQueueAction(qEntry.id, 'in_room', 0)}
                            className="glass-btn-primary px-2.5 py-1.5 text-xs font-medium"
                          >
                            In Consultation
                          </button>
                        ) : null}
                        {qEntry.status !== 'completed' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQueueAction(qEntry.id, 'completed', 0)}
                            className="glass-btn-dark px-2.5 py-1.5 text-xs font-medium"
                          >
                            Complete
                          </button>
                        ) : (
                          <span className="font-mono text-xs text-[#4A5D59]">Closed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

