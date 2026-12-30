import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Smartphone, X } from 'lucide-react';
import {
  buildOwnlyAndroidIntentUrl,
  buildWhatsAppOrderUrl,
  OWNLY_APP_STORE_URL,
  OWNLY_OFFICIAL_URL,
  OWNLY_PLAY_STORE_URL,
} from '../data/defaultMenu';

interface OwnlyModalState {
  url: string;
  dishLabel?: string;
}

export function OwnlyLinkHandler({ children }: { children: React.ReactNode }) {
  const [modal, setModal] = useState<OwnlyModalState | null>(null);
  const [copiedField, setCopiedField] = useState<'name' | 'link' | null>(null);

  useEffect(() => {
    function handleDocumentClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as Element | null;
      const anchor = target?.closest?.('a[href*="ownly.food/app/brand/"]') as HTMLAnchorElement | null;
      if (!anchor || anchor.dataset.ownlyBypass === 'true') return;

      const rawUrl = anchor.href || OWNLY_OFFICIAL_URL;
      const brandMatch = rawUrl.match(/\/app\/brand\/([a-zA-Z0-9_-]+)/i);
      const normalizedUrl = brandMatch
        ? `https://ownly.food/app/brand/${brandMatch[1].toUpperCase()}`
        : OWNLY_OFFICIAL_URL;
      const ua = navigator.userAgent || '';
      const isAndroid = /android/i.test(ua);
      const isIos = /iphone|ipad|ipod/i.test(ua);

      if (isAndroid) {
        e.preventDefault();
        window.location.href = buildOwnlyAndroidIntentUrl(normalizedUrl);
        return;
      }

      if (isIos) {
        // Ensure exact uppercase brand code (e.g. BR480314) when Ownly launches on iOS
        if (anchor.href !== normalizedUrl) {
          anchor.href = normalizedUrl;
        }
        return;
      }

      // Desktop browsers get redirected by ownly.food to /hyd — show a helpful modal with copy & WhatsApp
      e.preventDefault();
      const aria = anchor.getAttribute('aria-label') || '';
      const dishMatch = aria.match(/^Order\s+(.+?)\s+on\s+Ownly$/i);
      setCopiedField(null);
      setModal({
        url: normalizedUrl,
        dishLabel: dishMatch?.[1]?.trim(),
      });
    }

    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);

  useEffect(() => {
    if (!modal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modal]);

  async function copyText(text: string, field: 'name' | 'link') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      // Clipboard unavailable — leave field ready for manual copy
    }
  }

  return (
    <>
      {children}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ownly-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white text-[#1C1C1C] rounded-2xl border border-[#EAEAEA] shadow-2xl animate-page-enter">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#09090B] text-white border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#E23744] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 id="ownly-modal-title" className="font-bubbly text-lg font-bold text-white leading-tight">
                    Order on Ownly
                  </h2>
                  <p className="text-xs text-white/70 truncate">
                    {modal.dishLabel ? modal.dishLabel : "Malli's South Kitchen · Pune"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close Ownly instructions"
                className="w-11 h-11 flex items-center justify-center text-white/80 hover:text-white rounded-xl hover:bg-white/10 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-[#52525B] leading-relaxed">
                No delivery fee, no platform fee, no extra charges on Ownly. Restaurant links open inside the <strong className="text-[#1C1C1C]">Ownly mobile app</strong> (desktop browsers get redirected to Hyderabad) — open this link on your phone, or order right now on WhatsApp.
              </p>

              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2.5 bg-[#F8F9FA] border border-[#EAEAEA] rounded-xl">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[#52525B]">Search in Ownly app</p>
                    <p className="text-sm font-bold text-[#1C1C1C] truncate">Malli&apos;s South Kitchen</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText("Malli's South Kitchen", 'name')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 bg-white border border-[#D4D4D8] hover:border-[#1C1C1C] text-xs font-bold rounded-xl cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1C]"
                  >
                    {copiedField === 'name' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'name' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-[#F8F9FA] border border-[#EAEAEA] rounded-xl">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[#52525B]">Ownly phone link</p>
                    <p className="text-xs font-mono-tabular text-[#1C1C1C] truncate">{modal.url}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(modal.url, 'link')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 bg-white border border-[#D4D4D8] hover:border-[#1C1C1C] text-xs font-bold rounded-xl cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1C]"
                  >
                    {copiedField === 'link' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedField === 'link' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <a
                href={buildWhatsAppOrderUrl(modal.dishLabel)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-3 bg-[#25D366] hover:bg-[#1EBE5D] text-[#052E16] text-sm font-bold rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Order on WhatsApp Instead
              </a>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={OWNLY_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 bg-[#F8F9FA] hover:bg-[#EFEFEF] border border-[#D4D4D8] text-[#1C1C1C] text-xs font-bold rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1C]"
                >
                  Android App
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <a
                  href={OWNLY_APP_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 bg-[#F8F9FA] hover:bg-[#EFEFEF] border border-[#D4D4D8] text-[#1C1C1C] text-xs font-bold rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1C1C]"
                >
                  iPhone App
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>

              <a
                href={modal.url}
                target="_blank"
                rel="noopener noreferrer"
                data-ownly-bypass="true"
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold text-[#52525B] hover:text-[#E23744] underline underline-offset-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E23744]"
              >
                Open Ownly web link anyway
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
