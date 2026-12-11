import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Printer,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { ActionConfirmationRecord } from '../../../shared/types';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';
import { copyTextSafely, formatPatientFriendlyError } from '../../lib/errorMessages';

export function PatientAppointmentsPage() {
  const { user, signInWithGoogle, signingIn } = useAuth();
  const {
    departments,
    doctors,
    slots,
    appointments,
    activePatientId,
    patients,
    prepareConfirmation,
    bookAppointment,
    rescheduleAppointment,
    cancelAppointment,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const activePatient = patients.find((p) => p.id === activePatientId);
  const patientAppointments = appointments.filter((a) => a.patientId === activePatientId);

  const [deptFilter, setDeptFilter] = useState('All');
  const [doctorFilter, setDoctorFilter] = useState('All');
  const [selectedSlotId, setSelectedSlotId] = useState('');

  // Reschedule picker state
  const [reschedulingAptId, setReschedulingAptId] = useState<string | null>(null);
  const [replacementSlotId, setReplacementSlotId] = useState('');

  // Bound explicit confirmation state
  const [pendingConf, setPendingConf] = useState<ActionConfirmationRecord | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [receiptAptId, setReceiptAptId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const availableSlots = useMemo(
    () => slots.filter((s) => s.status === 'available'),
    [slots]
  );

  const filteredSlots = useMemo(() => {
    return availableSlots.filter((s) => {
      if (deptFilter !== 'All' && s.departmentName !== deptFilter) return false;
      if (doctorFilter !== 'All' && s.doctorId !== doctorFilter) return false;
      return true;
    });
  }, [availableSlots, deptFilter, doctorFilter]);

  const effectiveSlotId =
    selectedSlotId && filteredSlots.some((s) => s.id === selectedSlotId)
      ? selectedSlotId
      : filteredSlots[0]?.id || '';

  const startBookConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatientId || !effectiveSlotId) return;
    setActionError(null);
    setActionNotice(null);
    setSubmitting(true);
    try {
      const conf = await prepareConfirmation({
        patientId: activePatientId,
        action: 'book_appointment',
        slotId: effectiveSlotId,
      });
      setPendingConf(conf);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not prepare confirmation.');
    } finally {
      setSubmitting(false);
    }
  };

  const startRescheduleConfirmation = async (appointmentId: string) => {
    const newSlot = replacementSlotId || availableSlots[0]?.id;
    if (!activePatientId || !newSlot) return;
    setActionError(null);
    setActionNotice(null);
    setSubmitting(true);
    try {
      const conf = await prepareConfirmation({
        patientId: activePatientId,
        action: 'reschedule_appointment',
        appointmentId,
        newSlotId: newSlot,
      });
      setPendingConf(conf);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not prepare reschedule confirmation.');
    } finally {
      setSubmitting(false);
    }
  };

  const startCancelConfirmation = async (appointmentId: string) => {
    if (!activePatientId) return;
    setActionError(null);
    setActionNotice(null);
    setSubmitting(true);
    try {
      const conf = await prepareConfirmation({
        patientId: activePatientId,
        action: 'cancel_appointment',
        appointmentId,
      });
      setPendingConf(conf);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not prepare cancellation confirmation.');
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConf) return;
    setActionError(null);
    setActionNotice(null);
    setSubmitting(true);
    const idempotencyKey = `ui_${pendingConf.action}_${pendingConf.id}`;
    try {
      if (pendingConf.action === 'book_appointment' && pendingConf.slotId) {
        const res = await bookAppointment({
          patientId: pendingConf.patientId,
          slotId: pendingConf.slotId,
          confirmationId: pendingConf.id,
          idempotencyKey,
        });
        setReceiptAptId(res.appointment.id);
        setActionNotice(
          `Confirmed atomically: ${res.appointment.department} with ${res.appointment.doctorName} on ${res.appointment.slotDate} at ${res.appointment.slotTime} (Token ${res.appointment.queueToken}).`
        );
      } else if (
        pendingConf.action === 'reschedule_appointment' &&
        pendingConf.appointmentId &&
        pendingConf.newSlotId
      ) {
        const res = await rescheduleAppointment({
          patientId: pendingConf.patientId,
          appointmentId: pendingConf.appointmentId,
          newSlotId: pendingConf.newSlotId,
          confirmationId: pendingConf.id,
          idempotencyKey,
        });
        setReceiptAptId(res.appointment.id);
        setActionNotice(
          `Atomically rescheduled to ${res.appointment.doctorName} on ${res.appointment.slotDate} at ${res.appointment.slotTime}.`
        );
        setReschedulingAptId(null);
      } else if (pendingConf.action === 'cancel_appointment' && pendingConf.appointmentId) {
        await cancelAppointment({
          patientId: pendingConf.patientId,
          appointmentId: pendingConf.appointmentId,
          confirmationId: pendingConf.id,
          idempotencyKey,
        });
        setActionNotice(`Appointment cancelled atomically and slot returned to hospital pool.`);
      }
      setPendingConf(null);
    } catch (err) {
      setActionError(
        `${formatPatientFriendlyError(err)} Refresh or check your appointments list below to confirm whether the booking committed.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading Firestore slots and consultant schedules..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Atomic Slot Transactions"
        title="Appointment Management"
        description={
          activePatient
            ? `Coordinate outpatient visits for ${activePatient.fullName} (${activePatient.mrn}). All bookings, reschedules, and cancellations use Firestore transactions with explicit bound confirmation.`
            : 'Browse open consultant slots across AURA Demo Hospital departments. Sign in and verify/select a synthetic patient to book or modify visits.'
        }
      />

      {actionError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {actionError}
        </div>
      ) : null}

      {actionNotice ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#174C43] shrink-0" />
          <span>{actionNotice}</span>
        </div>
      ) : null}

      {/* Synthetic Appointment Confirmation Receipt */}
      {(() => {
        const receiptApt = receiptAptId
          ? patientAppointments.find((a) => a.id === receiptAptId)
          : null;
        if (!receiptApt) return null;
        return (
          <div className="border border-[#C5AB7C] bg-white p-6 mb-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172C28]/10 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#174C43]" />
                <h2 className="font-display text-2xl text-[#172C28]">
                  Synthetic Appointment Confirmation Receipt
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptAptId(null)}
                  className="glass-btn-subtle px-3 py-1.5 text-xs"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <dt className="text-[#4A5D59] mb-1">Synthetic Patient</dt>
                <dd className="font-semibold text-[#172C28]">
                  {activePatient?.fullName} ({activePatient?.mrn})
                </dd>
              </div>
              <div>
                <dt className="text-[#4A5D59] mb-1">Department &amp; Consultant</dt>
                <dd className="font-semibold text-[#172C28]">
                  {receiptApt.department} · {receiptApt.doctorName}
                </dd>
              </div>
              <div>
                <dt className="text-[#4A5D59] mb-1">Visit Window &amp; Wing</dt>
                <dd className="font-mono text-[#172C28] tabular-nums">
                  {receiptApt.slotDate} {receiptApt.slotTime} · {receiptApt.locationWing}
                </dd>
              </div>
              <div>
                <dt className="text-[#4A5D59] mb-1">Transaction / Booking ID</dt>
                <dd>
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextSafely(receiptApt.id).then((ok) => {
                        if (ok) {
                          setCopiedId(receiptApt.id);
                          window.setTimeout(() => setCopiedId(null), 1800);
                        }
                      })
                    }
                    className="inline-flex items-center gap-1.5 font-mono text-[#174C43] hover:underline"
                  >
                    <span>{receiptApt.id}</span>
                    {copiedId === receiptApt.id ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </dd>
              </div>
            </dl>
          </div>
        );
      })()}

      {/* Explicit Bound Confirmation Modal/Banner */}
      {pendingConf ? (
        <div className="border-2 border-[#174C43] bg-white p-6 mb-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#174C43] mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Explicit Patient Confirmation Required</span>
          </div>
          <h2 className="font-display text-2xl text-[#172C28] mb-2">{pendingConf.summary}</h2>
          <p className="text-xs font-mono text-[#4A5D59] mb-5">
            Confirmation ID: {pendingConf.id} · Context v{pendingConf.patientContextVersion} ·
            Expires {new Date(pendingConf.expiresAt).toLocaleTimeString()}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void executeConfirmedAction()}
              className="glass-btn-primary px-5 py-2.5 text-xs font-medium"
            >
              {submitting ? 'Committing Transaction...' : 'Confirm & Execute Atomically'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setPendingConf(null)}
              className="glass-btn px-4 py-2.5 text-xs font-medium"
            >
              Cancel Confirmation
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Book Available Slot */}
        <form
          onSubmit={startBookConfirmation}
          className="lg:col-span-5 border border-[#172C28]/12 bg-white p-6 space-y-5 h-fit"
        >
          <h2 className="font-display text-2xl text-[#172C28]">
            Available Hospital Slots ({availableSlots.length})
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="dept-filter" className="block text-xs font-semibold text-[#172C28] mb-1">
                Department
              </label>
              <select
                id="dept-filter"
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setDoctorFilter('All');
                }}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-xs"
              >
                <option value="All">All Departments ({departments.length})</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-filter" className="block text-xs font-semibold text-[#172C28] mb-1">
                Consultant
              </label>
              <select
                id="doc-filter"
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-xs"
              >
                <option value="All">All Consultants</option>
                {doctors
                  .filter((doc) => deptFilter === 'All' || doc.departmentName === deptFilter)
                  .map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="slot-select" className="block text-xs font-semibold text-[#172C28] mb-1.5">
              Select Open Slot ({filteredSlots.length} available)
            </label>
            <select
              id="slot-select"
              value={effectiveSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-xs font-mono"
            >
              {filteredSlots.length === 0 ? (
                <option value="">No available slots matching filters</option>
              ) : (
                filteredSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.slotDate} {s.slotTime} · {s.doctorName} ({s.departmentName})
                  </option>
                ))
              )}
            </select>
          </div>

          {!user ? (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="glass-btn-primary w-full py-3 text-sm font-medium"
            >
              Sign In to Book Slot
            </button>
          ) : !activePatient ? (
            <Link
              to="/patient/verify"
              className="glass-btn-sage block w-full text-center py-3 text-xs font-semibold"
            >
              Verify or Register Synthetic Patient First
            </Link>
          ) : (
            <button
              type="submit"
              disabled={submitting || !effectiveSlotId}
              className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium"
            >
              <CalendarPlus className="w-4 h-4" />
              {submitting ? 'Preparing...' : 'Review & Confirm Booking'}
            </button>
          )}
        </form>

        {/* Active Patient Appointments */}
        <div className="lg:col-span-7 space-y-4">
          {!user ? (
            <EmptyState
              title="Sign in to view patient appointments"
              description="Private patient bookings are protected by Firebase Authentication and Firestore ownership rules."
            />
          ) : patientAppointments.length === 0 ? (
            <EmptyState
              title="No appointments scheduled for this patient"
              description="Choose an open slot on the left and confirm explicitly to commit an atomic booking transaction."
            />
          ) : (
            patientAppointments.map((apt) => {
              const canModify = apt.status !== 'cancelled' && apt.status !== 'completed';
              const isRescheduling = reschedulingAptId === apt.id;
              return (
                <div key={apt.id} className="border border-[#172C28]/12 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3 mb-1.5">
                        <span className="text-base font-semibold text-[#172C28]">
                          {apt.department} — {apt.doctorName}
                        </span>
                        <StatusIndicator
                          tone={
                            apt.status === 'cancelled'
                              ? 'alert'
                              : apt.status === 'checked_in' || apt.status === 'completed'
                              ? 'connected'
                              : 'warning'
                          }
                          label={apt.status.replace(/_/g, ' ')}
                        />
                      </div>
                      <p className="text-xs text-[#4A5D59] font-mono tabular-nums">
                        {apt.slotDate} at {apt.slotTime} · {apt.locationWing} · Token {apt.queueToken}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setReceiptAptId(apt.id)}
                        className="glass-btn-subtle inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                      {canModify ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReschedulingAptId(isRescheduling ? null : apt.id);
                              setReplacementSlotId(availableSlots[0]?.id || '');
                            }}
                            className="glass-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Reschedule
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void startCancelConfirmation(apt.id)}
                            className="glass-btn-danger-soft px-3 py-2 text-xs font-medium"
                          >
                            Cancel
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {isRescheduling ? (
                    <div className="border-t border-[#172C28]/10 pt-4 flex flex-col sm:flex-row gap-3">
                      <select
                        value={replacementSlotId}
                        onChange={(e) => setReplacementSlotId(e.target.value)}
                        className="flex-1 border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2 text-xs font-mono"
                      >
                        {availableSlots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.slotDate} {s.slotTime} · {s.doctorName} ({s.departmentName})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={submitting || !replacementSlotId}
                        onClick={() => void startRescheduleConfirmation(apt.id)}
                        className="glass-btn-primary px-4 py-2 text-xs font-medium whitespace-nowrap"
                      >
                        Review Atomic Reschedule
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
