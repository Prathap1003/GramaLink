# GramaLink Firestore Security Specification

## 1. Data Invariants

1. **Identity & PII Isolation**: A user's private contact details (`/users/{userId}/private/info`) are readable and writable only by `request.auth.uid == userId`.
2. **Marketplace Seller Ownership**: Only the authenticated seller (`sellerUid == request.auth.uid`) can create, edit, pause, or accept/reject incoming marketplace orders for their product.
3. **Shopping Assistance Separation**: Shopping list items live under `/shoppingRequests/{requestId}/items/{itemId}` and derive authorization from the parent `/shoppingRequests/{requestId}` document (`customerUid` or assigned `driverUid`). Shopping requests never reference Marketplace seller inventory.
4. **Independent Parcel Independence**: Parcel requests require only an authenticated `senderUid`; no buyer or seller role or product ID is permitted.
5. **Single-Driver Atomic Claim**: `/driverAssignments/{assignmentId}` uses deterministic ID `${serviceType}_${referenceId}` so only one active driver claim can exist per request.
6. **Terminal State Protection**: Once a marketplace order, shopping request, or parcel request reaches `DELIVERED`, `REJECTED`, or `CANCELLED`, status mutations are blocked.
7. **Temporal Integrity**: `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on updates.

## 2. Adversarial Payloads ("Dirty Dozen")

1. **Identity Spoofing on Product**: `POST /products` with `sellerUid: "other-user-uid"` → `PERMISSION_DENIED`.
2. **PII Leak Attempt**: `GET /users/user-b/private/info` as `user-a` → `PERMISSION_DENIED`.
3. **Shadow Field Injection**: `POST /parcelRequests` with extra field `isVerified: true` → `PERMISSION_DENIED`.
4. **Unverified Email Write**: Write operation when `request.auth.token.email_verified == false` → `PERMISSION_DENIED`.
5. **Giant ID Poisoning**: Creating `/products/<1500-char-id>` → `PERMISSION_DENIED` (`isValidId` fails).
6. **Negative Price / Quantity**: Creating product with `price: -10` or `quantity: 0` → `PERMISSION_DENIED`.
7. **Buyer Hijacking Seller Action**: Buyer attempts to update `marketplaceOrders/{id}` status to `ACCEPTED` → `PERMISSION_DENIED`.
8. **Double Driver Claim**: Driver B attempts `create` on `/driverAssignments/PARCEL_p1` when already claimed → `PERMISSION_DENIED`.
9. **Terminal State Reversal**: Driver attempts to change `DELIVERED` parcel back to `IN_TRANSIT` → `PERMISSION_DENIED`.
10. **Immutable `createdAt` Tampering**: Update changing `createdAt` → `PERMISSION_DENIED`.
11. **Non-Owner Shopping Item Edit**: Stranger modifies `/shoppingRequests/r1/items/i1` → `PERMISSION_DENIED`.
12. **Blanket List Scraping**: Unfiltered `list` on `/users/{uid}/private` or non-participant `list` on `/parcelRequests` without status/owner constraint → `PERMISSION_DENIED`.
