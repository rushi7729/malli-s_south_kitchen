import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ExternalLink, MessageCircle, Sparkles } from 'lucide-react';
import { DishMedia, VegIndicator } from '../components/DishMedia';
import { MallisAiPanel } from '../components/MallisAiPanel';
import { OwnlySyncPanel } from '../components/OwnlySyncPanel';
import {
  buildWhatsAppOrderUrl,
  COMMERCIAL_HERO_IMAGE,
  DISH_IMAGES,
  OWNLY_OFFICIAL_URL,
} from '../data/defaultMenu';
import { useHeroParallax, useReveal } from '../hooks/useReveal';
import {
  CATEGORY_DISPLAY_LABELS,
  CustomerSession,
  MenuCategory,
  MenuItem,
  OwnlySyncStatus,
  RestaurantSettings,
} from '../types';

interface HomePageProps {
  menuItems: MenuItem[];
  settings: RestaurantSettings;
  ownlySync: OwnlySyncStatus | null;
  customerSession: CustomerSession | null;
  isGoogleSignedIn: boolean;
  onOpenSignIn: () => void;
  onSyncUpdated: (next: OwnlySyncStatus) => void;
  onOpenMenu: (category?: MenuCategory | 'All') => void;
}

const HERO_SLIDES: Array<{
  id: string;
  label: string;
  kicker: string;
  caption: string;
  category: MenuCategory;
  image: string;
}> = [
  {
    id: 'ghee-karam-dosa',
    label: 'Ghee Karam Dosa',
    kicker: 'House Signature',
    caption: 'Crispy golden dosa brushed with ghee & red karam chutney',
    category: 'Dosas & Tiffins',
    image: DISH_IMAGES.karamDosa,
  },
  {
    id: 'button-idli',
    label: 'Button Idli (16 Pcs)',
    kicker: 'Hot Sambar Bowl',
    caption: 'Sixteen tiny soft idlis soaked in steaming aromatic sambar',
    category: 'Dosas & Tiffins',
    image: DISH_IMAGES.buttonIdli,
  },
  {
    id: 'tomato-rice',
    label: 'Tomato Rice',
    kicker: 'Pune Favorite',
    caption: 'Fragrant South Indian spiced tomato rice with roasted cashews',
    category: 'Rice & Biryanis',
    image: DISH_IMAGES.tomatoRice,
  },
  {
    id: 'mirchi-bajji',
    label: 'Mirchi Bajji',
    kicker: 'Evening Snack',
    caption: 'Crispy stuffed chilli fritters with tangy onion & lemon',
    category: 'Curries & Parotta',
    image: DISH_IMAGES.mirchiBajji,
  },
];

const BENTO_CATEGORIES: Array<{
  category: MenuCategory;
  title: string;
  subtitle: string;
  image: string;
  spanClass: string;
  aspectClass: string;
}> = [
  {
    category: 'Dosas & Tiffins',
    title: CATEGORY_DISPLAY_LABELS['Dosas & Tiffins'],
    subtitle: 'Plain, Karam, Mysore Masala, Sponge, Egg Dosas, Button Idlis & Mixed Veg Appam.',
    image: COMMERCIAL_HERO_IMAGE,
    spanClass: 'lg:col-span-7',
    aspectClass: 'aspect-[16/10]',
  },
  {
    category: 'Rice & Biryanis',
    title: CATEGORY_DISPLAY_LABELS['Rice & Biryanis'],
    subtitle: 'Comforting Tomato Rice, Sambar Rice & tangy Lemon Rice.',
    image: DISH_IMAGES.tomatoRice,
    spanClass: 'lg:col-span-5',
    aspectClass: 'aspect-[16/10] lg:aspect-auto lg:h-full',
  },
  {
    category: 'Curries & Parotta',
    title: CATEGORY_DISPLAY_LABELS['Curries & Parotta'],
    subtitle: 'Crispy stuffed Mirchi Bajji with onion, lemon & peanut chutney.',
    image: DISH_IMAGES.mirchiBajji,
    spanClass: 'lg:col-span-6',
    aspectClass: 'aspect-[16/10]',
  },
  {
    category: 'Filter Coffee & Sweets',
    title: CATEGORY_DISPLAY_LABELS['Filter Coffee & Sweets'],
    subtitle: 'Warm ghee Semiya Kesari & traditional homemade finishes.',
    image: DISH_IMAGES.semiyaKesari,
    spanClass: 'lg:col-span-6',
    aspectClass: 'aspect-[16/10]',
  },
];

export function HomePage({
  menuItems,
  settings,
  ownlySync,
  customerSession,
  isGoogleSignedIn,
  onOpenSignIn,
  onSyncUpdated,
  onOpenMenu,
}: HomePageProps) {
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const heroParallax = useHeroParallax(0.16, 80);

  const bentoReveal = useReveal(0.04);
  const bestsellersReveal = useReveal(0.04);
  const studioReveal = useReveal(0.04);

  const rawOwnlyUrl = ownlySync?.ownlyStoreUrl || OWNLY_OFFICIAL_URL;
  const ownlyUrl = /^https?:\/\//i.test(rawOwnlyUrl) ? rawOwnlyUrl : OWNLY_OFFICIAL_URL;

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, []);

  const activeSlide = HERO_SLIDES[activeSlideIdx];
  const liveCount = menuItems.filter((item) => item.isAvailable).length;

  const bestsellers = menuItems
    .filter((item) => item.isBestseller && item.isAvailable)
    .slice(0, 6);
  const featuredList = bestsellers.length > 0 ? bestsellers : menuItems.slice(0, 6);

  return (
    <div className="bg-[#09090B] text-white animate-page-enter">
      {/* FULL-BLEED THEATRICAL HERO STAGE */}
      <section className="relative min-h-[82svh] flex flex-col justify-between overflow-hidden bg-[#09090B]">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translate3d(0, ${heroParallax}px, 0)` }}
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeSlideIdx;
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.caption}
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-center ${
                    isActive ? 'animate-hero-ken-burns' : 'scale-105'
                  }`}
                />
              </div>
            );
          })}
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/65 to-[#09090B]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-[#09090B]/45" />
        </div>

        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-10 flex-1 flex flex-col justify-center">
          <div className="max-w-2xl space-y-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold tracking-wider uppercase text-white/75">
              <span className={settings.isOpen ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                {settings.isOpen ? 'Order on Ownly & WhatsApp' : 'Kitchen Paused'}
              </span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span>Mundhwa, Pune</span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="tabular-nums">{liveCount} dishes</span>
            </div>

            <h1 className="font-bubbly font-bold tracking-tight text-white leading-[1.08] text-balance text-[clamp(2.5rem,5.8vw,4.8rem)]">
              Malli&apos;s South Kitchen
            </h1>

            <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Fresh homemade South Indian dosas, soft button idlis, tomato rice, and crispy mirchi bajji — synced with Ownly so you always get real kitchen prices.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={ownlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 bg-[#E23744] hover:bg-[#FF3B47] active:bg-[#CB202D] text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Order on Ownly
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
              <a
                href={buildWhatsAppOrderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 bg-[#25D366] hover:bg-[#1EBE5D] active:bg-[#16A34A] text-[#052E16] text-sm font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                WhatsApp Order
              </a>
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenMenu('All');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/25 text-white text-sm font-bold rounded-xl transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Explore All {liveCount} Dishes
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
              <a
                href="#ask-mallis-ai"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-3 text-white/90 hover:text-white text-sm font-semibold transition-colors whitespace-nowrap rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47]"
              >
                <Sparkles className="w-4 h-4 text-[#FF3B47] shrink-0" />
                Ask Menu AI
              </a>
            </div>
          </div>
        </div>

        {/* Interactive Bottom 4-Dish Spotlight Switcher */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pb-8">
          <div className="border-t border-white/15 pt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {HERO_SLIDES.map((slide, idx) => {
              const active = idx === activeSlideIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className="group min-h-[44px] min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] rounded-lg"
                >
                  <div className="h-0.5 w-full bg-white/15 overflow-hidden mb-3">
                    {active ? (
                      <div
                        key={`prog-${activeSlideIdx}`}
                        className="h-full w-full bg-[#E23744] animate-hero-progress"
                      />
                    ) : (
                      <div className="h-full w-0 group-hover:w-full bg-white/40 transition-all duration-300" />
                    )}
                  </div>
                  <p
                    className={`text-[11px] font-mono-tabular uppercase tracking-wider transition-colors ${
                      active ? 'text-[#FF3B47]' : 'text-white/45 group-hover:text-white/75'
                    }`}
                  >
                    0{idx + 1} · {slide.kicker}
                  </p>
                  <p
                    className={`font-display text-sm sm:text-base font-semibold mt-0.5 transition-colors ${
                      active ? 'text-white' : 'text-white/65 group-hover:text-white'
                    }`}
                  >
                    {slide.label}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-white/55">
            <span className="truncate">{activeSlide.caption}</span>
            <a
              href={`/menu?category=${encodeURIComponent(activeSlide.category)}`}
              onClick={(e) => {
                e.preventDefault();
                onOpenMenu(activeSlide.category);
              }}
              className="hidden sm:inline-flex items-center gap-1 text-white/80 hover:text-white font-semibold whitespace-nowrap shrink-0 ml-4"
            >
              View {CATEGORY_DISPLAY_LABELS[activeSlide.category]}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* ASYMMETRIC COMMERCIAL BENTO COLLECTION (Obsidian Stage — no moving marquee!) */}
      <section className="bg-[#09090B] border-t border-white/10 py-16 sm:py-24 px-4 sm:px-6">
        <div
          ref={bentoReveal.ref}
          className={`max-w-7xl mx-auto reveal-block ${bentoReveal.visible ? 'is-visible' : ''}`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#FF3B47]">
                Menu Chapters
              </p>
              <h2 className="font-bubbly text-3xl sm:text-5xl font-bold text-white tracking-tight mt-2 text-balance">
                Made Fresh Every Day
              </h2>
            </div>
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                onOpenMenu('All');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-white/85 hover:text-[#FF3B47] transition-colors whitespace-nowrap"
            >
              Browse full menu
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {BENTO_CATEGORIES.map((card) => {
              const count = menuItems.filter(
                (m) => m.category === card.category && m.isAvailable,
              ).length;
              return (
                <a
                  key={card.category}
                  href={`/menu?category=${encodeURIComponent(card.category)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenMenu(card.category);
                  }}
                  className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-[#111113] min-h-[260px] sm:min-h-[320px] flex flex-col justify-end focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] ${card.spanClass}`}
                >
                  <img
                    src={card.image}
                    alt={`${card.title} at Malli's South Kitchen`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/45 to-transparent" />
                  <div className="relative z-10 p-5 sm:p-7 flex items-end justify-between gap-4">
                    <div className="max-w-md min-w-0">
                      <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-white/75 tabular-nums">
                        {count} {count === 1 ? 'dish' : 'dishes'} on Ownly
                      </p>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1 group-hover:text-[#FF3B47] transition-colors">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/80 mt-1.5 leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>
                    <span className="w-11 h-11 rounded-xl bg-white/10 border border-white/25 text-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-[#E23744] group-hover:border-[#E23744]">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* GALLERY WHITE CONTRAST BAND — FAVORITES ON OWNLY */}
      <section className="bg-white text-[#1C1C1C] py-16 sm:py-24 px-4 sm:px-6">
        <div
          ref={bestsellersReveal.ref}
          className={`max-w-7xl mx-auto space-y-12 reveal-block ${bestsellersReveal.visible ? 'is-visible' : ''}`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#E23744]">
                Popular Favorites
              </p>
              <h2 className="font-bubbly text-3xl sm:text-5xl font-bold text-[#1C1C1C] tracking-tight mt-2 text-balance">
                Straight Off the Griddle
              </h2>
            </div>
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                onOpenMenu('All');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#E23744] hover:underline whitespace-nowrap"
            >
              See all {liveCount} dishes
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredList.map((item) => (
              <article
                key={item.id}
                className="group bg-white border border-[#EAEAEA] rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
              >
                <DishMedia
                  imageKey={item.imageKey}
                  name={item.name}
                  category={item.category}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#696969]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#E23744]">
                        <VegIndicator isVeg={item.isVeg} />
                        {CATEGORY_DISPLAY_LABELS[item.category]}
                      </span>
                      <span className="font-mono-tabular tabular-nums">
                        {item.spiceLevel} · {item.prepMinutes}m
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#1C1C1C] mt-2 leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#696969] mt-1.5 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#F0F0F0]">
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
      </section>

      {/* DARK AI MENU STUDIO */}
      <section
        id="ask-mallis-ai"
        className="bg-[#111113] text-white border-t border-white/10 py-16 sm:py-24 px-4 sm:px-6"
      >
        <div
          ref={studioReveal.ref}
          className={`max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start reveal-block ${studioReveal.visible ? 'is-visible' : ''}`}
        >
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-[0.2em] text-[#FF3B47]">
                Ownly Ordering · Zero Markup
              </p>
              <h2 className="font-bubbly text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 text-balance">
                Not sure what to pick? Ask our menu AI.
              </h2>
              <p className="text-sm sm:text-base text-white/65 mt-3 leading-relaxed">
                Tell our AI your mood, spice level, or budget and tap straight through to Ownly to order fresh from Malli&apos;s South Kitchen.
              </p>
            </div>

            <div className="space-y-5 pt-2 border-t border-white/10">
              <div className="pt-5">
                <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#FF3B47]">
                  01 · Ownly
                </p>
                <h3 className="text-base font-bold text-white mt-1">
                  Real Home-Kitchen Prices
                </h3>
                <p className="text-xs sm:text-sm text-white/60 mt-1 leading-relaxed">
                  Ordering happens right inside Ownly so you skip heavy commissions and hidden fees.
                </p>
              </div>
              <div className="border-t border-white/10 pt-5">
                <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#FF3B47]">
                  02 · Weekly Auto-Check
                </p>
                <h3 className="text-base font-bold text-white mt-1">
                  Always Updated Automatically
                </h3>
                <p className="text-xs sm:text-sm text-white/60 mt-1 leading-relaxed">
                  Every 7 days our server automatically checks for new dishes or price updates from your Ownly link.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <MallisAiPanel
              menuItems={menuItems}
              ownlyUrl={ownlyUrl}
              variant="dark"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
