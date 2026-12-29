import { useEffect, useState } from 'react';
import { ChefHat, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import {
  ChefStatusResponse,
  getChefStatus,
  loginChef,
  setupChefAccount,
} from '../lib/authClient';
import { ChefSession } from '../types';

interface ChefAuthGateProps {
  chefSession: ChefSession | null;
  onAuthenticated: (session: ChefSession) => void;
  children: React.ReactNode;
}

export function ChefAuthGate({
  chefSession,
  onAuthenticated,
  children,
}: ChefAuthGateProps) {
  const [status, setStatus] = useState<ChefStatusResponse | null>(null);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadStatus() {
      try {
        const res = await getChefStatus(chefSession?.token);
        if (active) setStatus(res);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to check chef status.');
        }
      } finally {
        if (active) setChecking(false);
      }
    }
    void loadStatus();
    return () => {
      active = false;
    };
  }, [chefSession?.token]);

  if (chefSession) {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="bg-[#09090B] min-h-[calc(100vh-64px)] py-16 px-4">
        <div className="max-w-md mx-auto h-72 rounded-2xl bg-white/[0.06] border border-white/10" />
      </div>
    );
  }

  const needsSetup = status && !status.configured;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (needsSetup && password !== confirmPassword) {
      setError('Both passwords must match.');
      return;
    }

    setSubmitting(true);
    try {
      const session = needsSetup
        ? await setupChefAccount(username, password)
        : await loginChef(username, password);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chef login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-[#09090B] min-h-[calc(100vh-64px)] py-14 px-4 sm:px-6 animate-page-enter">
      <div className="max-w-md mx-auto bg-white border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="bg-[#111113] px-6 sm:px-8 pt-7 pb-6 text-center text-white border-b border-white/10">
          <div className="w-12 h-12 rounded-xl bg-[#E23744]/15 border border-[#E23744]/40 flex items-center justify-center mx-auto mb-4">
            {needsSetup ? (
              <ShieldCheck className="w-6 h-6 text-[#FF3B47]" />
            ) : (
              <ChefHat className="w-6 h-6 text-[#FF3B47]" />
            )}
          </div>
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#FF3B47]">
            Protected Kitchen Console
          </p>
          <h1 className="font-display text-2xl font-bold text-white mt-1.5">
            {needsSetup ? 'Lock Your Kitchen (First-Time Setup)' : 'Chef & Partner Login'}
          </h1>
          <p className="text-xs sm:text-sm text-white/65 mt-1.5 leading-relaxed">
            {needsSetup
              ? 'Create a secret Chef Username & Password so only you and Mom can edit dishes, prices, or photos.'
              : 'Enter the Chef Username & Password to manage orders, menu photos, prices, and taglines.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#1C1C1C] mb-1">
              Chef Username
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-[#696969] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. chefmalli"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl focus:bg-white focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1C1C1C] mb-1">
              Chef Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#696969] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                maxLength={100}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl focus:bg-white focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          {needsSetup && (
            <div>
              <label className="block text-xs font-bold text-[#1C1C1C] mb-1">
                Confirm Chef Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#696969] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={100}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Type the same password again"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl focus:bg-white focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#E23744] hover:bg-[#FF3B47] disabled:bg-[#D1D5DB] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            {submitting
              ? 'Verifying...'
              : needsSetup
                ? 'Save Chef Lock & Open Kitchen'
                : 'Unlock Kitchen'}
          </button>
        </form>
      </div>
    </div>
  );
}
