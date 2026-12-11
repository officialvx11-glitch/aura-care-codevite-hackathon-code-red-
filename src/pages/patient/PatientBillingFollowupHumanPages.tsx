import React, { useState } from 'react';
import { CalendarCheck, CheckCircle2, FileText, UserPlus } from 'lucide-react';
import type { LanguageMode } from '../../../shared/types';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';

export function PatientBillingPage() {
  const { user } = useAuth();
  const {
    billingRecords,
    labReports,
    activePatientId,
    settleBilling,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading billing and diagnostic report availability..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const items = billingRecords.filter((b) => b.patientId === activePatientId);
  const reports = labReports.filter((r) => r.patientId === activePatientId);

  const handleSettle = async (id: string) => {
    setSettlingId(id);
    setActionError(null);
    try {
      await settleBilling(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to settle invoice.');
    } finally {
      setSettlingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Billing & Reports"
        title="Billing & Diagnostic Report Availability"
        description="Track administrative invoice settlement, cashless TPA insurance status, and whether diagnostic reports are ready at desk or portal (availability status only—never clinical interpretation)."
      />

      {actionError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {actionError}
        </div>
      ) : null}

      {!user || (items.length === 0 && reports.length === 0) ? (
        <EmptyState
          title="No billing or diagnostic report items found"
          description="Sign in and verify a synthetic patient or book an outpatient visit to view Firestore billing and report readiness."
        />
      ) : (
        <div className="space-y-8">
          <div className="border border-[#172C28]/12 bg-white overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[#172C28]/12 bg-[#F5F3ED]/60 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#172C28]">
                Invoices &amp; Insurance Pre-Authorization ({items.length})
              </h2>
              <span className="text-xs text-[#4A5D59]">Sandbox Administrative Ledger</span>
            </div>
            {items.length === 0 ? (
              <p className="p-5 text-xs text-[#4A5D59]">No invoices recorded for this patient.</p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#172C28]/12 text-xs text-[#4A5D59]">
                    <th className="py-3 px-5 font-semibold">Invoice</th>
                    <th className="py-3 px-5 font-semibold">Service</th>
                    <th className="py-3 px-5 font-semibold">Insurance</th>
                    <th className="py-3 px-5 font-semibold text-right">Amount (INR)</th>
                    <th className="py-3 px-5 font-semibold text-right">Status / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172C28]/10 text-sm">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F5F3ED]/40">
                      <td className="py-4 px-5 font-mono text-xs text-[#172C28] whitespace-nowrap">
                        {item.invoiceNumber}
                      </td>
                      <td className="py-4 px-5 text-[#172C28]">{item.serviceDescription}</td>
                      <td className="py-4 px-5 text-xs text-[#4A5D59] capitalize">
                        {item.insuranceStatus.replace(/_/g, ' ')}
                      </td>
                      <td className="py-4 px-5 text-right font-mono tabular-nums text-[#172C28]">
                        ₹{item.amountInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {item.paymentStatus === 'paid' ? (
                          <StatusIndicator tone="connected" label="Paid" />
                        ) : (
                          <button
                            type="button"
                            disabled={settlingId === item.id}
                            onClick={() => void handleSettle(item.id)}
                            className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
                          >
                            {settlingId === item.id ? 'Recording...' : 'Record Sandbox Payment'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="border border-[#172C28]/12 bg-white">
            <div className="px-5 py-3.5 border-b border-[#172C28]/12 bg-[#F5F3ED]/60 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#172C28]">
                Diagnostic Report Availability ({reports.length})
              </h2>
              <span className="text-xs text-[#4A5D59]">
                Collection Status Only — Consult Physician for Clinical Review
              </span>
            </div>
            {reports.length === 0 ? (
              <p className="p-5 text-xs text-[#4A5D59]">No diagnostic reports queued.</p>
            ) : (
              <div className="divide-y divide-[#172C28]/10">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#172C28] flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#174C43]" />
                        {rep.reportName}
                      </p>
                      <p className="text-xs text-[#4A5D59] mt-0.5">
                        {rep.department} · Pickup: {rep.pickupDesk || 'Ground Floor Desk C'}
                      </p>
                    </div>
                    <StatusIndicator
                      tone={rep.reportStatus === 'processing' ? 'warning' : 'connected'}
                      label={rep.reportStatus.replace(/_/g, ' ')}
                    />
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

export function PatientFollowupPage() {
  const { user } = useAuth();
  const {
    followups,
    appointments,
    activePatientId,
    createFollowup,
    completeJourney,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [followupDate, setFollowupDate] = useState('2026-12-26');
  const [notes, setNotes] = useState('Routine 14-day outpatient review scheduling');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  if (loading) return <LoadingState label="Loading post-visit follow-up records..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const patientFollowups = followups.filter((f) => f.patientId === activePatientId);
  const patientApt = appointments.find((a) => a.patientId === activePatientId);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientApt) return;
    setSubmitting(true);
    setFormError(null);
    setFeedback(null);
    try {
      await createFollowup({
        patientId: activePatientId,
        appointmentId: patientApt.id,
        department: patientApt.department,
        followupDate,
        administrativeNotes: notes,
      });
      setFeedback(`Scheduled administrative follow-up for ${followupDate} in Firestore.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save follow-up.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteCycle = async () => {
    if (!activePatientId) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await completeJourney(activePatientId);
      setFeedback('Outpatient visit journey marked complete in Firestore.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to complete journey.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Continuity"
        title="Post-Visit Follow-Up"
        description="Coordinate routine administrative follow-up dates and complete outpatient journey continuity tracking."
        actions={
          user && activePatientId ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCompleteCycle()}
              className="glass-btn-sage px-4 py-2 text-xs font-medium"
            >
              Mark Visit Cycle Complete
            </button>
          ) : undefined
        }
      />

      {formError ? (
        <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-4 mb-6 text-xs text-[#B63D3D]">
          {formError}
        </div>
      ) : null}

      {feedback ? (
        <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-4 mb-6 text-xs text-[#172C28] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#174C43]" />
          <span>{feedback}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleConfirm}
          className="lg:col-span-5 border border-[#172C28]/12 bg-white p-6 space-y-5 h-fit"
        >
          <h2 className="font-display text-2xl text-[#172C28]">Schedule Follow-Up Visit</h2>
          <div>
            <label htmlFor="fu-date" className="block text-xs font-semibold text-[#172C28] mb-1.5">
              Preferred Follow-Up Date
            </label>
            <input
              id="fu-date"
              type="date"
              required
              value={followupDate}
              onChange={(e) => setFollowupDate(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="fu-notes" className="block text-xs font-semibold text-[#172C28] mb-1.5">
              Administrative Notes
            </label>
            <textarea
              id="fu-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !patientApt || !user}
            className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium"
          >
            <CalendarCheck className="w-4 h-4" />
            {submitting ? 'Confirming...' : 'Confirm Follow-Up Window'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {!user || patientFollowups.length === 0 ? (
            <EmptyState
              title="No post-visit follow-ups scheduled"
              description="Sign in and use the form on the left once an appointment exists to confirm an administrative follow-up date."
            />
          ) : (
            patientFollowups.map((fu) => (
              <div key={fu.id} className="border border-[#172C28]/12 bg-white p-6">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <p className="text-base font-semibold text-[#172C28]">{fu.department} Follow-Up</p>
                  <StatusIndicator tone="connected" label={fu.status.replace(/_/g, ' ')} />
                </div>
                <p className="text-xs font-mono text-[#4A5D59] mb-2">Date: {fu.followupDate}</p>
                <p className="text-sm text-[#4A5D59]">{fu.administrativeNotes}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PatientHumanAssistPage() {
  const { user, signInWithGoogle, signingIn } = useAuth();
  const { activePatientId, patients, createHandoff, handoffs } = useHospital();
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<'standard' | 'high' | 'critical'>('high');
  const [language, setLanguage] = useState<LanguageMode>('en-hi');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activePatient = patients.find((p) => p.id === activePatientId);
  const patientHandoffs = activePatientId
    ? handoffs.filter((h) => h.patientId === activePatientId || !h.patientId)
    : handoffs;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const h = await createHandoff({
        conversationId: `portal_handoff_${Date.now().toString(36)}`,
        patientId: activePatientId || undefined,
        reason,
        priority,
        language,
      });
      setSubmittedId(h.id);
      setReason('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit handoff request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Human Handoff"
        title="Request Human Assistance"
        description="Escalate directly to a live hospital care coordinator or front-desk supervisor with a structured summary persisted in Firestore."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 border border-[#172C28]/12 bg-white p-6 space-y-5 h-fit"
        >
          <h2 className="font-display text-2xl text-[#172C28]">
            Direct Escalation for {activePatient?.fullName ?? 'Caller'}
          </h2>

          {formError ? (
            <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-3 text-xs text-[#B63D3D]">
              {formError}
            </div>
          ) : null}

          {submitting ? (
            <div className="border border-[#174C43]/35 bg-[#DCE8DF]/55 p-3 text-xs text-[#172C28]">
              <strong>Connecting to hospital staff...</strong> Dispatching structured escalation summary.
            </div>
          ) : null}

          {submittedId ? (
            <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-3 text-xs text-[#172C28]">
              <strong>Staff assistance requested · Waiting for acknowledgment:</strong> Ticket{' '}
              <span className="font-mono">{submittedId}</span> saved to Firestore.{' '}
              <strong>Staff currently unavailable / no staff member has answered yet</strong> — if this
              is an urgent medical emergency, call <strong>112 / 108</strong> immediately or go to
              Emergency &amp; Trauma Bay (Gate 1).
            </div>
          ) : null}

          <div>
            <label htmlFor="esc-reason" className="block text-xs font-semibold text-[#172C28] mb-1.5">
              How can our care coordinator assist you?
            </label>
            <textarea
              id="esc-reason"
              required
              minLength={3}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe your scheduling exception, insurance pre-auth question, or request a callback..."
              className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="esc-prio" className="block text-xs font-semibold text-[#172C28] mb-1.5">
                Urgency
              </label>
              <select
                id="esc-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'standard' | 'high' | 'critical')}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2.5 text-sm"
              >
                <option value="standard">Standard Desk Callback</option>
                <option value="high">Priority Care Coordinator</option>
                <option value="critical">Urgent / Immediate Attention</option>
              </select>
            </div>

            <div>
              <label htmlFor="esc-lang" className="block text-xs font-semibold text-[#172C28] mb-1.5">
                Callback Language
              </label>
              <select
                id="esc-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageMode)}
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3 py-2.5 text-sm"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="en-hi">English + Hindi</option>
              </select>
            </div>
          </div>

          {!user ? (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="glass-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-medium"
            >
              Sign In with Google to Dispatch Handoff
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-danger inline-flex items-center gap-2 px-5 py-3 text-sm font-medium"
            >
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Connecting to hospital staff...' : 'Send to Human Desk'}
            </button>
          )}
        </form>

        <div className="lg:col-span-6 space-y-4">
          <h3 className="font-display text-2xl text-[#172C28]">Recent Handoff Requests</h3>
          {patientHandoffs.length === 0 ? (
            <EmptyState
              title="No active handoff tickets"
              description="Any manual escalation or safety-triggered transfer created during your session appears here."
            />
          ) : (
            patientHandoffs.map((h) => {
              const state =
                h.handoffState ||
                (h.status === 'accepted'
                  ? 'STAFF_CONNECTED'
                  : h.status === 'acknowledged'
                  ? 'ACKNOWLEDGED'
                  : h.status === 'resolved'
                  ? 'RESOLVED'
                  : 'PENDING');
              const stateLabel =
                state === 'PENDING'
                  ? `${h.priority} · Waiting for acknowledgment`
                  : state === 'ACKNOWLEDGED'
                  ? `${h.priority} · Staff acknowledged`
                  : state === 'STAFF_CONNECTED'
                  ? `${h.priority} · Staff member connected`
                  : `${h.priority} · Assistance completed`;
              return (
                <div key={h.id} className="border border-[#172C28]/12 bg-white p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs text-[#4A5D59]">{h.id}</span>
                    <StatusIndicator
                      tone={
                        state === 'RESOLVED' || state === 'STAFF_CONNECTED'
                          ? 'connected'
                          : state === 'ACKNOWLEDGED'
                          ? 'warning'
                          : 'alert'
                      }
                      label={stateLabel}
                    />
                  </div>
                  <p className="text-sm font-medium text-[#172C28]">{h.reason}</p>
                  {h.conversationSummary ? (
                    <p className="text-xs text-[#4A5D59]">{h.conversationSummary}</p>
                  ) : null}
                  {state === 'PENDING' ? (
                    <p className="text-xs text-[#B63D3D] bg-[#F9EBEB] border border-[#B63D3D]/25 p-2.5">
                      Staff assistance requested — staff currently unavailable / awaiting
                      acknowledgment. For urgent clinical help, call 112 / 108 or visit Emergency &amp;
                      Trauma Bay (Gate 1) or Reception Desk A immediately.
                    </p>
                  ) : state === 'STAFF_CONNECTED' ? (
                    <p className="text-xs text-[#174C43] bg-[#DCE8DF]/60 border border-[#174C43]/25 p-2.5">
                      Conversation transferred to verified hospital staff. AI assistant paused while
                      staff coordinates directly.
                    </p>
                  ) : null}
                  {h.assignedStaffEmail ? (
                    <p className="text-xs font-mono text-[#174C43]">
                      Assigned Coordinator: {h.assignedStaffEmail}
                    </p>
                  ) : null}
                  {h.resolutionNotes ? (
                    <p className="text-xs text-[#4A5D59] font-mono">
                      Assistance completed ({h.resolutionStatus || h.status}): {h.resolutionNotes}
                    </p>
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
