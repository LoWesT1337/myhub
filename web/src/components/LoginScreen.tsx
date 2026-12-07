import { useState } from 'react';
import { Layers, Lock, ShieldCheck } from 'lucide-react';
import { loginWithPassword, setupPassword, type AuthStatus } from '../api/auth';

interface LoginScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (nextStatus: AuthStatus) => void;
}

export function LoginScreen({ authStatus, onAuthenticated }: LoginScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (authStatus.needsSetup) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const next = authStatus.needsSetup
        ? await setupPassword(password)
        : await loginWithPassword(password);
      onAuthenticated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl border border-white/10 bg-slate-900/85 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <Layers className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">My Hub</h1>
            <p className="text-xs text-slate-400">Personal Workspace • Protected Access</p>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/10 p-3.5 flex items-start gap-3">
          {authStatus.needsSetup ? (
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <Lock className="h-5 w-5 text-indigo-300 shrink-0 mt-0.5" />
          )}
          <div className="text-xs text-slate-300 leading-relaxed">
            {authStatus.needsSetup ? (
              <>
                <strong className="text-white block mb-0.5">First-Time Security Setup</strong>
                Create your personal password to lock My Hub. (Or set{' '}
                <code className="text-indigo-200">MYHUB_PASSWORD</code> in{' '}
                <code className="text-indigo-200">.env</code>.)
              </>
            ) : (
              <>
                <strong className="text-white block mb-0.5">Sign In Required</strong>
                Enter your My Hub password to access games, fitness logs, and personal data.
              </>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5 text-xs">
            <span className="font-semibold text-slate-300">
              {authStatus.needsSetup ? 'Create Password (min. 8 characters)' : 'Password'}
            </span>
            <input
              type="password"
              required
              autoFocus
              autoComplete={authStatus.needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password..."
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          {authStatus.needsSetup && (
            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-slate-300">Confirm Password</span>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password..."
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50 transition-all"
          >
            {submitting
              ? 'Verifying...'
              : authStatus.needsSetup
                ? 'Save Password & Enter My Hub'
                : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
