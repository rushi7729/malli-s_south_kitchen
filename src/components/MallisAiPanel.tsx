import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MessageCircle, Send, Sparkles } from 'lucide-react';
import { buildWhatsAppOrderUrl, OWNLY_OFFICIAL_URL } from '../data/defaultMenu';
import { MenuItem } from '../types';
import { DishMedia, VegIndicator } from './DishMedia';

interface ConciergeMessage {
  role: 'user' | 'assistant';
  text: string;
  recommendedDishIds?: string[];
}

interface MallisAiPanelProps {
  menuItems: MenuItem[];
  ownlyUrl?: string;
  compact?: boolean;
  variant?: 'light' | 'dark';
}

const QUICK_PROMPTS = [
  'Crispy karam dosa',
  'Mild meal for kids',
  'Rice special under ₹170',
  'Evening snack idea',
];

export function MallisAiPanel({
  menuItems,
  ownlyUrl = OWNLY_OFFICIAL_URL,
  compact = false,
  variant = 'light',
}: MallisAiPanelProps) {
  const isDark = variant === 'dark';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ConciergeMessage[]>([
    {
      role: 'assistant',
      text: "Hi! Tell me what you're craving — spicy karam dosa, soft button idlis, or comforting tomato rice — and I'll pick live dishes you can order on Ownly or WhatsApp.",
    },
  ]);

  useEffect(() => {
    if (messages.length > 1) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, loading]);

  async function askAi(promptOverride?: string) {
    const query = (promptOverride ?? input).trim();
    if (!query || loading) return;

    setError('');
    const nextHistory: ConciergeMessage[] = [...messages, { role: 'user', text: query }];
    setMessages(nextHistory);
    if (!promptOverride) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/customer-concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          menuItems,
          history: nextHistory.slice(-6),
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        const parsed = rawText ? JSON.parse(rawText) : {};
        if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
      } catch {
        data = {};
      }
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Kitchen AI is taking a quick break.');
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: typeof data.reply === 'string' ? data.reply : 'Here are a few tasty dishes from our kitchen.',
          recommendedDishIds: Array.isArray(data.recommendedDishIds)
            ? (data.recommendedDishIds as string[])
            : [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach Kitchen AI.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 ${
        isDark
          ? 'bg-white/[0.04] border-white/10 backdrop-blur-md text-white'
          : 'bg-[#F8F9FA] border-[#EAEAEA] text-[#1C1C1C]'
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-3 pb-4 border-b ${
          isDark ? 'border-white/10' : 'border-[#EAEAEA]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#E23744] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#1C1C1C]'}`}>
              Malli&apos;s Menu AI
            </h3>
            <p className={`text-xs ${isDark ? 'text-white/60' : 'text-[#696969]'}`}>
              Smart dish picker synced with Ownly
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={loading}
              onClick={() => void askAi(chip)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'bg-white/5 border-white/15 text-white/85 hover:border-[#FF3B47] hover:text-white'
                  : 'bg-white border-[#E5E7EB] hover:border-[#E23744] hover:text-[#E23744] text-[#1C1C1C]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`mt-4 space-y-3 overflow-y-auto pr-1 ${
          compact ? 'max-h-64' : 'max-h-80'
        }`}
      >
        {messages.map((msg, idx) => {
          const picks = (msg.recommendedDishIds ?? [])
            .map((id) => menuItems.find((item) => item.id === id))
            .filter((item): item is MenuItem => Boolean(item));

          return (
            <div
              key={idx}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? isDark
                      ? 'bg-[#E23744] text-white'
                      : 'bg-[#1C1C1C] text-white'
                    : isDark
                      ? 'bg-white/[0.06] border border-white/10 text-white/90'
                      : 'bg-white border border-[#EAEAEA] text-[#1C1C1C]'
                }`}
              >
                {msg.text}
              </div>

              {picks.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full">
                  {picks.map((dish) => (
                    <div
                      key={dish.id}
                      className={`rounded-xl border p-2.5 flex items-center gap-3 ${
                        isDark
                          ? 'bg-[#111113] border-white/10'
                          : 'bg-white border-[#EAEAEA]'
                      }`}
                    >
                      <DishMedia
                        imageKey={dish.imageKey}
                        name={dish.name}
                        category={dish.category}
                        className="w-14 h-14 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <VegIndicator isVeg={dish.isVeg} />
                          <p
                            className={`text-xs font-bold truncate ${
                              isDark ? 'text-white' : 'text-[#1C1C1C]'
                            }`}
                          >
                            {dish.name}
                          </p>
                        </div>
                        <p
                          className={`text-xs tabular-nums mt-0.5 ${
                            isDark ? 'text-white/60' : 'text-[#696969]'
                          }`}
                        >
                          ₹{dish.price} · {dish.prepMinutes}m
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <a
                            href={buildWhatsAppOrderUrl(dish.name, dish.price)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md border transition-colors whitespace-nowrap ${
                              isDark
                                ? 'bg-[#25D366]/15 border-[#25D366]/60 text-[#86EFAC] hover:bg-[#25D366] hover:text-[#052E16]'
                                : 'bg-[#ECFDF5] border-[#86EFAC] text-[#15803D] hover:bg-[#25D366] hover:text-[#052E16]'
                            }`}
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                          <a
                            href={ownlyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md border transition-colors whitespace-nowrap ${
                              isDark
                                ? 'bg-[#E23744]/15 border-[#FF3B47] text-white hover:bg-[#E23744]'
                                : 'bg-[#FFF5F6] border-[#E23744] text-[#E23744] hover:bg-[#E23744] hover:text-white'
                            }`}
                          >
                            Ownly
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className={`text-xs px-1 ${isDark ? 'text-white/60' : 'text-[#696969]'}`}>
            Checking menu dishes...
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {error && (
        <p
          className={`mt-3 text-xs rounded-lg px-3 py-2 border ${
            isDark
              ? 'text-[#FCA5A5] bg-[#7F1D1D]/30 border-[#991B1B]/60'
              : 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]'
          }`}
        >
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askAi();
        }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. 'Something crispy and mild under ₹150'"
          className={`flex-1 px-3.5 py-2.5 text-sm rounded-xl border focus:outline-none focus:border-[#E23744] ${
            isDark
              ? 'bg-white/[0.06] border-white/15 text-white placeholder:text-white/40'
              : 'bg-white border-[#E5E7EB] text-[#1C1C1C]'
          }`}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
            isDark
              ? 'bg-[#E23744] hover:bg-[#FF3B47] disabled:bg-white/15 disabled:text-white/40'
              : 'bg-[#E23744] hover:bg-[#CB202D] disabled:bg-[#D1D5DB]'
          }`}
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
