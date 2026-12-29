import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Bike, CheckCircle2, Clock, Package, Phone, RefreshCw, Truck } from 'lucide-react';
import { VegIndicator } from '../components/DishMedia';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CustomerSession, Order, ORDER_STATUS_LABELS, OrderStatus } from '../types';

const FLOW_STEPS: OrderStatus[] = [
  'placed',
  'accepted',
  'preparing',
  'ready_for_pickup',
  'dispatched',
  'delivered',
];

interface OrdersPageProps {
  user: User | null;
  authReady: boolean;
  customerSession: CustomerSession | null;
  onOpenCustomerLogin: () => void;
  lastOrderNumber: string | null;
  onGoToMenu: () => void;
}

export function OrdersPage({
  user,
  authReady,
  customerSession,
  onOpenCustomerLogin,
  lastOrderNumber,
  onGoToMenu,
}: OrdersPageProps) {
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const isSignedIn = Boolean(user || customerSession);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setFirestoreOrders([]);
      if (!customerSession) setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'orders'),
      where('customerUid', '==', user.uid),
      limit(25),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data(), source: 'firestore' as const }) as Order);
        setFirestoreOrders(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      },
    );
    return unsubscribe;
  }, [authReady, user, customerSession]);

  const fetchServerOrders = useCallback(async () => {
    if (!customerSession) {
      setServerOrders([]);
      return;
    }
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${customerSession.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setServerOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } finally {
      setLoading(false);
    }
  }, [customerSession]);

  useEffect(() => {
    if (!customerSession) {
      setServerOrders([]);
      return;
    }
    setLoading(true);
    void fetchServerOrders();
    const timer = window.setInterval(() => {
      void fetchServerOrders();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [customerSession, fetchServerOrders]);

  const orders = [...serverOrders, ...firestoreOrders].sort(
    (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0),
  );

  async function handleCancelOrder(order: Order) {
    setCancellingId(order.id);
    try {
      if (order.source === 'server' && customerSession) {
        const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customerSession.token}`,
          },
          body: JSON.stringify({
            status: 'cancelled',
            cancelReason: 'Cancelled by customer before kitchen acceptance',
          }),
        });
        if (res.ok) {
          await fetchServerOrders();
        }
      } else {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelled',
          cancelReason: 'Cancelled by customer before kitchen acceptance',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      if (order.source !== 'server') {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    } finally {
      setCancellingId(null);
    }
  }

  if (!isSignedIn) {
    return (
      <div className="bg-[#09090B] min-h-[calc(100vh-64px)] py-20 px-4 sm:px-6 animate-page-enter">
        <div className="max-w-lg mx-auto bg-[#111113] border border-white/10 rounded-2xl p-8 sm:p-10 text-center text-white shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-[#E23744]/15 border border-[#E23744]/40 flex items-center justify-center mx-auto mb-5">
            <Package className="w-6 h-6 text-[#FF3B47]" />
          </div>
          <p className="text-xs font-mono-tabular uppercase tracking-[0.18em] text-[#FF3B47]">
            Live Kitchen Tracker
          </p>
          <h1 className="font-display text-3xl font-bold text-white mt-2">
            Track Your Orders Live
          </h1>
          <p className="text-sm text-white/65 mt-2.5 mb-7 leading-relaxed">
            Sign in with your Customer Username &amp; Password (or Google) to follow live kitchen cooking steps and rider details.
          </p>
          <button
            type="button"
            onClick={onOpenCustomerLogin}
            className="px-7 py-3.5 bg-[#E23744] hover:bg-[#FF3B47] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            Customer Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F9FA] min-h-[calc(100vh-64px)] animate-page-enter">
      {/* Dark Obsidian Banner */}
      <div className="bg-[#09090B] text-white border-b border-white/10 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-[0.18em] text-[#FF3B47]">
              {customerSession
                ? `Signed in as @${customerSession.username}`
                : user?.email || 'Live kitchen progress'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight mt-1">
              Live Order Tracking
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {customerSession && (
              <button
                type="button"
                onClick={() => void fetchServerOrders()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-white/10 border border-white/15 rounded-xl hover:bg-white/15 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={onGoToMenu}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#E23744] hover:bg-[#FF3B47] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              Order More Dishes
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
        {lastOrderNumber && (
          <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-5 py-3.5 text-xs sm:text-sm text-[#065F46]">
            Order <strong className="font-mono-tabular">{lastOrderNumber}</strong> sent to Mallis South Kitchen! Updates appear below automatically.
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-[#EAEAEA]" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-[#EAEAEA] rounded-2xl p-12 text-center">
            <Clock className="w-9 h-9 text-[#696969] mx-auto mb-3" />
            <h2 className="text-base font-bold text-[#1C1C1C]">No orders yet</h2>
            <p className="text-xs sm:text-sm text-[#696969] mt-1 mb-5">
              Head over to the menu to order fresh dosas, biryanis, or filter coffee.
            </p>
            <button
              type="button"
              onClick={onGoToMenu}
              className="px-6 py-2.5 bg-[#E23744] hover:bg-[#CB202D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const currentIdx = FLOW_STEPS.indexOf(order.status);
              const isCancelled = order.status === 'cancelled';

              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#EAEAEA] rounded-2xl p-5 sm:p-6 transition-shadow hover:shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#F0F0F0]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#696969]">
                        <span className="font-mono-tabular font-bold text-[#1C1C1C]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.paymentMethod}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            isCancelled
                              ? 'text-[#DC2626]'
                              : order.status === 'delivered'
                                ? 'text-[#16A34A]'
                                : 'text-[#E23744]'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                      <p className="text-sm text-[#1C1C1C] font-medium mt-1">
                        Deliver to: {order.deliveryAddress}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-[#1C1C1C] tabular-nums">
                        ₹{order.totalAmount}
                      </p>
                      <p className="text-xs text-[#696969] tabular-nums">
                        Est. prep {order.prepMinutes} mins
                      </p>
                    </div>
                  </div>

                  {!isCancelled ? (
                    <div className="py-4">
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                        {FLOW_STEPS.map((step, idx) => {
                          const completed = idx <= currentIdx;
                          return (
                            <div key={step} className="flex flex-col gap-1.5">
                              <div
                                className={`h-1.5 rounded-full transition-colors duration-200 ${
                                  completed ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'
                                }`}
                              />
                              <span
                                className={`text-[11px] font-medium ${
                                  completed ? 'text-[#1C1C1C]' : 'text-[#9CA3AF]'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[step]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="py-3 text-xs text-[#991B1B]">
                      Order cancelled
                      {order.cancelReason ? `: ${order.cancelReason}` : '.'}
                    </div>
                  )}

                  {order.dispatchCarrier !== 'None' && (
                    <div className="my-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                          {order.dispatchCarrier === 'Porter' ? (
                            <Truck className="w-4 h-4 text-[#2563EB]" />
                          ) : (
                            <Bike className="w-4 h-4 text-[#D97706]" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#1C1C1C]">
                            Dispatched via {order.dispatchCarrier} ·{' '}
                            {order.riderName || 'Rider Assigned'}
                          </p>
                          <p className="text-xs text-[#696969] font-mono-tabular mt-0.5">
                            {order.vehicleNumber ? `Vehicle ${order.vehicleNumber} · ` : ''}
                            {order.trackingRef
                              ? `Ref ${order.trackingRef}`
                              : 'Manual Partner Dispatch'}
                          </p>
                        </div>
                      </div>
                      {order.riderPhone && (
                        <a
                          href={`tel:${order.riderPhone}`}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1C1C] px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg hover:bg-[#F1F5F9]"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {order.riderPhone}
                        </a>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-[#F0F0F0] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {order.items.map((item, idx) => (
                        <span
                          key={`${item.id}-${idx}`}
                          className="inline-flex items-center gap-1.5 text-xs text-[#1C1C1C]"
                        >
                          <VegIndicator isVeg={item.isVeg} />
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                        </span>
                      ))}
                    </div>
                    {order.status === 'placed' && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => void handleCancelOrder(order)}
                        className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                      </button>
                    )}
                    {order.status === 'delivered' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Enjoy your meal
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
