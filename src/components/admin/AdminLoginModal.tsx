import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  AlertCircle,
  Loader2,
  Mail,
  Smartphone,
  CheckCircle2,
  RefreshCw,
  LogOut
} from 'lucide-react';
import { motion } from 'motion/react';
import type { User as FirebaseAuthUser } from 'firebase/auth';
import { store } from '../../services/store';
import { useToast } from '../common/Toast';
import { Bingo777Logo } from '../common/Bingo777Logo';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  signInAnonymously,
  onAuthStateChanged,
  rtdb,
  rtdbRef,
  rtdbSet,
  rtdbUpdate,
  getPersistentDeviceId
} from '../../firebase';
import { UserRecord } from '../../types';

interface AdminLoginModalProps {
  currentUser?: UserRecord | null;
  onSuccess: (adminId: string, token?: string) => void;
  onCancel: () => void;
  onUserBlocked?: () => void;
}

const ALLOWED_ADMIN_GMAILS: readonly string[] = [
  'jitendrakumar888126@gmail.com',
  '0143pushpendra@gmail.com'
];

const normalizeEmail = (email?: string | null): string =>
  (email || '').trim().toLowerCase();

const isAllowedAdminGmail = (email?: string | null): boolean => {
  const clean = normalizeEmail(email);
  return clean.length > 0 && ALLOWED_ADMIN_GMAILS.includes(clean);
};

const isVerifiedGoogleSession = (fbUser: FirebaseAuthUser | null): boolean => {
  if (!fbUser || !fbUser.email) return false;
  const hasGoogleProvider = Array.isArray(fbUser.providerData)
    ? fbUser.providerData.some((p) => p?.providerId === 'google.com')
    : false;
  return hasGoogleProvider && fbUser.emailVerified !== false;
};

const sanitizeEmailKey = (email: string): string =>
  email.trim().toLowerCase().replace(/[.#$[\]/]/g, '_');

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  currentUser,
  onSuccess,
  onCancel
}) => {
  const { showToast } = useToast();
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [detectedGoogleUser, setDetectedGoogleUser] = useState<FirebaseAuthUser | null>(() => {
    const u = auth.currentUser;
    return u && isVerifiedGoogleSession(u) && isAllowedAdminGmail(u.email) ? u : null;
  });

  const currentDeviceId = getPersistentDeviceId();

  // Monitor active Firebase Google session on this device
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && isVerifiedGoogleSession(fbUser) && isAllowedAdminGmail(fbUser.email)) {
        setDetectedGoogleUser(fbUser);
      } else {
        setDetectedGoogleUser(null);
      }
    });
    return () => unsub();
  }, []);

  const completeAuthorizedGmailLogin = useCallback(
    async (fbUser: FirebaseAuthUser) => {
      const verifiedEmail = normalizeEmail(fbUser.email);
      if (!isVerifiedGoogleSession(fbUser) || !isAllowedAdminGmail(verifiedEmail)) {
        setErrorMsg(
          `Access Denied: "${verifiedEmail || 'Unknown account'}" authorized nahi hai. Sirf authorized Gmail account se hi login hoga.`
        );
        try {
          await signOut(auth);
          await signInAnonymously(auth).catch(() => {});
        } catch {}
        return;
      }

      // Confirm Google session token is live and valid on this exact device
      await fbUser.reload().catch(() => {});
      await fbUser.getIdToken(true);

      const token = 'BINGO_MASTER_2026_KEY';
      const emailKey = sanitizeEmailKey(verifiedEmail);
      const activeUid = currentUser?.uid || localStorage.getItem('bingo777_active_uid');
      const now = Date.now();

      sessionStorage.setItem('bingo777_master_admin_token', token);
      localStorage.setItem('bingo777_master_admin_token', token);
      sessionStorage.setItem('bingo777_admin_gmail', verifiedEmail);
      localStorage.setItem('bingo777_admin_gmail', verifiedEmail);
      localStorage.setItem('bingo777_admin_gmail_device_id', currentDeviceId);

      // Persist Gmail + Device binding in Firebase RTDB
      await rtdbUpdate(rtdbRef(rtdb, `admin_gmail_sessions/${emailKey}`), {
        email: verifiedEmail,
        firebaseUid: fbUser.uid,
        displayName: fbUser.displayName || verifiedEmail,
        deviceId: currentDeviceId,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : 'unknown',
        lastVerifiedAt: now,
        active: true
      }).catch(() => {});

      await rtdbSet(rtdbRef(rtdb, `master_admins/${emailKey}`), true).catch(() => {});

      if (activeUid) {
        await rtdbUpdate(rtdbRef(rtdb, `users/${activeUid}`), {
          isAdmin: true,
          role: 'master_admin',
          adminGmail: verifiedEmail,
          boundDeviceId: currentDeviceId,
          lastUsedDeviceId: currentDeviceId,
          lastLogin: now,
          isOnline: true
        }).catch(() => {});

        await rtdbSet(rtdbRef(rtdb, `master_admins/${activeUid}`), true).catch(() => {});

        store.updateUserFromFirestore({
          uid: activeUid,
          isAdmin: true,
          role: 'master_admin',
          boundDeviceId: currentDeviceId,
          lastUsedDeviceId: currentDeviceId
        });
      }

      store.logAudit({
        actor: verifiedEmail,
        category: 'AUTH',
        action: 'MASTER_ADMIN_GMAIL_LOGIN',
        details: `Admin authenticated via Google Gmail (${verifiedEmail}) on Device: ${currentDeviceId}.`,
        outcome: 'SUCCESS'
      });

      showToast(`Welcome Admin (${verifiedEmail})! Verified on this device.`, 'success');
      onSuccess(verifiedEmail, token);
    },
    [currentDeviceId, currentUser?.uid, onSuccess, showToast]
  );

  const handleGoogleSignIn = async (forceAccountSelect: boolean = true) => {
    if (isVerifying) return;
    setErrorMsg('');
    setIsVerifying(true);

    try {
      googleProvider.setCustomParameters({
        prompt: forceAccountSelect ? 'select_account' : 'consent'
      });

      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const email = normalizeEmail(fbUser?.email);

      if (!fbUser || !isVerifiedGoogleSession(fbUser) || !isAllowedAdminGmail(email)) {
        store.logAudit({
          actor: email || 'unknown_google_user',
          category: 'AUTH',
          action: 'MASTER_ADMIN_GMAIL_DENIED',
          details: `Unauthorized Gmail login attempt (${email || 'none'}) blocked on Device: ${currentDeviceId}.`,
          outcome: 'DENIED'
        });

        await signOut(auth).catch(() => {});
        await signInAnonymously(auth).catch(() => {});
        setDetectedGoogleUser(null);

        setErrorMsg(
          `Access Denied: ${email || 'Selected account'} Admin ke liye authorized nahi hai. Sirf authorized Gmail account (jo is device me login ho) se hi Admin open hoga.`
        );
        return;
      }

      setDetectedGoogleUser(fbUser);
      await completeAuthorizedGmailLogin(fbUser);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google Sign-In cancel kar diya gaya. Admin login ke liye is device me logged-in authorized Gmail select karein.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Browser ne Google Sign-In popup block kar diya hai. Popup allow karke dubara try karein.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg('Current domain Firebase Auth Authorized Domains me added nahi hai.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network error. Internet connection check karke dubara try karein.');
      } else {
        setErrorMsg('Google Gmail verification fail ho gayi. Is device me authorized Gmail account login karke dubara try karein.');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleContinueWithDetectedGmail = async () => {
    if (isVerifying || !detectedGoogleUser) return;
    setErrorMsg('');
    setIsVerifying(true);
    try {
      await completeAuthorizedGmailLogin(detectedGoogleUser);
    } catch {
      setDetectedGoogleUser(null);
      setErrorMsg('Session expire ho gaya hai. Kripya dubara Google se sign in karein.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSignOutDetectedGmail = async () => {
    if (isVerifying) return;
    setErrorMsg('');
    try {
      await signOut(auth);
      await signInAnonymously(auth).catch(() => {});
      setDetectedGoogleUser(null);
      showToast('Gmail account signed out from Admin Login.', 'info');
    } catch {}
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ type: 'spring', stiffness: 360, damping: 27 }}
        className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-6 shadow-2xl space-y-5"
      >
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Bingo777Logo size="xl" variant="badge" />
          </div>
          <h2 className="font-brand font-black text-xl text-slate-100 tracking-wider">
            ADMIN GMAIL LOGIN
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sirf authorized Admin Gmail accounts jo is device me Google par logged-in hain, wahi Admin Panel access kar sakte hain.
          </p>
        </div>

        {/* Device & Session Info */}
        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center space-x-1.5">
              <Smartphone className="w-3.5 h-3.5 text-amber-400" />
              <span>Current Device ID:</span>
            </span>
            <span
              className="font-mono text-[10px] text-emerald-400 max-w-[180px] truncate"
              title={currentDeviceId}
            >
              {currentDeviceId}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center space-x-1.5">
              <Mail className="w-3.5 h-3.5 text-amber-400" />
              <span>Verification Method:</span>
            </span>
            <span className="font-bold text-amber-300">Device Google Sign-In Only</span>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug font-medium">{errorMsg}</span>
          </div>
        )}

        {/* Active Verified Gmail Card on This Device */}
        {detectedGoogleUser && detectedGoogleUser.email ? (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center space-x-1.5 text-[11px] font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Authorized Gmail Detected on Device</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOutDetectedGmail}
                  disabled={isVerifying}
                  className="text-[11px] text-slate-400 hover:text-rose-400 flex items-center space-x-1 transition"
                  title="Sign out Gmail"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
              <div className="flex items-center space-x-3 pt-1">
                {detectedGoogleUser.photoURL ? (
                  <img
                    src={detectedGoogleUser.photoURL}
                    alt="Admin"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full border border-emerald-400/40 object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-black text-sm">
                    {detectedGoogleUser.email.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-100 truncate">
                    {detectedGoogleUser.displayName || 'Authorized Admin'}
                  </p>
                  <p className="text-[11px] font-mono text-emerald-300 truncate">
                    {detectedGoogleUser.email}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinueWithDetectedGmail}
              disabled={isVerifying}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 active:scale-[0.98] text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 flex items-center justify-center space-x-2 transition disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Verifying Device Session...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-slate-950" />
                  <span>Enter Admin Panel</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleGoogleSignIn(true)}
              disabled={isVerifying}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center space-x-2 transition disabled:opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Switch Gmail Account</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleGoogleSignIn(true)}
              disabled={isVerifying}
              className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 font-black text-xs shadow-lg flex items-center justify-center space-x-2.5 transition disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-900" />
                  <span>Verifying Gmail Account...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Sign in with Google (Gmail)</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-slate-500 leading-relaxed">
              Google Sign-In ke through sirf is device me logged-in authorized Admin Gmail verify hoga. Password ya manual email entry disabled hai.
            </p>
          </div>
        )}

        {/* Cancel Action */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isVerifying}
            className="w-full py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 font-bold text-xs transition disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
