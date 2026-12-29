import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { ExternalLink } from 'lucide-react';
import { CustomerAuthModal } from './components/CustomerAuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstall';
import {
  buildWhatsAppOrderUrl,
  DEFAULT_MENU_ITEMS,
  DEFAULT_RESTAURANT_SETTINGS,
  MALLIS_LOGO_IMAGE,
  OWNLY_OFFICIAL_URL,
} from './data/defaultMenu';
import {
  auth,
  db,
  signOutUser,
} from './lib/firebase';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import {
  CustomerSession,
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  OwnlySyncStatus,
  RestaurantSettings,
} from './types';

type AppPage = 'home' | 'menu';

const PAGE_ROUTES: Record<AppPage, string> = {
  home: '/',
  menu: '/menu',
};

const NAV_LINKS: Array<{ page: AppPage; label: string; href: string }> = [
  { page: 'home', label: 'Home', href: '/' },
  { page: 'menu', label: 'Menu', href: '/menu' },
];

function safeExternalUrl(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

function parseRouteFromLocation(): { page: AppPage; category: MenuCategory | 'All' } {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const catParam = params.get('category');
  const validCategory =
    catParam && (MENU_CATEGORIES as readonly string[]).includes(catParam)
      ? (catParam as MenuCategory)
      : 'All';

  return {
    page: path.startsWith('/menu') ? 'menu' : 'home',
    category: validCategory,
  };
}

export default function App() {
  const initial = parseRouteFromLocation();
  const [page, setPage] = useState<AppPage>(initial.page);
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | 'All'>(
    initial.category,
  );

  const [user, setUser] = useState<User | null>(null);
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);

  const [ownlySync, setOwnlySync] = useState<OwnlySyncStatus | null>(null);
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_RESTAURANT_SETTINGS);

  const navigateTo = useCallback(
    (nextPage: AppPage, options?: { category?: MenuCategory | 'All' }) => {
      const nextCategory = options?.category;
      let targetUrl = PAGE_ROUTES[nextPage];

      if (nextPage === 'menu' && nextCategory && nextCategory !== 'All') {
        targetUrl = `/menu?category=${encodeURIComponent(nextCategory)}`;
      }
      if (nextCategory !== undefined) {
        setSelectedCategory(nextCategory);
      }

      if (window.location.pathname + window.location.search !== targetUrl) {
        window.history.pushState({ page: nextPage }, '', targetUrl);
      }
      setPage(nextPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setPage(parsed.page);
      setSelectedCategory(parsed.category);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return unsub;
  }, []);

  // Load real automated weekly Ownly menu catalog & sync schedule from server
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    async function loadSync() {
      try {
        const res = await fetch('/api/ownly/sync-status', { signal: controller.signal });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json') && active) {
          const data = (await res.json()) as OwnlySyncStatus;
          setOwnlySync(data);
        }
      } catch {
        // Fallback to bundled verified menu if offline or timed out
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void loadSync();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'restaurant_settings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSettings((prev) => ({ ...prev, ...(snap.data() as Partial<RestaurantSettings>) }));
        }
      },
      (err) => {
        console.warn('Using default kitchen settings:', err?.message || err);
      },
    );
    return () => unsubSettings();
  }, []);

  const activeMenu: MenuItem[] =
    ownlySync?.catalog && ownlySync.catalog.length > 0
      ? ownlySync.catalog
      : DEFAULT_MENU_ITEMS;

  const ownlyUrl = safeExternalUrl(ownlySync?.ownlyStoreUrl, OWNLY_OFFICIAL_URL);

  function handleCustomerAuthClick() {
    if (customerSession || user) {
      setCustomerSession(null);
      if (user) void signOutUser();
    } else {
      setCustomerModalOpen(true);
    }
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#09090B] text-[#1C1C1C]">
        <OfflineBanner />

        {/* Clean 3-Zone Obsidian Navigation Header (No Bag, No Kitchen, No Orders — Sign In kept!) */}
        <header className="sticky top-0 z-40 bg-[#09090B]/92 backdrop-blur-md border-b border-white/10 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('home');
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
            >
              <span className="w-10 h-10 rounded-xl overflow-hidden bg-[#09090B] shrink-0 flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <img
                  src={MALLIS_LOGO_IMAGE}
                  alt="Malli's South Kitchen logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.45]"
                />
              </span>
              <span className="font-bubbly text-lg sm:text-xl font-bold tracking-tight text-white">
                Malli&apos;s South Kitchen
              </span>
            </a>

            {/* Simple Multi-Page Nav Links (Home & Menu) */}
            <nav
              aria-label="Main navigation"
              className="hidden md:flex items-center gap-8 text-sm font-semibold text-white/65"
            >
              {NAV_LINKS.map((link) => {
                const active = page === link.page;
                return (
                  <a
                    key={link.page}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo(link.page);
                    }}
                    className={`relative inline-flex items-center whitespace-nowrap shrink-0 py-5 transition-colors ${
                      active ? 'text-white font-bold' : 'hover:text-white'
                    }`}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 bottom-0 h-0.5 bg-[#E23744] transition-transform duration-200 origin-left ${
                        active ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </a>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <PWAInstallButton appName="App" dark />
              <button
                type="button"
                onClick={handleCustomerAuthClick}
                className="inline-flex px-3 py-2 text-xs font-semibold text-white/80 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {customerSession
                  ? `@${customerSession.username} · Sign Out`
                  : user
                    ? 'Sign Out'
                    : 'Sign In'}
              </button>
              <a
                href={ownlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E23744] hover:bg-[#FF3B47] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Order on Ownly</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Mobile Nav Strip */}
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-white/10 bg-[#09090B]/95 px-4 flex items-center justify-between gap-2"
          >
            {NAV_LINKS.map((link) => {
              const active = page === link.page;
              return (
                <a
                  key={link.page}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(link.page);
                  }}
                  className={`flex-1 inline-flex items-center justify-center py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'text-white border-[#E23744]'
                      : 'text-white/60 border-transparent hover:text-white'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 bg-white">
          {page === 'home' && (
            <HomePage
              menuItems={activeMenu}
              settings={settings}
              ownlySync={ownlySync}
              customerSession={customerSession}
              isGoogleSignedIn={Boolean(user)}
              onOpenSignIn={() => setCustomerModalOpen(true)}
              onSyncUpdated={setOwnlySync}
              onOpenMenu={(cat) => navigateTo('menu', { category: cat ?? 'All' })}
            />
          )}

          {page === 'menu' && (
            <MenuPage
              menuItems={activeMenu}
              ownlySync={ownlySync}
              customerSession={customerSession}
              isGoogleSignedIn={Boolean(user)}
              onOpenSignIn={() => setCustomerModalOpen(true)}
              onSyncUpdated={setOwnlySync}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
          )}
        </main>

        <footer className="border-t border-white/10 bg-[#09090B] text-white/60 py-8 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg overflow-hidden bg-[#09090B] shrink-0 flex items-center justify-center">
                <img
                  src={MALLIS_LOGO_IMAGE}
                  alt="Malli's South Kitchen"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.45]"
                />
              </span>
              <p className="font-bubbly text-sm font-semibold text-white">
                Malli&apos;s South Kitchen
              </p>
              <span className="text-white/45 hidden sm:inline">
                · Pune · Order on Ownly
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.page}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(link.page);
                  }}
                  className="hover:text-[#FF3B47] font-semibold transition-colors whitespace-nowrap"
                >
                  {link.label}
                </a>
              ))}
              <a
                href={buildWhatsAppOrderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#25D366] font-semibold transition-colors whitespace-nowrap"
              >
                WhatsApp Order
              </a>
              <a
                href={ownlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FF3B47] font-semibold transition-colors whitespace-nowrap"
              >
                Order on Ownly
              </a>
            </div>
          </div>
        </footer>

        <CustomerAuthModal
          isOpen={customerModalOpen}
          onClose={() => setCustomerModalOpen(false)}
          onSuccess={(session) => setCustomerSession(session)}
        />
      </div>
    </ErrorBoundary>
  );
}
