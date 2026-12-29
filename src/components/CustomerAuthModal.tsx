import { useEffect, useState } from 'react';
import { Lock, User as UserIcon, X } from 'lucide-react';
import { loginCustomer, registerCustomer } from '../lib/authClient';
import { signInWithGoogle } from '../lib/firebase';
import { CustomerSession } from '../types';

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (session: CustomerSession) => void;
  onGoogleSuccess?: () => void;
}

export function CustomerAuthModal({
  isOpen,
  onClose,
  onSuccess,
  onGoogleSuccess,
}: CustomerAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session =
        mode === 'register'
          ? await registerCustomer(username, password, displayName || username)
          : await loginCustomer(username, password);
      onSuccess(session);
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      onGoogleSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#EAEAEA] shadow-2xl overflow-hidden animate-page-enter">
        <div className="flex items-center justify-between px-6 py-4 bg-[#09090B] text-white border-b border-white/10">
          <div>
            <h2 className="font-bubbly text-xl font-bold text-white">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="text-xs text-white/60">
              Manage your Ownly link &amp; weekly menu check
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="p-2 text-white/70 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F5] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#1C1C1C] shadow-xs'
                  : 'text-[#696969] hover:text-[#1C1C1C]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#1C1C1C] shadow-xs'
                  : 'text-[#696969] hover:text-[#1C1C1C]'
              }`}
            >
              New Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#1C1C1C] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Karthik"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1C] mb-1">
                Username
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
                  placeholder="letters, numbers, _ or ."
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1C] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#696969] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={100}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#E23744] hover:bg-[#CB202D] disabled:bg-[#D1D5DB] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create Account & Sign In'
                  : 'Sign In'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-[#EAEAEA]" />
            <span className="px-3 text-[11px] font-semibold text-[#696969]">OR</span>
            <div className="flex-1 border-t border-[#EAEAEA]" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="w-full py-2.5 px-4 bg-white border border-[#E5E7EB] hover:border-[#1C1C1C] text-[#1C1C1C] text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
}
