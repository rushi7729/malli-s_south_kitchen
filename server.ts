import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredAccount {
  username: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

interface ServerOrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  note?: string;
}

interface ServerOrderRecord {
  id: string;
  source: 'server';
  orderNumber: string;
  customerUid: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryNotes: string;
  items: ServerOrderItem[];
  subtotal: number;
  packagingFee: number;
  totalAmount: number;
  paymentMethod: 'UPI on Delivery' | 'Cash on Delivery' | 'Paid Online';
  status: 'placed' | 'accepted' | 'preparing' | 'ready_for_pickup' | 'dispatched' | 'delivered' | 'cancelled';
  preferredCarrier: 'Porter' | 'Rapido' | 'Either';
  dispatchCarrier: 'None' | 'Porter' | 'Rapido';
  riderName: string;
  riderPhone: string;
  vehicleNumber: string;
  trackingRef: string;
  estimatedDeliveryFee: number;
  cancelReason: string;
  prepMinutes: number;
  createdAt: { seconds: number; nanoseconds: number };
  updatedAt: { seconds: number; nanoseconds: number };
}

interface StoreData {
  chef: StoredAccount | null;
  customers: Record<string, StoredAccount>;
  orders: ServerOrderRecord[];
}

interface TokenPayload {
  sub: string;
  role: 'chef' | 'customer';
  username: string;
  displayName: string;
  exp: number;
}

const dataDir = path.resolve(__dirname, '.data');
const storePath = path.resolve(dataDir, 'kitchen-store.json');
const ownlySyncPath = path.resolve(dataDir, 'ownly-sync.json');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

interface OwnlyCatalogItem {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller: boolean;
  spiceLevel: 'Mild' | 'Medium' | 'Spicy';
  prepMinutes: number;
  imageKey: string;
}

interface OwnlyChangeLog {
  checkedAt: string;
  source: string;
  added: Array<{ name: string; price: number }>;
  priceChanges: Array<{ name: string; oldPrice: number; newPrice: number }>;
  removed: Array<{ name: string; oldPrice: number }>;
  summary: string;
}

interface OwnlySyncState {
  ownlyStoreUrl: string;
  sourceUrl: string;
  autoEnabled: boolean;
  intervalDays: number;
  lastCheckedAt: string | null;
  nextCheckAt: string | null;
  lastStatus: 'ready' | 'ok' | 'needs_link' | 'error';
  lastMessage: string;
  catalog: OwnlyCatalogItem[];
  history: OwnlyChangeLog[];
}

const DEFAULT_OWNLY_CATALOG: OwnlyCatalogItem[] = [
  { id: 'msk-plain-dosa', name: 'Plain Dosa', category: 'Dosas & Tiffins', description: 'Crisp golden fermented rice-lentil dosa served hot with signature fresh chutney and comforting sambar.', price: 90, isVeg: true, isAvailable: true, isBestseller: true, spiceLevel: 'Mild', prepMinutes: 12, imageKey: '/src/assets/images/dish_ghee_roast_dosa_1797569185952.jpg' },
  { id: 'msk-karam-dosa', name: 'Karam Dosa (with Peanut Chutney)', category: 'Dosas & Tiffins', description: 'Crispy dosa brushed with fiery homemade red karam chutney, served with roasted peanut chutney and hot sambar.', price: 119, isVeg: true, isAvailable: true, isBestseller: true, spiceLevel: 'Spicy', prepMinutes: 15, imageKey: '/src/assets/images/dish_karam_dosa_1798557074940.jpg' },
  { id: 'msk-ghee-karam-dosa', name: 'Ghee Karam Dosa', category: 'Dosas & Tiffins', description: 'Golden dosa coated with pure cow ghee and house-ground spicy karam chutney, paired with fresh peanut chutney.', price: 139, isVeg: true, isAvailable: true, isBestseller: true, spiceLevel: 'Spicy', prepMinutes: 15, imageKey: '/src/assets/images/hero_commercial_feast_1798556571900.jpg' },
  { id: 'msk-onion-dosa', name: 'Onion Dosa (1 Pc)', category: 'Dosas & Tiffins', description: 'Crisp dosa loaded with savory caramelized onions, green chillies, and coriander, served with chutney and sambar.', price: 120, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Medium', prepMinutes: 14, imageKey: '/src/assets/images/dish_ghee_roast_dosa_1797569185952.jpg' },
  { id: 'msk-masala-dosa', name: 'Masala Dosa', category: 'Dosas & Tiffins', description: 'Classic golden crispy dosa stuffed with warm turmeric-tempered potato masala, served with chutney and sambar.', price: 135, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Medium', prepMinutes: 15, imageKey: '/src/assets/images/hero_south_indian_feast_1797569185748.jpg' },
  { id: 'msk-mysore-masala-dosa', name: 'Mysore Masala Dosa', category: 'Dosas & Tiffins', description: 'Bold spicy red garlic chutney smeared inside a crisp dosa with fluffy spiced potato filling and chutneys.', price: 149, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Spicy', prepMinutes: 16, imageKey: '/src/assets/images/dish_karam_dosa_1798557074940.jpg' },
  { id: 'msk-sponge-dosa', name: 'Sponge Dosa (3 Pcs)', category: 'Dosas & Tiffins', description: 'Three soft, airy, pillowy home-style sponge dosas served warm with fresh chutney and tangy sambar.', price: 129, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Mild', prepMinutes: 14, imageKey: '/src/assets/images/dish_idli_vada_combo_1797569187057.jpg' },
  { id: 'msk-egg-onion-karam-dosa', name: 'Egg Onion Karam Dosa', category: 'Dosas & Tiffins', description: 'Savory crispy dosa topped with beaten egg, diced onions, and spicy karam chutney, served with peanut chutney.', price: 139, isVeg: false, isAvailable: true, isBestseller: false, spiceLevel: 'Spicy', prepMinutes: 16, imageKey: '/src/assets/images/dish_karam_dosa_1798557074940.jpg' },
  { id: 'msk-double-egg-karam-dosa', name: 'Double Egg Onion Karam Dosa', category: 'Dosas & Tiffins', description: 'Hearty double-egg dosa layered with caramelized onions and spicy karam paste, paired with peanut chutney.', price: 159, isVeg: false, isAvailable: true, isBestseller: true, spiceLevel: 'Spicy', prepMinutes: 18, imageKey: '/src/assets/images/dish_karam_dosa_1798557074940.jpg' },
  { id: 'msk-idly-chutney', name: 'Idly with Chutney', category: 'Dosas & Tiffins', description: 'Soft, fluffy freshly steamed rice idlis served warm with homemade coconut-peanut chutney and hot sambar.', price: 89, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Mild', prepMinutes: 10, imageKey: '/src/assets/images/dish_idli_vada_combo_1797569187057.jpg' },
  { id: 'msk-mini-button-idli', name: 'Mini Idlis / Button Idli (16 Pcs)', category: 'Dosas & Tiffins', description: 'Sixteen bite-sized soft button idlis soaked in a comforting bowl of hot steaming aromatic sambar and ghee.', price: 169, isVeg: true, isAvailable: true, isBestseller: true, spiceLevel: 'Mild', prepMinutes: 14, imageKey: '/src/assets/images/dish_button_idli_1798557074392.jpg' },
  { id: 'msk-mixed-veg-appam', name: 'Mixed Veg Appam (9 Pcs)', category: 'Dosas & Tiffins', description: 'Nine golden crisp-outside, fluffy-inside savory veg paniyaram appams served with chutney and hot sambar.', price: 129, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Mild', prepMinutes: 16, imageKey: '/src/assets/images/dish_veg_appam_1798557074571.jpg' },
  { id: 'msk-tomato-rice', name: 'Tomato Rice', category: 'Rice & Biryanis', description: 'Comforting aromatic South Indian spiced tomato rice tempered with curry leaves, mustard seeds, and cashews.', price: 169, isVeg: true, isAvailable: true, isBestseller: true, spiceLevel: 'Medium', prepMinutes: 15, imageKey: '/src/assets/images/dish_tomato_rice_1798557074363.jpg' },
  { id: 'msk-sambar-rice', name: 'Sambar Rice', category: 'Rice & Biryanis', description: 'Slow-simmered homestyle lentil and vegetable sambar rice finished with a fragrant ghee tadka.', price: 169, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Medium', prepMinutes: 15, imageKey: '/src/assets/images/editorial_spice_biryani_1798556571447.jpg' },
  { id: 'msk-lemon-rice', name: 'Lemon Rice', category: 'Rice & Biryanis', description: 'Tangy, bright, freshly tempered lemon rice tossed with roasted peanuts, green chillies, and curry leaves.', price: 139, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Mild', prepMinutes: 12, imageKey: '/src/assets/images/dish_tomato_rice_1798557074363.jpg' },
  { id: 'msk-mirchi-bajji', name: 'Mirchi Bajji (3 Pcs)', category: 'Curries & Parotta', description: 'Three crispy golden chilli fritters sliced and stuffed with tangy chopped onions, fresh cilantro, and lemon.', price: 119, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Spicy', prepMinutes: 12, imageKey: '/src/assets/images/dish_mirchi_bajji_1798557072854.jpg' },
  { id: 'msk-semiya-kesari', name: 'Semiya Kesari', category: 'Filter Coffee & Sweets', description: 'Warm roasted vermicelli dessert slow-cooked in ghee, aromatic cardamom, golden raisins, and saffron notes.', price: 99, isVeg: true, isAvailable: true, isBestseller: false, spiceLevel: 'Mild', prepMinutes: 12, imageKey: '/src/assets/images/dish_semiya_kesari_1798558498600.jpg' },
];

function isSafePublicHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.port && parsed.port !== '443') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === '::1' ||
      host.startsWith('[')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function safeLoadUrl(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && raw.length <= 500 && isSafePublicHttpsUrl(raw.trim())
    ? raw.trim()
    : fallback;
}

function loadOwnlySyncState(): OwnlySyncState {
  fs.mkdirSync(dataDir, { recursive: true });
  const envStoreUrl = (process.env.OWNLY_STORE_URL || '').trim();
  const envSourceUrl = (process.env.OWNLY_MENU_URL || '').trim();
  const nowIso = new Date().toISOString();
  const nextIso = new Date(Date.now() + SEVEN_DAYS_MS).toISOString();

  const defaults: OwnlySyncState = {
    ownlyStoreUrl: safeLoadUrl(envStoreUrl, 'https://ownly.food'),
    sourceUrl: safeLoadUrl(envSourceUrl, ''),
    autoEnabled: true,
    intervalDays: 7,
    lastCheckedAt: nowIso,
    nextCheckAt: nextIso,
    lastStatus: safeLoadUrl(envSourceUrl, '') ? 'ready' : 'needs_link',
    lastMessage: safeLoadUrl(envSourceUrl, '')
      ? 'Weekly auto-check is armed and ready.'
      : 'Showing verified menu. Add your Ownly store menu link anytime for live weekly price & item scans.',
    catalog: DEFAULT_OWNLY_CATALOG,
    history: [
      {
        checkedAt: nowIso,
        source: 'Initial verified catalog',
        added: DEFAULT_OWNLY_CATALOG.map((item) => ({ name: item.name, price: item.price })),
        priceChanges: [],
        removed: [],
        summary: `Loaded ${DEFAULT_OWNLY_CATALOG.length} verified Malli's South Kitchen dishes.`,
      },
    ],
  };

  if (!fs.existsSync(ownlySyncPath)) {
    saveOwnlySyncState(defaults);
    return defaults;
  }
  try {
    const raw = fs.readFileSync(ownlySyncPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<OwnlySyncState>;
    return {
      ...defaults,
      ...parsed,
      ownlyStoreUrl: safeLoadUrl(parsed.ownlyStoreUrl, defaults.ownlyStoreUrl),
      sourceUrl: safeLoadUrl(parsed.sourceUrl, ''),
      catalog:
        Array.isArray(parsed.catalog) && parsed.catalog.length > 0
          ? parsed.catalog
          : DEFAULT_OWNLY_CATALOG,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 12) : defaults.history,
    };
  } catch {
    return defaults;
  }
}

function atomicWriteJson(targetPath: string, data: unknown) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tempPath = path.resolve(
    dataDir,
    `${path.basename(targetPath)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`,
  );
  try {
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(tempPath, targetPath);
  } catch (err) {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup failure
    }
    throw err;
  }
}

function saveOwnlySyncState(state: OwnlySyncState) {
  atomicWriteJson(ownlySyncPath, state);
}

function parseMenuItemsFromJsonLd(obj: unknown, out: Array<{ name: string; price: number; description?: string; category?: string }>) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (const entry of obj) parseMenuItemsFromJsonLd(entry, out);
    return;
  }
  const rec = obj as Record<string, unknown>;
  const typeVal = String(rec['@type'] || '');
  if (typeVal === 'MenuItem' && typeof rec.name === 'string') {
    const offers = rec.offers as Record<string, unknown> | undefined;
    const rawPrice = offers?.price ?? rec.price;
    const price = Number(String(rawPrice ?? '').replace(/[^0-9.]/g, ''));
    if (rec.name.trim() && Number.isFinite(price) && price > 0 && price < 10000) {
      out.push({
        name: rec.name.trim().slice(0, 100),
        price: Math.round(price),
        description: typeof rec.description === 'string' ? rec.description.trim().slice(0, 200) : '',
      });
    }
  }
  for (const val of Object.values(rec)) {
    if (val && typeof val === 'object') parseMenuItemsFromJsonLd(val, out);
  }
}

function parseOwnlyHtmlOrJson(bodyText: string): Array<{ name: string; price: number; description?: string }> {
  const results: Array<{ name: string; price: number; description?: string }> = [];
  const trimmed = bodyText.trim();

  // Case 1: JSON endpoint response
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { items?: unknown[] })?.items)
          ? (parsed as { items: unknown[] }).items
          : Array.isArray((parsed as { menu?: unknown[] })?.menu)
            ? (parsed as { menu: unknown[] }).menu
            : [];
      for (const entry of list) {
        const rec = entry as Record<string, unknown>;
        const name = String(rec?.name || rec?.title || '').trim();
        const price = Number(String(rec?.price ?? '').replace(/[^0-9.]/g, ''));
        if (name && Number.isFinite(price) && price > 0 && price < 10000) {
          results.push({
            name: name.slice(0, 100),
            price: Math.round(price),
            description: typeof rec?.description === 'string' ? rec.description.trim().slice(0, 200) : '',
          });
        }
      }
      if (results.length > 0) return results;
    } catch {
      // Fall through to HTML parsing
    }
  }

  // Case 2: JSON-LD MenuItem schema inside HTML
  const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(bodyText)) !== null) {
    try {
      const json = JSON.parse(match[1].trim());
      parseMenuItemsFromJsonLd(json, results);
    } catch {
      // Ignore malformed ld+json block
    }
  }
  return results;
}

function guessCategory(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('rice') || lower.includes('biryani') || lower.includes('pulao')) return 'Rice & Biryanis';
  if (lower.includes('bajji') || lower.includes('vada') || lower.includes('roll') || lower.includes('snack')) return 'Curries & Parotta';
  if (lower.includes('kesari') || lower.includes('sweet') || lower.includes('payasam') || lower.includes('coffee') || lower.includes('tea')) return 'Filter Coffee & Sweets';
  return 'Dosas & Tiffins';
}

function guessImageForDish(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('button') || lower.includes('mini idli')) return '/src/assets/images/dish_button_idli_1798557074392.jpg';
  if (lower.includes('idli') || lower.includes('idly') || lower.includes('sponge')) return '/src/assets/images/dish_idli_vada_combo_1797569187057.jpg';
  if (lower.includes('appam') || lower.includes('paniyaram')) return '/src/assets/images/dish_veg_appam_1798557074571.jpg';
  if (lower.includes('karam') || lower.includes('egg') || lower.includes('mysore')) return '/src/assets/images/dish_karam_dosa_1798557074940.jpg';
  if (lower.includes('dosa')) return '/src/assets/images/dish_ghee_roast_dosa_1797569185952.jpg';
  if (lower.includes('tomato') || lower.includes('lemon')) return '/src/assets/images/dish_tomato_rice_1798557074363.jpg';
  if (lower.includes('sambar rice') || lower.includes('biryani')) return '/src/assets/images/editorial_spice_biryani_1798556571447.jpg';
  if (lower.includes('bajji')) return '/src/assets/images/dish_mirchi_bajji_1798557072854.jpg';
  if (lower.includes('coffee')) return '/src/assets/images/dish_filter_coffee_1797569187259.jpg';
  if (lower.includes('kesari') || lower.includes('sweet')) return '/src/assets/images/dish_semiya_kesari_1798558498600.jpg';
  return '/src/assets/images/hero_commercial_feast_1798556571900.jpg';
}

const MAX_SYNC_BODY_BYTES = 2 * 1024 * 1024; // 2 MB cap
let ownlySyncInFlight: Promise<OwnlySyncState> | null = null;

async function fetchTextWithSafety(url: string): Promise<string> {
  let currentUrl = url;
  for (let redirects = 0; redirects < 3; redirects++) {
    if (!isSafePublicHttpsUrl(currentUrl)) {
      throw new Error('Blocked unsafe redirect target.');
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        headers: { Accept: 'application/json,text/html' },
        redirect: 'manual',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (!loc) throw new Error(`Redirect response missing Location header (${response.status}).`);
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Remote page returned HTTP ${response.status}.`);
    }

    const declaredLength = Number(response.headers.get('content-length') || '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_SYNC_BODY_BYTES) {
      throw new Error('Linked page is too large to scan (max 2 MB).');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_SYNC_BODY_BYTES) {
        throw new Error('Linked page is too large to scan (max 2 MB).');
      }
      return text;
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_SYNC_BODY_BYTES) {
            await reader.cancel();
            throw new Error('Linked page is too large to scan (max 2 MB).');
          }
          chunks.push(value);
        }
      }
    } finally {
      reader.releaseLock();
    }
    return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
  }
  throw new Error('Too many redirects while checking Ownly link.');
}

async function runOwnlyMenuCheckInternal(triggerLabel: string): Promise<OwnlySyncState> {
  const state = loadOwnlySyncState();
  const nowIso = new Date().toISOString();
  const nextIso = new Date(Date.now() + SEVEN_DAYS_MS).toISOString();

  if (!state.sourceUrl || !isSafePublicHttpsUrl(state.sourceUrl)) {
    state.lastCheckedAt = nowIso;
    state.nextCheckAt = nextIso;
    state.lastStatus = 'needs_link';
    state.lastMessage = 'Verified menu is active. Paste your live Ownly menu URL to automatically detect new dishes or price changes each week.';
    state.history = [
      {
        checkedAt: nowIso,
        source: triggerLabel,
        added: [],
        priceChanges: [],
        removed: [],
        summary: 'Weekly check ran — waiting for direct Ownly menu URL to scan live changes.',
      },
      ...state.history,
    ].slice(0, 12);
    saveOwnlySyncState(state);
    return state;
  }

  try {
    const text = await fetchTextWithSafety(state.sourceUrl);
    const parsedItems = parseOwnlyHtmlOrJson(text);

    if (parsedItems.length === 0) {
      state.lastCheckedAt = nowIso;
      state.nextCheckAt = nextIso;
      state.lastStatus = 'ok';
      state.lastMessage = 'Weekly check finished — no structured menu changes detected on the linked page.';
      state.history = [
        {
          checkedAt: nowIso,
          source: `${triggerLabel} (${new URL(state.sourceUrl).hostname})`,
          added: [],
          priceChanges: [],
          removed: [],
          summary: 'Checked linked page; kept current verified menu intact.',
        },
        ...state.history,
      ].slice(0, 12);
      saveOwnlySyncState(state);
      return state;
    }

    const byKey = new Map<string, OwnlyCatalogItem>();
    for (const item of state.catalog) {
      byKey.set(item.name.trim().toLowerCase(), item);
    }

    const added: Array<{ name: string; price: number }> = [];
    const priceChanges: Array<{ name: string; oldPrice: number; newPrice: number }> = [];
    const seen = new Set<string>();
    const updatedCatalog: OwnlyCatalogItem[] = [...state.catalog];

    for (const remote of parsedItems) {
      const key = remote.name.trim().toLowerCase();
      seen.add(key);
      const existing = byKey.get(key);
      if (!existing) {
        const slug = remote.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
        const created: OwnlyCatalogItem = {
          id: `ownly-${slug}-${Date.now().toString(36).slice(-4)}`,
          name: remote.name,
          category: guessCategory(remote.name),
          description: remote.description || `Freshly made ${remote.name} from Malli's South Kitchen.`,
          price: remote.price,
          isVeg: !/egg|chicken|mutton|fish|prawn/i.test(remote.name),
          isAvailable: true,
          isBestseller: false,
          spiceLevel: /karam|spicy|mysore|mirchi/i.test(remote.name) ? 'Spicy' : 'Medium',
          prepMinutes: 15,
          imageKey: guessImageForDish(remote.name),
        };
        updatedCatalog.push(created);
        added.push({ name: remote.name, price: remote.price });
      } else if (existing.price !== remote.price) {
        priceChanges.push({ name: existing.name, oldPrice: existing.price, newPrice: remote.price });
        const idx = updatedCatalog.findIndex((i) => i.id === existing.id);
        if (idx !== -1) {
          updatedCatalog[idx] = { ...updatedCatalog[idx], price: remote.price };
        }
      }
    }

    const summary =
      added.length === 0 && priceChanges.length === 0
        ? `All ${parsedItems.length} items verified — no new dishes or price changes.`
        : `Found ${added.length} new item(s) and ${priceChanges.length} price update(s).`;

    state.catalog = updatedCatalog;
    state.lastCheckedAt = nowIso;
    state.nextCheckAt = nextIso;
    state.lastStatus = 'ok';
    state.lastMessage = summary;
    state.history = [
      {
        checkedAt: nowIso,
        source: `${triggerLabel} (${new URL(state.sourceUrl).hostname})`,
        added,
        priceChanges,
        removed: [],
        summary,
      },
      ...state.history,
    ].slice(0, 12);
    saveOwnlySyncState(state);
    return state;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach linked page.';
    state.lastCheckedAt = nowIso;
    state.nextCheckAt = nextIso;
    state.lastStatus = 'error';
    state.lastMessage = `Last check could not read the URL (${msg}). Next automatic check scheduled in 7 days.`;
    state.history = [
      {
        checkedAt: nowIso,
        source: triggerLabel,
        added: [],
        priceChanges: [],
        removed: [],
        summary: `Check failed: ${msg}`,
      },
      ...state.history,
    ].slice(0, 12);
    saveOwnlySyncState(state);
    return state;
  }
}

function runOwnlyMenuCheck(triggerLabel: string): Promise<OwnlySyncState> {
  if (ownlySyncInFlight) return ownlySyncInFlight;
  ownlySyncInFlight = runOwnlyMenuCheckInternal(triggerLabel).finally(() => {
    ownlySyncInFlight = null;
  });
  return ownlySyncInFlight;
}

async function ensureWeeklyOwnlyCheck() {
  try {
    const state = loadOwnlySyncState();
    if (!state.autoEnabled) return;
    const dueMs = state.nextCheckAt ? new Date(state.nextCheckAt).getTime() : 0;
    if (Number.isNaN(dueMs) || Date.now() >= dueMs) {
      await runOwnlyMenuCheck('Automated Weekly Check');
    }
  } catch (err) {
    console.error('Weekly Ownly check error:', err);
  }
}

function loadStore(): StoreData {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(storePath)) {
    return { chef: null, customers: {}, orders: [] };
  }
  try {
    const raw = fs.readFileSync(storePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      chef: parsed.chef ?? null,
      customers: parsed.customers && typeof parsed.customers === 'object' ? parsed.customers : {},
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { chef: null, customers: {}, orders: [] };
  }
}

function saveStore(store: StoreData) {
  atomicWriteJson(storePath, store);
}

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 6 || raw.length > 100) return null;
  return raw;
}

function hashPassword(password: string): { salt: string; passwordHash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, passwordHash: derived };
}

function verifyPasswordHash(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvChefCredentials(): { username: string; password: string } | null {
  const u = (process.env.CHEF_USERNAME || '').trim();
  const p = process.env.CHEF_PASSWORD || '';
  if (u && p) {
    return { username: u.toLowerCase(), password: p };
  }
  return null;
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlMs: number): string {
  const fullPayload: TokenPayload = { ...payload, exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const bufSig = Buffer.from(sig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    if (parsed.role !== 'chef' && parsed.role !== 'customer') return null;
    if (typeof parsed.username !== 'string' || !parsed.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerAuth(req: express.Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifyToken(token);
}

function requireChefAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const auth = extractBearerAuth(req);
  if (!auth || auth.role !== 'chef') {
    return res.status(401).json({ error: 'Chef login required to perform this kitchen action.' });
  }
  (req as express.Request & { authUser?: TokenPayload }).authUser = auth;
  next();
}

function requireCustomerAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const auth = extractBearerAuth(req);
  if (!auth || auth.role !== 'customer') {
    return res.status(401).json({ error: 'Customer login required.' });
  }
  (req as express.Request & { authUser?: TokenPayload }).authUser = auth;
  next();
}

function requireAnyAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const auth = extractBearerAuth(req);
  if (!auth) {
    return res.status(401).json({ error: 'Please sign in first.' });
  }
  (req as express.Request & { authUser?: TokenPayload }).authUser = auth;
  next();
}

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function safeJsonParseObject(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function handleAiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected AI service error';
  console.error('AI Endpoint Error:', message);
  if (message.includes('GEMINI_API_KEY')) {
    return res.status(500).json({ error: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets.' });
  }
  if (message.includes('403') || message.includes('PERMISSION_DENIED')) {
    return res.status(403).json({ error: 'Gemini API permission denied. Please verify GEMINI_API_KEY in Settings > Secrets.' });
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({ error: 'Gemini API rate limit reached. Please try again in a moment.' });
  }
  return res.status(500).json({ error: message });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '3mb' }));

  const uploadsDir = path.resolve(__dirname, 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'mallis-south-kitchen' });
  });

  // =========================================================
  // OWNLY MENU & AUTOMATED WEEKLY PRICE/ITEM CHECK ROUTES
  // =========================================================
  app.get('/api/ownly/sync-status', (_req, res) => {
    const state = loadOwnlySyncState();
    res.json(state);
  });

  app.post('/api/ownly/config', requireAnyAuth, (req, res) => {
    try {
      const state = loadOwnlySyncState();
      if (typeof req.body?.ownlyStoreUrl === 'string') {
        const candidate = req.body.ownlyStoreUrl.trim();
        if (!candidate) {
          state.ownlyStoreUrl = 'https://ownly.food';
        } else if (candidate.length <= 500 && isSafePublicHttpsUrl(candidate)) {
          state.ownlyStoreUrl = candidate;
        } else {
          return res.status(400).json({ error: 'Ownly store link must be a valid public https:// URL.' });
        }
      }
      if (typeof req.body?.sourceUrl === 'string') {
        const candidate = req.body.sourceUrl.trim();
        if (!candidate) {
          state.sourceUrl = '';
        } else if (candidate.length <= 500 && isSafePublicHttpsUrl(candidate)) {
          state.sourceUrl = candidate;
        } else {
          return res.status(400).json({ error: 'Weekly sync URL must be a valid public https:// URL.' });
        }
      }
      if (typeof req.body?.autoEnabled === 'boolean') {
        state.autoEnabled = req.body.autoEnabled;
      }
      saveOwnlySyncState(state);
      return res.json(state);
    } catch (err) {
      console.error('Ownly config save failed:', err);
      return res.status(500).json({ error: 'Could not save Ownly settings right now.' });
    }
  });

  app.post('/api/ownly/sync-now', requireAnyAuth, async (_req, res) => {
    try {
      const updated = await runOwnlyMenuCheck('Manual Check');
      return res.json(updated);
    } catch (err) {
      console.error('Ownly sync-now failed:', err);
      return res.status(500).json({ error: 'Could not run menu check right now.' });
    }
  });

  // =========================================================
  // AUTH ROUTES (CHEF & CUSTOMER USERNAME + PASSWORD)
  // =========================================================
  app.get('/api/auth/me', (req, res) => {
    const auth = extractBearerAuth(req);
    if (!auth) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({
      authenticated: true,
      user: {
        username: auth.username,
        displayName: auth.displayName,
        role: auth.role,
      },
    });
  });

  app.get('/api/auth/chef/status', (req, res) => {
    const envChef = getEnvChefCredentials();
    const store = loadStore();
    const auth = extractBearerAuth(req);
    const isChef = Boolean(auth && auth.role === 'chef');
    return res.json({
      configured: Boolean(envChef || store.chef),
      envManaged: Boolean(envChef),
      authenticated: isChef,
      username: isChef ? auth?.username : null,
      displayName: isChef ? auth?.displayName : null,
    });
  });

  app.post('/api/auth/chef/setup', (req, res) => {
    const envChef = getEnvChefCredentials();
    const store = loadStore();
    if (envChef || store.chef) {
      return res.status(409).json({ error: 'Chef account is already set up. Please sign in.' });
    }
    const username = normalizeUsername(req.body?.username);
    const password = validatePassword(req.body?.password);
    if (!username) {
      return res.status(400).json({
        error: 'Chef username must be 3-30 characters (letters, numbers, ., _, -).',
      });
    }
    if (!password) {
      return res.status(400).json({
        error: 'Chef password must be at least 6 characters long.',
      });
    }

    const displayName = String(req.body?.username || username).trim().slice(0, 40) || username;
    const { salt, passwordHash } = hashPassword(password);
    store.chef = {
      username,
      displayName,
      salt,
      passwordHash,
      createdAt: Date.now(),
    };
    saveStore(store);

    const token = signToken(
      { sub: `chef:${username}`, role: 'chef', username, displayName },
      12 * 60 * 60 * 1000,
    );
    return res.status(201).json({
      token,
      username,
      displayName,
      role: 'chef',
    });
  });

  app.post('/api/auth/chef/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      return res.status(400).json({ error: 'Please enter both chef username and password.' });
    }

    const envChef = getEnvChefCredentials();
    if (envChef) {
      const okUser = safeEqualStrings(username, envChef.username);
      const okPass = safeEqualStrings(password, envChef.password);
      if (!okUser || !okPass) {
        return res.status(401).json({ error: 'Wrong chef username or password.' });
      }
      const token = signToken(
        { sub: `chef:${envChef.username}`, role: 'chef', username: envChef.username, displayName: envChef.username },
        12 * 60 * 60 * 1000,
      );
      return res.json({
        token,
        username: envChef.username,
        displayName: envChef.username,
        role: 'chef',
      });
    }

    const store = loadStore();
    if (!store.chef) {
      return res.status(400).json({ error: 'No chef password set yet. Create one first.' });
    }
    const okUser = safeEqualStrings(username, store.chef.username);
    const okPass = verifyPasswordHash(password, store.chef.salt, store.chef.passwordHash);
    if (!okUser || !okPass) {
      return res.status(401).json({ error: 'Wrong chef username or password.' });
    }
    const token = signToken(
      {
        sub: `chef:${store.chef.username}`,
        role: 'chef',
        username: store.chef.username,
        displayName: store.chef.displayName,
      },
      12 * 60 * 60 * 1000,
    );
    return res.json({
      token,
      username: store.chef.username,
      displayName: store.chef.displayName,
      role: 'chef',
    });
  });

  app.post('/api/auth/chef/change-password', requireChefAuth, (req, res) => {
    if (getEnvChefCredentials()) {
      return res.status(400).json({
        error: 'Chef credentials are managed in Settings > Secrets (CHEF_USERNAME / CHEF_PASSWORD).',
      });
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = validatePassword(req.body?.newPassword);
    const nextUsername = req.body?.newUsername ? normalizeUsername(req.body.newUsername) : null;
    if (req.body?.newUsername && !nextUsername) {
      return res.status(400).json({
        error: 'Username must be 3-30 characters (letters, numbers, ., _, -).',
      });
    }
    if (!newPassword) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const store = loadStore();
    if (!store.chef || !verifyPasswordHash(currentPassword, store.chef.salt, store.chef.passwordHash)) {
      return res.status(401).json({ error: 'Current chef password does not match.' });
    }

    const updatedUsername = nextUsername || store.chef.username;
    const updatedDisplay = nextUsername
      ? String(req.body.newUsername).trim().slice(0, 40)
      : store.chef.displayName;
    const { salt, passwordHash } = hashPassword(newPassword);
    store.chef = {
      username: updatedUsername,
      displayName: updatedDisplay,
      salt,
      passwordHash,
      createdAt: store.chef.createdAt,
    };
    saveStore(store);

    const token = signToken(
      { sub: `chef:${updatedUsername}`, role: 'chef', username: updatedUsername, displayName: updatedDisplay },
      12 * 60 * 60 * 1000,
    );
    return res.json({ token, username: updatedUsername, displayName: updatedDisplay, role: 'chef' });
  });

  app.post('/api/auth/customer/register', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = validatePassword(req.body?.password);
    if (!username) {
      return res.status(400).json({
        error: 'Username must be 3-30 characters (letters, numbers, ., _, -).',
      });
    }
    if (!password) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    const store = loadStore();
    if (store.customers[username]) {
      return res.status(409).json({
        error: 'That username is already taken. Try another or sign in.',
      });
    }

    const displayName = String(req.body?.displayName || req.body?.username || username)
      .trim()
      .slice(0, 60) || username;
    const { salt, passwordHash } = hashPassword(password);
    store.customers[username] = {
      username,
      displayName,
      salt,
      passwordHash,
      createdAt: Date.now(),
    };
    saveStore(store);

    const token = signToken(
      { sub: `cust-${username}`, role: 'customer', username, displayName },
      7 * 24 * 60 * 60 * 1000,
    );
    return res.status(201).json({
      token,
      username,
      displayName,
      role: 'customer',
    });
  });

  app.post('/api/auth/customer/login', (req, res) => {
    const username = normalizeUsername(req.body?.username);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      return res.status(400).json({ error: 'Please enter both username and password.' });
    }

    const store = loadStore();
    const account = store.customers[username];
    if (!account || !verifyPasswordHash(password, account.salt, account.passwordHash)) {
      return res.status(401).json({ error: 'Wrong username or password.' });
    }

    const token = signToken(
      {
        sub: `cust-${account.username}`,
        role: 'customer',
        username: account.username,
        displayName: account.displayName,
      },
      7 * 24 * 60 * 60 * 1000,
    );
    return res.json({
      token,
      username: account.username,
      displayName: account.displayName,
      role: 'customer',
    });
  });

  // =========================================================
  // SERVER-BACKED ORDERS FOR USERNAME/PASSWORD CUSTOMERS
  // =========================================================
  app.get('/api/orders', requireAnyAuth, (req, res) => {
    const auth = (req as express.Request & { authUser?: TokenPayload }).authUser!;
    const store = loadStore();
    const list =
      auth.role === 'chef'
        ? store.orders
        : store.orders.filter((o) => o.customerUid === `cust-${auth.username}`);
    const sorted = [...list].sort(
      (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0),
    );
    return res.json({ orders: sorted.slice(0, 50) });
  });

  app.post('/api/orders', requireCustomerAuth, (req, res) => {
    const auth = (req as express.Request & { authUser?: TokenPayload }).authUser!;
    const body = req.body ?? {};
    const customerName = String(body.customerName || auth.displayName || auth.username).trim().slice(0, 80);
    const customerPhone = String(body.customerPhone || '').trim().slice(0, 20);
    const deliveryAddress = String(body.deliveryAddress || '').trim().slice(0, 300);
    const deliveryNotes = String(body.deliveryNotes || '').trim().slice(0, 200);

    if (customerName.length < 1 || customerPhone.length < 7 || deliveryAddress.length < 5) {
      return res.status(400).json({ error: 'Please provide valid name, phone number, and delivery address.' });
    }
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 25) {
      return res.status(400).json({ error: 'Order must contain 1 to 25 items.' });
    }

    const sanitizedItems: ServerOrderItem[] = [];
    for (const rawItem of body.items) {
      const price = Number(rawItem?.price);
      const quantity = Number(rawItem?.quantity);
      const name = String(rawItem?.name || '').trim().slice(0, 100);
      if (!name || !Number.isFinite(price) || price <= 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return res.status(400).json({ error: 'Invalid order item quantity or price.' });
      }
      sanitizedItems.push({
        id: String(rawItem?.id || 'item').slice(0, 80),
        name,
        price,
        quantity,
        isVeg: Boolean(rawItem?.isVeg),
        note: String(rawItem?.note || '').trim().slice(0, 120),
      });
    }

    const subtotal = sanitizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const packagingFee = 20;
    const totalAmount = subtotal + packagingFee;
    const paymentMethod = ['UPI on Delivery', 'Cash on Delivery', 'Paid Online'].includes(body.paymentMethod)
      ? body.paymentMethod
      : 'UPI on Delivery';
    const preferredCarrier = ['Porter', 'Rapido', 'Either'].includes(body.preferredCarrier)
      ? body.preferredCarrier
      : 'Either';
    const prepMinutes = Math.max(5, Math.min(120, Number(body.prepMinutes) || 20));
    const nowSec = Math.floor(Date.now() / 1000);
    const shortNum = `MSK-${Math.floor(1000 + Math.random() * 9000)}`;

    const record: ServerOrderRecord = {
      id: `srv-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      source: 'server',
      orderNumber: shortNum,
      customerUid: `cust-${auth.username}`,
      customerEmail: `@${auth.username}`,
      customerName,
      customerPhone,
      deliveryAddress,
      deliveryNotes,
      items: sanitizedItems,
      subtotal,
      packagingFee,
      totalAmount,
      paymentMethod,
      status: 'placed',
      preferredCarrier,
      dispatchCarrier: 'None',
      riderName: '',
      riderPhone: '',
      vehicleNumber: '',
      trackingRef: '',
      estimatedDeliveryFee: 0,
      cancelReason: '',
      prepMinutes,
      createdAt: { seconds: nowSec, nanoseconds: 0 },
      updatedAt: { seconds: nowSec, nanoseconds: 0 },
    };

    const store = loadStore();
    store.orders.unshift(record);
    if (store.orders.length > 200) {
      store.orders = store.orders.slice(0, 200);
    }
    saveStore(store);

    return res.status(201).json({ order: record });
  });

  app.patch('/api/orders/:id', requireAnyAuth, (req, res) => {
    const auth = (req as express.Request & { authUser?: TokenPayload }).authUser!;
    const orderId = String(req.params.id || '');
    const store = loadStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = store.orders[idx];
    const nowSec = Math.floor(Date.now() / 1000);
    const body = req.body ?? {};

    if (auth.role === 'customer') {
      if (order.customerUid !== `cust-${auth.username}`) {
        return res.status(403).json({ error: 'You can only update your own orders.' });
      }
      if (order.status !== 'placed' || body.status !== 'cancelled') {
        return res.status(400).json({ error: 'Orders can only be cancelled before the kitchen accepts.' });
      }
      order.status = 'cancelled';
      order.cancelReason = String(body.cancelReason || 'Cancelled by customer').slice(0, 200);
      order.updatedAt = { seconds: nowSec, nanoseconds: 0 };
      saveStore(store);
      return res.json({ order });
    }

    // Chef update
    const allowedStatuses: ServerOrderRecord['status'][] = [
      'placed',
      'accepted',
      'preparing',
      'ready_for_pickup',
      'dispatched',
      'delivered',
      'cancelled',
    ];
    if (body.status && allowedStatuses.includes(body.status)) {
      order.status = body.status;
    }
    if (body.prepMinutes !== undefined) {
      order.prepMinutes = Math.max(5, Math.min(120, Number(body.prepMinutes) || order.prepMinutes));
    }
    if (typeof body.cancelReason === 'string') {
      order.cancelReason = body.cancelReason.slice(0, 200);
    }
    if (['None', 'Porter', 'Rapido'].includes(body.dispatchCarrier)) {
      order.dispatchCarrier = body.dispatchCarrier;
    }
    if (typeof body.riderName === 'string') order.riderName = body.riderName.slice(0, 80);
    if (typeof body.riderPhone === 'string') order.riderPhone = body.riderPhone.slice(0, 20);
    if (typeof body.vehicleNumber === 'string') order.vehicleNumber = body.vehicleNumber.slice(0, 30);
    if (typeof body.trackingRef === 'string') order.trackingRef = body.trackingRef.slice(0, 80);
    if (body.estimatedDeliveryFee !== undefined) {
      order.estimatedDeliveryFee = Math.max(0, Math.min(5000, Number(body.estimatedDeliveryFee) || 0));
    }
    order.updatedAt = { seconds: nowSec, nanoseconds: 0 };
    saveStore(store);
    return res.json({ order });
  });

  // Upload custom dish photo (Chef only)
  app.post('/api/upload-dish-photo', requireChefAuth, (req, res) => {
    try {
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Photo data is required.' });
      }
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Only JPG, PNG, or WebP images are supported.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image must be under 2 MB.' });
      }
      const fileName = `dish-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}.${ext}`;
      const safePath = path.resolve(uploadsDir, fileName);
      if (!safePath.startsWith(uploadsDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path.' });
      }
      fs.writeFileSync(safePath, buffer);
      return res.json({ url: `/uploads/${fileName}` });
    } catch {
      return res.status(500).json({ error: 'Failed to save photo.' });
    }
  });

  // 1. Customer Culinary Concierge (Menu Showcase Helper)
  app.post('/api/ai/customer-concierge', async (req, res) => {
    try {
      const { message, menuItems = [], history = [] } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Please enter a message for the concierge.' });
      }

      const safeMenu = Array.isArray(menuItems)
        ? menuItems.slice(0, 40).map((item: Record<string, unknown>) => ({
            id: String(item.id ?? ''),
            name: String(item.name ?? ''),
            category: String(item.category ?? ''),
            price: Number(item.price ?? 0),
            isVeg: Boolean(item.isVeg),
            isAvailable: Boolean(item.isAvailable),
            spiceLevel: String(item.spiceLevel ?? 'Medium'),
            description: String(item.description ?? ''),
          }))
        : [];

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: Record<string, unknown>) => `${h.role === 'user' ? 'Customer' : 'Concierge'}: ${String(h.text ?? '').slice(0, 300)}`)
            .join('\n')
        : '';

      const ai = getAiClient();
      const prompt = [
        'LIVE MENU CATALOG (use exact IDs and prices in ₹):',
        JSON.stringify(safeMenu),
        recentHistory ? `\nRECENT CONVERSATION:\n${recentHistory}` : '',
        `\nCUSTOMER REQUEST: ${message.trim().slice(0, 600)}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          "You are the friendly Culinary Concierge for Malli's South Kitchen, a women-owned authentic South Indian home kitchen in Pune. " +
          'Recommend dishes ONLY from the provided LIVE MENU CATALOG that have isAvailable=true. ' +
          'Respect dietary needs (veg vs non-veg), spice tolerance, and budget. Keep replies warm, crisp, and under 80 words. ' +
          'IMPORTANT: Ordering is available through Ownly or WhatsApp — invite the customer to tap "Order on Ownly" or "WhatsApp" on any recommended dish.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: 'Helpful, appetizing response to the customer.',
              },
              recommendedDishIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'Up to 3 matching dish IDs from the live menu catalog.',
              },
            },
            required: ['reply', 'recommendedDishIds'],
          },
        },
        store: false,
      });

      const parsed = safeJsonParseObject(interaction.output_text);
      res.json({
        reply: typeof parsed.reply === 'string' ? parsed.reply : 'Here are our top freshly prepared South Indian dishes for you.',
        recommendedDishIds: Array.isArray(parsed.recommendedDishIds) ? parsed.recommendedDishIds.slice(0, 3) : [],
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Partner AI Operations Manager Copilot (Chef only)
  app.post('/api/ai/partner-copilot', requireChefAuth, async (req, res) => {
    try {
      const { question, orders = [], menuItems = [], settings = {}, history = [] } = req.body ?? {};
      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Please ask an operations question.' });
      }

      const compactOrders = Array.isArray(orders)
        ? orders.slice(0, 30).map((o: Record<string, unknown>) => ({
            orderNumber: String(o.orderNumber ?? ''),
            status: String(o.status ?? ''),
            customerName: String(o.customerName ?? ''),
            deliveryAddress: String(o.deliveryAddress ?? ''),
            totalAmount: Number(o.totalAmount ?? 0),
            preferredCarrier: String(o.preferredCarrier ?? 'Either'),
            dispatchCarrier: String(o.dispatchCarrier ?? 'None'),
            prepMinutes: Number(o.prepMinutes ?? 20),
            items: Array.isArray(o.items)
              ? o.items.map((i: Record<string, unknown>) => `${String(i.name ?? '')} x${Number(i.quantity ?? 1)}`)
              : [],
          }))
        : [];

      const compactMenu = Array.isArray(menuItems)
        ? menuItems.slice(0, 40).map((m: Record<string, unknown>) => ({
            name: String(m.name ?? ''),
            category: String(m.category ?? ''),
            price: Number(m.price ?? 0),
            isAvailable: Boolean(m.isAvailable),
            isVeg: Boolean(m.isVeg),
          }))
        : [];

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: Record<string, unknown>) => `${h.role === 'user' ? 'Owner' : 'Ops AI'}: ${String(h.text ?? '').slice(0, 350)}`)
            .join('\n')
        : '';

      const ai = getAiClient();
      const prompt = [
        `KITCHEN SETTINGS: ${JSON.stringify(settings)}`,
        `ACTIVE & RECENT ORDERS (${compactOrders.length}): ${JSON.stringify(compactOrders)}`,
        `MENU CATALOG (${compactMenu.length}): ${JSON.stringify(compactMenu)}`,
        recentHistory ? `\nCONVERSATION HISTORY:\n${recentHistory}` : '',
        `\nOWNER QUESTION: ${question.trim().slice(0, 800)}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'You are the AI Operations Manager for Mallis South Kitchen (partnered with a Zomato-style ordering & partner console). ' +
          'CRITICAL POLICY: Delivery uses Porter or Rapido via MANUAL dispatch ONLY—auto-ordering riders is strictly disabled. ' +
          'Never claim you automatically booked a rider; instead advise whether Porter 2-Wheeler (best for multi-container sambar/biryani orders or fragile leak-prone combos) or Rapido Parcel (fast for 1-2 compact tiffin boxes or filter coffee) fits best, and prepare ready-to-copy rider or customer messages. ' +
          'Provide concrete, actionable advice based on the live orders, prep queues, revenue totals, and stock status.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: {
                type: 'string',
                description: 'Clear, structured operational answer for the restaurant owner.',
              },
              recommendedCarrier: {
                type: 'string',
                enum: ['Porter', 'Rapido', 'None'],
                description: 'Suggested manual carrier if discussing dispatch, otherwise None.',
              },
              suggestedCopyText: {
                type: 'string',
                description: 'Optional ready-to-paste WhatsApp update or rider pickup brief (empty string if not needed).',
              },
            },
            required: ['answer', 'recommendedCarrier', 'suggestedCopyText'],
          },
        },
        store: false,
      });

      const parsed = safeJsonParseObject(interaction.output_text);
      res.json({
        answer: typeof parsed.answer === 'string' ? parsed.answer : 'Operations overview ready.',
        recommendedCarrier: ['Porter', 'Rapido', 'None'].includes(String(parsed.recommendedCarrier))
          ? String(parsed.recommendedCarrier)
          : 'None',
        suggestedCopyText: typeof parsed.suggestedCopyText === 'string' ? parsed.suggestedCopyText : '',
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. Partner Daily Kitchen & Dispatch Briefing (Chef only)
  app.post('/api/ai/daily-briefing', requireChefAuth, async (req, res) => {
    try {
      const { orders = [], menuItems = [], settings = {} } = req.body ?? {};
      const ai = getAiClient();

      const prompt = JSON.stringify({
        settings,
        orderCount: Array.isArray(orders) ? orders.length : 0,
        orders: Array.isArray(orders) ? orders.slice(0, 25) : [],
        menuSummary: Array.isArray(menuItems)
          ? menuItems.slice(0, 40).map((m: Record<string, unknown>) => ({
              name: m.name,
              isAvailable: m.isAvailable,
              category: m.category,
            }))
          : [],
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Generate a concise shift operations briefing for Mallis South Kitchen from this live state:\n${prompt}`,
        system_instruction:
          'You are the Kitchen & Logistics Operations Lead for Mallis South Kitchen. ' +
          'Summarize active kitchen load, items to batch-prep (e.g., dosa batter, sambar, chutneys, biryani), ' +
          'orders needing manual Porter or Rapido booking (never auto-order), and one menu/upsell tip.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              kitchenFocus: { type: 'string' },
              dispatchQueueSummary: { type: 'string' },
              growthTip: { type: 'string' },
            },
            required: ['title', 'kitchenFocus', 'dispatchQueueSummary', 'growthTip'],
          },
        },
        store: false,
      });

      const parsed = safeJsonParseObject(interaction.output_text);
      res.json({
        title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Live Kitchen & Dispatch Shift Briefing',
        kitchenFocus: typeof parsed.kitchenFocus === 'string' && parsed.kitchenFocus ? parsed.kitchenFocus : 'Monitor incoming tiffin and biryani tickets.',
        dispatchQueueSummary: typeof parsed.dispatchQueueSummary === 'string' && parsed.dispatchQueueSummary ? parsed.dispatchQueueSummary : 'Review ready orders for manual Porter or Rapido dispatch.',
        growthTip: typeof parsed.growthTip === 'string' && parsed.growthTip ? parsed.growthTip : 'Pair Filter Coffee with Ghee Roast Dosa as a morning combo.',
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 4. AI Dish Description & Prep Helper (Chef only)
  app.post('/api/ai/dish-copy', requireChefAuth, async (req, res) => {
    try {
      const { name, category, isVeg } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: 'Dish name is required.' });
      }
      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Write an appetizing Zomato-style menu description (max 180 chars) for "${name.trim()}" in category "${String(category || 'Dosas & Tiffins')}" (${isVeg ? 'Vegetarian' : 'Non-Vegetarian'}) at Mallis South Kitchen.`,
        system_instruction: 'Write crisp, authentic South Indian culinary menu copy highlighting aroma, textures, and accompaniments.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              spiceLevel: { type: 'string', enum: ['Mild', 'Medium', 'Spicy'] },
              prepMinutes: { type: 'number' },
            },
            required: ['description', 'spiceLevel', 'prepMinutes'],
          },
        },
        store: false,
      });

      const parsed = safeJsonParseObject(interaction.output_text);
      res.json({
        description: String(parsed.description || '').slice(0, 380),
        spiceLevel: ['Mild', 'Medium', 'Spicy'].includes(String(parsed.spiceLevel)) ? String(parsed.spiceLevel) : 'Medium',
        prepMinutes: Math.max(5, Math.min(60, Number(parsed.prepMinutes) || 15)),
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get(['/backdrop', '/backdrop/'], async (req, res, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'backdrop.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(['/backdrop', '/backdrop/*'], (_req, res) => {
      res.sendFile(path.join(distDir, 'backdrop.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Clean JSON error handler for malformed request bodies & unexpected API errors
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    if (req.path.startsWith('/api/')) {
      console.error('Unhandled API Error:', err);
      return res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
    }
    next(err);
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mallis South Kitchen server running on http://0.0.0.0:${PORT}`);
    void ensureWeeklyOwnlyCheck();
    const timer = setInterval(() => {
      void ensureWeeklyOwnlyCheck();
    }, 60 * 60 * 1000);
    timer.unref();
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
