import { useEffect, useState } from 'react';
import { Lock, User as UserIcon, X } from 'lucide-react';
import { loginCustomer, registerCustomer } from '../lib/authClient';
import { registerWithEmail, signInWithEmail, signInWithGoogle } from '../lib/firebase';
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function formatFirebaseAuthError(err: unknown, fallback: string): string {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('unauthorized-domain')) {
      return 'Add your website domain (e.g. .pages.dev or .netlify.app) in Firebase Authentication → Settings → Authorized domains.';
    }
    if (msg.includes('operation-not-allowed')) {
      return 'Turn on Email/Password in Firebase Authentication → Sign-in method (or use Continue with Google).';
    }
    if (msg.includes('email-already-in-use')) {
      return 'An account with this email already exists. Switch to Sign In.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
      return 'Wrong email or password. Please check and try again.';
    }
    if (msg.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (msg.includes('weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (msg.includes('popup-blocked')) {
      return 'Your browser blocked the Google popup. Please allow popups and try again.';
    }
    if (msg.includes('popup-closed-by-user')) {
      return 'Google sign-in window was closed before finishing.';
    }
    return msg || fallback;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const identifier = username.trim();
    const isEmail = identifier.includes('@');
    try {
      if (isEmail) {
        if (mode === 'register') {
          await registerWithEmail(identifier, password, displayName);
        } else {
          await signInWithEmail(identifier, password);
        }
        onGoogleSuccess?.();
        setPassword('');
        onClose();
      } else {
        const session =
          mode === 'register'
            ? await registerCustomer(identifier, password, displayName || identifier)
            : await loginCustomer(identifier, password);
        onSuccess(session);
        setPassword('');
        onClose();
      }
    } catch (err) {
      setError(
        isEmail
          ? formatFirebaseAuthError(err, 'Unable to sign in with email.')
          : err instanceof Error
            ? err.message
            : 'Unable to sign in.',
      );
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
      setError(formatFirebaseAuthError(err, 'Google sign-in failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-[#EAEAEA] shadow-2xl animate-page-enter">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 bg-[#09090B] text-white border-b border-white/10">
          <div className="min-w-0">
            <h2 id="auth-modal-title" className="font-bubbly text-xl font-bold text-white">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="text-xs text-white/70">
              Sign in to your Malli&apos;s South Kitchen account
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="w-11 h-11 flex items-center justify-center text-white/80 hover:text-white rounded-xl hover:bg-white/10 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F5] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[44px] py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#1C1C1C] shadow-xs'
                  : 'text-[#52525B] hover:text-[#1C1C1C]'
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
              className={`min-h-[44px] py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#1C1C1C] shadow-xs'
                  : 'text-[#52525B] hover:text-[#1C1C1C]'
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm border border-[#D4D4D8] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1C] mb-1">
                Email or Username
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm border border-[#D4D4D8] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1C1C] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={100}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm border border-[#D4D4D8] rounded-xl focus:outline-none focus:border-[#E23744]"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 break-words">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-3 bg-[#E23744] hover:bg-[#CB202D] disabled:bg-[#D1D5DB] disabled:text-[#52525B] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E23744] focus-visible:ring-offset-2"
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
            <span className="px-3 text-[11px] font-semibold text-[#52525B]">OR</span>
            <div className="flex-1 border-t border-[#EAEAEA]" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="w-full min-h-[44px] py-2.5 px-4 bg-white border border-[#D4D4D8] hover:border-[#1C1C1C] text-[#1C1C1C] text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1C]"
          >
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  );
}
