# Security Specification — Mallis South Kitchen

## 1. Data Invariants
1. **Menu & Storefront**: `menu_items` and `restaurant_settings` are publicly readable for online menu browsing, but only verified Restaurant Partner admins (`malleswari9885@gmail.com` or `/admins/{uid}`) may create, update, or delete menu items or store settings.
2. **Order Ownership & PII Isolation**: Every `/orders/{orderId}` document contains customer PII (`customerPhone`, `deliveryAddress`, `customerEmail`). Only the owning customer (`existing().customerUid == request.auth.uid`) or a verified Restaurant Partner admin may `get` or `list` orders.
3. **Order Creation Integrity**: Customers must be authenticated with a verified email (`request.auth.token.email_verified == true`), `incoming().customerUid == request.auth.uid`, initial `status == 'placed'`, `dispatchCarrier == 'None'`, and `createdAt == request.time && updatedAt == request.time`.
4. **Action-Based State Transitions & Terminal Locking**: Orders in terminal states (`delivered`, `cancelled`) cannot be mutated by customers. Customers can only transition an order from `placed` to `cancelled` via `affectedKeys().hasOnly(['status', 'cancelReason', 'updatedAt'])`. Only the Partner Admin can accept, prepare, mark ready, assign manual Porter/Rapido rider details, or mark delivered.
5. **Bounded Arrays & Strings**: Every string field has strict `.size()` bounds; `items` array is strictly bounded (`size >= 1 && size <= 25`), and `items[0]` is verified as a `map` with valid `name`, `price`, and `quantity`.
6. **Admin Isolation**: `/admins/{uid}` is strictly read-only for the matching `uid` and never client-writable, preventing self-assigned privilege escalation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Order Creation**: `POST /orders/ord_1` without `request.auth` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Order Create**: Signed-in user A submits `customerUid: "user_B"` -> `PERMISSION_DENIED`.
3. **State Shortcutting on Create**: Customer creates an order with `status: "delivered"` or `dispatchCarrier: "Porter"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection ("Ghost Field")**: Customer includes `isFreeOrder: true` or `adminOverride: true` in order creation -> rejected by `hasOnly(...)` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoofing**: Admin-matching email with `email_verified: false` attempts menu mutation or order read -> `PERMISSION_DENIED`.
6. **Cross-Customer PII Read**: Customer A attempts `get(/orders/order_owned_by_B)` -> `PERMISSION_DENIED`.
7. **Blanket Order List Scraping**: Customer A runs unfiltered `collection('orders')` query without `where('customerUid', '==', uid)` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating `/orders/a...200chars` or `/orders/bad$id` -> rejected by `isValidId(orderId)` -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Submitting `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Customer Privilege Escalation on Update**: Customer updates their own order `status: "accepted"` or `totalAmount: 1` -> rejected by `affectedKeys().hasOnly(['status', 'cancelReason', 'updatedAt'])` and `status == 'cancelled'` -> `PERMISSION_DENIED`.
11. **Terminal State Mutation**: Customer attempts to cancel an already `delivered` or `dispatched` order -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin**: Customer attempts `setDoc('/admins/' + uid, { role: 'admin' })` -> `PERMISSION_DENIED`.
