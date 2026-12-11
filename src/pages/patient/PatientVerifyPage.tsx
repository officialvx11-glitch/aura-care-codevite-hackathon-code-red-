import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, ShieldAlert, UserCheck, UserPlus } from 'lucide-react';
import { LANGUAGE_LABELS, type ConsentFlags, type LanguageMode } from '../../../shared/types';
import { JourneyTimelinePanel } from '../../components/journey/JourneyTimelinePanel';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusIndicator } from '../../components/ui/StatusIndicator';
import { useAuth } from '../../contexts/AuthContext';
import { useHospital } from '../../contexts/HospitalContext';

export function PatientVerifyPage() {
  const { user, signInWithGoogle, signingIn } = useAuth();
  const {
    patients,
    journeys,
    verificationSessions,
    activePatientId,
    setActivePatientId,
    verifyPatient,
    registerPatient,
    saveIntake,
    updateJourneyConsent,
    loading,
    error,
    refreshAll,
  } = useHospital();

  const [mode, setMode] = useState<'verify' | 'register'>('verify');

  // Demo verify form
  const [verifyPhone, setVerifyPhone] = useState('+91-98000-10001');
  const [verifyDob, setVerifyDob] = useState('1984-05-14');
  const [demoOtpCode, setDemoOtpCode] = useState('123456');

  // Register form
  const [fullName, setFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDob, setRegDob] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageMode>('en-hi');
  const [emergencyContact, setEmergencyContact] = useState('');

  // Intake form
  const [intakeText, setIntakeText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activePatient = patients.find((p) => p.id === activePatientId);
  const activeJourney = journeys.find((j) => j.patientId === activePatientId);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await verifyPatient({
        phone: verifyPhone,
        dob: verifyDob,
        demoOtpCode: demoOtpCode.trim() || undefined,
      });
      setFeedback(`${res.notice} Verified ${res.patient.fullName} (${res.patient.mrn}).`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to verify synthetic profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await registerPatient({
        fullName,
        phone: regPhone,
        dob: regDob,
        preferredLanguage,
        emergencyContact: emergencyContact || undefined,
      });
      setFeedback(
        `Registered synthetic patient ${res.patient.fullName} with MRN ${res.patient.mrn} in Firestore.`
      );
      setFullName('');
      setRegPhone('');
      setRegDob('');
      setEmergencyContact('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || !intakeText.trim()) return;
    setFormError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await saveIntake({
        patientId: activePatient.id,
        intakeSummary: intakeText.trim(),
      });
      setFeedback(
        `Saved administrative intake (Context v${res.contextVersion}; any prior unconsumed confirmations expired).`
      );
      setIntakeText('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save intake.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading synthetic patient registry..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  if (!user) {
    return (
      <div>
        <PageHeader
          kicker="Patient Portal · Identity & Registration"
          title="Patient Verification & Registration"
          description="Verify a synthetic identity or register a new synthetic patient record persisted under your Firebase account."
        />
        <EmptyState
          title="Sign in required for private patient records"
          description="Patient ownership enforcement requires Firebase Authentication before reading, verifying, or registering synthetic records in Firestore."
          action={
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="glass-btn-primary px-5 py-2.5 text-xs font-medium"
            >
              {signingIn ? 'Opening Sign-In...' : 'Sign In with Google'}
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        kicker="Patient Portal · Identity & Registration"
        title="Patient Verification & Registration"
        description="Complete clearly labeled demo identity verification against your Firestore patient records, register a new synthetic patient, or update administrative intake notes."
      />

      <div className="border border-[#172C28]/15 bg-[#EBE7DD]/60 px-5 py-3.5 mb-6 flex items-start gap-3 text-xs text-[#172C28]">
        <ShieldAlert className="w-4 h-4 text-[#174C43] shrink-0 mt-0.5" />
        <p>
          <strong>Demo Identity Verification Notice:</strong> Phone + Date of Birth matching and
          the simulated demo OTP (<span className="font-mono">123456</span>) are strictly for
          synthetic prototype workflow testing. This is <strong>not</strong> production OTP or
          clinical identity authentication; real access control relies on your signed-in Firebase
          account and Firestore ownership rules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-6">
          <div className="border border-[#172C28]/12 bg-white p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-[#172C28]/10 pb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('verify');
                  setFormError(null);
                  setFeedback(null);
                }}
                className={`px-4 py-2 text-xs font-semibold ${
                  mode === 'verify' ? 'glass-btn-primary' : 'glass-btn-subtle'
                }`}
              >
                Demo Identity Verification
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setFormError(null);
                  setFeedback(null);
                }}
                className={`px-4 py-2 text-xs font-semibold ${
                  mode === 'register' ? 'glass-btn-primary' : 'glass-btn-subtle'
                }`}
              >
                Register Synthetic Patient
              </button>
            </div>

            {formError ? (
              <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-3 text-xs text-[#B63D3D]">
                {formError}
              </div>
            ) : null}

            {feedback ? (
              <div className="border border-[#174C43]/35 bg-[#DCE8DF]/60 p-3 text-xs text-[#172C28] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#174C43] shrink-0" />
                <span>{feedback}</span>
              </div>
            ) : null}

            {mode === 'verify' ? (
              <form onSubmit={handleVerify} className="space-y-4">
                <h2 className="font-display text-2xl text-[#172C28]">
                  Verify Existing Synthetic Record
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="v-phone"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Registered Phone
                    </label>
                    <input
                      id="v-phone"
                      required
                      value={verifyPhone}
                      onChange={(e) => setVerifyPhone(e.target.value)}
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="v-dob"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Date of Birth
                    </label>
                    <input
                      id="v-dob"
                      type="date"
                      required
                      value={verifyDob}
                      onChange={(e) => setVerifyDob(e.target.value)}
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="v-otp"
                    className="block text-xs font-semibold text-[#172C28] mb-1.5"
                  >
                    Simulated Demo Verification Code (Demo Only: <span className="font-mono">123456</span>)
                  </label>
                  <input
                    id="v-otp"
                    value={demoOtpCode}
                    onChange={(e) => setDemoOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="glass-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-medium"
                >
                  <UserCheck className="w-4 h-4" />
                  {submitting ? 'Verifying...' : 'Run Demo Verification'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <h2 className="font-display text-2xl text-[#172C28]">
                  Create Synthetic Patient Profile
                </h2>

                <div>
                  <label
                    htmlFor="r-name"
                    className="block text-xs font-semibold text-[#172C28] mb-1.5"
                  >
                    Synthetic Full Name
                  </label>
                  <input
                    id="r-name"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kabir Verma (Synthetic)"
                    className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="r-phone"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Phone Number
                    </label>
                    <input
                      id="r-phone"
                      required
                      minLength={8}
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+91-98000-22222"
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="r-dob"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Date of Birth
                    </label>
                    <input
                      id="r-dob"
                      type="date"
                      required
                      value={regDob}
                      onChange={(e) => setRegDob(e.target.value)}
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="r-lang"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Preferred Language
                    </label>
                    <select
                      id="r-lang"
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value as LanguageMode)}
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
                    >
                      {(Object.keys(LANGUAGE_LABELS) as LanguageMode[]).map((m) => (
                        <option key={m} value={m}>
                          {LANGUAGE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="r-emerg"
                      className="block text-xs font-semibold text-[#172C28] mb-1.5"
                    >
                      Emergency Contact
                    </label>
                    <input
                      id="r-emerg"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="Synthetic Contact"
                      className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="glass-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm font-medium"
                >
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Registering...' : 'Register in Firestore'}
                </button>
              </form>
            )}
          </div>

          {activePatient ? (
            <form
              onSubmit={handleSaveIntake}
              className="border border-[#172C28]/12 bg-white p-6 space-y-4"
            >
              <h3 className="font-display text-xl text-[#172C28]">
                Administrative Intake — {activePatient.fullName}
              </h3>
              <p className="text-xs text-[#4A5D59]">
                Current intake: {activePatient.intakeSummary || 'None recorded yet.'} (Context v
                {activePatient.contextVersion})
              </p>
              <textarea
                rows={2}
                required
                minLength={3}
                value={intakeText}
                onChange={(e) => setIntakeText(e.target.value)}
                placeholder="Administrative visit purpose (e.g., wheelchair assistance at Gate 2, fasting blood draw coordination)..."
                className="w-full border border-[#172C28]/20 bg-[#F5F3ED] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="glass-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Save Intake Notes
              </button>
            </form>
          ) : null}
        </div>

        {/* Owned Synthetic Profiles */}
        <div className="lg:col-span-6 space-y-6">
          <div className="border border-[#172C28]/12 bg-white p-6">
            <h2 className="font-display text-2xl text-[#172C28] mb-1">
              Owned Synthetic Profiles ({patients.length})
            </h2>
            <p className="text-xs text-[#4A5D59] mb-5">
              Profiles scoped to your Firebase session (or all AURA Demo Hospital patients for
              authorized staff).
            </p>

            {patients.length === 0 ? (
              <EmptyState
                title="No synthetic profiles on this account yet"
                description="Register a new synthetic patient on the left, or ask staff to seed AURA Demo Hospital from Operations Overview."
              />
            ) : (
              <div className="divide-y divide-[#172C28]/10 border-t border-[#172C28]/10 max-h-[420px] overflow-y-auto">
                {patients.map((p) => {
                  const isSelected = p.id === activePatientId;
                  return (
                    <div
                      key={p.id}
                      className={`py-3.5 flex items-center justify-between gap-4 ${
                        isSelected ? 'bg-[#DCE8DF]/35 -mx-3 px-3' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <p className="text-sm font-semibold text-[#172C28] truncate">
                            {p.fullName}
                          </p>
                          <StatusIndicator tone="connected" label="Verified" />
                        </div>
                        <p className="text-xs text-[#4A5D59] font-mono mt-1 tabular-nums">
                          {p.mrn} · {p.phone} · DOB {p.dob}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePatientId(p.id);
                          setVerifyPhone(p.phone);
                          setVerifyDob(p.dob);
                        }}
                        className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                          isSelected ? 'glass-btn-primary' : 'glass-btn'
                        }`}
                      >
                        {isSelected ? 'Active Profile' : 'Select Profile'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {verificationSessions.length > 0 ? (
            <div className="border border-[#172C28]/12 bg-white p-6">
              <h3 className="text-sm font-semibold text-[#172C28] mb-3">
                Recent Demo Verification Sessions
              </h3>
              <div className="space-y-2 text-xs">
                {verificationSessions.slice(0, 4).map((vs) => (
                  <div
                    key={vs.id}
                    className="flex items-center justify-between border border-[#172C28]/10 bg-[#F5F3ED]/60 px-3 py-2"
                  >
                    <span className="font-mono text-[#172C28]">
                      {vs.patientId} · {vs.method}
                    </span>
                    <span className="text-[#174C43]">Demo Verified</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {activeJourney ? (
        <div className="mt-8">
          <JourneyTimelinePanel
            journey={activeJourney}
            mode="patient"
            onToggleConsent={async (key: keyof ConsentFlags, nextValue: boolean) => {
              await updateJourneyConsent(activeJourney.patientId, { [key]: nextValue });
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
