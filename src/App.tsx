import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ClipboardList,
  FlaskConical,
  GitBranch,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Mic,
  PhoneCall,
  Receipt,
  Settings,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { PortalShell, type NavItem } from './components/layout/PortalShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoadingState } from './components/ui/StateViews';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { HospitalProvider, useHospital } from './contexts/HospitalContext';
import { LandingPage } from './pages/LandingPage';
import { StaffAuthGuard } from './pages/staff/StaffLoginPage';

// Route-based lazy code splitting for patient & staff workspaces
const VoiceReceptionistPage = lazy(() =>
  import('./pages/patient/VoiceReceptionistPage').then((m) => ({
    default: m.VoiceReceptionistPage,
  }))
);
const PatientVerifyPage = lazy(() =>
  import('./pages/patient/PatientVerifyPage').then((m) => ({ default: m.PatientVerifyPage }))
);
const PatientAppointmentsPage = lazy(() =>
  import('./pages/patient/PatientAppointmentsPage').then((m) => ({
    default: m.PatientAppointmentsPage,
  }))
);
const PatientPrepPage = lazy(() =>
  import('./pages/patient/PatientPrepCheckinPage').then((m) => ({ default: m.PatientPrepPage }))
);
const PatientCheckinPage = lazy(() =>
  import('./pages/patient/PatientPrepCheckinPage').then((m) => ({
    default: m.PatientCheckinPage,
  }))
);
const PatientBillingPage = lazy(() =>
  import('./pages/patient/PatientBillingFollowupHumanPages').then((m) => ({
    default: m.PatientBillingPage,
  }))
);
const PatientFollowupPage = lazy(() =>
  import('./pages/patient/PatientBillingFollowupHumanPages').then((m) => ({
    default: m.PatientFollowupPage,
  }))
);
const PatientHumanAssistPage = lazy(() =>
  import('./pages/patient/PatientBillingFollowupHumanPages').then((m) => ({
    default: m.PatientHumanAssistPage,
  }))
);

const StaffLoginPage = lazy(() =>
  import('./pages/staff/StaffLoginPage').then((m) => ({ default: m.StaffLoginPage }))
);
const StaffOverviewPage = lazy(() =>
  import('./pages/staff/StaffOverviewAndCallsPages').then((m) => ({
    default: m.StaffOverviewPage,
  }))
);
const StaffActiveCallsPage = lazy(() =>
  import('./pages/staff/StaffOverviewAndCallsPages').then((m) => ({
    default: m.StaffActiveCallsPage,
  }))
);
const StaffJourneysPage = lazy(() =>
  import('./pages/staff/StaffJourneyAndAppointmentsPages').then((m) => ({
    default: m.StaffJourneysPage,
  }))
);
const StaffAppointmentsPage = lazy(() =>
  import('./pages/staff/StaffJourneyAndAppointmentsPages').then((m) => ({
    default: m.StaffAppointmentsPage,
  }))
);
const StaffEscalationsPage = lazy(() =>
  import('./pages/staff/StaffEscalationsAndKnowledgePages').then((m) => ({
    default: m.StaffEscalationsPage,
  }))
);
const StaffKnowledgePage = lazy(() =>
  import('./pages/staff/StaffEscalationsAndKnowledgePages').then((m) => ({
    default: m.StaffKnowledgePage,
  }))
);
const StaffAuditPage = lazy(() =>
  import('./pages/staff/StaffAuditEvalHealthPages').then((m) => ({ default: m.StaffAuditPage }))
);
const StaffEvalPage = lazy(() =>
  import('./pages/staff/StaffAuditEvalHealthPages').then((m) => ({ default: m.StaffEvalPage }))
);
const StaffHealthPage = lazy(() =>
  import('./pages/staff/StaffAuditEvalHealthPages').then((m) => ({ default: m.StaffHealthPage }))
);
const StaffSettingsPage = lazy(() =>
  import('./pages/staff/StaffSettingsPage').then((m) => ({ default: m.StaffSettingsPage }))
);

const PATIENT_NAV: NavItem[] = [
  { to: '/patient/voice', label: 'Voice Receptionist', icon: Mic },
  { to: '/patient/verify', label: 'Verify & Register', icon: UserCheck },
  { to: '/patient/appointments', label: 'Appointments', icon: Calendar },
  { to: '/patient/prep', label: 'Pre-Visit Prep', icon: CheckSquare },
  { to: '/patient/checkin', label: 'Check-In & Queue', icon: MapPin },
  { to: '/patient/billing', label: 'Billing & Reports', icon: Receipt },
  { to: '/patient/followup', label: 'Post-Visit Follow-Up', icon: CalendarCheck },
  { to: '/patient/human', label: 'Human Assistance', icon: UserPlus },
];

const STAFF_NAV: NavItem[] = [
  { to: '/staff/overview', label: 'Operations Overview', icon: LayoutDashboard },
  { to: '/staff/calls', label: 'Active Calls', icon: PhoneCall },
  { to: '/staff/journeys', label: 'Patient Journeys', icon: GitBranch },
  { to: '/staff/appointments', label: 'Appointments & Queue', icon: ClipboardList },
  { to: '/staff/escalations', label: 'Escalation Inbox', icon: Inbox },
  { to: '/staff/knowledge', label: 'Hospital Knowledge', icon: BookOpen },
  { to: '/staff/audit', label: 'Audit History', icon: History },
  { to: '/staff/eval', label: 'Observability & Eval', icon: FlaskConical },
  { to: '/staff/health', label: 'System Health', icon: Activity },
  { to: '/staff/settings', label: 'Settings', icon: Settings },
];

function PatientNotificationCenter() {
  const { user } = useAuth();
  const { notifications, activePatientId, markNotificationRead } = useHospital();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  const patientNotifs = activePatientId
    ? notifications.filter((n) => n.patientId === activePatientId)
    : notifications;
  const unreadCount = patientNotifs.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="glass-btn relative px-2.5 py-1.5 inline-flex items-center gap-1.5 min-h-[36px]"
      >
        <Bell className="w-3.5 h-3.5 text-[#174C43]" />
        <span className="font-mono text-[11px] tabular-nums">{unreadCount}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="In-app patient notifications"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] border border-[#172C28]/18 bg-white shadow-xl z-50"
        >
          <div className="px-4 py-2.5 border-b border-[#172C28]/10 bg-[#F5F3ED]/70 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#172C28]">In-App Notifications</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#4A5D59] hover:text-[#172C28]"
            >
              Close
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-[#172C28]/10">
            {patientNotifs.length === 0 ? (
              <p className="p-4 text-xs text-[#4A5D59]">
                No synthetic in-app notifications for this patient yet.
              </p>
            ) : (
              patientNotifs.slice(0, 8).map((n) => (
                <div key={n.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172C28]">{n.title}</span>
                    {!n.read ? (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="text-[11px] text-[#174C43] underline underline-offset-2 shrink-0"
                      >
                        Mark read
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] text-[#4A5D59]">Read</span>
                    )}
                  </div>
                  <p className="text-[#4A5D59] leading-relaxed">{n.message}</p>
                </div>
              ))
            )}
          </div>
          <div className="px-4 py-2 border-t border-[#172C28]/10 bg-[#F5F3ED]/40 text-right">
            <Link
              to="/patient/checkin"
              onClick={() => setOpen(false)}
              className="text-[11px] font-medium text-[#174C43] hover:underline"
            >
              View Check-In &amp; Alerts
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PatientPortalLayout() {
  const { user, authReady, signingIn, signInWithGoogle, signOutUser } = useAuth();
  const { patients, activePatientId, setActivePatientId } = useHospital();

  return (
    <PortalShell
      portalTitle="Patient Portal"
      switchLabel="Switch to Staff Platform"
      switchTo="/staff/login"
      navItems={PATIENT_NAV}
      topRight={
        <div className="flex items-center gap-2.5 text-xs">
          {patients.length > 0 ? (
            <div className="flex items-center gap-2">
              <label htmlFor="patient-switcher" className="text-[#4A5D59] hidden sm:inline">
                Patient:
              </label>
              <select
                id="patient-switcher"
                value={activePatientId}
                onChange={(e) => setActivePatientId(e.target.value)}
                className="border border-[#172C28]/20 bg-white px-2.5 py-1.5 text-xs text-[#172C28] max-w-[180px]"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.mrn})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <PatientNotificationCenter />

          {authReady ? (
            user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 whitespace-nowrap min-h-[36px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{user.email}</span>
                <span className="md:hidden">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="glass-btn-primary px-3 py-1.5 font-medium whitespace-nowrap min-h-[36px]"
              >
                {signingIn ? 'Signing In...' : 'Sign In with Google'}
              </button>
            )
          ) : null}
        </div>
      }
    >
      {authReady && !user ? (
        <div className="border border-[#172C28]/15 bg-white px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-xs text-[#4A5D59] leading-relaxed">
            <strong className="text-[#172C28]">Firestore Session Notice:</strong> Public hospital
            departments, doctors, available slots, and policies are readable now. Sign in with
            Google to bind private synthetic patient records, persistent appointments, check-ins, and
            billing in Firebase Firestore.
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="glass-btn-primary px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Opening Sign-In...' : 'Sign In with Google'}
          </button>
        </div>
      ) : null}
      <Suspense fallback={<LoadingState label="Loading patient workspace..." />}>
        <Outlet />
      </Suspense>
    </PortalShell>
  );
}

function StaffPortalLayout() {
  const { user, isAdmin, staffRole, signOutUser } = useAuth();
  const { handoffs } = useHospital();
  const pendingEscalations = handoffs.filter(
    (h) => (h.handoffState || 'PENDING') === 'PENDING' && h.status === 'open'
  ).length;

  return (
    <StaffAuthGuard>
      <PortalShell
        portalTitle="Staff Operations Platform"
        switchLabel="Switch to Patient Portal"
        switchTo="/patient/voice"
        navItems={STAFF_NAV}
        topRight={
          <div className="flex items-center gap-3 text-xs">
            {pendingEscalations > 0 ? (
              <Link
                to="/staff/escalations"
                className="glass-btn-danger-soft px-2.5 py-1.5 font-mono text-[11px] tabular-nums whitespace-nowrap"
              >
                {pendingEscalations} Pending Alert{pendingEscalations > 1 ? 's' : ''}
              </Link>
            ) : null}
            <span className="text-[#4A5D59] hidden sm:inline">
              {user?.email} · {isAdmin ? 'Admin' : staffRole}
            </span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 whitespace-nowrap min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        }
      >
        <Suspense fallback={<LoadingState label="Loading staff module..." />}>
          <Outlet />
        </Suspense>
      </PortalShell>
    </StaffAuthGuard>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HospitalProvider>
          <BrowserRouter>
            <Suspense fallback={<LoadingState label="Loading AURA Care AI..." />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />

                {/* Patient Portal */}
                <Route path="/patient" element={<PatientPortalLayout />}>
                  <Route index element={<Navigate to="/patient/voice" replace />} />
                  <Route path="voice" element={<VoiceReceptionistPage />} />
                  <Route path="verify" element={<PatientVerifyPage />} />
                  <Route path="appointments" element={<PatientAppointmentsPage />} />
                  <Route path="prep" element={<PatientPrepPage />} />
                  <Route path="checkin" element={<PatientCheckinPage />} />
                  <Route path="billing" element={<PatientBillingPage />} />
                  <Route path="followup" element={<PatientFollowupPage />} />
                  <Route path="human" element={<PatientHumanAssistPage />} />
                </Route>

                {/* Staff Platform */}
                <Route path="/staff/login" element={<StaffLoginPage />} />
                <Route path="/staff" element={<StaffPortalLayout />}>
                  <Route index element={<Navigate to="/staff/overview" replace />} />
                  <Route path="overview" element={<StaffOverviewPage />} />
                  <Route path="calls" element={<StaffActiveCallsPage />} />
                  <Route path="journeys" element={<StaffJourneysPage />} />
                  <Route path="appointments" element={<StaffAppointmentsPage />} />
                  <Route path="escalations" element={<StaffEscalationsPage />} />
                  <Route path="knowledge" element={<StaffKnowledgePage />} />
                  <Route path="audit" element={<StaffAuditPage />} />
                  <Route path="eval" element={<StaffEvalPage />} />
                  <Route path="health" element={<StaffHealthPage />} />
                  <Route path="settings" element={<StaffSettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </HospitalProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
