import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthorizedStaff: boolean;
  isAdmin: boolean;
  staffRole: 'admin' | 'supervisor' | 'coordinator' | 'guest';
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAuthorizedStaff, setIsAuthorizedStaff] = useState(false);
  const [staffRole, setStaffRole] = useState<'admin' | 'supervisor' | 'coordinator' | 'guest'>('guest');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setIsAuthorizedStaff(false);
        setStaffRole('guest');
        setAuthReady(true);
        return;
      }

      const isBootstrapAdmin =
        nextUser.emailVerified &&
        nextUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

      if (isBootstrapAdmin) {
        setIsAdmin(true);
        setIsAuthorizedStaff(true);
        setStaffRole('admin');
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        if (adminSnap.exists()) {
          setIsAdmin(true);
          setIsAuthorizedStaff(true);
          setStaffRole('admin');
          setAuthReady(true);
          return;
        }
      } catch (err) {
        // Non-admin users may receive permission denied when checking admins/{uid}; handle safely
        if (err instanceof Error && !err.message.includes('permission')) {
          handleFirestoreError(err, OperationType.GET, `admins/${nextUser.uid}`);
        }
      }

      try {
        const staffSnap = await getDoc(doc(db, 'staff_profiles', nextUser.uid));
        if (staffSnap.exists()) {
          const data = staffSnap.data();
          const role = data.role === 'supervisor' ? 'supervisor' : 'coordinator';
          setIsAdmin(false);
          setIsAuthorizedStaff(true);
          setStaffRole(role);
        } else {
          setIsAdmin(false);
          setIsAuthorizedStaff(false);
          setStaffRole('guest');
        }
      } catch {
        setIsAdmin(false);
        setIsAuthorizedStaff(false);
        setStaffRole('guest');
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(message);
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAuthorizedStaff,
        isAdmin,
        staffRole,
        authError,
        signingIn,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
