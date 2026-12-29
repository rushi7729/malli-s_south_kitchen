import { User } from 'firebase/auth';
import { ChefAuthGate } from '../components/ChefAuthGate';
import { PartnerDashboard } from '../components/PartnerDashboard';
import { ChefSession, MenuItem, RestaurantSettings } from '../types';

interface KitchenPageProps {
  chefSession: ChefSession | null;
  onChefAuthenticated: (session: ChefSession) => void;
  onChefLock: () => void;
  user: User | null;
  authReady: boolean;
  menuItems: MenuItem[];
  hasFirestoreMenu: boolean;
  settings: RestaurantSettings;
}

export function KitchenPage({
  chefSession,
  onChefAuthenticated,
  onChefLock,
  user,
  authReady,
  menuItems,
  hasFirestoreMenu,
  settings,
}: KitchenPageProps) {
  return (
    <ChefAuthGate chefSession={chefSession} onAuthenticated={onChefAuthenticated}>
      {chefSession && (
        <PartnerDashboard
          chefSession={chefSession}
          onChefLock={onChefLock}
          onUpdateChefSession={onChefAuthenticated}
          user={user}
          authReady={authReady}
          menuItems={menuItems}
          hasFirestoreMenu={hasFirestoreMenu}
          settings={settings}
        />
      )}
    </ChefAuthGate>
  );
}
