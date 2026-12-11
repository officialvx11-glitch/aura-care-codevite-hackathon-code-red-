import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertTriangle, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader';
import { LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../../contexts/AuthContext';

export function StaffAuthGuard({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F3ED] p-10">
        <LoadingState label="Verifying Firebase Staff Authentication..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/staff/login" replace />;
  }

  return <>{children}</>;
}

export function StaffLoginPage() {
  const {
    user,
    authReady,
    isAdmin,
    staffRole,
    authError,
    signingIn,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  if (authReady && user) {
    return <Navigate to="/staff/overview" replace />;
  }

  return (
    <div className="min-h-screen bg-[#F5F3ED] text-[#172C28] flex flex-col">
      <PublicHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6">
          <p className="text-xs font-medium text-[#4A5D59] mb-3">
            AURA Staff &amp; Supervisor Platform
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[#172C28] leading-[1.08] mb-5">
            Authorized staff oversight for autonomous reception.
          </h1>
          <p className="text-sm sm:text-base text-[#4A5D59] leading-relaxed mb-6">
            Sign in with Firebase Authentication to inspect live voice calls, manage the
            human escalation inbox, audit safety gate decisions, update grounded hospital
            policies, and run live evaluation suites.
          </p>
          <div className="border-t border-[#172C28]/12 pt-5 space-y-2 text-xs text-[#4A5D59]">
            <p className="flex items-center gap-2 text-[#172C28] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#174C43]" />
              Firebase Authentication + Hardened Firestore RBAC
            </p>
            <p>
              Synthetic-data prototype environment. No real patient health information is
              stored.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 border border-[#172C28]/12 bg-white p-8">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#174C43] mb-4">
            <Lock className="w-4 h-4" />
            <span>Staff Sign-In</span>
          </div>

          <h2 className="font-display text-3xl text-[#172C28] mb-2">
            Hospital Supervisor Access
          </h2>
          <p className="text-xs text-[#4A5D59] leading-relaxed mb-6">
            Authenticate using your verified Google workspace account via Firebase popup sign-in.
          </p>

          {authError ? (
            <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-3.5 mb-5 flex items-start gap-2.5 text-xs text-[#172C28]">
              <AlertTriangle className="w-4 h-4 text-[#B63D3D] shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          ) : null}

          {!authReady ? (
            <LoadingState label="Initializing Firebase Authentication..." />
          ) : user ? (
            <div className="space-y-4">
              <p className="text-xs text-[#4A5D59]">
                Signed in as <strong className="text-[#172C28]">{user.email}</strong> (
                {isAdmin ? 'Admin' : staffRole})
              </p>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="glass-btn w-full py-2.5 text-xs font-medium"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="glass-btn-primary w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm font-medium"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google'}
            </button>
          )}

          <div className="mt-6 pt-5 border-t border-[#172C28]/10 flex items-center justify-between text-xs text-[#4A5D59]">
            <span>Need patient demo access?</span>
            <Link to="/patient/voice" className="text-[#174C43] font-medium hover:underline">
              Open Patient Portal
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
