import { useState } from 'react';
import { ExternalLink, MessageCircle, Search, Sparkles, X } from 'lucide-react';
import { DishMedia, VegIndicator } from '../components/DishMedia';
import { MallisAiPanel } from '../components/MallisAiPanel';
import { OwnlySyncPanel } from '../components/OwnlySyncPanel';
import { buildWhatsAppOrderUrl, HERO_BANNER_IMAGE, OWNLY_OFFICIAL_URL } from '../data/defaultMenu';
import {
  CATEGORY_DISPLAY_LABELS,
  CustomerSession,
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  OwnlySyncStatus,
} from '../types';

interface MenuPageProps {
  menuItems: MenuItem[];
  ownlySync: OwnlySyncStatus | null;
  customerSession: CustomerSession | null;
  isGoogleSignedIn: boolean;
  onOpenSignIn: () => void;
  onSyncUpdated: (next: OwnlySyncStatus) => void;
  selectedCategory: MenuCategory | 'All';
  onSelectCategory: (cat: MenuCategory | 'All') => void;
}

export function MenuPage({
  menuItems,
  ownlySync,
  customerSession,
  isGoogleSignedIn,
  onOpenSignIn,
  onSyncUpdated,
  selectedCategory,
  onSelectCategory,
}: MenuPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const rawOwnlyUrl = ownlySync?.ownlyStoreUrl || OWNLY_OFFICIAL_URL;
  const ownlyUrl = /^https?:\/\//i.test(rawOwnlyUrl) ? rawOwnlyUrl : OWNLY_OFFICIAL_URL;

  const filteredItems = menuItems.filter((item) => {
    if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
    if (vegOnly && !item.isVeg) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        CATEGORY_DISPLAY_LABELS[item.category].toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="bg-white text-[#1C1C1C] min-h-[calc(100dvh-64px)] pb-16 animate-page-enter">
      {/* Cinematic Dark Obsidian Menu Banner */}
      <div className="relative bg-[#09090B] text-white overflow-hidden border-b border-white/10">
        <img
          src={HERO_BANNER_IMAGE}
          alt="Malli's South Kitchen full menu spread"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/75 to-[#09090B]/60" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-[0.18em] text-[#FF3B47] tabular-nums">
                Order on Ownly · {filteredItems.length} dishes shown
              </p>
              <h1 className="font-bubbly text-3xl sm:text-5xl font-bold text-white tracking-tight mt-1.5">
                Full Menu
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setAiOpen((v) => !v)}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 text-xs sm:text-sm font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  aiOpen
                    ? 'bg-[#E23744] text-white border-[#E23744]'
                    : 'bg-white/10 backdrop-blur-md text-white border-white/25 hover:bg-white/15'
                }`}
              >
                {aiOpen ? (
                  <>
                    <X className="w-4 h-4 shrink-0" />
                    Hide AI
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#FF3B47] shrink-0" />
                    Ask Menu AI
                  </>
                )}
              </button>
              <a
                href={buildWhatsAppOrderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 bg-[#25D366] hover:bg-[#1EBE5D] active:bg-[#16A34A] text-[#052E16] text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                WhatsApp
              </a>
              <a
                href={ownlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 bg-[#E23744] hover:bg-[#FF3B47] active:bg-[#CB202D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Open Ownly
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search menu dishes"
                placeholder="Search dosa, idli, tomato rice, bajji..."
                className="w-full min-h-[44px] pl-10 pr-12 py-2.5 text-base sm:text-sm bg-white/10 backdrop-blur-md text-white placeholder:text-white/55 border border-white/20 rounded-xl focus:outline-none focus:border-[#E23744]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="w-11 h-11 flex items-center justify-center text-white/75 hover:text-white absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className={`inline-flex items-center justify-center gap-2.5 min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                vegOnly
                  ? 'bg-[#052E16]/85 border-[#22C55E] text-[#86EFAC]'
                  : 'bg-white/10 border-white/20 text-white hover:border-white/40'
              }`}
            >
              <VegIndicator isVeg />
              <span>Veg Only</span>
            </button>
          </div>

          {/* Horizontal Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pt-1 pb-1">
            {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className={`min-h-[44px] px-4 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active
                      ? 'bg-[#E23744] text-white'
                      : 'bg-white/10 border border-white/20 text-white/85 hover:text-white hover:bg-white/15'
                  }`}
                >
                  {cat === 'All' ? 'All Dishes' : CATEGORY_DISPLAY_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible AI Recommender */}
      {aiOpen && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
          <MallisAiPanel
            menuItems={menuItems}
            ownlyUrl={ownlyUrl}
            compact
          />
        </div>
      )}

      {/* Gallery-White Menu Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {filteredItems.length === 0 ? (
          <div className="border border-[#EAEAEA] rounded-2xl p-12 text-center bg-[#F8F9FA]">
            <p className="font-display text-xl font-bold text-[#1C1C1C]">
              No matching dishes found
            </p>
            <p className="text-xs sm:text-sm text-[#696969] mt-1 mb-5">
              Try clearing your search or switching back to All Dishes.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setVegOnly(false);
                onSelectCategory('All');
              }}
              className="min-h-[44px] px-6 py-2.5 bg-[#09090B] text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-[#E23744] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E23744] focus-visible:ring-offset-2"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className={`group rounded-2xl border bg-white overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl hover:-translate-y-1 min-w-0 ${
                  item.isAvailable
                    ? 'border-[#EAEAEA]'
                    : 'border-[#EAEAEA] opacity-75'
                }`}
              >
                <DishMedia
                  imageKey={item.imageKey}
                  name={item.name}
                  category={item.category}
                  className="aspect-[4/3] w-full"
                />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#52525B]">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <VegIndicator isVeg={item.isVeg} />
                        <span className="font-medium truncate">
                          {CATEGORY_DISPLAY_LABELS[item.category]}
                        </span>
                      </span>
                      <span className="font-mono-tabular tabular-nums whitespace-nowrap shrink-0">
                        {item.spiceLevel} · {item.prepMinutes}m
                      </span>
                    </div>

                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#1C1C1C] mt-2 leading-snug break-words">
                      {item.name}
                    </h2>

                    {item.isBestseller && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#E23744] mt-1">
                        Customer Favorite
                      </p>
                    )}

                    <p className="text-xs sm:text-sm text-[#52525B] mt-1.5 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3.5 border-t border-[#F0F0F0]">
                    <span className="font-mono-tabular text-lg font-bold text-[#1C1C1C] tabular-nums">
                      ₹{item.price}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={buildWhatsAppOrderUrl(item.name, item.price)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Order ${item.name} on WhatsApp`}
                        title="Order on WhatsApp"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 bg-[#ECFDF5] hover:bg-[#25D366] text-[#15803D] hover:text-[#052E16] border border-[#BBF7D0] hover:border-[#25D366] text-xs font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        WhatsApp
                      </a>
                      <a
                        href={ownlyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Order ${item.name} on Ownly`}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 bg-[#09090B] hover:bg-[#E23744] active:bg-[#CB202D] text-white text-xs font-bold tracking-wide rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E23744]"
                      >
                        Ownly
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Owner-only Weekly Ownly Menu Check (hidden from regular visitors) */}
        {(customerSession || isGoogleSignedIn) && ownlySync && (
          <OwnlySyncPanel
            syncStatus={ownlySync}
            customerSession={customerSession}
            isGoogleSignedIn={isGoogleSignedIn}
            onOpenSignIn={onOpenSignIn}
            onSyncUpdated={onSyncUpdated}
          />
        )}
      </div>
    </div>
  );
}
