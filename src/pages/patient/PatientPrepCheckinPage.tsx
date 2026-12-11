import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, MapPin } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';

export function PatientPrepPage() {
  const { user } = useAuth();
  const {
    appointments,
    knowledge,
    activePatientId,
    saveIntake,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [prepNote, setPrepNote] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingState label="Loading grounded pre-visit guidelines..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const patientApts = appointments.filter(
    (a) => a.patientId === activePatientId && a.status !== 'cancelled'
  );
  const prepPolicies = knowledge.filter(
    (k) => k.category === 'pre_visit_prep' || k.category === 'navigation'
  );

  const handleConfirmPrep = async (aptDept: string) => {
    if (!activePatientId) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      await saveIntake({
        patientId: activePatientId,
        intakeSummary:
          prepNote.trim() ||
          `Confirmed pre-visit preparation rules and arrival photo ID for ${aptDept}.`,
        markPrepReady: true,
      });
      setSavedNotice(`Recorded pre-visit readiness confirmation in Firestore for ${aptDept}.`);
      setPrepNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Pre-Visit Preparation"
        title="Pre-Visit Preparation & Protocols"
        description="Confirm fasting instructions, photo ID readiness, and grounded hospital arrival guidelines prior to stepping onto campus."
      />

      {savedNotice ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#174C43]" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-6">
          {!user || patientApts.length === 0 ? (
            <EmptyState
              title="No active appointments to prepare for"
              description="Sign in and schedule an outpatient appointment to confirm department-specific readiness."
              action={
                <Link
                  to="/patient/appointments"
                  className="glass-btn-primary inline-block px-4 py-2 text-xs font-medium"
                >
                  Open Appointments
                </Link>
              }
            />
          ) : (
            patientApts.map((apt) => (
              <div key={apt.id} className="border border-[#172C28]/12 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172C28]/10 pb-4">
                  <div>
                    <h2 className="font-display text-2xl text-[#172C28]">
                      {apt.department} · {apt.doctorName}
                    </h2>
                    <p className="text-xs text-[#4A5D59] font-mono mt-1 tabular-nums">
                      {apt.slotDate} at {apt.slotTime} · {apt.locationWing}
                    </p>
                  </div>
                  <StatusIndicator
                    tone={
                      apt.status === 'pre_visit_ready' || apt.status === 'checked_in'
                        ? 'connected'
                        : 'warning'
                    }
                    label={apt.status.replace(/_/g, ' ')}
                  />
                </div>

                <ul className="space-y-2 text-xs text-[#4A5D59] list-disc pl-4">
                  <li>Carry synthetic demo ID &amp; prior diagnostic paperwork.</li>
                  <li>Arrive 20 minutes ahead at {apt.locationWing}.</li>
                  <li>Confirm fasting / bladder preparation per hospital knowledge guidelines.</li>
                </ul>

                <div className="pt-2 space-y-3">
                  <input
                    type="text"
                    value={prepNote}
                    onChange={(e) => setPrepNote(e.target.value)}
                    placeholder="Optional arrival coordination note (e.g., wheelchair requested at Gate 2)"
                    className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirmPrep(apt.department)}
                    className="glass-btn-primary px-4 py-2 text-xs font-medium"
                  >
                    {saving ? 'Saving...' : 'Confirm Arrival Readiness'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h3 className="font-display text-2xl text-[#172C28]">Grounded Hospital Guidelines</h3>
          {prepPolicies.map((policy) => (
            <div key={policy.id} className="border border-[#172C28]/12 bg-white p-5">
              <p className="text-sm font-semibold text-[#172C28] mb-2">{policy.title}</p>
              <p className="text-xs text-[#4A5D59] leading-relaxed mb-3">{policy.details}</p>
              <p className="text-xs text-[#174C43] leading-relaxed border-t border-[#172C28]/10 pt-2.5">
                {policy.hindiSummary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PatientCheckinPage() {
  const { user } = useAuth();
  const {
    appointments,
    queues,
    notifications,
    activePatientId,
    checkInPatient,
    markNotificationRead,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [checkinNotice, setCheckinNotice] = useState<string | null>(null);
  const [checkinError, setCheckinError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading check-in desk and Firestore queue status..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const patientApts = appointments.filter(
    (a) => a.patientId === activePatientId && a.status !== 'cancelled'
  );
  const patientQueues = queues.filter((q) => q.patientId === activePatientId);
  const patientNotifs = notifications.filter((n) => n.patientId === activePatientId);

  const handleCheckIn = async (appointmentId: string) => {
    setCheckingInId(appointmentId);
    setCheckinError(null);
    setCheckinNotice(null);
    try {
      const res = await checkInPatient({ patientId: activePatientId, appointmentId });
      setCheckinNotice(
        `Checked in at ${res.wing}. Live Queue Token ${res.queueToken} (Est. wait ${res.estimatedWaitMinutes} min).`
      );
    } catch (err) {
      setCheckinError(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setCheckingInId(null);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Arrival & Queue"
        title="Hospital Check-In & Queue Status"
        description="Confirm arrival at the hospital wing, receive your live outpatient queue token, and monitor estimated waiting times and synthetic in-app notifications."
      />

      {checkinError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {checkinError}
        </div>
      ) : null}

      {checkinNotice ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28]">
          {checkinNotice}
        </div>
      ) : null}

      {!user || patientApts.length === 0 ? (
        <EmptyState
          title="No active appointments for check-in"
          description="Sign in and schedule an appointment to activate arrival check-in and live Firestore queue tracking."
        />
      ) : (
        <div className="space-y-8">
          <div className="space-y-4">
            {patientApts.map((apt) => {
              const queueRow = patientQueues.find((q) => q.appointmentId === apt.id);
              const checkedIn =
                apt.status === 'checked_in' ||
                apt.status === 'in_consultation' ||
                apt.status === 'completed';
              return (
                <div
                  key={apt.id}
                  className="border border-[#172C28]/12 bg-white p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                  <div className="lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                      <h2 className="font-display text-2xl text-[#172C28]">
                        {apt.department} — {apt.doctorName}
                      </h2>
                      <StatusIndicator
                        tone={checkedIn ? 'connected' : 'warning'}
                        label={checkedIn ? 'Checked In' : 'Awaiting Arrival'}
                      />
                    </div>
                    <p className="text-xs text-[#4A5D59] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#174C43]" />
                      <span>{apt.locationWing}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        Slot {apt.slotDate} {apt.slotTime}
                      </span>
                    </p>
                  </div>

                  <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-[#172C28]/12 pt-4 lg:pt-0 lg:pl-6">
                    <p className="text-xs text-[#4A5D59]">Queue Token</p>
                    <p className="font-mono text-2xl font-semibold text-[#172C28] tabular-nums">
                      {queueRow?.queueToken ?? apt.queueToken ?? 'Pending'}
                    </p>
                    <p className="text-xs text-[#4A5D59] font-mono tabular-nums mt-0.5">
                      Est. wait: {queueRow?.estimatedWaitMinutes ?? apt.estimatedWaitMinutes ?? 15} min ·{' '}
                      {queueRow?.status ?? 'scheduled'}
                    </p>
                  </div>

                  <div className="lg:col-span-2 flex lg:justify-end">
                    {!checkedIn ? (
                      <button
                        type="button"
                        disabled={checkingInId === apt.id}
                        onClick={() => void handleCheckIn(apt.id)}
                        className="glass-btn-primary w-full lg:w-auto px-4 py-2.5 text-xs font-medium whitespace-nowrap"
                      >
                        {checkingInId === apt.id ? 'Checking In...' : 'Check In Now'}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-[#174C43] whitespace-nowrap">
                        Proceed to Waiting Bay
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Synthetic In-App Notifications */}
          <div className="border border-[#172C28]/12 bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#174C43]" />
                <h3 className="font-display text-2xl text-[#172C28]">
                  Synthetic In-App Notifications
                </h3>
              </div>
              <span className="text-xs text-[#4A5D59]">
                In-App Only (No SMS or WhatsApp delivered)
              </span>
            </div>

            {patientNotifs.length === 0 ? (
              <p className="text-xs text-[#4A5D59]">
                No synthetic in-app notifications dispatched for this patient yet.
              </p>
            ) : (
              <div className="divide-y divide-[#172C28]/10">
                {patientNotifs.map((n) => (
                  <div key={n.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#172C28]">{n.title}</p>
                      <p className="text-xs text-[#4A5D59] mt-0.5">{n.message}</p>
                    </div>
                    {!n.read ? (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="glass-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                      >
                        Mark Read
                      </button>
                    ) : (
                      <span className="text-xs text-[#4A5D59] font-mono">Read</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
