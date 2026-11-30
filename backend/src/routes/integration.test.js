const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../app');
const prisma = require('../config/prisma');

let server;
let baseUrl;

async function api(path, { method = 'GET', actor = 'user_suresh', body } = {}) {
  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': actor,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  app.set('geminiAiClient', null);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Health check reports honest DB mock mode and transaction rollback safety', async () => {
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database.mode, 'in-memory-mock');
  assert.equal(health.data.database.connected, false);
  assert.equal(health.data.geminiConfigured, false);

  // Verify transaction rollback leaves zero partial mutations
  const beforeProducts = await prisma.products.findMany();
  const initialCount = beforeProducts.length;
  await assert.rejects(
    () =>
      prisma.$transaction(async (tx) => {
        await tx.products.create({
          data: {
            seller_id: 2,
            product_name: 'Rollback Temp Item',
            price: 100,
            available_quantity: 5,
            village: 'Tenali',
            status: 'ACTIVE',
          },
        });
        throw new Error('Simulated failure after insert');
      }),
    /Simulated failure after insert/
  );
  const afterProducts = await prisma.products.findMany();
  assert.equal(afterProducts.length, initialCount);
});

test('Marketplace E2E: product CRUD, role filtering, validation errors, stock decrement, and concurrent driver claim', async () => {
  // 1. Seller creates product
  const createdProd = await api('/marketplace/products', {
    method: 'POST',
    actor: 'user_ramesh',
    body: {
      title: 'Organic Turmeric Powder (10 kg)',
      category: 'Agricultural Produce',
      price: 1650,
      quantity: 10,
      unit: 'bag (10kg)',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
    },
  });
  assert.equal(createdProd.status, 201);
  assert.equal(createdProd.data.product.isAvailable, true);
  assert.equal(createdProd.data.product.category, 'Agricultural Produce');
  const prodId = createdProd.data.product.id;

  // 2. Search & category filter finds created product
  const searchRes = await api(
    '/marketplace/products?q=Turmeric&category=Agricultural%20Produce'
  );
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.data.products.some((p) => p.id === prodId));

  // 3. Invalid ID returns 400; unauthorized edit returns 403; valid seller edit succeeds
  const badIdRes = await api('/marketplace/products/prod_invalid', {
    method: 'PUT',
    actor: 'user_ramesh',
    body: { price: 1700 },
  });
  assert.equal(badIdRes.status, 400);

  const unauthEdit = await api(`/marketplace/products/${prodId}`, {
    method: 'PUT',
    actor: 'user_suresh',
    body: { price: 1700 },
  });
  assert.equal(unauthEdit.status, 403);

  const validEdit = await api(`/marketplace/products/${prodId}`, {
    method: 'PUT',
    actor: 'user_ramesh',
    body: { price: 1700, quantity: 8 },
  });
  assert.equal(validEdit.status, 200);
  assert.equal(validEdit.data.product.price, 1700);
  assert.equal(validEdit.data.product.quantity, 8);

  // 4. Seller cannot buy own product; insufficient stock fails with 400
  const selfBuy = await api('/marketplace/orders', {
    method: 'POST',
    actor: 'user_ramesh',
    body: { productId: prodId, quantity: 1, dropLocation: 'Tenali, Guntur' },
  });
  assert.equal(selfBuy.status, 400);

  const overOrder = await api('/marketplace/orders', {
    method: 'POST',
    actor: 'user_suresh',
    body: { productId: prodId, quantity: 50, dropLocation: 'Tenali, Guntur' },
  });
  assert.equal(overOrder.status, 400);

  // 5. Buyer places order
  const orderRes = await api('/marketplace/orders', {
    method: 'POST',
    actor: 'user_suresh',
    body: { productId: prodId, quantity: 3, dropLocation: 'Tenali, Guntur' },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.status, 'PENDING');
  const orderId = orderRes.data.order.id;

  // 6. Role filtering works cleanly
  const buyerOrders = await api('/marketplace/orders?role=buyer', { actor: 'user_suresh' });
  assert.ok(buyerOrders.data.orders.some((o) => o.id === orderId));
  const sellerOrders = await api('/marketplace/orders?role=seller', { actor: 'user_ramesh' });
  assert.ok(sellerOrders.data.orders.some((o) => o.id === orderId));
  const wrongRoleOrders = await api('/marketplace/orders?role=buyer', { actor: 'user_ramesh' });
  assert.ok(!wrongRoleOrders.data.orders.some((o) => o.id === orderId));

  // 7. Seller marks READY_FOR_PICKUP -> stock decrements from 8 to 5
  const buyerReadyAttempt = await api(`/marketplace/orders/${orderId}/status`, {
    method: 'PUT',
    actor: 'user_suresh',
    body: { status: 'READY_FOR_PICKUP' },
  });
  assert.equal(buyerReadyAttempt.status, 403);

  const sellerReady = await api(`/marketplace/orders/${orderId}/status`, {
    method: 'PUT',
    actor: 'user_ramesh',
    body: { status: 'READY_FOR_PICKUP' },
  });
  assert.equal(sellerReady.status, 200);
  assert.equal(sellerReady.data.order.status, 'READY_FOR_PICKUP');

  const prodAfter = await api('/marketplace/products?q=Turmeric');
  const refreshedProd = prodAfter.data.products.find((p) => p.id === prodId);
  assert.equal(refreshedProd.quantity, 5);

  // 8. Concurrent driver claim: two drivers attempt to accept simultaneously -> one 200, one 409
  const discover = await api(
    '/driver/discover?origin=Mangalagiri&destination=Tenali&serviceType=MARKETPLACE',
    { actor: 'user_venkatesh' }
  );
  assert.ok(discover.data.requests.some((r) => r.id === orderId));

  const [claimA, claimB] = await Promise.all([
    api('/driver/assignments/accept', {
      method: 'POST',
      actor: 'user_venkatesh',
      body: { serviceType: 'MARKETPLACE', referenceId: orderId },
    }),
    api('/driver/assignments/accept', {
      method: 'POST',
      actor: 'user_lakshmi',
      body: { serviceType: 'MARKETPLACE', referenceId: orderId },
    }),
  ]);
  const statuses = [claimA.status, claimB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  // 9. Assigned driver advances to DELIVERED
  const transit = await api(`/marketplace/orders/${orderId}/status`, {
    method: 'PUT',
    actor: 'user_venkatesh',
    body: { status: 'IN_TRANSIT' },
  });
  assert.equal(transit.status, 200);
  const delivered = await api(`/marketplace/orders/${orderId}/status`, {
    method: 'PUT',
    actor: 'user_venkatesh',
    body: { status: 'DELIVERED' },
  });
  assert.equal(delivered.status, 200);
  assert.equal(delivered.data.order.status, 'DELIVERED');
});

test('Shopping Assistance OCR validation, Gemini integration behavior, and Shopping lifecycle E2E', async () => {
  // 1. OCR validation errors -> 400
  const missingImg = await api('/shopping/ocr', { method: 'POST', body: {} });
  assert.equal(missingImg.status, 400);

  const badMime = await api('/shopping/ocr', {
    method: 'POST',
    body: { image: 'data:text/plain;base64,SGVsbG8gd29ybGQhMTIzNA==' },
  });
  assert.equal(badMime.status, 400);

  // 2. Unconfigured Gemini returns honest 503 (never fabricates items)
  const sampleBase64 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const unconfiguredOcr = await api('/shopping/ocr', {
    method: 'POST',
    body: { image: sampleBase64, mimeType: 'image/png' },
  });
  assert.equal(unconfiguredOcr.status, 503);
  assert.equal(unconfiguredOcr.data.code, 'GEMINI_NOT_CONFIGURED');

  // 3. Gemini Vision structured JSON extraction (English + Telugu)
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({
        text: JSON.stringify([
          { name: 'బియ్యం (Rice)', quantity: 5, unit: 'kg', note: 'Sona Masoori' },
          { name: 'Sugar', quantity: 2, unit: 'kg', note: '' },
        ]),
      }),
    },
  });
  const okOcr = await api('/shopping/ocr', {
    method: 'POST',
    body: { image: sampleBase64, mimeType: 'image/png' },
  });
  assert.equal(okOcr.status, 200);
  assert.equal(okOcr.data.unclear, false);
  assert.equal(okOcr.data.items.length, 2);
  assert.equal(okOcr.data.items[0].quantity, 5);

  // 4. Unclear handwriting -> empty array, never invents products
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({ text: '[]' }),
    },
  });
  const unclearOcr = await api('/shopping/ocr', {
    method: 'POST',
    body: { image: sampleBase64, mimeType: 'image/png' },
  });
  assert.equal(unclearOcr.status, 200);
  assert.equal(unclearOcr.data.unclear, true);
  assert.equal(unclearOcr.data.items.length, 0);

  // 5. Upstream quota error (429) propagates properly
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => {
        const err = new Error('RESOURCE_EXHAUSTED');
        err.status = 429;
        throw err;
      },
    },
  });
  const rateLimitedOcr = await api('/shopping/ocr', {
    method: 'POST',
    body: { image: sampleBase64, mimeType: 'image/png' },
  });
  assert.equal(rateLimitedOcr.status, 429);
  app.set('geminiAiClient', null);

  // 6. Full shopping assistance request lifecycle
  const createdShop = await api('/shopping/requests', {
    method: 'POST',
    actor: 'user_suresh',
    body: {
      title: 'Village Kirana List',
      shoppingLocation: 'Mangalagiri Main Market',
      deliveryLocation: 'Tenali, Guntur',
      budgetCeiling: 600,
      allowSubstitutions: true,
      sourceType: 'image_gemini',
      items: okOcr.data.items,
    },
  });
  assert.equal(createdShop.status, 201);
  const shopId = createdShop.data.request.id;

  const claimShop = await api('/driver/assignments/accept', {
    method: 'POST',
    actor: 'user_venkatesh',
    body: { serviceType: 'SHOPPING', referenceId: shopId },
  });
  assert.equal(claimShop.status, 200);

  const item0 = createdShop.data.request.items[0];
  const item1 = createdShop.data.request.items[1];
  const varianceUpdate = await api(`/shopping/requests/${shopId}/items`, {
    method: 'PUT',
    actor: 'user_venkatesh',
    body: {
      items: [
        { id: item0.id, status: 'FOUND', actualPrice: 520 },
        { id: item1.id, status: 'FOUND', actualPrice: 120 },
      ],
    },
  });
  assert.equal(varianceUpdate.status, 200);
  assert.equal(varianceUpdate.data.request.status, 'APPROVAL_NEEDED');

  const blockedPurchase = await api(`/shopping/requests/${shopId}/status`, {
    method: 'PUT',
    actor: 'user_venkatesh',
    body: { status: 'PURCHASED' },
  });
  assert.equal(blockedPurchase.status, 400);

  const approved = await api(`/shopping/requests/${shopId}/approval`, {
    method: 'PUT',
    actor: 'user_suresh',
    body: { decision: 'APPROVED' },
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.request.status, 'SHOPPING');

  const purchased = await api(`/shopping/requests/${shopId}/status`, {
    method: 'PUT',
    actor: 'user_venkatesh',
    body: { status: 'PURCHASED' },
  });
  assert.equal(purchased.status, 200);
});

test('Independent Parcel Transport & Unified Activity E2E', async () => {
  const parcel = await api('/transport/parcels', {
    method: 'POST',
    actor: 'user_lakshmi',
    body: {
      parcelName: 'Submersible Cable Coil',
      description: '3-core 2.5mm waterproof cable',
      size: 'MEDIUM',
      weightKg: 6.5,
      handlingNotes: 'Keep dry',
      pickupLocation: 'Mangalagiri, Guntur',
      destinationLocation: 'Tenali, Guntur',
      receiverName: 'Mohan Rao',
      receiverPhone: '9848022334',
    },
  });
  assert.equal(parcel.status, 201);
  const parcelId = parcel.data.parcel.id;

  const [c1, c2] = await Promise.all([
    api('/driver/assignments/accept', {
      method: 'POST',
      actor: 'user_venkatesh',
      body: { serviceType: 'PARCEL', referenceId: parcelId },
    }),
    api('/driver/assignments/accept', {
      method: 'POST',
      actor: 'user_ramesh',
      body: { serviceType: 'PARCEL', referenceId: parcelId },
    }),
  ]);
  assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [200, 409]);

  const winner = c1.status === 200 ? 'user_venkatesh' : 'user_ramesh';
  const pickedUp = await api(`/transport/parcels/${parcelId}/status`, {
    method: 'PUT',
    actor: winner,
    body: { status: 'PICKED_UP' },
  });
  assert.equal(pickedUp.status, 200);

  const activity = await api('/activity', { actor: 'user_lakshmi' });
  assert.equal(activity.status, 200);
  assert.ok(activity.data.activity.parcels.some((p) => p.id === parcelId));
});

test('AI Voice Interpreter /api/voice/interpret validates payloads, reports unconfigured Gemini honestly, and sanitizes Gemini action plans', async () => {
  const invalid = await api('/voice/interpret', { method: 'POST', body: {} });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.data.code, 'INVALID_VOICE_PAYLOAD');

  // Unconfigured GEMINI_API_KEY returns honest 503
  app.set('geminiAiClient', null);
  const unconfigured = await api('/voice/interpret', {
    method: 'POST',
    body: { transcript: 'I want to send rice to Tenali', language: 'en', uiContext: { activePage: 'home' } },
  });
  assert.equal(unconfigured.status, 503);
  assert.equal(unconfigured.data.code, 'GEMINI_NOT_CONFIGURED');

  // Mocked Gemini client returns multi-step plan + disallowed field/action that must be stripped
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          reply: 'Opening Transport and filling Rice to Tenali.',
          replyTe: 'రవాణా పేజీ తెరిచి వివరాలు నింపుతున్నాను.',
          needsClarification: false,
          workflow: 'parcel',
          actions: [
            { type: 'NAVIGATE', page: 'transport' },
            {
              type: 'SET_FIELDS',
              targetForm: 'parcel',
              fields: [
                { key: 'parcelName', value: 'Rice' },
                { key: 'destinationLocation', value: 'Tenali' },
                { key: 'unsafeEvalField', value: 'alert(1)' },
              ],
            },
            { type: 'EVAL_JS', code: 'window.location = "evil"' },
          ],
        }),
      }),
    },
  });

  const ok = await api('/voice/interpret', {
    method: 'POST',
    body: {
      transcript: 'Rice kavali daggatalo unna sellers chupinchu',
      language: 'te',
      uiContext: {
        activePage: 'home',
        buyerLocation: { village: 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh' },
        availableActions: ['NAVIGATE', 'SEARCH_PRODUCTS'],
      },
    },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.provider, 'gemini');
  assert.equal(ok.data.plan.actions.length, 2);
  assert.equal(ok.data.plan.actions[0].type, 'NAVIGATE');
  assert.equal(ok.data.plan.actions[1].type, 'SET_FIELDS');
  assert.equal(ok.data.plan.actions[1].fields.parcelName, 'Rice');
  assert.equal(ok.data.plan.actions[1].fields.unsafeEvalField, undefined);

  // Quota exceeded (429 RESOURCE_EXHAUSTED) returns honest 429 QUOTA_EXCEEDED
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => {
        const err = new Error('429 RESOURCE_EXHAUSTED');
        err.status = 429;
        throw err;
      },
    },
  });
  const quotaRes = await api('/voice/interpret', {
    method: 'POST',
    body: { transcript: 'Hello, I want rice.', language: 'en', uiContext: { activePage: 'home' } },
  });
  assert.equal(quotaRes.status, 429);
  assert.equal(quotaRes.data.code, 'QUOTA_EXCEEDED');

  // Auth error (403 PERMISSION_DENIED) returns honest 403 GEMINI_AUTH_ERROR
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => {
        const err = new Error('PERMISSION_DENIED: API key not valid');
        err.status = 403;
        throw err;
      },
    },
  });
  const authRes = await api('/voice/interpret', {
    method: 'POST',
    body: { transcript: 'Hello, I want rice.', language: 'en', uiContext: { activePage: 'home' } },
  });
  assert.equal(authRes.status, 403);
  assert.equal(authRes.data.code, 'GEMINI_AUTH_ERROR');

  // Non-JSON response returns 502 GEMINI_INVALID_RESPONSE
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({ text: 'not valid json {' }),
    },
  });
  const badJsonRes = await api('/voice/interpret', {
    method: 'POST',
    body: { transcript: 'Hello, I want rice.', language: 'en', uiContext: { activePage: 'home' } },
  });
  assert.equal(badJsonRes.status, 502);
  assert.equal(badJsonRes.data.code, 'GEMINI_INVALID_RESPONSE');

  // Verify /voice/intent returns structured action JSON at top level and normalizes "hello open request page"
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          reply: 'Opening your requests and orders page.',
          replyTe: 'మీ అభ్యర్థనలు మరియు ఆర్డర్ల పేజీని తెరుస్తున్నాను.',
          needsClarification: false,
          actions: [{ type: 'NAVIGATE', page: 'requests' }],
        }),
      }),
    },
  });

  const intentRes = await api('/voice/intent', {
    method: 'POST',
    body: { transcript: 'hello open request page', language: 'en', uiContext: { activePage: 'home' } },
  });
  assert.equal(intentRes.status, 200);
  assert.equal(intentRes.data.success, true);
  // Structured action JSON format verification:
  assert.ok(Array.isArray(intentRes.data.actions));
  assert.equal(intentRes.data.actions[0].type, 'NAVIGATE');
  assert.equal(intentRes.data.actions[0].page, 'activity'); // Normalized from 'requests' -> 'activity'
  assert.equal(intentRes.data.needsClarification, false);
  assert.match(intentRes.data.reply, /requests/i);
  assert.ok(intentRes.data.diagnostics);
  assert.equal(intentRes.data.diagnostics.status, 'ok');

  // Verify /voice/intent works with prompt/text alias
  const aliasRes = await api('/voice/intent', {
    method: 'POST',
    body: { text: 'hello open request page', language: 'en' },
  });
  assert.equal(aliasRes.status, 200);
  assert.equal(aliasRes.data.actions[0].page, 'activity');

  app.set('geminiAiClient', null);

  // Unconfigured /voice/intent returns 503 GEMINI_NOT_CONFIGURED
  const unconfiguredRes = await api('/voice/intent', {
    method: 'POST',
    body: { transcript: 'hello open request page', language: 'en' },
  });
  assert.equal(unconfiguredRes.status, 503);
  assert.equal(unconfiguredRes.data.code, 'GEMINI_NOT_CONFIGURED');
  assert.equal(unconfiguredRes.data.diagnostics.status, 'unconfigured');

  // Verify /api/marketplace/products/search?q=Rice returns Sona Masoori Rice and ?q=Vegetables returns 0 results honestly
  const riceSearch = await api('/marketplace/products/search?q=Rice');
  assert.equal(riceSearch.status, 200);
  assert.equal(riceSearch.data.success, true);
  assert.ok(riceSearch.data.products.some((p) => /Sona Masoori Rice/i.test(p.title)));

  const vegSearch = await api('/marketplace/products/search?q=Vegetables');
  assert.equal(vegSearch.status, 200);
  assert.equal(vegSearch.data.count, 0);
  assert.equal(vegSearch.data.products.length, 0);

  // Verify backend voiceAiService cleans "nearby sellers" from SEARCH_PRODUCTS and blocks focused-field hijack
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          reply: 'Searching for rice.',
          replyTe: 'బియ్యం కోసం వెతుకుతున్నాను.',
          needsClarification: false,
          actions: [
            { type: 'NAVIGATE', page: 'marketplace', tab: 'buyer' },
            { type: 'SEARCH_PRODUCTS', query: 'rice nearby sellers' },
          ],
        }),
      }),
    },
  });

  const cleanSearchIntent = await api('/voice/intent', {
    method: 'POST',
    body: {
      transcript: 'I want rice. Find nearby sellers.',
      language: 'en',
      uiContext: {
        activePage: 'driver',
        lastFocusedField: { id: 'drv-origin', form: 'driver_route', fieldKey: 'origin', label: 'Route Origin' },
        buyerLocation: { village: 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh' },
      },
    },
  });
  assert.equal(cleanSearchIntent.status, 200);
  assert.equal(cleanSearchIntent.data.actions[0].page, 'marketplace');
  assert.equal(cleanSearchIntent.data.actions[1].type, 'SEARCH_PRODUCTS');
  assert.equal(cleanSearchIntent.data.actions[1].query, 'rice');

  // If Gemini erroneously tries to overwrite focused driver_route.origin with a search sentence, sanitizer blocks it
  app.set('geminiAiClient', {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          reply: 'Updated Route Origin.',
          needsClarification: false,
          actions: [
            {
              type: 'SET_FIELDS',
              targetForm: 'driver_route',
              fields: [{ key: 'origin', value: 'I want rice. Find nearby sellers.' }],
            },
          ],
        }),
      }),
    },
  });

  const blockedHijack = await api('/voice/intent', {
    method: 'POST',
    body: {
      transcript: 'I want rice. Find nearby sellers.',
      language: 'en',
      uiContext: {
        activePage: 'driver',
        lastFocusedField: { id: 'drv-origin', form: 'driver_route', fieldKey: 'origin', label: 'Route Origin' },
      },
    },
  });
  assert.equal(blockedHijack.status, 200);
  assert.ok(!blockedHijack.data.actions.some((a) => a.type === 'SET_FIELDS'));
  assert.equal(blockedHijack.data.needsClarification, true);

  app.set('geminiAiClient', null);
});

test('resolveActor deduplicates concurrent default-user creation, recovers from P2002, and clears promise on failure', async () => {
  const routes = require('./index');
  const originalUsersMethods = {
    findFirst: prisma.users.findFirst,
    findUnique: prisma.users.findUnique,
    create: prisma.users.create,
  };

  try {
    // 1. Empty users table with 10 simultaneous resolveActor calls -> only 1 create(), 0 P2002 errors
    const tableRows = [];
    let createCalls = 0;

    prisma.users.findUnique = async ({ where } = {}) => {
      await new Promise((r) => setTimeout(r, 5));
      if (where?.user_id !== undefined) {
        return tableRows.find((u) => u.user_id === where.user_id) || null;
      }
      if (where?.phone !== undefined) {
        return tableRows.find((u) => u.phone === where.phone) || null;
      }
      return null;
    };

    prisma.users.findFirst = async () => {
      await new Promise((r) => setTimeout(r, 5));
      return tableRows[0] || null;
    };

    prisma.users.create = async ({ data }) => {
      createCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      if (tableRows.some((u) => u.phone === data.phone)) {
        const err = new Error('Unique constraint failed on the fields: (phone)');
        err.code = 'P2002';
        throw err;
      }
      const created = { user_id: 1, ...data };
      tableRows.push(created);
      return created;
    };

    const fakeReq = { headers: {}, body: {}, query: {} };
    const concurrentActors = await Promise.all(
      Array.from({ length: 10 }, () => routes.resolveActor(fakeReq))
    );

    assert.equal(createCalls, 1);
    assert.equal(tableRows.length, 1);
    for (const actor of concurrentActors) {
      assert.equal(actor.userId, 1);
      assert.equal(actor.externalId, 'user_suresh');
      assert.equal(actor.user.phone, '9876543212');
    }

    // 2. Transient failure clears shared promise so the next call retries and succeeds
    tableRows.length = 0;
    createCalls = 0;
    let shouldFailOnce = true;

    prisma.users.create = async ({ data }) => {
      createCalls += 1;
      await new Promise((r) => setTimeout(r, 5));
      if (shouldFailOnce) {
        shouldFailOnce = false;
        throw new Error('Transient DB connection error');
      }
      const created = { user_id: 2, ...data };
      tableRows.push(created);
      return created;
    };

    await assert.rejects(() => routes.resolveActor(fakeReq), /Transient DB connection error/);
    const retried = await routes.resolveActor(fakeReq);
    assert.equal(retried.userId, 2);
    assert.equal(createCalls, 2);

    // 3. External concurrent insert causes P2002 on create -> recovers via findUnique(phone) then findFirst()
    tableRows.length = 0;
    let externallyInserted = false;
    const externalRow = {
      user_id: 9,
      name: 'Suresh Babu',
      phone: '9876543212',
      external_id: 'user_suresh',
    };

    prisma.users.findFirst = async () => (externallyInserted ? externalRow : null);
    prisma.users.findUnique = async ({ where } = {}) =>
      externallyInserted && where?.phone === '9876543212' ? externalRow : null;
    prisma.users.create = async () => {
      externallyInserted = true;
      const err = new Error('Unique constraint failed on the fields: (phone)');
      err.code = 'P2002';
      throw err;
    };

    const recoveredFromPhone = await routes.resolveActor(fakeReq);
    assert.equal(recoveredFromPhone.userId, 9);
    assert.equal(recoveredFromPhone.user.phone, '9876543212');

    // Also verify findFirst() fallback if findUnique returns null
    const fallbackRow = { user_id: 10, name: 'Fallback User', phone: '9000000000', external_id: 'user_10' };
    let createdAttempted = false;
    prisma.users.findUnique = async () => null;
    prisma.users.findFirst = async () => (createdAttempted ? fallbackRow : null);
    prisma.users.create = async () => {
      createdAttempted = true;
      const err = new Error('Unique constraint failed on the fields: (phone)');
      err.code = 'P2002';
      throw err;
    };

    const recoveredFromFallback = await routes.resolveActor(fakeReq);
    assert.equal(recoveredFromFallback.userId, 10);
  } finally {
    prisma.users.findFirst = originalUsersMethods.findFirst;
    prisma.users.findUnique = originalUsersMethods.findUnique;
    prisma.users.create = originalUsersMethods.create;
  }

  // 4. Simultaneous HTTP endpoints calling resolveActor succeed together
  const httpResults = await Promise.all([
    api('/users/current'),
    api('/marketplace/orders?role=all'),
    api('/driver/routes'),
    api('/activity'),
  ]);
  for (const res of httpResults) {
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
  }
});


