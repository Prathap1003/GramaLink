const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { defaultStore } = require('../store/dataStore');

const router = express.Router();

function getActorId(req) {
  return String(req.headers['x-user-id'] || req.body?.actorId || req.query?.actorId || 'user_suresh');
}

// Health Check
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'GramaLink API is running',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
  });
});

// ============================================================================
// 1. USERS & FLEXIBLE PARTICIPATION PROFILES
// ============================================================================
router.get('/users/profiles', (req, res) => {
  res.json({ success: true, users: defaultStore.users });
});

router.get('/users/current', (req, res) => {
  const actorId = getActorId(req);
  const user = defaultStore.getUser(actorId);
  res.json({ success: true, user });
});

const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(7).max(20),
    preferredLanguage: z.enum(['en', 'te']).default('en'),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100),
  }),
};

router.put('/users/current', validate(updateProfileSchema), (req, res) => {
  const actorId = getActorId(req);
  const updated = defaultStore.updateUser(actorId, req.body);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'User profile not found' });
  }
  res.json({ success: true, user: updated });
});

const addAddressSchema = {
  body: z.object({
    label: z.string().trim().min(1).max(80).optional(),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100),
    isDefault: z.boolean().optional().default(false),
  }),
};

router.post('/users/addresses', validate(addAddressSchema), (req, res) => {
  const actorId = getActorId(req);
  const addresses = defaultStore.addAddress(actorId, req.body);
  if (!addresses) {
    return res.status(404).json({ success: false, message: 'User profile not found' });
  }
  res.status(201).json({ success: true, addresses });
});

// ============================================================================
// 2. MARKETPLACE — PRODUCTS & BUYER-SELLER PURCHASE REQUESTS
// ============================================================================
router.get('/marketplace/products', (req, res) => {
  const products = defaultStore.listProducts({
    query: req.query.q,
    category: req.query.category,
    village: req.query.village,
    mandal: req.query.mandal,
    district: req.query.district,
    state: req.query.state,
    sellerId: req.query.sellerId,
  });
  res.json({ success: true, count: products.length, products });
});

router.get('/marketplace/products/search', (req, res) => {
  const products = defaultStore.listProducts({
    query: req.query.q,
    category: req.query.category,
    village: req.query.village,
    mandal: req.query.mandal,
    district: req.query.district,
    state: req.query.state,
  });
  res.json({ success: true, count: products.length, products });
});

// Backward-compatible aliases
router.get('/products', (req, res) => {
  const products = defaultStore.listProducts({ category: req.query.category });
  res.json({ success: true, count: products.length, products });
});
router.get('/products/search', (req, res) => {
  const products = defaultStore.listProducts({
    query: req.query.q,
    category: req.query.category,
    village: req.query.village,
    mandal: req.query.mandal,
    district: req.query.district,
    state: req.query.state,
  });
  res.json({ success: true, count: products.length, products });
});

const createProductSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(150),
    titleTelugu: z.string().trim().max(150).optional().default(''),
    description: z.string().trim().max(600).optional().default(''),
    businessName: z.string().trim().max(120).optional(),
    category: z.string().trim().min(2).max(60),
    price: z.coerce.number().positive().max(10000000),
    quantity: z.coerce.number().int().min(1).max(1000000),
    unit: z.string().trim().min(1).max(30),
    imageUrl: z.string().max(1500000).optional().default(''),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100),
  }),
};

router.post('/marketplace/products', validate(createProductSchema), (req, res) => {
  const actorId = getActorId(req);
  const product = defaultStore.createProduct(actorId, req.body);
  res.status(201).json({ success: true, product });
});

const updateProductSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(150).optional(),
    titleTelugu: z.string().trim().max(150).optional(),
    description: z.string().trim().max(600).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    price: z.coerce.number().positive().max(10000000).optional(),
    quantity: z.coerce.number().int().min(0).max(1000000).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    isAvailable: z.boolean().optional(),
  }),
};

router.put('/marketplace/products/:id', validate(updateProductSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.updateProduct(req.params.id, actorId, req.body);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, product: result.data });
});

router.get('/marketplace/orders', (req, res) => {
  const actorId = getActorId(req);
  const role = String(req.query.role || 'all');
  const orders = defaultStore.marketplaceOrders.filter((o) => {
    if (role === 'buyer') return o.buyerId === actorId;
    if (role === 'seller') return o.sellerId === actorId;
    if (role === 'driver') return o.driverId === actorId || o.status === 'READY_FOR_PICKUP';
    return o.buyerId === actorId || o.sellerId === actorId || o.driverId === actorId;
  });
  res.json({ success: true, count: orders.length, orders });
});

const createOrderSchema = {
  body: z.object({
    productId: z.string().trim().min(1),
    quantity: z.coerce.number().int().min(1).max(1000000),
    dropLocation: z.string().trim().min(2).max(200),
    notes: z.string().trim().max(400).optional().default(''),
    needsDriver: z.boolean().optional().default(true),
  }),
};

router.post('/marketplace/orders', validate(createOrderSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.createMarketplaceOrder(actorId, req.body);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.status(201).json({ success: true, order: result.data });
});

const updateOrderStatusSchema = {
  body: z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP', 'IN_TRANSIT', 'DELIVERED']),
  }),
};

router.put('/marketplace/orders/:id/status', validate(updateOrderStatusSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.updateMarketplaceOrderStatus(req.params.id, actorId, req.body.status);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, order: result.data });
});

// ============================================================================
// 3. SHOPPING ASSISTANCE — COMPLETE LIST FULFILMENT (INDEPENDENT OF SELLERS)
// ============================================================================
router.get('/shopping/requests', (req, res) => {
  const actorId = getActorId(req);
  const scope = String(req.query.scope || 'mine');
  const requests = defaultStore.shoppingRequests.filter((r) => {
    if (scope === 'available') return r.status === 'PENDING' && !r.driverId;
    if (scope === 'driver') return r.driverId === actorId;
    return r.customerId === actorId || r.driverId === actorId;
  });
  res.json({ success: true, count: requests.length, requests });
});

const createShoppingSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(150),
    shoppingLocation: z.string().trim().min(2).max(200),
    deliveryLocation: z.string().trim().min(2).max(200),
    budgetCeiling: z.coerce.number().min(0).max(1000000).optional().default(0),
    instructions: z.string().trim().max(500).optional().default(''),
    allowSubstitutions: z.boolean().optional().default(true),
    sourceType: z.enum(['image', 'pdf', 'text', 'manual']).optional().default('manual'),
    items: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(150),
          quantity: z.coerce.number().positive().max(100000),
          unit: z.string().trim().min(1).max(30),
          note: z.string().trim().max(250).optional().default(''),
        })
      )
      .min(1),
  }),
};

router.post('/shopping/requests', validate(createShoppingSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.createShoppingRequest(actorId, req.body);
  res.status(201).json({ success: true, request: result.data });
});

const updateShoppingItemsSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          status: z.enum(['PENDING', 'FOUND', 'UNAVAILABLE', 'SUBSTITUTE_PROPOSED', 'APPROVED']).optional(),
          actualPrice: z.coerce.number().min(0).max(1000000).optional(),
          note: z.string().max(250).optional(),
        })
      )
      .min(1),
  }),
};

router.put('/shopping/requests/:id/items', validate(updateShoppingItemsSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.updateShoppingItems(req.params.id, actorId, req.body.items);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, request: result.data });
});

const shoppingApprovalSchema = {
  body: z.object({
    decision: z.enum(['APPROVED', 'DECLINED']),
  }),
};

router.put('/shopping/requests/:id/approval', validate(shoppingApprovalSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.approveShoppingVariance(req.params.id, actorId, req.body.decision);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, request: result.data });
});

const updateShoppingStatusSchema = {
  body: z.object({
    status: z.enum(['SHOPPING', 'APPROVAL_NEEDED', 'PURCHASED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  }),
};

router.put('/shopping/requests/:id/status', validate(updateShoppingStatusSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.updateShoppingStatus(req.params.id, actorId, req.body.status);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, request: result.data });
});

// ============================================================================
// 4. INDEPENDENT PARCEL TRANSPORTATION (NO BUYER OR SELLER REQUIRED)
// ============================================================================
router.get('/transport/parcels', (req, res) => {
  const actorId = getActorId(req);
  const scope = String(req.query.scope || 'mine');
  const parcels = defaultStore.parcelRequests.filter((p) => {
    if (scope === 'available') return p.status === 'PENDING' && !p.driverId;
    if (scope === 'driver') return p.driverId === actorId;
    return p.senderId === actorId || p.driverId === actorId;
  });
  res.json({ success: true, count: parcels.length, parcels });
});

const createParcelSchema = {
  body: z.object({
    parcelName: z.string().trim().min(2).max(150),
    description: z.string().trim().max(400).optional().default(''),
    size: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'BULK']),
    weightKg: z.coerce.number().positive().max(5000),
    handlingNotes: z.string().trim().max(300).optional().default(''),
    pickupLocation: z.string().trim().min(2).max(200),
    destinationLocation: z.string().trim().min(2).max(200),
    receiverName: z.string().trim().min(2).max(100),
    receiverPhone: z.string().trim().min(7).max(20),
  }),
};

router.post('/transport/parcels', validate(createParcelSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.createParcelRequest(actorId, req.body);
  res.status(201).json({ success: true, parcel: result.data });
});

const updateParcelStatusSchema = {
  body: z.object({
    status: z.enum(['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  }),
};

router.put('/transport/parcels/:id/status', validate(updateParcelStatusSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.updateParcelStatus(req.params.id, actorId, req.body.status);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.json({ success: true, parcel: result.data });
});

// ============================================================================
// 5. ROUTE-BASED DRIVER NETWORK & ATOMIC ASSIGNMENTS
// ============================================================================
router.get('/driver/routes', (req, res) => {
  const actorId = getActorId(req);
  const routes = defaultStore.driverRoutes.filter((r) => r.driverId === actorId || req.query.all === 'true');
  res.json({ success: true, count: routes.length, routes });
});

router.get('/driver/routes/history', (req, res) => {
  const actorId = getActorId(req);
  const routes = defaultStore.driverRoutes.filter((r) => r.driverId === actorId).slice(0, 10);
  res.json({ success: true, count: routes.length, routes });
});

const saveRouteSchema = {
  body: z.object({
    originLocation: z.string().trim().min(1).max(150),
    destinationLocation: z.string().trim().min(1).max(150),
    vehicleType: z.string().trim().max(60).optional().default('Cargo Auto'),
    notes: z.string().trim().max(250).optional().default(''),
  }),
};

router.post('/driver/routes', validate(saveRouteSchema), (req, res) => {
  const actorId = getActorId(req);
  const route = defaultStore.saveDriverRoute(actorId, req.body);
  res.status(201).json({ success: true, route });
});

router.get('/driver/discover', (req, res) => {
  const actorId = getActorId(req);
  const items = defaultStore.discoverDriverRequests({
    driverId: actorId,
    origin: req.query.origin,
    destination: req.query.destination,
    serviceType: req.query.serviceType || 'ALL',
    includeAll: req.query.includeAll === 'true',
  });
  res.json({ success: true, count: items.length, requests: items });
});

router.get('/driver/assignments', (req, res) => {
  const actorId = getActorId(req);
  const assignments = defaultStore.listDriverAssignments(actorId);
  res.json({ success: true, count: assignments.length, assignments });
});

const driverDecisionSchema = {
  body: z.object({
    serviceType: z.enum(['MARKETPLACE', 'SHOPPING', 'PARCEL']),
    referenceId: z.string().trim().min(1),
  }),
};

router.post('/driver/assignments/accept', validate(driverDecisionSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.acceptDriverRequest(actorId, req.body.serviceType, req.body.referenceId);
  if (result.error) {
    return res.status(result.status).json({ success: false, message: result.error });
  }
  res.status(200).json({ success: true, ...result.data });
});

router.post('/driver/assignments/reject', validate(driverDecisionSchema), (req, res) => {
  const actorId = getActorId(req);
  const result = defaultStore.skipDriverRequest(actorId, req.body.serviceType, req.body.referenceId);
  res.status(200).json({ success: true, ...result });
});

// ============================================================================
// 6. UNIFIED ACTIVITY SUMMARY
// ============================================================================
router.get('/activity', (req, res) => {
  const actorId = getActorId(req);
  const buyerOrders = defaultStore.marketplaceOrders.filter((o) => o.buyerId === actorId);
  const sellerOrders = defaultStore.marketplaceOrders.filter((o) => o.sellerId === actorId);
  const shopping = defaultStore.shoppingRequests.filter((r) => r.customerId === actorId);
  const parcels = defaultStore.parcelRequests.filter((p) => p.senderId === actorId);
  const driverTrips = defaultStore.listDriverAssignments(actorId);

  res.json({
    success: true,
    activity: {
      buyerOrders,
      sellerOrders,
      shopping,
      parcels,
      driverTrips,
    },
  });
});

module.exports = router;
