import { useState } from 'react';
import { CalendarClock, CheckCircle2, ExternalLink, RefreshCw, Settings2 } from 'lucide-react';
import { OWNLY_APP_STORE_URL, OWNLY_PLAY_STORE_URL } from '../data/defaultMenu';
import { CustomerSession, OwnlySyncStatus } from '../types';

interface OwnlySyncPanelProps {
  syncStatus: OwnlySyncStatus | null;
  customerSession: CustomerSession | null;
  isGoogleSignedIn: boolean;
  onOpenSignIn: () => void;
  onSyncUpdated: (next: OwnlySyncStatus) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Not yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function OwnlySyncPanel({
  syncStatus,
  customerSession,
  isGoogleSignedIn,
  onOpenSignIn,
  onSyncUpdated,
}: OwnlySyncPanelProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [storeUrlInput, setStoreUrlInput] = useState(syncStatus?.ownlyStoreUrl || 'https://ownly.food/app/brand/BR480314');
  const [sourceUrlInput, setSourceUrlInput] = useState(syncStatus?.sourceUrl || '');
  const [autoEnabled, setAutoEnabled] = useState(syncStatus?.autoEnabled ?? true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const rawStoreUrl = syncStatus?.ownlyStoreUrl || 'https://ownly.food/app/brand/BR480314';
  const storeUrl = /^https?:\/\//i.test(rawStoreUrl) ? rawStoreUrl : 'https://ownly.food/app/brand/BR480314';
  const latestLog = syncStatus?.history?.[0];
  const canEdit = Boolean(customerSession);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (!customerSession) {
      onOpenSignIn();
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/ownly/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerSession.token}`,
        },
        body: JSON.stringify({
          ownlyStoreUrl: storeUrlInput.trim(),
          sourceUrl: sourceUrlInput.trim(),
          autoEnabled,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not save Ownly settings.');
      onSyncUpdated(data as unknown as OwnlySyncStatus);
      setFeedback('Saved! Weekly check settings updated.');
      setConfigOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckNow() {
    setError('');
    setFeedback('');

    if (!customerSession) {
      onOpenSignIn();
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/ownly/sync-now', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${customerSession.token}`,
        },
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Check failed.');
      onSyncUpdated(data as unknown as OwnlySyncStatus);
      setFeedback(typeof data.lastMessage === 'string' ? data.lastMessage : 'Weekly check complete.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#EAEAEA] bg-[#F8F9FA] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#696969]">
            <CalendarClock className="w-4 h-4 text-[#E23744]" />
            <span className="text-[#1C1C1C]">
              Weekly Ownly Menu Check ·{' '}
              {syncStatus?.autoEnabled === false ? 'Paused' : 'Automatic every 7 days'}
            </span>
          </div>
          <p className="text-sm text-[#696969] leading-relaxed">
            {syncStatus?.lastMessage ||
              'Automatically checks every 7 days for new Ownly dishes or price updates.'}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#696969] font-mono-tabular tabular-nums pt-0.5">
            <span>{syncStatus?.catalog?.length ?? 17} dishes tracked</span>
            <span aria-hidden="true">·</span>
            <span>Last check: {formatDate(syncStatus?.lastCheckedAt ?? null)}</span>
            <span aria-hidden="true">·</span>
            <span>Next check: {formatDate(syncStatus?.nextCheckAt ?? null)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheckNow()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 bg-white border border-[#D4D4D8] hover:border-[#1C1C1C] text-[#1C1C1C] text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            {busy ? 'Checking...' : 'Check Now'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!canEdit) {
                onOpenSignIn();
                return;
              }
              setStoreUrlInput(syncStatus?.ownlyStoreUrl || 'https://ownly.food/app/brand/BR480314');
              setSourceUrlInput(syncStatus?.sourceUrl || '');
              setAutoEnabled(syncStatus?.autoEnabled ?? true);
              setConfigOpen((v) => !v);
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 bg-[#09090B] hover:bg-[#E23744] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Ownly Link
          </button>
        </div>
      </div>

      {/* App download & direct Ownly ordering row */}
      <div className="mt-4 pt-4 border-t border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-[#E23744] hover:underline whitespace-nowrap"
          >
            Open Ownly
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <span className="text-[#D1D5DB]">·</span>
          <a
            href={OWNLY_PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#696969] hover:text-[#1C1C1C] whitespace-nowrap"
          >
            Android App
          </a>
          <span className="text-[#D1D5DB]">·</span>
          <a
            href={OWNLY_APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#696969] hover:text-[#1C1C1C] whitespace-nowrap"
          >
            iPhone App
          </a>
        </div>

        {latestLog && (
          <p className="inline-flex items-center gap-1.5 text-xs text-[#52525B] min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            <span className="break-words">{latestLog.summary}</span>
          </p>
        )}
      </div>

      {!canEdit && isGoogleSignedIn && (
        <p className="mt-3 text-xs text-[#52525B]">
          Tip: Sign in with your username &amp; password account to edit the Ownly sync link or run a manual check.
        </p>
      )}

      {feedback && (
        <p className="mt-3 text-xs font-semibold text-[#15803D] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2 break-words">
          {feedback}
        </p>
      )}
      {error && (
        <p className="mt-3 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 break-words">
          {error}
        </p>
      )}

      {configOpen && canEdit && (
        <form
          onSubmit={handleSaveConfig}
          className="mt-4 pt-4 border-t border-[#EAEAEA] space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#1C1C1C] mb-1">
                Ownly Ordering Link (for buttons)
              </label>
              <input
                type="url"
                value={storeUrlInput}
                onChange={(e) => setStoreUrlInput(e.target.value)}
                placeholder="https://ownly.food/app/brand/BR480314"
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm bg-white border border-[#D4D4D8] rounded-xl focus:outline-none focus:border-[#E23744]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1C1C1C] mb-1">
                Weekly Menu Check URL (optional https page / JSON)
              </label>
              <input
                type="url"
                value={sourceUrlInput}
                onChange={(e) => setSourceUrlInput(e.target.value)}
                placeholder="https://your-ownly-menu-link..."
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm bg-white border border-[#D4D4D8] rounded-xl focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-[#1C1C1C] cursor-pointer">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => setAutoEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-[#D1D5DB] accent-[#E23744]"
              />
              Auto-check every 7 days for new items or price updates
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="min-h-[44px] px-4 text-xs font-semibold text-[#52525B] hover:text-[#1C1C1C] cursor-pointer rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 bg-[#E23744] hover:bg-[#CB202D] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Save Weekly Check
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
