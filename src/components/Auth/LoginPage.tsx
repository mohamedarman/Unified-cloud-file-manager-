import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OnboardingModal } from '../Onboarding/OnboardingModal';
import {
  DriveHubLogo,
  GoogleDriveGlyph,
} from '../common/BrandGraphics';

export const LoginPage: React.FC = () => {
  const {
    loginWithGoogle,
    loginWithEmail,
    signupWithEmail,
    sendPasswordReset,
    sessionError,
    clearSessionError,
    isFirebaseConfigured,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [showOnboardingTour, setShowOnboardingTour] = useState<boolean>(() => {
    return !localStorage.getItem('ucfm_onboarding_completed');
  });

  // Rate-limiting cooldown countdown effect
  React.useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const handleGoogleSubmit = async () => {
    if (cooldownSeconds > 0) {
      setError(`Too many failed attempts. Please wait ${cooldownSeconds}s before retrying.`);
      return;
    }
    clearSessionError();
    setResetSuccessMessage(null);
    setIsLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
      setFailedAttempts(0);
    } catch (err: unknown) {
      const nextFail = failedAttempts + 1;
      setFailedAttempts(nextFail);
      const errMsg = err instanceof Error ? err.message : 'Failed to sign in with Google';
      if (nextFail >= 5) {
        setCooldownSeconds(60);
        setError('Too many failed attempts. Security cooldown active for 60 seconds.');
      } else {
        setError(errMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearSessionError();
    setError(null);
    setResetSuccessMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address to receive recovery instructions.');
      return;
    }

    setIsLoading(true);
    try {
      await sendPasswordReset(cleanEmail);
      setResetSuccessMessage(
        `If an account exists for ${cleanEmail}, password recovery instructions have been sent.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to process password reset request.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0) {
      setError(`Too many failed attempts. Please wait ${cooldownSeconds}s before retrying.`);
      return;
    }
    clearSessionError();
    setResetSuccessMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please provide a valid email address.');
      return;
    }
    if (!password || password.length < 8) {
      setError('Password must be at least 8 characters for account security.');
      return;
    }
    if (cleanEmail.length > 254 || password.length > 128) {
      setError('Input exceeds maximum allowable length.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      if (mode === 'signup') {
        const cleanName = name.trim();
        if (!cleanName || cleanName.length < 2) {
          setError('Please provide your full name (at least 2 characters).');
          setIsLoading(false);
          return;
        }
        await signupWithEmail(cleanEmail, password, cleanName);
      } else {
        await loginWithEmail(cleanEmail, password);
      }
      setFailedAttempts(0);
    } catch (err: unknown) {
      const nextFail = failedAttempts + 1;
      setFailedAttempts(nextFail);
      if (nextFail >= 5) {
        setCooldownSeconds(60);
        setError('Too many failed attempts. Security cooldown active for 60 seconds.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Authentication failed. Please verify your credentials.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const heroImageUrl = `${import.meta.env.BASE_URL}hero-prism.jpg`;

  return (
    <div className="min-h-screen w-full relative flex flex-col justify-between bg-[#0B101B] text-[#EEF0F4] font-sans p-4 sm:p-6 selection:bg-[#1E4DD8]/30 overflow-x-hidden overflow-y-auto">
      {/* Studio Backdrop — Seamless Prussian Obsidian Scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <img
          src={heroImageUrl}
          alt=""
          className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 w-[78vw] max-w-[1280px] h-[82vh] object-cover object-right opacity-70 select-none"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 74% 74% at 68% 50%, #000 35%, transparent 86%)',
            maskImage:
              'radial-gradient(ellipse 74% 74% at 68% 50%, #000 35%, transparent 86%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B101B] via-[#0B101B]/86 to-[#0B101B]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B101B] via-transparent to-[#0B101B]/78" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between py-2 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#121928] border border-[#222C42] flex items-center justify-center text-[#EEF0F4]">
            <DriveHubLogo className="w-5 h-5" />
          </div>
          <span className="font-display font-semibold text-[#EEF0F4] text-[15px] leading-none tracking-[-0.015em]">
            DriveHub
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowOnboardingTour(true)}
          className="h-8 text-[13px] font-medium text-[#9DA7BB] hover:text-[#EEF0F4] px-3 rounded-lg hover:bg-[#182236] flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
        >
          <Compass className="w-4 h-4 stroke-[1.5]" />
          <span>Overview</span>
        </button>
      </header>

      {/* Main Split Staging */}
      <main className="relative z-10 max-w-6xl w-full mx-auto my-auto py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Display Stage */}
        <section className="hidden lg:flex lg:col-span-6 flex-col space-y-7 pr-6">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#121928] border border-[#222C42] text-[12px] font-medium text-[#CBD3E2]">
            <GoogleDriveGlyph className="w-3.5 h-3.5" />
            <span>Multi-Gmail Drive client</span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-[46px] font-semibold text-[#EEF0F4] tracking-[-0.03em] leading-[1.06]">
              Every Gmail Drive, unified cleanly.
            </h1>
            <p className="text-[15.5px] text-[#9DA7BB] leading-[1.65] max-w-md">
              Browse, search, and transfer files across personal, studio, and team Google Drive accounts from one dedicated workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#222C42] max-w-md">
            <div>
              <div className="font-mono text-[12px] font-medium text-[#EEF0F4] tabular-nums">
                OAuth 2.0 + PKCE
              </div>
              <div className="text-[11px] text-[#7D879C] mt-0.5">
                Scoped user consent
              </div>
            </div>
            <div>
              <div className="font-mono text-[12px] font-medium text-[#EEF0F4] tabular-nums">
                Keystore enclave
              </div>
              <div className="text-[11px] text-[#7D879C] mt-0.5">
                Isolated per account
              </div>
            </div>
            <div>
              <div className="font-mono text-[12px] font-medium text-[#EEF0F4] tabular-nums">
                Drive API v3
              </div>
              <div className="text-[11px] text-[#7D879C] mt-0.5">
                Direct transfer queue
              </div>
            </div>
          </div>
        </section>

        {/* Right Auth Folio — Crisp Mineral Paper Light / Prussian Midnight Dark */}
        <div className="lg:col-span-6 lg:ml-auto max-w-md w-full mx-auto bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] rounded-xl border border-[#DCE0EC] dark:border-[#222C42] shadow-[0_24px_64px_rgba(6,10,20,0.55)] p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-[22px] font-semibold text-[#16181D] dark:text-[#EEF0F4] tracking-[-0.02em]">
              {mode === 'signin'
                ? 'Sign in to DriveHub'
                : mode === 'signup'
                ? 'Create workspace account'
                : 'Reset password'}
            </h2>
            <p className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB]">
              {mode === 'forgot'
                ? 'Enter your email address to receive reset instructions'
                : 'Access all your linked Gmail Drive accounts in one place'}
            </p>
          </div>

          {!isFirebaseConfigured && (
            <div
              role="status"
              className="p-3 rounded-lg bg-[#EFF4FF] dark:bg-[#182236] border border-[#BFDBFE] dark:border-[#2D3B56] text-[#1E3A8A] dark:text-[#CBD3E2] text-[12px] flex items-start gap-2.5 leading-relaxed"
            >
              <ShieldCheck className="w-4 h-4 stroke-[1.75] text-[#1E4DD8] dark:text-[#5B8DEF] shrink-0 mt-0.5" />
              <span>
                Dedicated DriveHub Firebase credentials are not configured in this build yet. Local vault sign-in works now; connect your isolated Firebase config in <code className="font-mono text-[11px]">.env.local</code> for cloud authentication.
              </span>
            </div>
          )}

          {(error || sessionError) && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#2A1416] border border-[#FECACA] dark:border-[#5F2226] text-[#B91C1C] dark:text-[#FCA5A5] text-[12px] leading-relaxed"
            >
              {error || sessionError}
            </div>
          )}

          {resetSuccessMessage && (
            <div
              role="status"
              className="p-3 rounded-lg bg-[#ECFDF5] dark:bg-[#122619] border border-[#A7F3D0] dark:border-[#1F442C] text-[#0E7C7B] dark:text-[#5EEAD4] text-[12px] flex items-start gap-2 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[1.75] text-[#0E7C7B] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
              <span>{resetSuccessMessage}</span>
            </div>
          )}

          {mode === 'forgot' ? (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
                  Email address
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] absolute left-3 pointer-events-none" />
                  <input
                    id="forgot-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pl-9 pr-3 py-2.5 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF] text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#8E95A2] dark:placeholder:text-[#5E687D] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-white dark:text-[#0B101B] font-medium text-[13px] transition-colors duration-150 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white dark:border-[#0B101B]/30 dark:border-t-[#0B101B] rounded-full animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>Send reset link</span>
                    <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                  </>
                )}
              </button>

              <div className="pt-3 border-t border-[#ECEEF4] dark:border-[#222C42] text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setResetSuccessMessage(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span>Back to sign in</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* 1. Continue with Google Button */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleSubmit}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-lg border border-[#DCE0EC] dark:border-[#222C42] bg-[#FFFFFF] dark:bg-[#182236] hover:bg-[#F5F6FA] dark:hover:bg-[#1E2B44] text-[#16181D] dark:text-[#EEF0F4] font-medium text-[13px] transition-colors duration-150 disabled:opacity-50 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </div>

              {/* Divider */}
              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#ECEEF4] dark:border-[#222C42] w-full" />
                <span className="bg-[#FFFFFF] dark:bg-[#121928] px-3 text-[12px] text-[#8E95A2] dark:text-[#7D879C] shrink-0">
                  or continue with email
                </span>
                <div className="border-t border-[#ECEEF4] dark:border-[#222C42] w-full" />
              </div>

              {/* 2. Email & Password Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
                      Full name
                    </label>
                    <div className="relative flex items-center">
                      <User className="w-4 h-4 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] absolute left-3 pointer-events-none" />
                      <input
                        id="auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full pl-9 pr-3 py-2.5 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF] text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#8E95A2] dark:placeholder:text-[#5E687D] transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB] block mb-1.5">
                    Email address
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] absolute left-3 pointer-events-none" />
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full pl-9 pr-3 py-2.5 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF] text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#8E95A2] dark:placeholder:text-[#5E687D] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="text-[12px] font-medium text-[#5A606D] dark:text-[#9DA7BB]">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setResetSuccessMessage(null);
                        }}
                        className="text-[12px] font-medium text-[#1E4DD8] dark:text-[#5B8DEF] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 stroke-[1.5] text-[#8E95A2] dark:text-[#7D879C] absolute left-3 pointer-events-none" />
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup'
                          ? '8+ chars with upper, lower & digit'
                          : 'Enter password'
                      }
                      className="w-full pl-9 pr-9 py-2.5 text-[13px] bg-[#F5F6FA] dark:bg-[#0B101B] border border-[#DCE0EC] dark:border-[#222C42] rounded-lg outline-none focus:border-[#1E4DD8] dark:focus:border-[#5B8DEF] text-[#16181D] dark:text-[#EEF0F4] placeholder:text-[#8E95A2] dark:placeholder:text-[#5E687D] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-[#8E95A2] dark:text-[#7D879C] hover:text-[#16181D] dark:hover:text-[#EEF0F4] p-0.5 cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4 stroke-[1.5]" /> : <Eye className="w-4 h-4 stroke-[1.5]" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-white dark:text-[#0B101B] font-medium text-[13px] transition-colors duration-150 disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white dark:border-[#0B101B]/30 dark:border-t-[#0B101B] rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>{mode === 'signin' ? 'Sign in with email' : 'Create account'}</span>
                      <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                    </>
                  )}
                </button>
              </form>

              {/* Mode Switcher */}
              <div className="pt-3 border-t border-[#ECEEF4] dark:border-[#222C42] text-center text-[12px] text-[#5A606D] dark:text-[#9DA7BB]">
                {mode === 'signin' ? (
                  <p>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setError(null);
                        setResetSuccessMessage(null);
                      }}
                      className="text-[#1E4DD8] dark:text-[#5B8DEF] font-medium hover:underline cursor-pointer"
                    >
                      Sign up
                    </button>
                  </p>
                ) : (
                  <p>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError(null);
                        setResetSuccessMessage(null);
                      }}
                      className="text-[#1E4DD8] dark:text-[#5B8DEF] font-medium hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Footer & Legal Agreements */}
      <footer className="relative z-10 max-w-3xl w-full mx-auto text-center py-3 text-[12px] text-[#7D879C] space-y-1.5">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href="./privacy.html"
            onClick={(e) => {
              e.preventDefault();
              setLegalModal('privacy');
            }}
            className="text-[#9DA7BB] hover:text-[#EEF0F4] hover:underline font-medium cursor-pointer"
          >
            Privacy policy
          </a>
          <span className="h-3 w-px bg-[#222C42]" aria-hidden="true" />
          <a
            href="./terms.html"
            onClick={(e) => {
              e.preventDefault();
              setLegalModal('terms');
            }}
            className="text-[#9DA7BB] hover:text-[#EEF0F4] hover:underline font-medium cursor-pointer"
          >
            Terms of service
          </a>
        </div>
        <p className="text-[12px] text-[#7D879C]">
          DriveHub connects to existing Google Drive accounts directly. Each Gmail quota remains governed by Google.
        </p>
      </footer>

      {/* Onboarding Tour Modal when launched before or during sign-in */}
      {showOnboardingTour && (
        <OnboardingModal onClose={() => setShowOnboardingTour(false)} />
      )}

      {/* Pre-auth Legal Modal */}
      {legalModal && (
        <div
          onClick={() => setLegalModal(null)}
          className="fixed inset-0 z-50 bg-[#0B101B]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FFFFFF] dark:bg-[#121928] text-[#16181D] dark:text-[#EEF0F4] rounded-xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-[#DCE0EC] dark:border-[#222C42] space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#ECEEF4] dark:border-[#222C42]">
              <h3 className="font-display font-semibold text-[#16181D] dark:text-[#EEF0F4] text-base">
                {legalModal === 'privacy'
                  ? 'Privacy policy & data protection'
                  : 'Terms of service & API compliance'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close legal modal"
                className="p-1.5 rounded-lg text-[#5A606D] dark:text-[#9DA7BB] hover:text-[#16181D] dark:hover:text-[#EEF0F4] hover:bg-[#F5F6FA] dark:hover:bg-[#182236] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="text-[13px] text-[#5A606D] dark:text-[#9DA7BB] space-y-3 leading-relaxed">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">1. Data processing:</strong> DriveHub processes Google OAuth 2.0 PKCE credentials and Drive directory metadata strictly for client-side file management. Raw file bytes are never mined, sold, or used for advertising or AI training.
                  </p>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">2. Google API Services User Data Policy (Limited Use):</strong> Use and transfer of information received from Google APIs adheres strictly to the Google API Services User Data Policy, including Limited Use requirements.
                  </p>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">3. Multi-Gmail isolation:</strong> Connected Gmail Drive accounts remain partitioned via composite keys (<code className="font-mono text-[12px]">GOOGLE_DRIVE:accountId:fileId</code>) and separate Keystore / Firestore collections.
                  </p>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">4. Telemetry redaction & sole admin boundary:</strong> Diagnostic logs strip bearer tokens, emails, and file paths via a PII redactor. Platform administration is restricted to verified maintainer <code className="font-mono text-[12px]">mohamedarman536@gmail.com</code>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">1. Authorized Gmail access:</strong> You certify that you are the authorized holder of every Google Drive / Gmail account you link, and remain bound by Google&apos;s Terms of Service.
                  </p>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">2. Independent per-Gmail quotas:</strong> DriveHub is a multi-Gmail Drive browser. Storage limits remain metered independently by Google for each connected account.
                  </p>
                  <p>
                    <strong className="font-medium text-[#16181D] dark:text-[#EEF0F4]">3. Rate-limit governance:</strong> All Drive API v3 calls are throttled by a client-side Quota Governor that honors HTTP 429 and 5xx Retry-After directives.
                  </p>
                </>
              )}
            </div>

            <div className="pt-3 border-t border-[#ECEEF4] dark:border-[#222C42] flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 bg-[#1E4DD8] hover:bg-[#1940B5] dark:bg-[#5B8DEF] dark:hover:bg-[#4B7EE0] text-white dark:text-[#0B101B] rounded-lg text-[13px] font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
