import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { ChefAuthGate } from './components/ChefAuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PartnerDashboard } from './components/PartnerDashboard';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstall';
import { DEFAULT_MENU_ITEMS, DEFAULT_RESTAURANT_SETTINGS } from './data/defaultMenu';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { ChefSession, MenuItem, RestaurantSettings } from './types';

export default function BackdropApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [chefSession, setChefSession] = useState<ChefSession | null>(null);

  const [firestoreMenu, setFirestoreMenu] = useState<MenuItem[]>([]);
  const [hasFirestoreMenu, setHasFirestoreMenu] = useState(false);
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_RESTAURANT_SETTINGS);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const menuQuery = query(collection(db, 'menu_items'), limit(50));
    const unsubMenu = onSnapshot(
      menuQuery,
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MenuItem);
          setFirestoreMenu(items);
          setHasFirestoreMenu(true);
        } else {
          setFirestoreMenu([]);
          setHasFirestoreMenu(false);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'menu_items');
      },
    );

    const unsubSettings = onSnapshot(
      doc(db, 'restaurant_settings', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as RestaurantSettings);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'restaurant_settings/main');
      },
    );

    return () => {
      unsubMenu();
      unsubSettings();
    };
  }, []);

  const activeMenu = hasFirestoreMenu ? firestoreMenu : DEFAULT_MENU_ITEMS;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F3F5F8] text-[#1C1C1C]">
        <OfflineBanner />

        {/* Obsidian Partner Top Bar */}
        <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md text-white border-b border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#E23744] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                B
              </span>
              <div className="min-w-0">
                <p className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  Back Drop · Partner
                </p>
                <p className="text-[11px] text-white/55 truncate">
                  Mallis South Kitchen
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="/"
                className="px-3 py-2 text-xs font-semibold text-white/80 hover:text-white border border-white/20 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                Customer App
              </a>
              <PWAInstallButton appName="Back Drop" dark />
              <button
                type="button"
                onClick={() => (user ? void signOutUser() : void signInWithGoogle())}
                className="px-4 py-2 bg-[#E23744] hover:bg-[#FF3B47] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? 'Google Out' : 'Google Sync'}
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1">
          <ChefAuthGate chefSession={chefSession} onAuthenticated={setChefSession}>
            {chefSession && (
              <PartnerDashboard
                chefSession={chefSession}
                onChefLock={() => setChefSession(null)}
                onUpdateChefSession={setChefSession}
                user={user}
                authReady={authReady}
                menuItems={activeMenu}
                hasFirestoreMenu={hasFirestoreMenu}
                settings={settings}
              />
            )}
          </ChefAuthGate>
        </div>
      </div>
    </ErrorBoundary>
  );
}
