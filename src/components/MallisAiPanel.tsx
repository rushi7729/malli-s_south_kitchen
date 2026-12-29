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

const GREETING_RE = /^(hi+|hello+|hey+|hlo|yo|namaste|vanakkam|hai|hola|good\s*(morning|afternoon|evening|night)|howdy)\b[\s!.,?]*$/i;
const THANKS_RE = /\b(thank|thanks|thx|ty|cheers|bye|goodbye|see ya|great|awesome|perfect|got it|ok+|okay|cool|nice)\b/i;
const ORDER_INFO_RE = /\b(how to order|how do i order|order online|delivery|deliver|whatsapp|phone|number|call|contact|ownly|link|app|location|where|address|mundhwa|magarpatta|pune)\b/i;
const MENU_OVERVIEW_RE = /\b(full menu|all dishes|show menu|what do you have|what('s| is) on the menu|categories|everything|list|options|menu)\b/i;
const ANOTHER_RE = /\b(more|else|another|different|other|next|again|surprise|random|new|something new|anything else|change)\b/i;
const CHEAP_RE = /\b(cheap|cheapest|lowest|budget|affordable|pocket|value|least expensive|low price|less price)\b/i;
const QUICK_RE = /\b(quick|fast|fastest|hurry|soon|urgent|short time|less time|ready fast)\b/i;
const POPULAR_RE = /\b(best|bestseller|popular|famous|signature|top|favorite|favourite|must try|recommend|special|good)\b/i;
const COMBO_RE = /\b(combo|meal|pair|pairing|for two|family|group|feast|full meal|dinner for|lunch for|breakfast for)\b/i;

function formatDishNames(items: MenuItem[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return `${items[0].name} (₹${items[0].price})`;
  if (items.length === 2) {
    return `${items[0].name} (₹${items[0].price}) and ${items[1].name} (₹${items[1].price})`;
  }
  return `${items[0].name} (₹${items[0].price}), ${items[1].name} (₹${items[1].price}), and ${items[2].name} (₹${items[2].price})`;
}

function pickDishesLocally(
  query: string,
  menuItems: MenuItem[],
  seenDishIds: Set<string>,
  turnIndex: number,
): { reply: string; recommendedDishIds: string[] } {
  const q = query.trim().toLowerCase();
  const available = menuItems.filter((item) => item.isAvailable);
  if (available.length === 0) {
    return {
      reply: 'Our menu is refreshing right now — please check back in a moment!',
      recommendedDishIds: [],
    };
  }

  const pickFresh = (candidates: MenuItem[], count: number): MenuItem[] => {
    const unseen = candidates.filter((item) => !seenDishIds.has(item.id));
    if (unseen.length >= count) return unseen.slice(0, count);
    const seen = candidates.filter((item) => seenDishIds.has(item.id));
    return [...unseen, ...seen].slice(0, count);
  };

  const rotateByTurn = <T,>(items: T[]): T[] => {
    if (items.length <= 1) return items;
    const offset = turnIndex % items.length;
    return [...items.slice(offset), ...items.slice(0, offset)];
  };

  // 1. Pure greeting
  if (GREETING_RE.test(q)) {
    const favorites = available.filter((item) => item.isBestseller);
    const picks = pickFresh(rotateByTurn(favorites.length > 0 ? favorites : available), 3);
    const openers = [
      `Vanakkam! Welcome to Malli's South Kitchen. Craving spicy, mild, crispy, or something sweet? You can start with ${formatDishNames(picks)} — or tell me your mood and budget.`,
      `Hey there! Happy to help you pick from our ${available.length} fresh homemade dishes. Popular right now: ${formatDishNames(picks)}. Tell me if you want mild, fiery, veg, egg, or under a price!`,
    ];
    return {
      reply: openers[turnIndex % openers.length],
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  // 2. Thanks / closing
  if (THANKS_RE.test(q) && q.split(/\s+/).length <= 5 && !/\b(dosa|idli|rice|bajji|kesari|egg|spicy|mild|under)\b/.test(q)) {
    const closings = [
      "You're very welcome! Tap WhatsApp or Ownly on any dish whenever you're ready to order — happy eating!",
      "Anytime! Everything is cooked fresh to order at Malli's South Kitchen. Just ask if you want another craving matched.",
    ];
    return {
      reply: closings[turnIndex % closings.length],
      recommendedDishIds: [],
    };
  }

  // 3. Ordering / contact / location info
  if (ORDER_INFO_RE.test(q) && !/\b(dosa|idli|rice|bajji|kesari|egg|spicy|mild|sweet|snack)\b/.test(q)) {
    return {
      reply:
        "We're a home-style South Indian kitchen in Mundhwa / Magarpatta, Pune. Tap \"Ownly\" on any dish to open our Ownly page, or tap \"WhatsApp\" to message us directly at +91 77298 29355 with your order!",
      recommendedDishIds: [],
    };
  }

  const wantsVeg = /\b(veg|vegetarian|no egg|without egg|plant|pure veg)\b/.test(q) && !/\bnon[\s-]?veg\b/.test(q);
  const wantsEgg = /\b(egg|eggs|non[\s-]?veg|protein)\b/.test(q);
  const wantsMild = /\b(mild|kid|kids|child|children|not spicy|no spice|less spicy|soft|light|gentle|comfort)\b/.test(q);
  const wantsSpicy = /\b(spicy|spice|hot|fiery|karam|mysore|chilli|chili|mirchi|bold)\b/.test(q);
  const wantsSweet = /\b(sweet|sweets|dessert|kesari|halwa|drink|coffee|after meal)\b/.test(q);
  const wantsSnack = /\b(snack|snacks|evening|bajji|tea time|starter|fritter|munch)\b/.test(q);
  const wantsRice = /\b(rice|lunch|dinner|sambar rice|lemon|tomato|filling|heavy|meal bowl)\b/.test(q);
  const wantsIdli = /\b(idli|idly|idlis|button|mini|steam|steamed|appam|paniyaram)\b/.test(q);
  const wantsDosa = /\b(dosa|dosas|roast|masala|sponge|onion|ghee|breakfast|tiffin|crispy)\b/.test(q);
  const wantsCheapest = CHEAP_RE.test(q);
  const wantsQuick = QUICK_RE.test(q);
  const wantsAnother = ANOTHER_RE.test(q);
  const wantsPopular = POPULAR_RE.test(q);
  const wantsCombo = COMBO_RE.test(q);

  const budgetMatch = q.match(/(?:under|below|max|within|less than|<=?)\s*(?:₹|rs\.?|inr)?\s*(\d{2,4})/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : null;
  const priceOnlyMatch = !budgetMatch ? q.match(/(?:₹|rs\.?)\s*(\d{2,4})/) : null;
  const maxBudget = budget ?? (priceOnlyMatch ? Number(priceOnlyMatch[1]) : null);

  const hasSpecificFilter =
    wantsVeg ||
    wantsEgg ||
    wantsMild ||
    wantsSpicy ||
    wantsSweet ||
    wantsSnack ||
    wantsRice ||
    wantsIdli ||
    wantsDosa ||
    wantsCheapest ||
    wantsQuick ||
    wantsCombo ||
    maxBudget !== null;

  // 4. Menu overview
  if (MENU_OVERVIEW_RE.test(q) && !hasSpecificFilter) {
    const categories = Array.from(new Set(available.map((item) => item.category)));
    const prices = available.map((item) => item.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const picks = pickFresh(rotateByTurn(available), 3);
    return {
      reply: `We have ${available.length} fresh dishes across ${categories.join(', ')}, priced ₹${minPrice}–₹${maxPrice}. Here's a quick sample: ${formatDishNames(picks)}. Tell me what style you're craving!`,
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  // 5. Cheapest / pocket-friendly
  if (wantsCheapest && !wantsDosa && !wantsIdli && !wantsRice && !wantsEgg && !wantsSweet && !wantsSnack) {
    const sorted = [...available].sort((a, b) => a.price - b.price);
    const picks = sorted.slice(0, 3);
    return {
      reply: `Our most pocket-friendly dishes right now are ${formatDishNames(picks)} — all freshly prepared without cutting corners on taste.`,
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  // 6. Fastest / quick prep
  if (wantsQuick && !wantsDosa && !wantsIdli && !wantsRice && !wantsEgg && !wantsSweet && !wantsSnack) {
    const sorted = [...available].sort((a, b) => a.prepMinutes - b.prepMinutes || a.price - b.price);
    const picks = pickFresh(sorted, 3);
    return {
      reply: `In a hurry? Fastest from our kitchen: ${picks.map((p) => `${p.name} (${p.prepMinutes} min, ₹${p.price})`).join(', ')}.`,
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  // 7. Combo / meal pairing
  if (wantsCombo) {
    const main = pickFresh(
      available.filter((i) => /dosa|rice/i.test(i.name) && (!wantsVeg || i.isVeg) && (!wantsMild || i.spiceLevel !== 'Spicy')),
      1,
    );
    const side = pickFresh(
      available.filter((i) => /idli|idly|appam|bajji/i.test(i.name) && !main.some((m) => m.id === i.id)),
      1,
    );
    const sweet = available.filter((i) => i.category === 'Filter Coffee & Sweets');
    const combo = [...main, ...side, ...sweet.slice(0, 1)].slice(0, 3);
    const total = combo.reduce((sum, item) => sum + item.price, 0);
    return {
      reply: `Try this balanced Malli's pairing (₹${total} total): ${formatDishNames(combo)}. Hearty main, savory side, and a warm sweet finish!`,
      recommendedDishIds: combo.map((p) => p.id),
    };
  }

  // 8. "Something else" / rotate fresh unseen dishes
  if (wantsAnother && !hasSpecificFilter) {
    const unseen = available.filter((item) => !seenDishIds.has(item.id));
    const pool = unseen.length > 0 ? unseen : available;
    const picks = rotateByTurn(pool).slice(0, 3);
    const note =
      unseen.length > 0
        ? `Here are some different dishes you haven't seen yet: ${formatDishNames(picks)}.`
        : `You've peeked at all ${available.length} dishes! Here's a fresh mix to revisit: ${formatDishNames(picks)}.`;
    return {
      reply: `${note} Tap WhatsApp or Ownly to order any of these.`,
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  // 9. Keyword & attribute scoring
  const stopWords = new Set(['the', 'and', 'for', 'with', 'want', 'need', 'give', 'show', 'some', 'any', 'what', 'can', 'you', 'have', 'please', 'pls', 'bro', 'eat', 'food', 'dish', 'dishes', 'something', 'tell', 'about']);
  const words = q
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  const pool = available.filter((item) => (!wantsVeg || item.isVeg));
  const candidates = pool.length > 0 ? pool : available;

  const scored = candidates
    .map((item) => {
      let score = 0;
      let directHit = false;
      const nameLow = item.name.toLowerCase();
      const hay = `${item.name} ${item.description} ${item.category} ${item.spiceLevel}`.toLowerCase();

      for (const word of words) {
        if (nameLow.includes(word)) {
          score += 6;
          directHit = true;
        } else if (hay.includes(word)) {
          score += 2.5;
          directHit = true;
        }
      }

      if (wantsEgg && !item.isVeg) {
        score += 7;
        directHit = true;
      }
      if (wantsEgg && item.isVeg) score -= 2;
      if (wantsMild && item.spiceLevel === 'Mild') {
        score += 5;
        directHit = true;
      }
      if (wantsMild && item.spiceLevel === 'Spicy') score -= 4;
      if (wantsSpicy && item.spiceLevel === 'Spicy') {
        score += 5;
        directHit = true;
      }
      if (wantsSpicy && item.spiceLevel === 'Mild') score -= 2;
      if (wantsSweet && item.category === 'Filter Coffee & Sweets') {
        score += 8;
        directHit = true;
      }
      if (wantsSnack && (item.category === 'Curries & Parotta' || /bajji|appam/.test(hay))) {
        score += 6;
        directHit = true;
      }
      if (wantsRice && item.category === 'Rice & Biryanis') {
        score += 6;
        directHit = true;
      }
      if (wantsIdli && /idli|idly|appam/.test(hay)) {
        score += 6;
        directHit = true;
      }
      if (wantsDosa && /dosa/.test(hay)) {
        score += 5;
        directHit = true;
      }
      if (wantsPopular && item.isBestseller) {
        score += 3.5;
        directHit = true;
      }
      if (maxBudget !== null) {
        if (item.price <= maxBudget) {
          score += 3;
          directHit = true;
        } else {
          score -= 8;
        }
      }

      // Slight preference for unseen items when scores tie
      if (!seenDishIds.has(item.id)) score += 1.25;
      if (item.isBestseller) score += 0.75;

      return { item, score, directHit };
    })
    .sort((a, b) => b.score - a.score || a.item.price - b.item.price);

  // Strict budget handling
  if (maxBudget !== null) {
    const withinBudget = scored.filter((s) => s.item.price <= maxBudget);
    if (withinBudget.length === 0) {
      const lowest = [...candidates].sort((a, b) => a.price - b.price).slice(0, 3);
      return {
        reply: `We don't have a dish strictly under ₹${maxBudget}, but our lowest-priced options start at ₹${lowest[0].price}: ${formatDishNames(lowest)}.`,
        recommendedDishIds: lowest.map((p) => p.id),
      };
    }
    const picks = pickFresh(
      withinBudget.map((s) => s.item),
      Math.min(3, withinBudget.length),
    );
    return {
      reply: `Under ₹${maxBudget}, go for ${formatDishNames(picks)} — fresh from the tawa and easy on the wallet!`,
      recommendedDishIds: picks.map((p) => p.id),
    };
  }

  const hasAnyHit = scored.some((s) => s.directHit);

  if (!hasAnyHit) {
    const freshPicks = pickFresh(rotateByTurn(candidates), 3);
    const fallbacks = [
      `I couldn't spot an exact match for "${query.trim()}", so here are three fresh ideas instead: ${formatDishNames(freshPicks)}. Try asking for spicy, mild, rice, egg, sweets, or under ₹150!`,
      `Not sure we have "${query.trim()}" on today's menu — meanwhile, people love ${formatDishNames(freshPicks)}. Ask me by spice level, budget, or say "something else"!`,
    ];
    return {
      reply: fallbacks[turnIndex % fallbacks.length],
      recommendedDishIds: freshPicks.map((p) => p.id),
    };
  }

  const topPool = scored.filter((s) => s.directHit).map((s) => s.item);
  const picks = (wantsAnother ? pickFresh(topPool, 3) : topPool.slice(0, 3));
  const finalPicks = picks.length > 0 ? picks : scored.slice(0, 3).map((s) => s.item);
  const list = formatDishNames(finalPicks);

  let reply = '';
  if (wantsEgg) {
    reply = `Looking for hearty protein? Our egg picks are ${list} — savory, filling, and cooked hot with spicy karam and peanut chutney.`;
  } else if (wantsSweet) {
    reply = `For something warm and sweet, treat yourself to ${list}. Made with ghee, cardamom, and saffron notes!`;
  } else if (wantsSnack) {
    reply = `Perfect evening snack picks: ${list}. Crispy, warm, and great right off the stove!`;
  } else if (wantsRice) {
    reply = `For a comforting, filling bowl, go with ${list}. Freshly tempered with curry leaves and homestyle South Indian spices.`;
  } else if (wantsMild) {
    reply = `Keeping it gentle and kid-friendly? Try ${list} — soft, comforting, and mild on spice.`;
  } else if (wantsSpicy) {
    reply = `Love bold heat? Turn it up with ${list} — packed with homemade red karam and fiery garlic-chilli flavors!`;
  } else if (wantsIdli) {
    reply = `Soft & comforting steamed picks: ${list}. Served piping hot with fresh chutney and sambar.`;
  } else if (wantsDosa) {
    const dosaLines = [
      `Crispy tawa favorites for you: ${list} — golden fermented batter served with fresh chutney and sambar.`,
      `Great dosa picks right now: ${list}. Tap WhatsApp or Ownly on any one to get it made hot!`,
    ];
    reply = dosaLines[turnIndex % dosaLines.length];
  } else if (wantsVeg) {
    reply = `Here are our top pure-veg choices: ${list} — 100% vegetarian and freshly prepared.`;
  } else if (wantsPopular) {
    reply = `Crowd favorites at Malli's: ${list}. Can't go wrong ordering any of these on Ownly or WhatsApp!`;
  } else {
    const matchedLines = [
      `Closest matches on our live menu: ${list}. Tap WhatsApp or Ownly to order straight from the kitchen!`,
      `I found these matching your craving: ${list} — freshly made when you order.`,
    ];
    reply = matchedLines[turnIndex % matchedLines.length];
  }

  return {
    reply,
    recommendedDishIds: finalPicks.map((p) => p.id),
  };
}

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
      text: "Hi! Tell me what you're craving — spicy karam dosa, soft button idlis, egg dosa, rice bowl, or under ₹150 — and I'll pick live dishes you can order on Ownly or WhatsApp.",
    },
  ]);

  useEffect(() => {
    if (messages.length > 1) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, loading]);

  function appendLocalReply(query: string, baseMessages: ConciergeMessage[]) {
    const seenIds = new Set<string>();
    let turnIndex = 0;
    for (const msg of baseMessages) {
      if (msg.role === 'assistant') turnIndex += 1;
      for (const id of msg.recommendedDishIds ?? []) seenIds.add(id);
    }
    const localPick = pickDishesLocally(query, menuItems, seenIds, turnIndex);
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        text: localPick.reply,
        recommendedDishIds: localPick.recommendedDishIds,
      },
    ]);
  }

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
      const contentType = res.headers.get('content-type') || '';

      // Static hosting (e.g., Netlify SPA fallback returns 404 or HTML instead of API JSON)
      if (res.status === 404 || !contentType.includes('application/json')) {
        appendLocalReply(query, messages);
        return;
      }

      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        const parsed = rawText ? JSON.parse(rawText) : {};
        if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
      } catch {
        data = {};
      }

      // Surface real backend JSON errors instead of masking API/quota failures
      if (!res.ok) {
        const apiError =
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'Menu AI could not reply right now. Please try again in a moment.';
        setError(apiError);
        return;
      }

      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        setError('Menu AI returned an empty response. Please try again.');
        return;
      }
      const replyText = data.reply;
      const dishIds = Array.isArray(data.recommendedDishIds)
        ? (data.recommendedDishIds as string[])
        : [];
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          recommendedDishIds: dishIds,
        },
      ]);
    } catch {
      // Offline / unreachable backend — fall back to local menu matcher
      appendLocalReply(query, messages);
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
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] ${
                isDark
                  ? 'bg-white/5 border-white/20 text-white/90 hover:border-[#FF3B47] hover:text-white'
                  : 'bg-white border-[#D4D4D8] hover:border-[#E23744] hover:text-[#E23744] text-[#1C1C1C]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div
        aria-live="polite"
        className={`mt-4 space-y-3 overflow-y-auto pr-1 ${
          compact ? 'max-h-72' : 'max-h-96'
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
                className={`max-w-[92%] rounded-xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                  msg.role === 'user'
                    ? isDark
                      ? 'bg-[#E23744] text-white'
                      : 'bg-[#1C1C1C] text-white'
                    : isDark
                      ? 'bg-white/[0.08] border border-white/15 text-white/95'
                      : 'bg-white border border-[#EAEAEA] text-[#1C1C1C]'
                }`}
              >
                {msg.text}
              </div>

              {picks.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                  {picks.map((dish) => (
                    <div
                      key={dish.id}
                      className={`rounded-xl border p-3 flex items-center gap-3 min-w-0 ${
                        isDark
                          ? 'bg-[#111113] border-white/15'
                          : 'bg-white border-[#EAEAEA]'
                      }`}
                    >
                      <DishMedia
                        imageKey={dish.imageKey}
                        name={dish.name}
                        category={dish.category}
                        className="w-16 h-16 aspect-square rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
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
                            isDark ? 'text-white/70' : 'text-[#52525B]'
                          }`}
                        >
                          ₹{dish.price} · {dish.prepMinutes}m
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <a
                            href={buildWhatsAppOrderUrl(dish.name, dish.price)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Order ${dish.name} on WhatsApp`}
                            className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] ${
                              isDark
                                ? 'bg-[#25D366]/15 border-[#25D366]/60 text-[#86EFAC] hover:bg-[#25D366] hover:text-[#052E16]'
                                : 'bg-[#ECFDF5] border-[#86EFAC] text-[#15803D] hover:bg-[#25D366] hover:text-[#052E16]'
                            }`}
                          >
                            <MessageCircle className="w-3 h-3 shrink-0" />
                            WhatsApp
                          </a>
                          <a
                            href={ownlyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Order ${dish.name} on Ownly`}
                            className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] ${
                              isDark
                                ? 'bg-[#E23744]/20 border-[#FF3B47] text-white hover:bg-[#E23744]'
                                : 'bg-[#FFF5F6] border-[#E23744] text-[#E23744] hover:bg-[#E23744] hover:text-white'
                            }`}
                          >
                            Ownly
                            <ExternalLink className="w-3 h-3 shrink-0" />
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
        className="mt-4 flex gap-2 min-w-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Ask Menu AI for dish recommendations"
          placeholder="e.g. 'Crispy and mild under ₹150'"
          className={`flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl border focus:outline-none focus:border-[#E23744] ${
            isDark
              ? 'bg-white/[0.08] border-white/20 text-white placeholder:text-white/50'
              : 'bg-white border-[#D4D4D8] text-[#1C1C1C]'
          }`}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] ${
            isDark
              ? 'bg-[#E23744] hover:bg-[#FF3B47] disabled:bg-white/15 disabled:text-white/45'
              : 'bg-[#E23744] hover:bg-[#CB202D] disabled:bg-[#D1D5DB] disabled:text-[#52525B]'
          }`}
        >
          <Send className="w-4 h-4 shrink-0" />
          Ask
        </button>
      </form>
    </div>
  );
}
