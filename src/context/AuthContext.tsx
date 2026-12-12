import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import {
  activeFirebaseProjectId,
  auth as firebaseAuth,
  isFirebaseConfigured,
} from '../firebase';
import {
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User,
} from 'firebase/auth';
import { authService, AuthUser, AuthSession, isVerifiedAdmin } from '../services/authService';
import {
  cloudProviderService,
  OAuthPendingExternalFlowError,
} from '../services/cloudProviderService';
import { databaseService } from '../services/databaseService';

export type { AuthUser, AuthSession };

interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isInitializing: boolean;
  isFirebaseConfigured: boolean;
  firebaseProjectId: string;
  sessionError: string | null;
  availableUsers: AuthUser[];
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signupWithEmail: (email: string, password: string, name: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  switchAccount: (userId: string) => Promise<void>;
  logout: () => void;
  clearSessionError: () => void;
  refreshAvailableUsers: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isInitializing, setIsInitializing] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [availableUsers, setAvailableUsers] = useState<AuthUser[]>([]);

  const refreshAvailableUsers = useCallback(() => {
    try {
      const users = authService.getAvailableUsers();
      setAvailableUsers(users);
    } catch (e) {
      console.warn('Failed to refresh available users:', e);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    if (!isFirebaseConfigured || !firebaseAuth) {
      void authService
        .ensureVaultInitialized()
        .then(() => authService.validateSession())
        .then((active) => {
          if (!isMounted) return;
          if (active) {
            setUser(active.user);
            setSession(active.session);
          } else {
            setUser(null);
            setSession(null);
          }
          setSessionError(null);
        })
        .catch((err) => {
          console.error('Local vault init failed:', err);
          if (isMounted) {
            setUser(null);
            setSession(null);
          }
        })
        .finally(() => {
          if (isMounted) {
            refreshAvailableUsers();
            setIsInitializing(false);
          }
        });
      return () => {
        isMounted = false;
      };
    }

    // Complete any pending mobile signInWithRedirect result
    void getRedirectResult(firebaseAuth)
      .then(async (redirectCred) => {
        if (!isMounted || !redirectCred?.user?.email) return;
        const idToken = await redirectCred.user.getIdToken();
        const res = await authService.authenticateFromVerifiedOAuth({
          uid: redirectCred.user.uid,
          email: redirectCred.user.email,
          displayName: redirectCred.user.displayName,
          idToken,
          emailVerified: redirectCred.user.emailVerified,
          photoUrl: redirectCred.user.photoURL,
        });
        if (isMounted) {
          setUser(res.user);
          setSession(res.session);
          setSessionError(null);
          refreshAvailableUsers();
          void databaseService.syncUserProfile(res.user).catch((err) => {
            console.warn('Profile sync warning:', err);
          });
        }
      })
      .catch((err: unknown) => {
        console.warn('Redirect sign-in check warning:', err);
      });

    const completeNativePkceLogin = async () => {
      try {
        const pending = await cloudProviderService.completePendingFirebaseGoogleLogin();
        if (!isMounted || !pending?.idToken) return;
        const credential = GoogleAuthProvider.credential(pending.idToken);
        await signInWithCredential(firebaseAuth, credential);
      } catch (err: unknown) {
        if (isMounted) {
          setSessionError(err instanceof Error ? err.message : 'Google Sign-In failed.');
        }
      }
    };
    void completeNativePkceLogin();
    const onOAuthEvent = () => void completeNativePkceLogin();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void completeNativePkceLogin();
      }
    };
    window.addEventListener('drivehub-oauth-callback', onOAuthEvent);
    window.addEventListener('focus', onOAuthEvent);
    document.addEventListener('visibilitychange', onVisibility);

    const unsubscribeFirebase = onAuthStateChanged(firebaseAuth, async (fbUser: User | null) => {
      if (!isMounted) return;
      try {
        await authService.ensureVaultInitialized();
        if (fbUser && fbUser.email) {
          const idToken = await fbUser.getIdToken();
          const res = await authService.authenticateFromVerifiedOAuth({
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            idToken,
            emailVerified: fbUser.emailVerified,
            photoUrl: fbUser.photoURL,
          });
          if (isMounted) {
            setUser(res.user);
            setSession(res.session);
            setSessionError(null);
            refreshAvailableUsers();
            void databaseService.syncUserProfile(res.user).catch((err) => {
              console.warn('Profile sync warning:', err);
            });
          }
        } else {
          const active = await authService.validateSession();
          if (isMounted) {
            if (active) {
              setUser(active.user);
              setSession(active.session);
              setSessionError(null);
            } else {
              setUser(null);
              setSession(null);
            }
          }
        }
      } catch (err) {
        console.error('Auth state initialization failed:', err);
        if (isMounted) {
          setUser(null);
          setSession(null);
        }
      } finally {
        if (isMounted) {
          refreshAvailableUsers();
          setIsInitializing(false);
        }
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener('drivehub-oauth-callback', onOAuthEvent);
      window.removeEventListener('focus', onOAuthEvent);
      document.removeEventListener('visibilitychange', onVisibility);
      unsubscribeFirebase();
    };
  }, [refreshAvailableUsers]);

  const loginWithGoogle = async (): Promise<void> => {
    setSessionError(null);
    if (!isFirebaseConfigured || !firebaseAuth) {
      const msg =
        'Dedicated DriveHub Firebase project is not configured yet. Connect the new Firebase web config via VITE_FIREBASE_* environment variables to enable Google Sign-In.';
      setSessionError(msg);
      throw new Error(msg);
    }
    try {
      const isEmbeddedAssetWebView =
        typeof window !== 'undefined' &&
        window.location.hostname === 'appassets.androidplatform.net';

      if (isEmbeddedAssetWebView) {
        if (cloudProviderService.canUseNativeGoogleLoginPkce()) {
          await cloudProviderService.startNativeFirebaseGoogleLoginPkce();
          return;
        }
        throw new Error(
          'Google OAuth on Android APK uses Chrome Custom Tabs + PKCE, which requires GOOGLE_OAUTH_CLIENT_ID configured in the APK build. Sign in with Email & Password below or configure the Android OAuth client ID.'
        );
      }

      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters({ prompt: 'select_account' });

      let result;
      try {
        result = await signInWithPopup(firebaseAuth, provider);
      } catch (popupErr: unknown) {
        const popupCode = (popupErr as { code?: string })?.code || '';
        if (
          popupCode === 'auth/popup-blocked' ||
          popupCode === 'auth/operation-not-supported-in-this-environment'
        ) {
          await signInWithRedirect(firebaseAuth, provider);
          return;
        }
        throw popupErr;
      }

      const resolvedEmail =
        result.user.email ||
        result.user.providerData?.find((p) => p.email)?.email ||
        null;
      if (!resolvedEmail) {
        throw new Error('Google OAuth did not return a verified account email.');
      }
      const idToken = await result.user.getIdToken();
      const res = await authService.authenticateFromVerifiedOAuth({
        uid: result.user.uid,
        email: resolvedEmail,
        displayName:
          result.user.displayName ||
          result.user.providerData?.find((p) => p.displayName)?.displayName,
        idToken,
        emailVerified: result.user.emailVerified,
        photoUrl: result.user.photoURL,
      });
      setUser(res.user);
      setSession(res.session);
      refreshAvailableUsers();
      void databaseService.syncUserProfile(res.user).catch((err) => {
        console.warn('Profile sync warning:', err);
      });
    } catch (err: unknown) {
      if (err instanceof OAuthPendingExternalFlowError) {
        return;
      }
      const code = (err as { code?: string })?.code || '';
      let msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        msg = 'Google Sign-In popup was closed before completing authentication.';
      } else if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' ? window.location.hostname : 'current domain';
        msg = `Domain "${currentHost}" is not yet authorized in Firebase Authentication -> Settings -> Authorized domains. Please sign in with Email & Password below or add "${currentHost}" to Authorized domains.`;
      } else if (code === 'auth/operation-not-allowed') {
        msg =
          'Google Sign-In provider is not enabled in Firebase Console (Authentication -> Sign-in method). Please enable Google Sign-In or use Email & Password below.';
      } else if (code === 'auth/account-exists-with-different-credential') {
        msg =
          'An account already exists with the same email address under a different sign-in method. Please sign in with your Email & Password.';
      } else if (code === 'auth/internal-error' || msg.includes('auth/internal-error')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        const port = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : '';
        msg =
          host === '127.0.0.1'
            ? `Google Sign-In failed on 127.0.0.1 (${code || 'auth/internal-error'}). Open http://localhost${port} instead (Firebase authorizes localhost by default) or allow popups/third-party cookies for Google Sign-In.`
            : 'Google Sign-In encountered auth/internal-error. Allow popups and third-party cookies for accounts.google.com, or check that Google Sign-In is enabled in Firebase Authentication.';
      }
      setSessionError(msg);
      throw new Error(msg);
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<void> => {
    setSessionError(null);
    try {
      const normalizedEmail = authService.validateEmail(email);
      let res: { user: AuthUser; session: AuthSession };
      if (!isFirebaseConfigured || !firebaseAuth) {
        res = await authService.authenticate(normalizedEmail, password);
      } else {
        try {
          const fbCred = await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
          const idToken = await fbCred.user.getIdToken();
          res = await authService.authenticateFromVerifiedOAuth({
            uid: fbCred.user.uid,
            email: fbCred.user.email || normalizedEmail,
            displayName: fbCred.user.displayName || normalizedEmail.split('@')[0],
            idToken,
            emailVerified: fbCred.user.emailVerified,
          });
        } catch (fbErr: unknown) {
          const fbCode = (fbErr as { code?: string })?.code || '';
          if (fbCode === 'auth/network-request-failed') {
            res = await authService.authenticate(normalizedEmail, password);
          } else if (
            fbCode === 'auth/invalid-credential' ||
            fbCode === 'auth/wrong-password' ||
            fbCode === 'auth/user-not-found' ||
            fbCode === 'auth/invalid-email'
          ) {
            throw new Error('Invalid email or password.');
          } else if (fbCode === 'auth/user-disabled') {
            throw new Error('This account has been disabled.');
          } else if (fbCode === 'auth/too-many-requests') {
            throw new Error('Too many failed sign-in attempts. Please wait and try again.');
          } else if (fbCode === 'auth/operation-not-allowed') {
            throw new Error(
              'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method, or use Continue with Google.'
            );
          } else if (fbCode === 'auth/internal-error') {
            throw new Error(
              'Firebase Authentication encountered auth/internal-error. Open via http://localhost (rather than 127.0.0.1) and verify your network & Firebase Auth configuration.'
            );
          } else if (fbCode) {
            throw fbErr instanceof Error ? fbErr : new Error(String(fbErr));
          } else {
            res = await authService.authenticate(normalizedEmail, password);
          }
        }
      }

      setUser(res.user);
      setSession(res.session);
      refreshAvailableUsers();
      if (isFirebaseConfigured && firebaseAuth?.currentUser?.uid === res.user.id) {
        void databaseService.syncUserProfile(res.user).catch((err) => {
          console.warn('Profile sync warning:', err);
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Email login failed.';
      setSessionError(msg);
      throw err instanceof Error ? err : new Error(msg);
    }
  };

  const signupWithEmail = async (email: string, password: string, name: string): Promise<void> => {
    setSessionError(null);
    try {
      const normalizedEmail = authService.validateEmail(email);
      authService.validatePassword(password);

      let firebaseUid: string | undefined;
      if (isFirebaseConfigured && firebaseAuth) {
        try {
          const cred = await createUserWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
          firebaseUid = cred.user.uid;
          if (name.trim()) {
            await updateProfile(cred.user, { displayName: name.trim() });
          }
        } catch (fbErr: unknown) {
          const fbCode = (fbErr as { code?: string })?.code || '';
          if (fbCode === 'auth/email-already-in-use') {
            throw new Error('An account with this email address is already registered.');
          }
          if (fbCode === 'auth/operation-not-allowed') {
            throw new Error(
              'Email/Password sign-up is disabled in Firebase Console. Enable it under Authentication -> Sign-in method, or use Continue with Google.'
            );
          }
          if (fbCode === 'auth/internal-error') {
            throw new Error(
              'Firebase Authentication encountered auth/internal-error. Open via http://localhost (rather than 127.0.0.1) and verify your network & Firebase Auth configuration.'
            );
          }
          if (fbCode && fbCode !== 'auth/network-request-failed') {
            throw fbErr instanceof Error ? fbErr : new Error(String(fbErr));
          }
        }
      }

      const res = await authService.register(normalizedEmail, password, name, firebaseUid);
      setUser(res.user);
      setSession(res.session);
      refreshAvailableUsers();
      if (isFirebaseConfigured && firebaseAuth?.currentUser?.uid === res.user.id) {
        void databaseService.syncUserProfile(res.user).catch((err) => {
          console.warn('Profile sync warning:', err);
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Signup failed.';
      setSessionError(msg);
      throw err;
    }
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    setSessionError(null);
    const normalizedEmail = authService.validateEmail(email);
    if (!isFirebaseConfigured || !firebaseAuth) {
      throw new Error('Firebase Authentication is not configured yet for DriveHub.');
    }
    await sendPasswordResetEmail(firebaseAuth, normalizedEmail);
  };

  const switchAccount = async (targetUserId: string): Promise<void> => {
    setSessionError(null);
    if (isFirebaseConfigured && firebaseAuth?.currentUser && firebaseAuth.currentUser.uid !== targetUserId) {
      const msg =
        'Re-authentication is required to switch Firebase workspaces. Please sign out and sign in with the target account.';
      setSessionError(msg);
      throw new Error(msg);
    }
    const result = await authService.switchAccount(targetUserId);
    setUser(result.user);
    setSession(result.session);
    refreshAvailableUsers();
    if (isFirebaseConfigured && firebaseAuth?.currentUser?.uid === result.user.id) {
      void databaseService.syncUserProfile(result.user).catch((err) => {
        console.warn('Profile sync warning:', err);
      });
    }
  };

  const logout = async () => {
    try {
      if (isFirebaseConfigured && firebaseAuth) {
        await signOut(firebaseAuth);
      }
    } catch (err) {
      console.warn('Firebase signOut error:', err);
    } finally {
      try {
        sessionStorage.removeItem('ucfm_pkce_state_v1');
        sessionStorage.removeItem('ucfm_firebase_login_pkce_v1');
      } catch {
        // ignore
      }
      authService.logout();
      setUser(null);
      setSession(null);
      setSessionError(null);
      refreshAvailableUsers();
    }
  };

  const clearSessionError = () => {
    setSessionError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated: !!user && !!session && Date.now() < session.expiresAt,
        isAdmin: isVerifiedAdmin(user),
        isInitializing,
        isFirebaseConfigured,
        firebaseProjectId: activeFirebaseProjectId,
        sessionError,
        availableUsers,
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        sendPasswordReset,
        switchAccount,
        logout,
        clearSessionError,
        refreshAvailableUsers,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
