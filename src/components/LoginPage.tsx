import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { FirebaseConnectionConfig } from '../types';
import {
  signInTempWithEmail,
  signInTempWithGoogle,
  signOutTempUser,
  sendTempPasswordReset,
  formatFirebaseAuthError,
  isAllowedAdminEmail,
  isAuthorizedAdminUser,
} from '../services/firebaseService';

interface LoginPageProps {
  config: FirebaseConnectionConfig | null;
  externalError?: string | null;
  onClearExternalError?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  config,
  externalError,
  onClearExternalError,
}) => {
  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearExternalError?.();
    if (!config) {
      setError('Firebase configuration is missing.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (!isAllowedAdminEmail(email)) {
      setError('This account is not authorized to access the Save vocab Admin Panel.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setResetSuccessMsg(null);

    try {
      const user = await signInTempWithEmail(config, email, password);
      if (!isAuthorizedAdminUser(user)) {
        await signOutTempUser(config);
        setError('This account is not authorized to access the Save vocab Admin Panel.');
      }
    } catch (err: any) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    onClearExternalError?.();
    if (!config) {
      setError('Firebase configuration is missing.');
      return;
    }

    setIsGoogleLoading(true);
    setError(null);
    setResetSuccessMsg(null);

    try {
      const user = await signInTempWithGoogle(config);
      if (!isAuthorizedAdminUser(user)) {
        await signOutTempUser(config);
        setError(
          `Access denied. "${user.email || user.uid}" is not authorized to access the Save vocab Admin Panel.`
        );
      }
    } catch (err: any) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearExternalError?.();
    if (!config) {
      setError('Firebase configuration is missing.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address to receive a password reset link.');
      return;
    }
    if (!isAllowedAdminEmail(email)) {
      setError('This email address is not on the authorized administrator list.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setResetSuccessMsg(null);

    try {
      await sendTempPasswordReset(config, email);
      setResetSuccessMsg(
        `Password reset instructions sent to ${email.trim()}. Check your inbox and spam folder.`
      );
    } catch (err: any) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (nextMode: 'signin' | 'reset') => {
    setMode(nextMode);
    setError(null);
    setResetSuccessMsg(null);
    onClearExternalError?.();
  };

  const isBusy = isSubmitting || isGoogleLoading;
  const displayedError = error || externalError || null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Context Panel */}
        <div className="lg:col-span-5 bg-slate-900 text-slate-100 p-7 sm:p-9 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-base shrink-0">
                SV
              </div>
              <span className="font-bold text-lg tracking-tight text-white whitespace-nowrap">
                Save vocab
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
                Admin Console &amp; Token Analytics
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in with your Save vocab account to inspect Gemini token logs, track USD and BDT costs, and manage saved vocabulary records.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800 divide-y divide-slate-800 text-xs text-slate-300">
            <div className="pb-3 flex items-baseline justify-between gap-4">
              <span className="font-medium text-white">Token Ledger</span>
              <span className="text-slate-400 text-right">Per-action &amp; monthly cost filters</span>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <span className="font-medium text-white">Model Pricing</span>
              <span className="text-slate-400 text-right">Live USD/BDT rates &amp; fallback rules</span>
            </div>
            <div className="pt-3 flex items-baseline justify-between gap-4">
              <span className="font-medium text-white">Firestore Tools</span>
              <span className="text-slate-400 text-right">Batch inspection &amp; field updates</span>
            </div>
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div className="space-y-1.5">
              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-2 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to sign in</span>
                </button>
              )}
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {mode === 'signin' ? 'Sign in to your account' : 'Reset your password'}
              </h2>
              <p className="text-sm text-slate-500">
                {mode === 'signin'
                  ? 'Sign in with an authorized administrator account.'
                  : 'Enter your authorized administrator email to receive a password reset link.'}
              </p>
            </div>

            {displayedError && (
              <div
                role="alert"
                className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-900 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{displayedError}</span>
              </div>
            )}

            {resetSuccessMsg && (
              <div
                role="status"
                className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{resetSuccessMsg}</span>
              </div>
            )}

            {mode === 'signin' ? (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isBusy || !config}
                  className="w-full min-h-[42px] px-4 py-2.5 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6.01-2.19-6.99-5.14H1.01v3.14C3.02 21.17 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.01 14.03c-.25-.74-.39-1.54-.39-2.36s.14-1.62.39-2.36V6.17H1.01C.37 7.45 0 8.89 0 10.42v2.5c0 1.53.37 2.97 1.01 4.25l4-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.79 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.02 2.83 1.01 6.96l4 3.14c.98-2.95 3.74-5.35 6.99-5.35Z"
                      />
                    </svg>
                  )}
                  <span className="whitespace-nowrap">
                    {isGoogleLoading ? 'Signing in with Google...' : 'Continue with Google'}
                  </span>
                </button>

                <div className="relative flex items-center">
                  <div className="grow border-t border-slate-200" />
                  <span className="shrink-0 mx-3 text-xs font-medium text-slate-400">
                    or continue with email
                  </span>
                  <div className="grow border-t border-slate-200" />
                </div>

                <form onSubmit={handleEmailSignIn} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        disabled={isBusy}
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        disabled={isBusy}
                        className="w-full min-h-[42px] pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy || !config}
                    className="w-full min-h-[42px] px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={isBusy}
                      className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy || !config}
                  className="w-full min-h-[42px] px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Sending link...' : 'Send Reset Link'}</span>
                </button>
              </form>
            )}

            {config && (
              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 font-mono">
                Project: {config.projectId}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
