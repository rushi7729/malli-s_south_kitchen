import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  BellOff,
  Bike,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { DEFAULT_MENU_ITEMS } from '../data/defaultMenu';
import { changeChefPassword } from '../lib/authClient';
import { db, handleFirestoreError, OperationType, signInWithGoogle } from '../lib/firebase';
import {
  ChefSession,
  MenuItem,
  Order,
  ORDER_STATUS_LABELS,
  OrderStatus,
  PARTNER_ADMIN_EMAIL,
  PartnerBriefing,
  PartnerStaff,
  RestaurantSettings,
} from '../types';
import { BackdropMenuEditor } from './BackdropMenuEditor';
import { VegIndicator } from './DishMedia';

type PartnerSection = 'orders' | 'menu' | 'business' | 'ai';
type KotStageTab = 'new' | 'preparing' | 'ready' | 'dispatched' | 'all';

function playOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.18, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.24);
    });
  } catch {
    // Ignore audio autoplay limits
  }
}

function formatTimeAgo(seconds?: number): string {
  if (!seconds) return 'Just now';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
  if (diff < 60) return 'Just now';
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

interface PartnerDashboardProps {
  chefSession: ChefSession;
  onChefLock: () => void;
  onUpdateChefSession: (session: ChefSession) => void;
  user: User | null;
  authReady: boolean;
  menuItems: MenuItem[];
  hasFirestoreMenu: boolean;
  settings: RestaurantSettings;
}

interface CopilotMessage {
  role: 'user' | 'assistant';
  text: string;
  recommendedCarrier?: 'Porter' | 'Rapido' | 'None';
  suggestedCopyText?: string;
}

export function PartnerDashboard({
  chefSession,
  onChefLock,
  onUpdateChefSession,
  user,
  authReady,
  menuItems,
  hasFirestoreMenu,
  settings,
}: PartnerDashboardProps) {
  const isSuperOwner =
    Boolean(user) &&
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === PARTNER_ADMIN_EMAIL.toLowerCase();

  const [isStaffPartner, setIsStaffPartner] = useState(false);
  const [staffCheckDone, setStaffCheckDone] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkStaffAccess() {
      if (!authReady) return;
      if (!user || !user.email || !user.emailVerified) {
        if (active) {
          setIsStaffPartner(false);
          setStaffCheckDone(true);
        }
        return;
      }
      if (isSuperOwner) {
        if (active) {
          setIsStaffPartner(true);
          setStaffCheckDone(true);
        }
        return;
      }
      try {
        const emailId = user.email.toLowerCase();
        const snap = await getDoc(doc(db, 'partner_staff', emailId));
        if (active) {
          setIsStaffPartner(snap.exists());
          setStaffCheckDone(true);
        }
      } catch {
        if (active) {
          setIsStaffPartner(false);
          setStaffCheckDone(true);
        }
      }
    }
    setStaffCheckDone(false);
    void checkStaffAccess();
    return () => {
      active = false;
    };
  }, [authReady, user, isSuperOwner]);

  const isAdmin = isSuperOwner || isStaffPartner;

  const [section, setSection] = useState<PartnerSection>('orders');
  const [kotTab, setKotTab] = useState<KotStageTab>('new');
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [briefings, setBriefings] = useState<PartnerBriefing[]>([]);
  const [staffList, setStaffList] = useState<PartnerStaff[]>([]);
  const [staffEmailInput, setStaffEmailInput] = useState('');
  const [staffLabelInput, setStaffLabelInput] = useState('Mom');
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [copiedPartnerLink, setCopiedPartnerLink] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevPlacedCountRef = useRef<number | null>(null);

  const [currentChefPass, setCurrentChefPass] = useState('');
  const [nextChefUser, setNextChefUser] = useState('');
  const [nextChefPass, setNextChefPass] = useState('');
  const [savingChefCreds, setSavingChefCreds] = useState(false);
  const [chefCredMsg, setChefCredMsg] = useState('');
  const [chefCredErr, setChefCredErr] = useState('');

  const [savingSettings, setSavingSettings] = useState(false);
  const [seedingMenu, setSeedingMenu] = useState(false);

  // Per-KOT custom prep time stepper before accepting
  const [kotPrepOverrides, setKotPrepOverrides] = useState<Record<string, number>>({});

  // Inline Manual Porter / Rapido Dispatch per KOT card
  const [openDispatchOrderId, setOpenDispatchOrderId] = useState<string | null>(null);
  const [dispatchCarrier, setDispatchCarrier] = useState<'Porter' | 'Rapido'>('Porter');
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [trackingRef, setTrackingRef] = useState('');
  const [estimatedFee, setEstimatedFee] = useState('55');
  const [dispatchSaving, setDispatchSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiDispatchTip, setAiDispatchTip] = useState<Record<string, string>>({});
  const [aiDispatchLoadingId, setAiDispatchLoadingId] = useState<string | null>(null);

  // Reject order inline state
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Item out of stock today');

  // Ops AI Assistant state
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState('');
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>([
    {
      role: 'assistant',
      text: 'Partner AI ready. Ask about live KOT priorities, kitchen prep batching, Porter vs Rapido choices, or daily specials.',
    },
  ]);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [latestBriefing, setLatestBriefing] = useState<{
    title: string;
    kitchenFocus: string;
    dispatchQueueSummary: string;
    growthTip: string;
  } | null>(null);

  const fetchServerOrders = useCallback(async () => {
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${chefSession.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setServerOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } catch {
      // Keep existing list on transient offline state
    }
  }, [chefSession.token]);

  useEffect(() => {
    void fetchServerOrders();
    const timer = window.setInterval(() => {
      void fetchServerOrders();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [fetchServerOrders]);

  useEffect(() => {
    if (!authReady || !staffCheckDone || !isAdmin) {
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    const qOrders = query(collection(db, 'orders'), limit(50));
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data(), source: 'firestore' as const }) as Order);
        setFirestoreOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        setOrdersLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      },
    );

    const qBriefings = query(collection(db, 'partner_briefings'), limit(10));
    const unsubBriefings = onSnapshot(
      qBriefings,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PartnerBriefing);
        list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setBriefings(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'partner_briefings');
      },
    );

    let unsubStaff = () => {};
    if (isSuperOwner) {
      const qStaff = query(collection(db, 'partner_staff'), limit(20));
      unsubStaff = onSnapshot(
        qStaff,
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PartnerStaff);
          setStaffList(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'partner_staff');
        },
      );
    }

    return () => {
      unsubOrders();
      unsubBriefings();
      unsubStaff();
    };
  }, [authReady, staffCheckDone, isAdmin, isSuperOwner]);

  const orders = useMemo(() => {
    const merged = [...serverOrders, ...firestoreOrders];
    merged.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    return merged;
  }, [serverOrders, firestoreOrders]);

  useEffect(() => {
    const placedCount = orders.filter((o) => o.status === 'placed').length;
    if (
      prevPlacedCountRef.current !== null &&
      placedCount > prevPlacedCountRef.current &&
      soundEnabled
    ) {
      playOrderChime();
    }
    prevPlacedCountRef.current = placedCount;
  }, [orders, soundEnabled]);

  const counts = useMemo(() => {
    const newOrders = orders.filter((o) => o.status === 'placed');
    const preparingOrders = orders.filter((o) =>
      ['accepted', 'preparing'].includes(o.status),
    );
    const readyOrders = orders.filter((o) => o.status === 'ready_for_pickup');
    const dispatchedOrders = orders.filter((o) => o.status === 'dispatched');
    const completedCount = orders.filter((o) =>
      ['delivered', 'cancelled'].includes(o.status),
    ).length;
    const grossSales = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    return {
      newCount: newOrders.length,
      prepCount: preparingOrders.length,
      readyCount: readyOrders.length,
      dispatchedCount: dispatchedOrders.length,
      activeCount: newOrders.length + preparingOrders.length + readyOrders.length + dispatchedOrders.length,
      completedCount,
      grossSales,
    };
  }, [orders]);

  // If no new orders exist when opening, auto-show Preparing/Ready if active orders exist, unless user chose a tab
  const visibleOrders = useMemo(() => {
    return orders.filter((o) => {
      if (kotTab === 'new') return o.status === 'placed';
      if (kotTab === 'preparing') return ['accepted', 'preparing'].includes(o.status);
      if (kotTab === 'ready') return o.status === 'ready_for_pickup';
      if (kotTab === 'dispatched') return ['dispatched', 'delivered', 'cancelled'].includes(o.status);
      return true;
    });
  }, [orders, kotTab]);

  async function saveStoreSettings(partial: Partial<RestaurantSettings>) {
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'restaurant_settings', 'main'), {
        isOpen: partial.isOpen ?? settings.isOpen,
        defaultPrepMinutes: partial.defaultPrepMinutes ?? settings.defaultPrepMinutes,
        manualDispatchOnly: true,
        announcement: (partial.announcement ?? settings.announcement).trim().slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'restaurant_settings/main');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handlePublishDefaultMenu() {
    setSeedingMenu(true);
    try {
      const batch = writeBatch(db);
      for (const dish of DEFAULT_MENU_ITEMS.slice(0, 10)) {
        const ref = doc(db, 'menu_items', dish.id);
        batch.set(ref, {
          name: dish.name,
          category: dish.category,
          description: dish.description,
          price: dish.price,
          isVeg: dish.isVeg,
          isAvailable: dish.isAvailable,
          isBestseller: dish.isBestseller,
          spiceLevel: dish.spiceLevel,
          prepMinutes: dish.prepMinutes,
          imageKey: dish.imageKey,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'restaurant_settings', 'main'), {
        isOpen: true,
        defaultPrepMinutes: 20,
        manualDispatchOnly: true,
        announcement: settings.announcement.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'menu_items');
    } finally {
      setSeedingMenu(false);
    }
  }

  async function updateOrderStatus(
    order: Order,
    nextStatus: OrderStatus,
    reason = '',
    prepOverride?: number,
  ) {
    if (order.source === 'server') {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${chefSession.token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          prepMinutes: prepOverride ?? order.prepMinutes ?? settings.defaultPrepMinutes,
          cancelReason: reason.slice(0, 200),
        }),
      });
      if (res.ok) {
        if (nextStatus === 'cancelled') setRejectingOrderId(null);
        await fetchServerOrders();
      }
      return;
    }

    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        prepMinutes: prepOverride ?? order.prepMinutes ?? settings.defaultPrepMinutes,
        cancelReason: reason.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      if (nextStatus === 'cancelled') {
        setRejectingOrderId(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  }

  function openInlineDispatch(order: Order) {
    if (openDispatchOrderId === order.id) {
      setOpenDispatchOrderId(null);
      return;
    }
    setOpenDispatchOrderId(order.id);
    setDispatchCarrier(order.preferredCarrier === 'Rapido' ? 'Rapido' : 'Porter');
    setRiderName(order.riderName || '');
    setRiderPhone(order.riderPhone || '');
    setVehicleNumber(order.vehicleNumber || '');
    setTrackingRef(order.trackingRef || '');
    setEstimatedFee(String(order.estimatedDeliveryFee || 55));
  }

  async function handleManualDispatchSubmit(e: React.FormEvent, order: Order) {
    e.preventDefault();
    setDispatchSaving(true);
    const dispatchPayload = {
      status: 'dispatched',
      dispatchCarrier,
      riderName: riderName.trim().slice(0, 80) || `${dispatchCarrier} Rider`,
      riderPhone: riderPhone.trim().slice(0, 20),
      vehicleNumber: vehicleNumber.trim().toUpperCase().slice(0, 30),
      trackingRef: trackingRef.trim().slice(0, 80),
      estimatedDeliveryFee: Math.max(0, Number(estimatedFee) || 0),
    };

    try {
      if (order.source === 'server') {
        const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${chefSession.token}`,
          },
          body: JSON.stringify(dispatchPayload),
        });
        if (res.ok) {
          setOpenDispatchOrderId(null);
          await fetchServerOrders();
        }
      } else {
        await updateDoc(doc(db, 'orders', order.id), {
          ...dispatchPayload,
          updatedAt: serverTimestamp(),
        });
        setOpenDispatchOrderId(null);
      }
    } catch (err) {
      if (order.source !== 'server') {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    } finally {
      setDispatchSaving(false);
    }
  }

  async function copyDispatchBrief(order: Order) {
    const itemsText = order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
    const text = [
      `PICKUP: Mallis South Kitchen (Hot Food - Keep Upright)`,
      `ORDER: ${order.orderNumber} (${order.paymentMethod})`,
      `CUSTOMER: ${order.customerName} | ${order.customerPhone}`,
      `ADDRESS: ${order.deliveryAddress}`,
      order.deliveryNotes ? `NOTE: ${order.deliveryNotes}` : '',
      `ITEMS: ${itemsText}`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard restriction
    }
  }

  async function askAiForDispatchAdvice(order: Order) {
    setAiDispatchLoadingId(order.id);
    try {
      const res = await fetch('/api/ai/partner-copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${chefSession.token}`,
        },
        body: JSON.stringify({
          question: `Should I manually book Porter or Rapido Parcel for order ${order.orderNumber}? Give a quick 2-sentence tip.`,
          orders: [order],
          menuItems,
          settings,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Dispatch advisor unavailable');
      setAiDispatchTip((prev) => ({ ...prev, [order.id]: data.answer }));
      if (data.recommendedCarrier === 'Porter' || data.recommendedCarrier === 'Rapido') {
        setDispatchCarrier(data.recommendedCarrier);
      }
    } catch (err) {
      setAiDispatchTip((prev) => ({
        ...prev,
        [order.id]: err instanceof Error ? err.message : 'Unable to fetch tip.',
      }));
    } finally {
      setAiDispatchLoadingId(null);
    }
  }

  async function ensureMenuSynced() {
    if (!hasFirestoreMenu) {
      await handlePublishDefaultMenu();
    }
  }

  async function saveMenuItem(item: MenuItem) {
    try {
      await setDoc(doc(db, 'menu_items', item.id), {
        name: item.name.trim().slice(0, 100),
        category: item.category,
        description: item.description.trim().slice(0, 400),
        price: Math.max(10, Math.min(50000, Number(item.price) || 120)),
        isVeg: Boolean(item.isVeg),
        isAvailable: Boolean(item.isAvailable),
        isBestseller: Boolean(item.isBestseller),
        spiceLevel: item.spiceLevel,
        prepMinutes: Math.max(1, Math.min(120, Number(item.prepMinutes) || 15)),
        imageKey: (item.imageKey || 'svg:custom').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `menu_items/${item.id}`);
    }
  }

  async function toggleDishAvailability(item: MenuItem) {
    try {
      await ensureMenuSynced();
      await updateDoc(doc(db, 'menu_items', item.id), {
        isAvailable: !item.isAvailable,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `menu_items/${item.id}`);
    }
  }

  async function deleteDish(itemId: string) {
    try {
      await deleteDoc(doc(db, 'menu_items', itemId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `menu_items/${itemId}`);
    }
  }

  async function askCopilot(customPrompt?: string) {
    const q = (customPrompt ?? copilotInput).trim();
    if (!q || copilotLoading) return;
    setCopilotError('');
    const nextHistory: CopilotMessage[] = [...copilotMessages, { role: 'user', text: q }];
    setCopilotMessages(nextHistory);
    if (!customPrompt) setCopilotInput('');
    setCopilotLoading(true);

    try {
      const res = await fetch('/api/ai/partner-copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${chefSession.token}`,
        },
        body: JSON.stringify({
          question: q,
          orders,
          menuItems,
          settings,
          history: nextHistory.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Partner AI unavailable.');
      setCopilotMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          recommendedCarrier: data.recommendedCarrier,
          suggestedCopyText: data.suggestedCopyText,
        },
      ]);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Unable to connect.');
    } finally {
      setCopilotLoading(false);
    }
  }

  async function generateDailyBriefing() {
    setBriefingLoading(true);
    setCopilotError('');
    try {
      const res = await fetch('/api/ai/daily-briefing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${chefSession.token}`,
        },
        body: JSON.stringify({ orders, menuItems, settings }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate summary.');
      setLatestBriefing(data);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : 'Failed to generate summary.');
    } finally {
      setBriefingLoading(false);
    }
  }

  async function saveBriefingToFirestore() {
    if (!latestBriefing) return;
    const id = `briefing-${Date.now()}`;
    const summaryText = [
      `Kitchen Focus: ${latestBriefing.kitchenFocus}`,
      `Rider Queue: ${latestBriefing.dispatchQueueSummary}`,
      `Growth Tip: ${latestBriefing.growthTip}`,
    ].join('\n\n');

    try {
      await setDoc(doc(db, 'partner_briefings', id), {
        title: latestBriefing.title.slice(0, 120),
        summary: summaryText.slice(0, 2500),
        createdAt: serverTimestamp(),
      });
      setLatestBriefing(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `partner_briefings/${id}`);
    }
  }

  async function handleAddPartnerStaff(e: React.FormEvent) {
    e.preventDefault();
    setStaffError('');
    const email = staffEmailInput.trim().toLowerCase();
    const label = staffLabelInput.trim() || 'Mom';
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
      setStaffError('Please enter a valid Gmail address.');
      return;
    }
    setSavingStaff(true);
    try {
      await setDoc(doc(db, 'partner_staff', email), {
        email,
        label: label.slice(0, 60),
        addedBy: (user?.email || PARTNER_ADMIN_EMAIL).slice(0, 160),
        createdAt: serverTimestamp(),
      });
      setStaffEmailInput('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `partner_staff/${email}`);
    } finally {
      setSavingStaff(false);
    }
  }

  async function handleRemovePartnerStaff(emailId: string) {
    try {
      await deleteDoc(doc(db, 'partner_staff', emailId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `partner_staff/${emailId}`);
    }
  }

  async function copyDirectPartnerLink() {
    const link = `${window.location.origin}/backdrop`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedPartnerLink(true);
      setTimeout(() => setCopiedPartnerLink(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  }

  async function handleUpdateChefLogin(e: React.FormEvent) {
    e.preventDefault();
    setChefCredErr('');
    setChefCredMsg('');
    setSavingChefCreds(true);
    try {
      const updated = await changeChefPassword(
        chefSession.token,
        currentChefPass,
        nextChefPass,
        nextChefUser.trim() || undefined,
      );
      onUpdateChefSession(updated);
      setCurrentChefPass('');
      setNextChefPass('');
      setNextChefUser('');
      setChefCredMsg(`Updated! Chef username is now @${updated.username}.`);
    } catch (err) {
      setChefCredErr(err instanceof Error ? err.message : 'Could not update chef login.');
    } finally {
      setSavingChefCreds(false);
    }
  }

  if (!authReady || !staffCheckDone) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-44 rounded-xl bg-[#E5E7EB]" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-14 animate-page-enter">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#FFF5F6] border border-[#FECACA] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6 text-[#E23744]" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#1C1C1C]">
            Connect Owner Google to Sync Menu
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
            Chef <strong className="text-[#1C1C1C]">@{chefSession.username}</strong> unlocked! Now sign in with Mom&apos;s Google account ({PARTNER_ADMIN_EMAIL}) so menu edits save straight to Firestore.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-6 py-3 bg-[#E23744] hover:bg-[#cb2835] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              {user ? 'Switch Google Account' : 'Connect Google Account'}
            </button>
            <button
              type="button"
              onClick={onChefLock}
              className="inline-flex items-center gap-1.5 px-5 py-3 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1C1C1C] text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              Lock Kitchen
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F3F5F8] min-h-[calc(100vh-64px)] pb-12 text-[#1C1C1C] animate-page-enter">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Zomato Restaurant Partner Top Outlet Control Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {/* Online / Offline Partner Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={settings.isOpen}
                disabled={savingSettings}
                onClick={() => void saveStoreSettings({ isOpen: !settings.isOpen })}
                className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                  settings.isOpen
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                }`}
              >
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    settings.isOpen ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      settings.isOpen ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </span>
                {settings.isOpen ? 'ONLINE · ACCEPTING ORDERS' : 'OFFLINE · PAUSED'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playOrderChime();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#FFF5F6] border-[#FECACA] text-[#E23744]'
                    : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#6B7280]'
                }`}
              >
                {soundEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{soundEnabled ? 'Ringtone On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={onChefLock}
                title="Lock Kitchen so nobody can edit menu without Chef password"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-[#E5E7EB] bg-white hover:border-[#1C1C1C] text-[#1C1C1C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-[#E23744]" />
                <span>Lock (@{chefSession.username})</span>
              </button>
            </div>

            {/* Zomato Partner Top Nav Tabs */}
            <nav className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl overflow-x-auto max-w-full">
              {(
                [
                  { id: 'orders', label: `Orders (${counts.activeCount})` },
                  { id: 'menu', label: 'Menu' },
                  { id: 'business', label: 'Business & Team' },
                  { id: 'ai', label: 'Ops AI' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`px-3.5 sm:px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    section === tab.id
                      ? 'bg-[#1C1C1C] text-white'
                      : 'text-[#4B5563] hover:text-[#1C1C1C]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Partner Live Summary Strip */}
          <div className="grid grid-cols-4 gap-3 pt-4 mt-4 border-t border-[#F1F5F9]">
            <div>
              <p className="text-[11px] font-medium text-[#6B7280]">New</p>
              <p className="text-xl font-bold text-[#E23744] tabular-nums">{counts.newCount}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6B7280]">Preparing</p>
              <p className="text-xl font-bold text-[#D97706] tabular-nums">{counts.prepCount}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6B7280]">Ready</p>
              <p className="text-xl font-bold text-[#2563EB] tabular-nums">{counts.readyCount}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6B7280]">Today Sales</p>
              <p className="text-xl font-bold text-[#16A34A] tabular-nums">
                ₹{counts.grossSales.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 1: ZOMATO PARTNER LIVE ORDERS / KOT SCREEN */}
        {section === 'orders' && (
          <div className="space-y-4">
            {/* Zomato Partner Order Stage Tabs */}
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'new', label: 'New', count: counts.newCount, alert: counts.newCount > 0 },
                  { id: 'preparing', label: 'Preparing', count: counts.prepCount, alert: false },
                  { id: 'ready', label: 'Ready', count: counts.readyCount, alert: false },
                  {
                    id: 'dispatched',
                    label: 'Out / Past',
                    count: counts.dispatchedCount + counts.completedCount,
                    alert: false,
                  },
                  { id: 'all', label: 'All Orders', count: orders.length, alert: false },
                ] as const
              ).map((tab) => {
                const active = kotTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setKotTab(tab.id)}
                    className={`flex-1 min-w-[96px] py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[#E23744] text-white'
                        : tab.alert
                          ? 'bg-[#FFF5F6] text-[#E23744] hover:bg-[#FFE4E6]'
                          : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`tabular-nums ${
                        active ? 'text-white/90' : tab.alert ? 'text-[#E23744]' : 'text-[#6B7280]'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* KOT Ticket List */}
            {ordersLoading ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-44 rounded-xl bg-[#E5E7EB]" />
                ))}
              </div>
            ) : visibleOrders.length === 0 ? (
              <div className="bg-white border border-[#E5E7EB] rounded-xl py-14 px-6 text-center">
                <Store className="w-9 h-9 text-[#9CA3AF] mx-auto mb-2.5" />
                <p className="text-sm font-bold text-[#1C1C1C]">
                  No orders in {kotTab === 'new' ? 'New' : kotTab} tab
                </p>
                <p className="text-xs text-[#6B7280] mt-1">
                  New orders from Mallis South Kitchen will ring here instantly.
                </p>
                {kotTab === 'new' && counts.activeCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setKotTab('all')}
                    className="mt-4 px-4 py-2 text-xs font-bold text-[#E23744] border border-[#E23744] rounded-lg hover:bg-[#FFF5F6] cursor-pointer"
                  >
                    View {counts.activeCount} Active Orders
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {visibleOrders.map((order) => {
                  const isNew = order.status === 'placed';
                  const prepMins = kotPrepOverrides[order.id] ?? order.prepMinutes ?? settings.defaultPrepMinutes;
                  const isDispatchOpen = openDispatchOrderId === order.id;

                  return (
                    <div
                      key={order.id}
                      className={`bg-white border rounded-xl overflow-hidden ${
                        isNew ? 'border-[#E23744] ring-2 ring-[#E23744]/10' : 'border-[#E5E7EB]'
                      }`}
                    >
                      {/* KOT Header Strip */}
                      <div
                        className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${
                          isNew ? 'bg-[#FFF5F6] border-[#FECACA]' : 'bg-[#F9FAFB] border-[#E5E7EB]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <span className="font-mono-tabular text-sm font-bold text-[#1C1C1C]">
                            ID: {order.orderNumber}
                          </span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">
                            ·
                          </span>
                          <span
                            className={`font-bold ${
                              isNew
                                ? 'text-[#E23744]'
                                : order.status === 'ready_for_pickup'
                                  ? 'text-[#2563EB]'
                                  : order.status === 'delivered'
                                    ? 'text-[#16A34A]'
                                    : 'text-[#D97706]'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">
                            ·
                          </span>
                          <span className="text-[#6B7280]">
                            {formatTimeAgo(order.createdAt?.seconds)}
                          </span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">
                            ·
                          </span>
                          <span className="font-semibold text-[#374151]">{order.paymentMethod}</span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-lg font-bold text-[#1C1C1C] tabular-nums">
                            ₹{order.totalAmount}
                          </span>
                          <a
                            href={`tel:${order.customerPhone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-lg text-xs font-bold text-[#1C1C1C] hover:bg-[#F3F4F6]"
                          >
                            <Phone className="w-3 h-3 text-[#16A34A]" />
                            Call
                          </a>
                        </div>
                      </div>

                      {/* KOT Customer Info + Item Table */}
                      <div className="p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                          <div>
                            <p className="font-bold text-sm text-[#1C1C1C]">
                              {order.customerName} · {order.customerPhone}
                            </p>
                            <p className="text-[#4B5563] mt-0.5">{order.deliveryAddress}</p>
                            {order.deliveryNotes && (
                              <p className="text-[#B45309] font-semibold mt-1">
                                Customer Note: {order.deliveryNotes}
                              </p>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-[#6B7280]">
                            Prefers {order.preferredCarrier}
                          </span>
                        </div>

                        {/* KOT Line Items */}
                        <div className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-lg">
                          {order.items.map((item, idx) => (
                            <div
                              key={`${item.id}-${idx}`}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <VegIndicator isVeg={item.isVeg} />
                                <span className="font-bold text-[#1C1C1C] tabular-nums">
                                  {item.quantity} ×
                                </span>
                                <span className="font-semibold text-[#1C1C1C] truncate">
                                  {item.name}
                                </span>
                                {item.note && (
                                  <span className="text-xs text-[#B45309] font-medium">
                                    ({item.note})
                                  </span>
                                )}
                              </div>
                              <span className="text-xs font-bold text-[#4B5563] tabular-nums shrink-0">
                                ₹{item.price * item.quantity}
                              </span>
                            </div>
                          ))}
                        </div>

                        {order.dispatchCarrier !== 'None' && (
                          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#1E40AF]">
                              {order.dispatchCarrier} Rider Assigned: {order.riderName} (
                              {order.riderPhone || 'No phone'})
                              {order.vehicleNumber ? ` · ${order.vehicleNumber}` : ''}
                              {order.trackingRef ? ` · Ref ${order.trackingRef}` : ''}
                            </span>
                            {order.riderPhone && (
                              <a
                                href={`tel:${order.riderPhone}`}
                                className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] underline"
                              >
                                <Phone className="w-3 h-3" />
                                Call Rider
                              </a>
                            )}
                          </div>
                        )}

                        {/* Zomato Partner KOT Bottom Action Bar */}
                        {isNew && (
                          <div className="pt-2 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg px-3.5 py-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#374151]">
                                <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                                Set Preparation Time
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setKotPrepOverrides((p) => ({
                                      ...p,
                                      [order.id]: Math.max(5, prepMins - 5),
                                    }))
                                  }
                                  className="w-7 h-7 rounded-md bg-white border border-[#D1D5DB] flex items-center justify-center hover:bg-[#F3F4F6] cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-xs font-bold text-[#1C1C1C] tabular-nums w-14 text-center">
                                  {prepMins} mins
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setKotPrepOverrides((p) => ({
                                      ...p,
                                      [order.id]: Math.min(90, prepMins + 5),
                                    }))
                                  }
                                  className="w-7 h-7 rounded-md bg-white border border-[#D1D5DB] flex items-center justify-center hover:bg-[#F3F4F6] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                              <button
                                type="button"
                                onClick={() => setRejectingOrderId(order.id)}
                                className="py-3 px-4 bg-white border border-[#E23744] text-[#E23744] hover:bg-[#FFF5F6] text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateOrderStatus(order, 'preparing', '', prepMins)
                                }
                                className="col-span-2 py-3 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
                              >
                                Accept Order ({prepMins} mins)
                              </button>
                            </div>
                          </div>
                        )}

                        {order.status === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => void updateOrderStatus(order, 'preparing')}
                            className="w-full py-3 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
                          >
                            Move to Kitchen Prep
                          </button>
                        )}

                        {order.status === 'preparing' && (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void updateOrderStatus(order, 'ready_for_pickup')}
                              className="flex-1 min-w-[180px] py-3 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
                            >
                              Order Ready ({order.prepMinutes}m)
                            </button>
                            <button
                              type="button"
                              onClick={() => openInlineDispatch(order)}
                              className="inline-flex items-center justify-center gap-1.5 py-3 px-4 bg-white border border-[#D1D5DB] hover:border-[#1C1C1C] text-[#1C1C1C] text-xs font-bold rounded-xl cursor-pointer"
                            >
                              <Truck className="w-4 h-4 text-[#E23744]" />
                              Porter / Rapido
                            </button>
                          </div>
                        )}

                        {(order.status === 'ready_for_pickup' || order.status === 'dispatched') && (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => openInlineDispatch(order)}
                              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-1.5 py-3 px-4 bg-[#FFF5F6] border border-[#E23744] text-[#E23744] hover:bg-[#FFE4E6] text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                            >
                              <Truck className="w-4 h-4" />
                              {order.dispatchCarrier === 'None'
                                ? 'Assign Porter / Rapido Rider (Manual)'
                                : 'Update Rider Details'}
                              {isDispatchOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>

                            {order.status === 'dispatched' && (
                              <button
                                type="button"
                                onClick={() => void updateOrderStatus(order, 'delivered')}
                                className="flex-1 min-w-[160px] py-3 px-4 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                              >
                                Mark Order Delivered
                              </button>
                            )}
                          </div>
                        )}

                        {/* Reject inline box */}
                        {rejectingOrderId === order.id && (
                          <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-white border border-[#FCA5A5] rounded-lg"
                              placeholder="Reason for rejecting order"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void updateOrderStatus(order, 'cancelled', rejectReason)
                              }
                              className="px-4 py-2 bg-[#DC2626] text-white text-xs font-bold rounded-lg cursor-pointer"
                            >
                              Confirm Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectingOrderId(null)}
                              className="px-3 py-2 text-xs font-semibold text-[#6B7280] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {/* Inline Manual Porter / Rapido Rider Assignment Desk */}
                        {isDispatchOpen && (
                          <div className="p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-[#D97706]">
                                  Manual Dispatch Only · Auto-Order Disabled
                                </p>
                                <p className="text-xs text-[#6B7280]">
                                  Copy the slip, book manually on Porter or Rapido, then save the rider details below.
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void copyDispatchBrief(order)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-lg text-xs font-bold text-[#1C1C1C] hover:border-[#1C1C1C] cursor-pointer"
                                >
                                  {copiedId === order.id ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                      Copied Slip
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      Copy Drop Slip
                                    </>
                                  )}
                                </button>
                                <a
                                  href="https://porter.in/"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg"
                                >
                                  Porter
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                                <a
                                  href="https://www.rapido.bike/"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg"
                                >
                                  Rapido
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={aiDispatchLoadingId === order.id}
                                onClick={() => void askAiForDispatchAdvice(order)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E5E7EB] rounded-lg text-xs font-bold text-[#E23744] hover:border-[#E23744] cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                {aiDispatchLoadingId === order.id
                                  ? 'Analyzing...'
                                  : 'AI Suggest: Porter vs Rapido'}
                              </button>
                              {aiDispatchTip[order.id] && (
                                <span className="text-xs text-[#374151]">
                                  {aiDispatchTip[order.id]}
                                </span>
                              )}
                            </div>

                            <form
                              onSubmit={(e) => void handleManualDispatchSubmit(e, order)}
                              className="space-y-3 pt-2 border-t border-[#E5E7EB]"
                            >
                              <div className="grid grid-cols-2 gap-2 p-1 bg-[#E5E7EB] rounded-lg max-w-xs">
                                {(['Porter', 'Rapido'] as const).map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => setDispatchCarrier(c)}
                                    className={`py-2 text-xs font-bold rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
                                      dispatchCarrier === c
                                        ? 'bg-white text-[#1C1C1C] shadow-xs'
                                        : 'text-[#6B7280]'
                                    }`}
                                  >
                                    {c === 'Porter' ? (
                                      <Truck className="w-3.5 h-3.5 text-[#2563EB]" />
                                    ) : (
                                      <Bike className="w-3.5 h-3.5 text-[#D97706]" />
                                    )}
                                    {c}
                                  </button>
                                ))}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                <input
                                  type="text"
                                  required
                                  maxLength={80}
                                  value={riderName}
                                  onChange={(e) => setRiderName(e.target.value)}
                                  placeholder="Rider Name"
                                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#E23744]"
                                />
                                <input
                                  type="tel"
                                  required
                                  maxLength={20}
                                  value={riderPhone}
                                  onChange={(e) => setRiderPhone(e.target.value)}
                                  placeholder="Rider Phone"
                                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#E23744]"
                                />
                                <input
                                  type="text"
                                  maxLength={30}
                                  value={vehicleNumber}
                                  onChange={(e) => setVehicleNumber(e.target.value)}
                                  placeholder="Vehicle No. (optional)"
                                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#E23744]"
                                />
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={trackingRef}
                                  onChange={(e) => setTrackingRef(e.target.value)}
                                  placeholder="Booking Ref (optional)"
                                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#E23744]"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <div className="w-32">
                                  <input
                                    type="number"
                                    min={0}
                                    max={5000}
                                    value={estimatedFee}
                                    onChange={(e) => setEstimatedFee(e.target.value)}
                                    placeholder="Fee ₹"
                                    className="w-full px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg tabular-nums"
                                  />
                                </div>
                                <button
                                  type="submit"
                                  disabled={dispatchSaving}
                                  className="px-5 py-2.5 bg-[#E23744] hover:bg-[#cb2835] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                                >
                                  {dispatchSaving
                                    ? 'Updating KOT...'
                                    : `Confirm ${dispatchCarrier} Rider Assigned`}
                                </button>
                              </div>
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SECTION 2: ZOMATO PARTNER MENU MANAGER */}
        {section === 'menu' && (
          <div className="space-y-4">
            {!hasFirestoreMenu && (
              <div className="bg-white border border-[#E23744] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm font-semibold text-[#1C1C1C]">
                  Save the 10 starter South Indian dishes to edit prices and stock live.
                </p>
                <button
                  type="button"
                  disabled={seedingMenu}
                  onClick={() => void handlePublishDefaultMenu()}
                  className="px-4 py-2 bg-[#E23744] hover:bg-[#cb2835] text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {seedingMenu ? 'Saving...' : 'Publish Starter Menu'}
                </button>
              </div>
            )}

            <BackdropMenuEditor
              chefToken={chefSession.token}
              menuItems={menuItems}
              hasFirestoreMenu={hasFirestoreMenu}
              announcement={settings.announcement}
              savingSettings={savingSettings}
              onUpdateAnnouncement={(text) => saveStoreSettings({ announcement: text })}
              onEnsureSynced={ensureMenuSynced}
              onSaveItem={saveMenuItem}
              onToggleAvailability={toggleDishAvailability}
              onDeleteItem={deleteDish}
            />
          </div>
        )}

        {/* SECTION 3: BUSINESS & TEAM (OUTLET TIMINGS + MOM'S GMAIL ACCESS) */}
        {section === 'business' && (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#F1F5F9]">
              <div>
                <h2 className="text-lg font-bold text-[#1C1C1C]">
                  Outlet Controls &amp; Mom&apos;s Phone Access
                </h2>
                <p className="text-xs text-[#6B7280] mt-1">
                  Manage default kitchen prep time, copy Back Drop link, and allow Mom&apos;s Gmail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyDirectPartnerLink()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1C1C1C] hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
              >
                {copiedPartnerLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#4ADE80]" />
                    Partner Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Back Drop Link
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#1C1C1C]">Default Kitchen Prep Time</p>
                <p className="text-xs text-[#6B7280]">
                  Shown to customers on the storefront &amp; default on new KOTs
                </p>
              </div>
              <div className="flex items-center gap-1.5 p-1 bg-[#F3F4F6] rounded-xl">
                {[15, 20, 30, 45].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={savingSettings}
                    onClick={() => void saveStoreSettings({ defaultPrepMinutes: mins })}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg tabular-nums transition-colors cursor-pointer ${
                      settings.defaultPrepMinutes === mins
                        ? 'bg-[#E23744] text-white'
                        : 'text-[#4B5563] hover:text-[#1C1C1C]'
                    }`}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>
            </div>

            {/* Change Chef Username & Password */}
            <form
              onSubmit={handleUpdateChefLogin}
              className="p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl space-y-3"
            >
              <div>
                <p className="text-xs font-bold text-[#1C1C1C]">
                  Chef Username &amp; Password Lock (Active: @{chefSession.username})
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Update the secret Chef login used to open Kitchen and edit menu items.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="password"
                  required
                  value={currentChefPass}
                  onChange={(e) => setCurrentChefPass(e.target.value)}
                  placeholder="Current chef password"
                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg"
                />
                <input
                  type="text"
                  minLength={3}
                  maxLength={30}
                  value={nextChefUser}
                  onChange={(e) => setNextChefUser(e.target.value)}
                  placeholder="New username (optional)"
                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={100}
                  value={nextChefPass}
                  onChange={(e) => setNextChefPass(e.target.value)}
                  placeholder="New password (6+ chars)"
                  className="px-3 py-2 text-xs bg-white border border-[#D1D5DB] rounded-lg"
                />
              </div>
              {chefCredErr && <p className="text-xs text-[#DC2626]">{chefCredErr}</p>}
              {chefCredMsg && <p className="text-xs text-[#16A34A] font-semibold">{chefCredMsg}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingChefCreds}
                  className="px-4 py-2 bg-[#1C1C1C] hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  {savingChefCreds ? 'Updating...' : 'Update Chef Login'}
                </button>
              </div>
            </form>

            {isSuperOwner && (
              <div className="pt-5 border-t border-[#F1F5F9] space-y-4">
                <form
                  onSubmit={handleAddPartnerStaff}
                  className="p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl space-y-3"
                >
                  <p className="text-xs font-bold text-[#1C1C1C]">
                    Grant Partner Access to Mom&apos;s or Family Gmail
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={staffLabelInput}
                      onChange={(e) => setStaffLabelInput(e.target.value)}
                      placeholder="Role / Name (e.g. Mom)"
                      className="px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                    />
                    <input
                      type="email"
                      required
                      maxLength={160}
                      value={staffEmailInput}
                      onChange={(e) => setStaffEmailInput(e.target.value)}
                      placeholder="mom.email@gmail.com"
                      className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                    />
                  </div>
                  {staffError && <p className="text-xs text-[#DC2626]">{staffError}</p>}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingStaff}
                      className="px-5 py-2 bg-[#E23744] hover:bg-[#cb2835] text-white text-xs font-bold rounded-lg cursor-pointer"
                    >
                      {savingStaff ? 'Saving...' : 'Allow Gmail Access'}
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-[#F1F5F9] border border-[#E5E7EB] rounded-xl">
                  <div className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-[#1C1C1C]">Primary Outlet Owner</p>
                      <p className="text-[#6B7280]">{PARTNER_ADMIN_EMAIL}</p>
                    </div>
                    <span className="font-bold text-[#16A34A]">Owner</span>
                  </div>
                  {staffList.map((member) => (
                    <div
                      key={member.id}
                      className="px-4 py-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1C1C1C]">{member.label}</p>
                        <p className="text-[#6B7280]">{member.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemovePartnerStaff(member.id)}
                        className="text-[#DC2626] font-bold hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION 4: OPS AI ASSISTANT */}
        {section === 'ai' && (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2.5">
                <ChefHat className="w-5 h-5 text-[#E23744]" />
                <div>
                  <h2 className="text-lg font-bold text-[#1C1C1C]">
                    Partner Operations AI
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    Shift briefings, prep batching advice, and manual Porter/Rapido recommendations.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={briefingLoading}
                onClick={() => void generateDailyBriefing()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1C1C1C] hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${briefingLoading ? 'animate-spin' : ''}`} />
                {briefingLoading ? 'Analyzing...' : 'Generate Shift Summary'}
              </button>
            </div>

            {latestBriefing && (
              <div className="p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#1C1C1C]">{latestBriefing.title}</h3>
                  <button
                    type="button"
                    onClick={() => void saveBriefingToFirestore()}
                    className="px-3 py-1.5 bg-[#E23744] text-white text-xs font-bold rounded-lg hover:bg-[#cb2835] cursor-pointer"
                  >
                    Save Log
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#4B5563]">
                  <div>
                    <p className="font-bold text-[#1C1C1C] mb-1">Kitchen Focus</p>
                    <p className="leading-relaxed">{latestBriefing.kitchenFocus}</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#1C1C1C] mb-1">Manual Dispatch Queue</p>
                    <p className="leading-relaxed">{latestBriefing.dispatchQueueSummary}</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#1C1C1C] mb-1">Outlet Growth Tip</p>
                    <p className="leading-relaxed">{latestBriefing.growthTip}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {[
                'Which orders need manual Porter or Rapido booking now?',
                'What should Mom batch-prep next?',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void askCopilot(chip)}
                  className="px-3.5 py-1.5 text-xs font-bold bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg hover:border-[#E23744] text-[#1C1C1C] cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-64 overflow-y-auto py-2">
              {copilotMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-2xl rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-[#1C1C1C] text-white'
                        : 'bg-[#F9FAFB] border border-[#E5E7EB] text-[#1C1C1C]'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {copilotLoading && <p className="text-xs text-[#6B7280]">Analyzing live KOTs...</p>}
              {copilotError && <p className="text-xs text-[#DC2626]">{copilotError}</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askCopilot();
              }}
              className="flex items-center gap-2 pt-2 border-t border-[#F1F5F9]"
            >
              <input
                type="text"
                value={copilotInput}
                onChange={(e) => setCopilotInput(e.target.value)}
                placeholder="Ask Partner Ops AI anything..."
                className="flex-1 px-4 py-2.5 text-sm bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl focus:bg-white focus:outline-none focus:border-[#E23744]"
              />
              <button
                type="submit"
                disabled={copilotLoading || !copilotInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#E23744] hover:bg-[#cb2835] disabled:bg-[#D1D5DB] text-white text-sm font-bold rounded-xl cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>

            {briefings.length > 0 && (
              <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
                <p className="text-xs font-bold text-[#6B7280]">Saved Shift Logs</p>
                {briefings.slice(0, 2).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg text-xs"
                  >
                    <p className="font-bold text-[#1C1C1C]">{b.title}</p>
                    <p className="text-[#4B5563] whitespace-pre-line mt-1">{b.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
