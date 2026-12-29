export type MenuCategory =
  | 'Dosas & Tiffins'
  | 'Rice & Biryanis'
  | 'Curries & Parotta'
  | 'Filter Coffee & Sweets';

export type SpiceLevel = 'Mild' | 'Medium' | 'Spicy';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type PreferredCarrier = 'Porter' | 'Rapido' | 'Either';
export type DispatchCarrier = 'None' | 'Porter' | 'Rapido';
export type PaymentMethod = 'UPI on Delivery' | 'Cash on Delivery' | 'Paid Online';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller: boolean;
  spiceLevel: SpiceLevel;
  prepMinutes: number;
  imageKey: string;
  updatedAt?: unknown;
}

export interface RestaurantSettings {
  isOpen: boolean;
  defaultPrepMinutes: number;
  manualDispatchOnly: boolean;
  announcement: string;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryNotes: string;
  items: OrderItem[];
  subtotal: number;
  packagingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  preferredCarrier: PreferredCarrier;
  dispatchCarrier: DispatchCarrier;
  riderName: string;
  riderPhone: string;
  vehicleNumber: string;
  trackingRef: string;
  estimatedDeliveryFee: number;
  cancelReason: string;
  prepMinutes: number;
  source?: 'firestore' | 'server';
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface CustomerSession {
  token: string;
  username: string;
  displayName: string;
  role: 'customer';
}

export interface ChefSession {
  token: string;
  username: string;
  displayName: string;
  role: 'chef';
}

export interface PartnerBriefing {
  id: string;
  title: string;
  summary: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface PartnerStaff {
  id: string;
  email: string;
  label: string;
  addedBy: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  note: string;
}

export const PARTNER_ADMIN_EMAIL = 'malleswari9885@gmail.com';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Dosas & Tiffins',
  'Rice & Biryanis',
  'Curries & Parotta',
  'Filter Coffee & Sweets',
];

export const CATEGORY_DISPLAY_LABELS: Record<MenuCategory, string> = {
  'Dosas & Tiffins': 'Dosas & Idlys',
  'Rice & Biryanis': 'Rice Specials',
  'Curries & Parotta': 'Snacks & Bajji',
  'Filter Coffee & Sweets': 'Sweets & Drinks',
};

export interface OwnlyChangeLog {
  checkedAt: string;
  source: string;
  added: Array<{ name: string; price: number }>;
  priceChanges: Array<{ name: string; oldPrice: number; newPrice: number }>;
  removed: Array<{ name: string; oldPrice: number }>;
  summary: string;
}

export interface OwnlySyncStatus {
  ownlyStoreUrl: string;
  sourceUrl: string;
  autoEnabled: boolean;
  intervalDays: number;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  lastStatus: 'ready' | 'ok' | 'needs_link' | 'error';
  lastMessage: string;
  catalog: MenuItem[];
  history: OwnlyChangeLog[];
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'New Order',
  accepted: 'Accepted',
  preparing: 'In Kitchen',
  ready_for_pickup: 'Ready for Rider',
  dispatched: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

