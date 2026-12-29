import { useState } from 'react';
import { User } from 'firebase/auth';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CartItem, CustomerSession, PaymentMethod, PreferredCarrier } from '../types';
import { VegIndicator } from './DishMedia';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onUpdateNote: (itemId: string, note: string) => void;
  onClearCart: () => void;
  user: User | null;
  customerSession: CustomerSession | null;
  onOpenCustomerLogin: () => void;
  kitchenOpen: boolean;
  defaultPrepMinutes: number;
  onOrderPlaced: (orderNumber: string) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onUpdateNote,
  onClearCart,
  user,
  customerSession,
  onOpenCustomerLogin,
  kitchenOpen,
  defaultPrepMinutes,
  onOrderPlaced,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(
    customerSession?.displayName || user?.displayName || '',
  );
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [preferredCarrier, setPreferredCarrier] = useState<PreferredCarrier>('Either');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI on Delivery');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const isSignedIn = Boolean(customerSession || user);
  const subtotal = cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);
  const packagingFee = cart.length > 0 ? 20 : 0;
  const totalAmount = subtotal + packagingFee;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (!isSignedIn) {
      onOpenCustomerLogin();
      return;
    }

    const cleanName = (
      customerName ||
      customerSession?.displayName ||
      user?.displayName ||
      'Guest'
    )
      .trim()
      .slice(0, 80);
    const cleanPhone = customerPhone.trim().slice(0, 20);
    const cleanAddress = deliveryAddress.trim().slice(0, 300);

    if (cleanName.length < 1) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (cleanPhone.length < 7) {
      setErrorMsg('Please enter a valid 10-digit mobile number for the rider.');
      return;
    }
    if (cleanAddress.length < 5) {
      setErrorMsg('Please enter a complete delivery address with landmark.');
      return;
    }
    if (cart.length === 0) {
      setErrorMsg('Your bag is empty.');
      return;
    }

    setSubmitting(true);

    // If customer logged in with Username + Password, place order via authenticated server endpoint
    if (customerSession) {
      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customerSession.token}`,
          },
          body: JSON.stringify({
            customerName: cleanName,
            customerPhone: cleanPhone,
            deliveryAddress: cleanAddress,
            deliveryNotes: deliveryNotes.trim().slice(0, 200),
            preferredCarrier,
            paymentMethod,
            prepMinutes: Math.max(5, Math.min(120, defaultPrepMinutes || 20)),
            items: cart.slice(0, 25).map((c) => ({
              id: c.item.id,
              name: c.item.name.slice(0, 100),
              price: Number(c.item.price),
              quantity: Number(c.quantity),
              isVeg: Boolean(c.item.isVeg),
              note: c.note.trim().slice(0, 120),
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.order) {
          throw new Error(data.error || 'Failed to place order.');
        }
        onClearCart();
        onOrderPlaced(String(data.order.orderNumber));
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!user) {
      setSubmitting(false);
      onOpenCustomerLogin();
      return;
    }

    const orderRef = doc(collection(db, 'orders'));
    const shortNum = `MSK-${Math.floor(1000 + Math.random() * 9000)}`;

    const payload = {
      orderNumber: shortNum,
      customerUid: user.uid,
      customerEmail: (user.email || 'customer@mallis.local').slice(0, 160),
      customerName: cleanName,
      customerPhone: cleanPhone,
      deliveryAddress: cleanAddress,
      deliveryNotes: deliveryNotes.trim().slice(0, 200),
      items: cart.slice(0, 25).map((c) => ({
        id: c.item.id,
        name: c.item.name.slice(0, 100),
        price: Number(c.item.price),
        quantity: Number(c.quantity),
        isVeg: Boolean(c.item.isVeg),
        note: c.note.trim().slice(0, 120),
      })),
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
      prepMinutes: Math.max(5, Math.min(120, defaultPrepMinutes || 20)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(orderRef, payload);
      onClearCart();
      onOrderPlaced(shortNum);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderRef.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#EAEAEA] shadow-2xl animate-drawer-enter">
        <div className="flex items-center justify-between px-6 py-4 bg-[#09090B] text-white border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Your Order Bag
            </h2>
            <p className="text-xs text-white/60">
              Mallis South Kitchen · Manual Porter / Rapido dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-[#F8F9FA] border border-[#EAEAEA] flex items-center justify-center mx-auto mb-3">
                <ShoppingBag className="w-5 h-5 text-[#696969]" />
              </div>
              <p className="text-sm font-semibold text-[#1C1C1C]">Your bag is empty</p>
              <p className="text-xs text-[#696969] mt-1">
                Add crispy dosas, Chettinad specials, or filter coffee from the menu.
              </p>
            </div>
          ) : (
            <>
              {!kitchenOpen && (
                <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  The kitchen is currently paused for new orders. You can review your bag and place an order once the partner reopens.
                </div>
              )}

              <div className="divide-y divide-[#F0F0F0]">
                {cart.map(({ item, quantity, note }) => (
                  <div key={item.id} className="py-3.5 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-1">
                          <VegIndicator isVeg={item.isVeg} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1C1C1C] leading-snug">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#696969] tabular-nums mt-0.5">
                            ₹{item.price} each
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center border border-[#E23744] rounded-lg overflow-hidden bg-[#FFF5F6]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            aria-label={`Decrease ${item.name}`}
                            className="px-2 py-1.5 text-[#E23744] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
                          >
                            {quantity === 1 ? (
                              <Trash2 className="w-3.5 h-3.5" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="px-2.5 text-xs font-bold text-[#E23744] tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, 1)}
                            aria-label={`Increase ${item.name}`}
                            className="px-2 py-1.5 text-[#E23744] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#1C1C1C] tabular-nums w-14 text-right">
                          ₹{item.price * quantity}
                        </span>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={note}
                      maxLength={120}
                      onChange={(e) => onUpdateNote(item.id, e.target.value)}
                      placeholder="Kitchen note (e.g. extra coconut chutney, less spicy)"
                      className="mt-2 w-full text-xs px-2.5 py-1.5 rounded-md border border-[#EAEAEA] bg-[#F8F9FA] text-[#1C1C1C] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#EAEAEA] space-y-2 text-sm">
                <div className="flex justify-between text-[#696969]">
                  <span>Item Total</span>
                  <span className="tabular-nums font-medium text-[#1C1C1C]">₹{subtotal}</span>
                </div>
                <div className="flex justify-between text-[#696969]">
                  <span>Spill-Proof Packaging</span>
                  <span className="tabular-nums font-medium text-[#1C1C1C]">₹{packagingFee}</span>
                </div>
                <div className="flex justify-between text-[#696969]">
                  <span>Rider Delivery (Porter / Rapido)</span>
                  <span className="text-xs font-medium text-[#1C1C1C]">Sent by Kitchen</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#F0F0F0] text-base font-bold text-[#1C1C1C]">
                  <span>To Pay (Food + Packing)</span>
                  <span className="tabular-nums">₹{totalAmount}</span>
                </div>
              </div>

              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3.5 pt-2">
                <p className="text-xs font-semibold text-[#1C1C1C]">Delivery Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#696969] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#EAEAEA] focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#696969] mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#EAEAEA] focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#696969] mb-1">
                    Complete Delivery Address & Landmark
                  </label>
                  <textarea
                    required
                    rows={2}
                    maxLength={300}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Flat / House No., Street, Area, Nearby Landmark"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#EAEAEA] focus:outline-none focus:border-[#E23744] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#696969] mb-1">
                    Rider Preference (Partner Books Manually)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F4F4F5] rounded-lg">
                    {(['Either', 'Porter', 'Rapido'] as PreferredCarrier[]).map((carrier) => (
                      <button
                        key={carrier}
                        type="button"
                        onClick={() => setPreferredCarrier(carrier)}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          preferredCarrier === carrier
                            ? 'bg-white text-[#1C1C1C] shadow-xs'
                            : 'text-[#696969] hover:text-[#1C1C1C]'
                        }`}
                      >
                        {carrier}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#696969] mb-1">
                    Payment Option
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F4F4F5] rounded-lg">
                    {(['UPI on Delivery', 'Cash on Delivery', 'Paid Online'] as PaymentMethod[]).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`py-1.5 px-1 text-[11px] font-semibold rounded-md transition-colors truncate cursor-pointer ${
                          paymentMethod === method
                            ? 'bg-white text-[#1C1C1C] shadow-xs'
                            : 'text-[#696969] hover:text-[#1C1C1C]'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#696969] mb-1">
                    Drop Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Call on arrival / leave at security gate"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#EAEAEA] focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                    {errorMsg}
                  </p>
                )}
              </form>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t border-[#EAEAEA] bg-white">
            {!isSignedIn ? (
              <button
                type="button"
                onClick={onOpenCustomerLogin}
                className="w-full py-3 px-4 bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Sign in to Place Order · ₹{totalAmount}
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || !kitchenOpen}
                className="w-full py-3 px-4 bg-[#E23744] hover:bg-[#CB202D] disabled:bg-[#D1D5DB] disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Sending Order to Kitchen...'
                  : !kitchenOpen
                    ? 'Kitchen Currently Paused'
                    : `Place Order · ₹${totalAmount}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
