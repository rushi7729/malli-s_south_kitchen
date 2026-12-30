import { MenuItem, RestaurantSettings } from '../types';

export const MALLIS_LOGO_IMAGE = '/images/mallis_flame_logo_1798557841961.jpg';
export const HERO_BANNER_IMAGE = '/images/hero_south_indian_feast_1797569185748.jpg';
export const COMMERCIAL_HERO_IMAGE = '/images/hero_commercial_feast_1798556571900.jpg';
export const EDITORIAL_BIRYANI_IMAGE = '/images/editorial_spice_biryani_1798556571447.jpg';

export const OWNLY_BRAND_ID = 'BR480314';
export const OWNLY_OFFICIAL_URL = `https://ownly.food/app/brand/${OWNLY_BRAND_ID}`;
export const OWNLY_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.ownly.customer&hl=en_IN';
export const OWNLY_APP_STORE_URL =
  'https://apps.apple.com/in/app/ownly-food-delivery/id6747476494';
export const MALLIS_WHATSAPP_NUMBER = '917729829355';

export function extractOwnlyBrandPath(rawUrl?: string): string {
  if (!rawUrl) return `brand/${OWNLY_BRAND_ID}`;
  const match = rawUrl.match(/\/app\/brand\/([a-zA-Z0-9_-]+)/i);
  return match ? `brand/${match[1].toUpperCase()}` : `brand/${OWNLY_BRAND_ID}`;
}

export function buildOwnlyAndroidIntentUrl(rawUrl?: string): string {
  const brandPath = extractOwnlyBrandPath(rawUrl);
  const fallback = encodeURIComponent(OWNLY_PLAY_STORE_URL);
  return `intent://${brandPath}#Intent;scheme=ownlyapp;package=com.ownly.customer;S.browser_fallback_url=${fallback};end`;
}

export function buildOwnlyAppSchemeUrl(rawUrl?: string): string {
  return `ownlyapp://${extractOwnlyBrandPath(rawUrl)}`;
}

export function buildWhatsAppOrderUrl(dishName?: string, price?: number, phone = MALLIS_WHATSAPP_NUMBER): string {
  const digits = (phone || MALLIS_WHATSAPP_NUMBER).replace(/[^0-9]/g, '') || MALLIS_WHATSAPP_NUMBER;
  const message = dishName
    ? `Hi Malli's South Kitchen! I would like to order ${dishName}${price ? ` (₹${price})` : ''}.`
    : "Hi Malli's South Kitchen! I would like to place an order.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const DISH_IMAGES = {
  gheeRoast: '/images/dish_ghee_roast_dosa_1797569185952.jpg',
  karamDosa: '/images/dish_karam_dosa_1798557074940.jpg',
  buttonIdli: '/images/dish_button_idli_1798557074392.jpg',
  idliVada: '/images/dish_idli_vada_combo_1797569187057.jpg',
  tomatoRice: '/images/dish_tomato_rice_1798557074363.jpg',
  mirchiBajji: '/images/dish_mirchi_bajji_1798557072854.jpg',
  vegAppam: '/images/dish_veg_appam_1798557074571.jpg',
  biryani: '/images/dish_chettinad_biryani_1797569186337.jpg',
  parotta: '/images/dish_malabar_parotta_1797569185414.jpg',
  filterCoffee: '/images/dish_filter_coffee_1797569187259.jpg',
  semiyaKesari: '/images/dish_semiya_kesari_1798558498600.jpg',
} as const;

export const DEFAULT_RESTAURANT_SETTINGS: RestaurantSettings = {
  isOpen: true,
  defaultPrepMinutes: 20,
  manualDispatchOnly: true,
  announcement: "Malli's South Kitchen | Homemade South Indian tiffins, dosas & rice — order directly on Ownly.",
};

// Real menu catalog for Malli's South Kitchen (Mundhwa / Magarpatta, Pune).
// Automatically checked weekly against the configured Ownly URL via /api/ownly/sync-status.
export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  {
    id: 'msk-plain-dosa',
    name: 'Plain Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Crisp golden fermented rice-lentil dosa served hot with signature fresh chutney and comforting sambar.',
    price: 90,
    isVeg: true,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Mild',
    prepMinutes: 12,
    imageKey: DISH_IMAGES.gheeRoast,
  },
  {
    id: 'msk-karam-dosa',
    name: 'Karam Dosa (with Peanut Chutney)',
    category: 'Dosas & Tiffins',
    description:
      'Crispy dosa brushed with fiery homemade red karam chutney, served with roasted peanut chutney and hot sambar.',
    price: 119,
    isVeg: true,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Spicy',
    prepMinutes: 15,
    imageKey: DISH_IMAGES.karamDosa,
  },
  {
    id: 'msk-ghee-karam-dosa',
    name: 'Ghee Karam Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Golden dosa coated with pure cow ghee and house-ground spicy karam chutney, paired with fresh peanut chutney.',
    price: 139,
    isVeg: true,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Spicy',
    prepMinutes: 15,
    imageKey: COMMERCIAL_HERO_IMAGE,
  },
  {
    id: 'msk-onion-dosa',
    name: 'Onion Dosa (1 Pc)',
    category: 'Dosas & Tiffins',
    description:
      'Crisp dosa loaded with savory caramelized onions, green chillies, and coriander, served with chutney and sambar.',
    price: 120,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Medium',
    prepMinutes: 14,
    imageKey: DISH_IMAGES.gheeRoast,
  },
  {
    id: 'msk-masala-dosa',
    name: 'Masala Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Classic golden crispy dosa stuffed with warm turmeric-tempered potato masala, served with chutney and sambar.',
    price: 135,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Medium',
    prepMinutes: 15,
    imageKey: HERO_BANNER_IMAGE,
  },
  {
    id: 'msk-mysore-masala-dosa',
    name: 'Mysore Masala Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Bold spicy red garlic chutney smeared inside a crisp dosa with fluffy spiced potato filling and chutneys.',
    price: 149,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Spicy',
    prepMinutes: 16,
    imageKey: DISH_IMAGES.karamDosa,
  },
  {
    id: 'msk-sponge-dosa',
    name: 'Sponge Dosa (3 Pcs)',
    category: 'Dosas & Tiffins',
    description:
      'Three soft, airy, pillowy home-style sponge dosas served warm with fresh chutney and tangy sambar.',
    price: 129,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Mild',
    prepMinutes: 14,
    imageKey: DISH_IMAGES.idliVada,
  },
  {
    id: 'msk-egg-onion-karam-dosa',
    name: 'Egg Onion Karam Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Savory crispy dosa topped with beaten egg, diced onions, and spicy karam chutney, served with peanut chutney.',
    price: 139,
    isVeg: false,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Spicy',
    prepMinutes: 16,
    imageKey: DISH_IMAGES.karamDosa,
  },
  {
    id: 'msk-double-egg-karam-dosa',
    name: 'Double Egg Onion Karam Dosa',
    category: 'Dosas & Tiffins',
    description:
      'Hearty double-egg dosa layered with caramelized onions and spicy karam paste, paired with peanut chutney.',
    price: 159,
    isVeg: false,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Spicy',
    prepMinutes: 18,
    imageKey: DISH_IMAGES.karamDosa,
  },
  {
    id: 'msk-idly-chutney',
    name: 'Idly with Chutney',
    category: 'Dosas & Tiffins',
    description:
      'Soft, fluffy freshly steamed rice idlis served warm with homemade coconut-peanut chutney and hot sambar.',
    price: 89,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Mild',
    prepMinutes: 10,
    imageKey: DISH_IMAGES.idliVada,
  },
  {
    id: 'msk-mini-button-idli',
    name: 'Mini Idlis / Button Idli (16 Pcs)',
    category: 'Dosas & Tiffins',
    description:
      'Sixteen bite-sized soft button idlis soaked in a comforting bowl of hot steaming aromatic sambar and ghee.',
    price: 169,
    isVeg: true,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Mild',
    prepMinutes: 14,
    imageKey: DISH_IMAGES.buttonIdli,
  },
  {
    id: 'msk-mixed-veg-appam',
    name: 'Mixed Veg Appam (9 Pcs)',
    category: 'Dosas & Tiffins',
    description:
      'Nine golden crisp-outside, fluffy-inside savory veg paniyaram appams served with chutney and hot sambar.',
    price: 129,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Mild',
    prepMinutes: 16,
    imageKey: DISH_IMAGES.vegAppam,
  },
  {
    id: 'msk-tomato-rice',
    name: 'Tomato Rice',
    category: 'Rice & Biryanis',
    description:
      'Comforting aromatic South Indian spiced tomato rice tempered with curry leaves, mustard seeds, and cashews.',
    price: 169,
    isVeg: true,
    isAvailable: true,
    isBestseller: true,
    spiceLevel: 'Medium',
    prepMinutes: 15,
    imageKey: DISH_IMAGES.tomatoRice,
  },
  {
    id: 'msk-sambar-rice',
    name: 'Sambar Rice',
    category: 'Rice & Biryanis',
    description:
      'Slow-simmered homestyle lentil and vegetable sambar rice finished with a fragrant ghee tadka.',
    price: 169,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Medium',
    prepMinutes: 15,
    imageKey: EDITORIAL_BIRYANI_IMAGE,
  },
  {
    id: 'msk-lemon-rice',
    name: 'Lemon Rice',
    category: 'Rice & Biryanis',
    description:
      'Tangy, bright, freshly tempered lemon rice tossed with roasted peanuts, green chillies, and curry leaves.',
    price: 139,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Mild',
    prepMinutes: 12,
    imageKey: DISH_IMAGES.tomatoRice,
  },
  {
    id: 'msk-mirchi-bajji',
    name: 'Mirchi Bajji (3 Pcs)',
    category: 'Curries & Parotta',
    description:
      'Three crispy golden chilli fritters sliced and stuffed with tangy chopped onions, fresh cilantro, and lemon.',
    price: 119,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Spicy',
    prepMinutes: 12,
    imageKey: DISH_IMAGES.mirchiBajji,
  },
  {
    id: 'msk-semiya-kesari',
    name: 'Semiya Kesari',
    category: 'Filter Coffee & Sweets',
    description:
      'Warm roasted vermicelli dessert slow-cooked in ghee, aromatic cardamom, golden raisins, and saffron notes.',
    price: 99,
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    spiceLevel: 'Mild',
    prepMinutes: 12,
    imageKey: DISH_IMAGES.semiyaKesari,
  },
];
