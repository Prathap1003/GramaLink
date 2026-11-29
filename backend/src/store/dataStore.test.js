const test = require('node:test');
const assert = require('node:assert/strict');
const { createDataStore } = require('./dataStore');

test('Marketplace: buyer order, seller acceptance, stock decrement, and self-order block', () => {
  const store = createDataStore();
  const initialProduct = store.products.find((p) => p.id === 'prod_2');
  assert.ok(initialProduct);
  const initialQty = initialProduct.quantity;

  // Seller cannot buy own product
  const selfOrder = store.createMarketplaceOrder('user_ramesh', {
    productId: 'prod_2',
    quantity: 1,
    dropLocation: 'Tenali',
  });
  assert.equal(selfOrder.status, 400);

  // Buyer creates purchase request
  const created = store.createMarketplaceOrder('user_suresh', {
    productId: 'prod_2',
    quantity: 2,
    dropLocation: 'Tenali, Guntur',
    notes: 'Unload at farm gate',
  });
  assert.ok(created.data);
  assert.equal(created.data.status, 'PENDING');
  assert.equal(created.data.totalPrice, initialProduct.price * 2);

  // Non-seller cannot mark READY_FOR_PICKUP
  const unauthorized = store.updateMarketplaceOrderStatus(created.data.id, 'user_suresh', 'READY_FOR_PICKUP');
  assert.equal(unauthorized.status, 403);

  // Seller marks READY_FOR_PICKUP and stock decreases
  const ready = store.updateMarketplaceOrderStatus(created.data.id, 'user_ramesh', 'READY_FOR_PICKUP');
  assert.equal(ready.data.status, 'READY_FOR_PICKUP');
  assert.equal(initialProduct.quantity, initialQty - 2);
});

test('Shopping Assistance: driver variance triggers APPROVAL_NEEDED and blocks PURCHASED until customer approves', () => {
  const store = createDataStore();
  const created = store.createShoppingRequest('user_suresh', {
    title: 'Hardware & Pantry Errand',
    shoppingLocation: 'Guntur Market',
    deliveryLocation: 'Tenali',
    budgetCeiling: 500,
    allowSubstitutions: true,
    items: [
      { name: 'LED Bulb 9W', quantity: 2, unit: 'piece' },
      { name: 'Wood Screws', quantity: 1, unit: 'box' },
    ],
  });
  const reqId = created.data.id;

  // Driver claims shopping request
  const claim = store.acceptDriverRequest('SHOPPING', reqId);
  assert.equal(claim.status, 400); // wrong arg order check
  const claimed = store.acceptDriverRequest('user_venkatesh', 'SHOPPING', reqId);
  assert.equal(claimed.data.record.status, 'ACCEPTED');

  // Driver logs item prices exceeding budgetCeiling (650 > 500)
  const item1 = claimed.data.record.items[0];
  const item2 = claimed.data.record.items[1];
  const logged = store.updateShoppingItems(reqId, 'user_venkatesh', [
    { id: item1.id, status: 'FOUND', actualPrice: 350 },
    { id: item2.id, status: 'FOUND', actualPrice: 300 },
  ]);
  assert.equal(logged.data.status, 'APPROVAL_NEEDED');
  assert.equal(logged.data.approvalStatus, 'APPROVAL_NEEDED');

  // Blocked from marking PURCHASED before approval
  const blocked = store.updateShoppingStatus(reqId, 'user_venkatesh', 'PURCHASED');
  assert.equal(blocked.status, 400);

  // Customer approves variance
  const approved = store.approveShoppingVariance(reqId, 'user_suresh', 'APPROVED');
  assert.equal(approved.data.approvalStatus, 'APPROVED');
  assert.equal(approved.data.status, 'SHOPPING');

  // Driver completes purchase & delivery
  const purchased = store.updateShoppingStatus(reqId, 'user_venkatesh', 'PURCHASED');
  assert.equal(purchased.data.status, 'PURCHASED');
  const transit = store.updateShoppingStatus(reqId, 'user_venkatesh', 'IN_TRANSIT');
  assert.equal(transit.data.status, 'IN_TRANSIT');
  const delivered = store.updateShoppingStatus(reqId, 'user_venkatesh', 'DELIVERED');
  assert.equal(delivered.data.status, 'DELIVERED');
});

test('Independent Parcel Transport & Atomic Driver Claim prevents double-booking across drivers', () => {
  const store = createDataStore();
  const parcelRes = store.createParcelRequest('user_lakshmi', {
    parcelName: 'Motor Bearing Kit',
    description: 'Sealed box',
    size: 'SMALL',
    weightKg: 2.2,
    handlingNotes: 'Keep upright',
    pickupLocation: 'Mangalagiri',
    destinationLocation: 'Tenali',
    receiverName: 'Raju',
    receiverPhone: '9848011223',
  });
  const parcelId = parcelRes.data.id;
  assert.equal(parcelRes.data.status, 'PENDING');

  // Corridor discovery returns the parcel for Mangalagiri -> Tenali
  const matches = store.discoverDriverRequests({
    driverId: 'user_venkatesh',
    origin: 'Mangalagiri',
    destination: 'Tenali',
    serviceType: 'PARCEL',
  });
  assert.ok(matches.some((m) => m.id === parcelId && m.compatibility === 'EXACT_CORRIDOR'));

  // Driver 1 accepts parcel
  const claim1 = store.acceptDriverRequest('user_venkatesh', 'PARCEL', parcelId);
  assert.equal(claim1.data.record.status, 'ACCEPTED');
  assert.equal(claim1.data.record.driverId, 'user_venkatesh');

  // Driver 2 attempts to accept the same parcel -> 409 Conflict
  const claim2 = store.acceptDriverRequest('user_ramesh', 'PARCEL', parcelId);
  assert.equal(claim2.status, 409);

  // Driver 1 advances parcel to DELIVERED
  const picked = store.updateParcelStatus(parcelId, 'user_venkatesh', 'PICKED_UP');
  assert.equal(picked.data.status, 'PICKED_UP');
  const transit = store.updateParcelStatus(parcelId, 'user_venkatesh', 'IN_TRANSIT');
  assert.equal(transit.data.status, 'IN_TRANSIT');
  const delivered = store.updateParcelStatus(parcelId, 'user_venkatesh', 'DELIVERED');
  assert.equal(delivered.data.status, 'DELIVERED');
});
