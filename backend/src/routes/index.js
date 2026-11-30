const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const prisma = require('../config/prisma');
const env = require('../config/env');
const {
  defaultStore,
  MARKETPLACE_TRANSITIONS,
} = require('../store/dataStore');
const {
  interpretRequestSchema,
  interpretVoiceWithGemini,
} = require('../services/voiceAiService');
const {
  getGeminiClient,
  callGeminiWithRetry,
  withGeminiTimeout,
  classifyGeminiError,
} = require('../services/geminiClient');

const router = express.Router();

// Supplemental metadata for Prisma `products` rows (since schema.prisma `products`
// does not define category/unit/titleTelugu/businessName/mandal/district/state columns).
const productMetaMap = new Map(
  defaultStore.products.map((p) => [
    p.id,
    {
      category: p.category,
      unit: p.unit,
      titleTelugu: p.titleTelugu,
      businessName: p.businessName,
      mandal: p.mandal,
      district: p.district,
      state: p.state,
    },
  ])
);

// Per-user preferred language cache (schema.prisma `users` has no language column)
const userLanguageMap = new Map(
  defaultStore.users.map((u) => [u.id, u.preferredLanguage || 'en'])
);

// Seed supplemental delivery notes keyed by request_id
const orderNotesMap = new Map([[201, 'Unload near Tenali Rice Mill Junction']]);

// Temporary skip tracking keyed by `${actorExtId}:${serviceType}:${referenceId}`
const marketplaceSkips = new Set();

function requireDatabaseAvailable(req, res, next) {
  if (prisma.isDatabaseUnavailable) {
    return res.status(503).json({
      success: false,
      message: 'PostgreSQL database is not connected. Configure DATABASE_URL before using API endpoints.',
    });
  }
  return next();
}

let defaultUserCreationPromise = null;

async function ensureDefaultActorUser() {
  if (defaultUserCreationPromise) {
    return defaultUserCreationPromise;
  }

  defaultUserCreationPromise = (async () => {
    const existing =
      (await prisma.users.findUnique({ where: { phone: '9876543212' } })) ||
      (await prisma.users.findFirst());
    if (existing) {
      return existing;
    }

    try {
      return await prisma.users.create({
        data: { name: 'Suresh Babu', phone: '9876543212', external_id: 'user_suresh' },
      });
    } catch (err) {
      if (err && err.code === 'P2002') {
        const recovered =
          (await prisma.users.findUnique({ where: { phone: '9876543212' } })) ||
          (await prisma.users.findFirst());
        if (recovered) {
          return recovered;
        }
      }
      throw err;
    }
  })().finally(() => {
    defaultUserCreationPromise = null;
  });

  return defaultUserCreationPromise;
}

async function resolveActor(req) {
  const rawActor = String(req.headers['x-user-id'] || req.body?.actorId || req.query?.actorId || 'user_suresh').trim();

  let user = null;
  if (/^\d+$/.test(rawActor)) {
    user = await prisma.users.findUnique({ where: { user_id: Number(rawActor) } });
  }
  if (!user && /^user_\d+$/.test(rawActor)) {
    const idNum = Number(rawActor.replace('user_', ''));
    user = await prisma.users.findUnique({ where: { user_id: idNum } });
  }
  if (!user) {
    user = await prisma.users.findFirst({
      where: {
        OR: [
          { external_id: rawActor },
          { name: { contains: rawActor.replace(/^user_/, ''), mode: 'insensitive' } },
        ],
      },
    });
  }
  if (!user) {
    user = await prisma.users.findFirst();
  }
  if (!user) {
    user = await ensureDefaultActorUser();
  }

  return {
    userId: user.user_id,
    externalId: user.external_id || `user_${user.user_id}`,
    user,
  };
}

function formatUser(u) {
  const extId = u.external_id || `user_${u.user_id}`;
  const addrs = Array.isArray(u.user_address) ? u.user_address : [];
  const defaultAddr = addrs.find((a) => a.is_default) || addrs[0];
  return {
    id: extId,
    user_id: u.user_id,
    name: u.name,
    phone: u.phone,
    preferredLanguage: userLanguageMap.get(extId) || 'en',
    village: defaultAddr?.village || 'Unassigned',
    mandal: defaultAddr?.mandal || defaultAddr?.village || '',
    district: defaultAddr?.district || '',
    state: defaultAddr?.state || 'Andhra Pradesh',
    savedAddresses: addrs.map((a) => ({
      id: `addr_${a.address_id}`,
      label: a.address_type || a.village || 'Home',
      village: a.village,
      mandal: a.mandal,
      district: a.district,
      state: a.state,
      isDefault: Boolean(a.is_default),
    })),
  };
}

function formatProduct(p) {
  const prodKey = p.external_id || `prod_${p.product_id}`;
  const meta = productMetaMap.get(prodKey) || productMetaMap.get(`prod_${p.product_id}`) || {};
  const sellerAddr = Array.isArray(p.users?.user_address)
    ? p.users.user_address.find((a) => a.is_default) || p.users.user_address[0]
    : null;
  const qty = Number(p.available_quantity ?? 0);
  const status = p.status || 'ACTIVE';
  const sellerName = p.users?.name || 'Local Seller';

  return {
    id: `prod_${p.product_id}`,
    product_id: p.product_id,
    sellerId: p.users?.external_id || `user_${p.seller_id}`,
    sellerName,
    sellerPhone: p.users?.phone || '',
    businessName: meta.businessName || `${sellerName} Enterprise`,
    title: p.product_name,
    titleTelugu: meta.titleTelugu || p.product_name,
    description: p.description || '',
    category: meta.category || 'General',
    price: Number(p.price),
    quantity: qty,
    unit: meta.unit || 'unit',
    imageKey: 'marketplace',
    imageUrl: p.image_url || '',
    village: p.village,
    mandal: meta.mandal || sellerAddr?.mandal || p.village,
    district: meta.district || sellerAddr?.district || 'Guntur',
    state: meta.state || sellerAddr?.state || 'Andhra Pradesh',
    status,
    isAvailable: status === 'ACTIVE' && qty > 0,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

function formatOrder(r) {
  const prod = r.products;
  const prodMeta = prod ? productMetaMap.get(prod.external_id || `prod_${prod.product_id}`) || {} : {};
  const pickupAddr = r.user_address_delivery_requests_pickup_address_idTouser_address;
  const deliveryAddr = r.user_address_delivery_requests_delivery_address_idTouser_address;
  const activeAssignment = Array.isArray(r.delivery_assignments)
    ? r.delivery_assignments.find((a) => a.is_active) || r.delivery_assignments[0]
    : null;

  const pickupVillage = pickupAddr?.village || prod?.village || 'Unassigned';
  const pickupDistrict = pickupAddr?.district || prodMeta.district || '';
  const deliveryVillage = deliveryAddr?.village || 'Unassigned';
  const deliveryDistrict = deliveryAddr?.district || '';

  return {
    id: `ord_${r.request_id}`,
    request_id: r.request_id,
    buyerId: r.users?.external_id || `user_${r.buyer_id}`,
    buyerName: r.users?.name || 'Buyer',
    buyerPhone: r.users?.phone || '',
    sellerId: prod?.users?.external_id || (prod ? `user_${prod.seller_id}` : ''),
    sellerName: prod?.users?.name || 'Seller',
    productId: `prod_${r.product_id}`,
    productTitle: prod?.product_name || 'Product',
    productTitleTelugu: prodMeta.titleTelugu || prod?.product_name || 'Product',
    quantity: r.quantity,
    unit: prodMeta.unit || 'unit',
    unitPrice: Number(r.unit_price_at_request),
    totalPrice: Number(r.unit_price_at_request) * r.quantity,
    pickupLocation: [pickupVillage, pickupDistrict].filter(Boolean).join(', '),
    dropLocation: [deliveryVillage, deliveryDistrict].filter(Boolean).join(', '),
    notes: orderNotesMap.get(r.request_id) || '',
    status: r.status,
    needsDriver: true,
    driverId: activeAssignment
      ? activeAssignment.users?.external_id || `user_${activeAssignment.driver_id}`
      : null,
    driverName: activeAssignment?.users?.name || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function matchesCorridor(pickup, drop, origin, destination) {
  const p = String(pickup || '').toLowerCase();
  const d = String(drop || '').toLowerCase();
  const o = String(origin || '').trim().toLowerCase();
  const dest = String(destination || '').trim().toLowerCase();
  const originMatch = !o || p.includes(o);
  const destMatch = !dest || d.includes(dest);
  if (originMatch && destMatch) return 'EXACT_CORRIDOR';
  if (originMatch || destMatch) return 'PARTIAL_CORRIDOR';
  return null;
}

// ============================================================================
// HEALTH CHECK (Real DB verification + Honest Mock Mode Reporting)
// ============================================================================
router.get('/health', async (req, res) => {
  const dbStatus = await prisma.verifyDatabaseConnection();
  const statusCode =
    env.NODE_ENV === 'production' && !dbStatus.connected ? 503 : 200;

  res.status(statusCode).json({
    status: dbStatus.connected ? 'ok' : prisma.isMockMode ? 'degraded' : 'error',
    message: dbStatus.connected
      ? 'GramaLink API is running (PostgreSQL connected)'
      : prisma.isMockMode
        ? (prisma.isDatabaseConfigured
            ? 'GramaLink API is running in development in-memory mock mode (PostgreSQL unreachable)'
            : 'GramaLink API is running in development in-memory mock mode (DATABASE_URL not configured)')
        : 'GramaLink API database connection unavailable',
    database: dbStatus,
    geminiConfigured: Boolean(env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
  });
});

// ============================================================================
// 1. USERS & FLEXIBLE PARTICIPATION PROFILES (Prisma)
// ============================================================================
router.get('/users/profiles', requireDatabaseAvailable, async (req, res) => {
  try {
    const users = await prisma.users.findMany({
      include: { user_address: true, user_roles: { include: { roles: true } } },
    });
    res.json({ success: true, users: users.map(formatUser) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/users/current', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const u = await prisma.users.findUnique({
      where: { user_id: userId },
      include: { user_address: true, user_roles: { include: { roles: true } } },
    });
    if (!u) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user: formatUser(u) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(7).max(15),
    preferredLanguage: z.enum(['en', 'te']).default('en'),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100),
  }),
};

router.put('/users/current', requireDatabaseAvailable, validate(updateProfileSchema), async (req, res) => {
  try {
    const { userId, externalId } = await resolveActor(req);
    const { name, phone, preferredLanguage, village, mandal, district, state } = req.body;

    userLanguageMap.set(externalId, preferredLanguage);

    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.users.update({
        where: { user_id: userId },
        data: { name, phone },
      });

      const existingAddr = await tx.user_address.findFirst({
        where: { user_id: userId, is_default: true },
      }) || await tx.user_address.findFirst({ where: { user_id: userId } });

      if (existingAddr) {
        await tx.user_address.update({
          where: { address_id: existingAddr.address_id },
          data: {
            village,
            mandal: mandal || village,
            district: district || village,
            state,
            is_default: true,
          },
        });
      } else {
        await tx.user_address.create({
          data: {
            user_id: userId,
            village,
            mandal: mandal || village,
            district: district || village,
            state,
            pincode: '522001',
            address_type: 'Home',
            is_default: true,
          },
        });
      }

      return tx.users.findUnique({
        where: { user_id: userId },
        include: { user_address: true, user_roles: { include: { roles: true } } },
      });
    });

    res.json({ success: true, user: formatUser(updatedUser) });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Phone number already in use by another user.' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

const addAddressSchema = {
  body: z.object({
    label: z.string().trim().min(1).max(20).optional(),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100),
    pincode: z.string().trim().max(10).optional().default('522001'),
    isDefault: z.boolean().optional().default(false),
  }),
};

router.post('/users/addresses', requireDatabaseAvailable, validate(addAddressSchema), async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const { village, mandal, district, state, pincode, isDefault, label } = req.body;

    const addrs = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.user_address.updateMany({ where: { user_id: userId }, data: { is_default: false } });
      }
      await tx.user_address.create({
        data: {
          user_id: userId,
          village,
          mandal: mandal || village,
          district: district || village,
          state,
          pincode: pincode || '522001',
          is_default: Boolean(isDefault),
          address_type: (label || 'Home').slice(0, 20),
        },
      });
      return tx.user_address.findMany({ where: { user_id: userId } });
    });

    res.status(201).json({
      success: true,
      addresses: addrs.map((a) => ({
        id: `addr_${a.address_id}`,
        label: a.address_type || a.village || 'Home',
        village: a.village,
        mandal: a.mandal,
        district: a.district,
        state: a.state,
        isDefault: Boolean(a.is_default),
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 2. MARKETPLACE — PRODUCTS & BUYER-SELLER PURCHASE REQUESTS (Prisma)
// ============================================================================
async function queryProducts({ q, category, village, sellerId, includePaused = false }) {
  const where = includePaused ? {} : { status: 'ACTIVE' };
  if (village) where.village = { equals: String(village), mode: 'insensitive' };

  if (sellerId) {
    const rawSeller = String(sellerId).trim();
    if (/^\d+$/.test(rawSeller)) {
      where.seller_id = Number(rawSeller);
    } else if (/^user_\d+$/.test(rawSeller)) {
      where.seller_id = Number(rawSeller.replace('user_', ''));
    } else {
      const sellerUser = await prisma.users.findFirst({ where: { external_id: rawSeller } });
      where.seller_id = sellerUser ? sellerUser.user_id : -1;
    }
  }

  if (q) {
    where.OR = [
      { product_name: { contains: String(q), mode: 'insensitive' } },
      { description: { contains: String(q), mode: 'insensitive' } },
    ];
  }

  const rows = await prisma.products.findMany({
    where,
    include: { users: { include: { user_address: true } } },
    orderBy: { created_at: 'desc' },
  });

  let formatted = rows.map(formatProduct);
  if (category && String(category).toLowerCase() !== 'all') {
    const catLower = String(category).toLowerCase();
    formatted = formatted.filter((p) => (p.category || '').toLowerCase() === catLower);
  }
  return formatted;
}

router.get('/marketplace/products', requireDatabaseAvailable, async (req, res) => {
  try {
    const includeAllStatuses = String(req.query.includeAll || '') === 'true';
    const formatted = await queryProducts({
      ...req.query,
      includePaused: includeAllStatuses,
    });
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/marketplace/products/search', requireDatabaseAvailable, async (req, res) => {
  try {
    const formatted = await queryProducts(req.query);
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/products', requireDatabaseAvailable, async (req, res) => {
  try {
    const formatted = await queryProducts(req.query);
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/products/search', requireDatabaseAvailable, async (req, res) => {
  try {
    const formatted = await queryProducts(req.query);
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const createProductSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(150),
    titleTelugu: z.string().trim().max(150).optional().default(''),
    description: z.string().trim().max(600).optional().default(''),
    businessName: z.string().trim().max(120).optional(),
    category: z.string().trim().min(2).max(60).optional().default('General'),
    price: z.coerce.number().positive().max(10000000),
    quantity: z.coerce.number().int().min(1).max(1000000),
    unit: z.string().trim().min(1).max(30).optional().default('unit'),
    imageUrl: z.string().max(1500000).optional().default(''),
    village: z.string().trim().min(1).max(100),
    mandal: z.string().trim().max(100).optional().default(''),
    district: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().min(1).max(100).optional().default('Andhra Pradesh'),
  }),
};

router.post('/marketplace/products', requireDatabaseAvailable, validate(createProductSchema), async (req, res) => {
  try {
    const { userId, user } = await resolveActor(req);
    const {
      title,
      titleTelugu,
      description,
      businessName,
      category,
      price,
      quantity,
      unit,
      village,
      mandal,
      district,
      state,
      imageUrl,
    } = req.body;

    const created = await prisma.products.create({
      data: {
        seller_id: userId,
        product_name: title,
        description,
        price,
        available_quantity: quantity,
        image_url: imageUrl || '',
        village,
        status: 'ACTIVE',
      },
      include: { users: { include: { user_address: true } } },
    });

    const prodKey = `prod_${created.product_id}`;
    productMetaMap.set(prodKey, {
      category: category || 'General',
      unit: unit || 'unit',
      titleTelugu: titleTelugu || title,
      businessName: businessName || `${user.name} Enterprise`,
      mandal: mandal || village,
      district: district || 'Guntur',
      state: state || 'Andhra Pradesh',
    });

    res.status(201).json({
      success: true,
      product: formatProduct(created),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateProductSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(600).optional(),
    price: z.coerce.number().positive().max(10000000).optional(),
    quantity: z.coerce.number().int().min(0).max(1000000).optional(),
    isAvailable: z.boolean().optional(),
  }),
};

router.put('/marketplace/products/:id', requireDatabaseAvailable, validate(updateProductSchema), async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const rawId = String(req.params.id || '').replace(/^prod_/, '');
    if (!/^\d+$/.test(rawId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID format' });
    }
    const prodId = Number(rawId);

    const prod = await prisma.products.findUnique({ where: { product_id: prodId } });
    if (!prod) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    if (prod.seller_id !== userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized to update this product' });
    }

    const { title, description, price, quantity, isAvailable } = req.body;
    const nextQty = quantity !== undefined ? quantity : prod.available_quantity;
    const nextStatus =
      isAvailable !== undefined
        ? isAvailable
          ? 'ACTIVE'
          : 'PAUSED'
        : nextQty <= 0
          ? 'PAUSED'
          : prod.status;

    const updated = await prisma.products.update({
      where: { product_id: prodId },
      data: {
        ...(title ? { product_name: title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(price !== undefined ? { price } : {}),
        ...(quantity !== undefined ? { available_quantity: quantity } : {}),
        status: nextStatus,
      },
      include: { users: { include: { user_address: true } } },
    });

    res.json({ success: true, product: formatProduct(updated) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/marketplace/orders', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId, externalId } = await resolveActor(req);
    const role = String(req.query.role || 'all').toLowerCase();

    const requests = await prisma.delivery_requests.findMany({
      include: {
        users: true,
        products: { include: { users: true } },
        user_address_delivery_requests_delivery_address_idTouser_address: true,
        user_address_delivery_requests_pickup_address_idTouser_address: true,
        delivery_assignments: {
          where: { is_active: true },
          include: { users: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const formatted = requests.map(formatOrder);
    const filtered = formatted.filter((o) => {
      if (role === 'buyer') return o.buyerId === externalId;
      if (role === 'seller') return o.sellerId === externalId;
      if (role === 'driver') return o.driverId === externalId;
      return o.buyerId === externalId || o.sellerId === externalId || o.driverId === externalId || userId > 0;
    });

    // When role is 'all', return orders involving the actor (or all if requested via ?scope=all)
    const finalOrders =
      role === 'all' && String(req.query.scope || '') !== 'all'
        ? filtered.filter(
            (o) =>
              o.buyerId === externalId ||
              o.sellerId === externalId ||
              o.driverId === externalId
          )
        : filtered;

    res.json({ success: true, count: finalOrders.length, orders: finalOrders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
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

router.post('/marketplace/orders', requireDatabaseAvailable, validate(createOrderSchema), async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const { productId, quantity, dropLocation, notes } = req.body;
    const rawProdId = String(productId).replace(/^prod_/, '');
    if (!/^\d+$/.test(rawProdId)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID format' });
    }
    const prodId = Number(rawProdId);

    const prod = await prisma.products.findUnique({
      where: { product_id: prodId },
      include: { users: true },
    });
    if (!prod) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    if (prod.status !== 'ACTIVE' || prod.available_quantity <= 0) {
      return res.status(400).json({ success: false, message: 'Product is currently unavailable' });
    }
    if (prod.seller_id === userId) {
      return res.status(400).json({ success: false, message: 'Sellers cannot purchase their own products' });
    }
    if (prod.available_quantity < quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock available (${prod.available_quantity} left)`,
      });
    }

    const order = await prisma.$transaction(async (tx) => {
      let pickupAddr = await tx.user_address.findFirst({ where: { user_id: prod.seller_id } });
      if (!pickupAddr) {
        pickupAddr = await tx.user_address.create({
          data: {
            user_id: prod.seller_id,
            village: prod.village || 'Unassigned',
            mandal: prod.village || 'Unassigned',
            district: 'Guntur',
            state: 'Andhra Pradesh',
            pincode: '522001',
            address_type: 'Shop',
            is_default: true,
          },
        });
      }

      const dropVillage = dropLocation.split(',')[0].trim() || dropLocation;
      const deliveryAddr = await tx.user_address.create({
        data: {
          user_id: userId,
          village: dropVillage.slice(0, 100),
          mandal: dropVillage.slice(0, 100),
          district: (dropLocation.split(',')[1] || 'Guntur').trim().slice(0, 100),
          state: 'Andhra Pradesh',
          pincode: '522001',
          address_type: 'Drop',
          is_default: false,
        },
      });

      return tx.delivery_requests.create({
        data: {
          buyer_id: userId,
          product_id: prodId,
          pickup_address_id: pickupAddr.address_id,
          delivery_address_id: deliveryAddr.address_id,
          quantity,
          unit_price_at_request: prod.price,
          status: 'PENDING',
        },
        include: {
          users: true,
          products: { include: { users: true } },
          user_address_delivery_requests_delivery_address_idTouser_address: true,
          user_address_delivery_requests_pickup_address_idTouser_address: true,
          delivery_assignments: true,
        },
      });
    });

    if (notes) {
      orderNotesMap.set(order.request_id, notes);
    }

    res.status(201).json({ success: true, order: formatOrder(order) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateOrderStatusSchema = {
  body: z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP', 'IN_TRANSIT', 'DELIVERED']),
  }),
};

router.put('/marketplace/orders/:id/status', requireDatabaseAvailable, validate(updateOrderStatusSchema), async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const rawOrderId = String(req.params.id || '').replace(/^ord_/, '');
    if (!/^\d+$/.test(rawOrderId)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format' });
    }
    const orderId = Number(rawOrderId);
    const { status: nextStatus } = req.body;

    const reqRecord = await prisma.delivery_requests.findUnique({
      where: { request_id: orderId },
      include: {
        products: true,
        delivery_assignments: { where: { is_active: true } },
      },
    });
    if (!reqRecord) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const allowed = MARKETPLACE_TRANSITIONS[reqRecord.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition from ${reqRecord.status} to ${nextStatus}`,
      });
    }

    const activeDriverId = reqRecord.delivery_assignments?.[0]?.driver_id || null;
    const isSellerAction =
      (['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP'].includes(nextStatus) && reqRecord.status === 'PENDING') ||
      (nextStatus === 'READY_FOR_PICKUP' && reqRecord.status === 'ACCEPTED' && !activeDriverId);

    if (isSellerAction) {
      if (reqRecord.products.seller_id !== userId) {
        return res.status(403).json({
          success: false,
          message: 'Only the listing seller can accept, reject, or mark ready',
        });
      }
    } else if (nextStatus === 'IN_TRANSIT' || nextStatus === 'DELIVERED') {
      if (activeDriverId !== userId && reqRecord.products.seller_id !== userId) {
        return res.status(403).json({
          success: false,
          message: 'Only the assigned driver or seller can update delivery progress',
        });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (
        (nextStatus === 'ACCEPTED' || nextStatus === 'READY_FOR_PICKUP') &&
        reqRecord.status === 'PENDING'
      ) {
        const freshProd = await tx.products.findUnique({ where: { product_id: reqRecord.product_id } });
        if (!freshProd || freshProd.available_quantity < reqRecord.quantity) {
          const stockErr = new Error('Insufficient product stock available');
          stockErr.statusCode = 400;
          throw stockErr;
        }
        const remaining = freshProd.available_quantity - reqRecord.quantity;
        await tx.products.update({
          where: { product_id: reqRecord.product_id },
          data: {
            available_quantity: remaining,
            status: remaining <= 0 ? 'PAUSED' : freshProd.status,
          },
        });
      }

      if (activeDriverId) {
        await tx.delivery_assignments.updateMany({
          where: {
            service_type: 'MARKETPLACE',
            reference_id: orderId,
            is_active: true,
          },
          data: {
            status: nextStatus,
          },
        });
      }

      return tx.delivery_requests.update({
        where: { request_id: orderId },
        data: { status: nextStatus },
        include: {
          users: true,
          products: { include: { users: true } },
          user_address_delivery_requests_delivery_address_idTouser_address: true,
          user_address_delivery_requests_pickup_address_idTouser_address: true,
          delivery_assignments: { where: { is_active: true }, include: { users: true } },
        },
      });
    });

    res.json({ success: true, order: formatOrder(updated) });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 3. SHOPPING ASSISTANCE & GEMINI VISION OCR
// Note: `schema.prisma` does not yet include shopping_requests / parcel_requests
// tables, so Shopping Assistance & Independent Parcel Transport continue using
// `defaultStore` until schema migrations for those tables are approved.
// ============================================================================
const ALLOWED_OCR_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_OCR_IMAGE_BYTES = 5 * 1024 * 1024;
const GEMINI_TIMEOUT_MS = 25000;

router.post('/shopping/ocr', async (req, res) => {
  try {
    const { image, mimeType } = req.body || {};
    if (!image || typeof image !== 'string') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_IMAGE',
        message: 'No image provided for OCR.',
      });
    }

    const dataUriMatch = image.match(/^data:([^;]+);base64,(.+)$/i);
    const rawMime = (dataUriMatch ? dataUriMatch[1] : mimeType || 'image/jpeg')
      .toLowerCase()
      .replace('image/jpg', 'image/jpeg');

    if (!ALLOWED_OCR_MIMES.has(rawMime)) {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_MIME',
        message: 'Unsupported image type. Allowed formats: JPEG, PNG, WEBP, GIF.',
      });
    }

    const base64Data = (dataUriMatch ? dataUriMatch[2] : image).replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(base64Data) || base64Data.length < 16) {
      return res.status(400).json({
        success: false,
        code: 'MALFORMED_IMAGE',
        message: 'Invalid base64 image payload.',
      });
    }

    const decodedBytes = Buffer.byteLength(base64Data, 'base64');
    if (decodedBytes > MAX_OCR_IMAGE_BYTES) {
      return res.status(400).json({
        success: false,
        code: 'IMAGE_TOO_LARGE',
        message: 'Image exceeds the maximum allowed 5MB size.',
      });
    }

    const customClient = req.app.get('geminiAiClient');
    if (!customClient && !env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        code: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini Vision API key is not configured on the server.',
      });
    }

    const { Type } = require('@google/genai');
    const ai = getGeminiClient({ apiKey: env.GEMINI_API_KEY, customClient });

    const response = await withGeminiTimeout(
      callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: env.GEMINI_MODEL || 'gemini-2.5-flash',
          contents: [
            {
              inlineData: {
                data: base64Data,
                mimeType: rawMime,
              },
            },
            {
              text:
                'Extract readable shopping list items from this handwritten or printed photo (English, Telugu, or mixed). ' +
                'Preserve the original item text when translation or normalization is uncertain. ' +
                'If the handwriting is illegible or no shopping items are visible, return an empty array []. Never invent items.',
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: 'Product name' },
                  quantity: { type: Type.NUMBER, description: 'Numeric quantity, default 1' },
                  unit: { type: Type.STRING, description: 'Unit such as kg, grams, litres, packets, pieces' },
                  note: { type: Type.STRING, description: 'Additional readable notes if present' },
                },
                required: ['name', 'quantity', 'unit'],
              },
            },
          },
        })
      ),
      GEMINI_TIMEOUT_MS,
      'Gemini Vision OCR request timed out.'
    );
    const rawText = String(response?.text || '[]')
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        success: false,
        code: 'OCR_PARSE_ERROR',
        message: 'Gemini Vision returned non-JSON output for this image. Please retry or edit items manually.',
      });
    }

    if (!Array.isArray(parsed)) {
      return res.status(502).json({
        success: false,
        code: 'OCR_INVALID_FORMAT',
        message: 'Unexpected OCR response shape from Gemini Vision.',
      });
    }

    const items = parsed
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it) => ({
        name: it.name.trim(),
        quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
        unit: typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim() : 'unit',
        note: typeof it.note === 'string' ? it.note.trim() : '',
      }));

    res.json({
      success: true,
      provider: 'gemini',
      unclear: items.length === 0,
      items,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'GEMINI_OCR_FAILED');
    res.status(classified.status).json({
      success: false,
      code: classified.code,
      message: classified.message,
    });
  }
});

router.get('/shopping/requests', requireDatabaseAvailable, async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const scope = String(req.query.scope || 'mine');
    let list = defaultStore.shoppingRequests;
    if (scope === 'mine') {
      list = list.filter((r) => r.customerId === externalId || r.driverId === externalId);
    } else if (scope === 'available') {
      list = list.filter((r) => r.status === 'PENDING' && !r.driverId);
    }
    res.json({ success: true, count: list.length, requests: list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const createShoppingSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(160),
    shoppingLocation: z.string().trim().min(2).max(200),
    deliveryLocation: z.string().trim().min(2).max(200),
    budgetCeiling: z.coerce.number().min(0).max(10000000).optional().default(0),
    instructions: z.string().trim().max(400).optional().default(''),
    allowSubstitutions: z.boolean().optional().default(true),
    sourceType: z.string().trim().max(40).optional().default('manual'),
    items: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(160),
          quantity: z.coerce.number().positive().max(100000),
          unit: z.string().trim().min(1).max(40).default('unit'),
          note: z.string().trim().max(200).optional().default(''),
        })
      )
      .min(1),
  }),
};

router.post('/shopping/requests', requireDatabaseAvailable, validate(createShoppingSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.createShoppingRequest(externalId, req.body);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.status(201).json({ success: true, request: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateShoppingItemsSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          status: z.enum(['PENDING', 'FOUND', 'UNAVAILABLE', 'SUBSTITUTE_PROPOSED']).optional(),
          actualPrice: z.coerce.number().min(0).optional(),
          note: z.string().max(250).optional(),
        })
      )
      .min(1),
  }),
};

router.put('/shopping/requests/:id/items', requireDatabaseAvailable, validate(updateShoppingItemsSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.updateShoppingItems(req.params.id, externalId, req.body.items);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.json({ success: true, request: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const shoppingApprovalSchema = {
  body: z.object({
    decision: z.enum(['APPROVED', 'DECLINED']),
  }),
};

router.put('/shopping/requests/:id/approval', requireDatabaseAvailable, validate(shoppingApprovalSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.approveShoppingVariance(req.params.id, externalId, req.body.decision);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.json({ success: true, request: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateShoppingStatusSchema = {
  body: z.object({
    status: z.enum(['SHOPPING', 'PURCHASED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  }),
};

router.put('/shopping/requests/:id/status', requireDatabaseAvailable, validate(updateShoppingStatusSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.updateShoppingStatus(req.params.id, externalId, req.body.status);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.json({ success: true, request: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 4. INDEPENDENT PARCEL TRANSPORTATION
// ============================================================================
router.get('/transport/parcels', requireDatabaseAvailable, async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const scope = String(req.query.scope || 'mine');
    let list = defaultStore.parcelRequests;
    if (scope === 'mine') {
      list = list.filter((p) => p.senderId === externalId || p.driverId === externalId);
    } else if (scope === 'available') {
      list = list.filter((p) => p.status === 'PENDING' && !p.driverId);
    }
    res.json({ success: true, count: list.length, parcels: list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const createParcelSchema = {
  body: z.object({
    parcelName: z.string().trim().min(2).max(160),
    description: z.string().trim().max(400).optional().default(''),
    size: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'BULK']).default('MEDIUM'),
    weightKg: z.coerce.number().positive().max(10000),
    handlingNotes: z.string().trim().max(300).optional().default(''),
    pickupLocation: z.string().trim().min(2).max(200),
    destinationLocation: z.string().trim().min(2).max(200),
    receiverName: z.string().trim().min(2).max(120),
    receiverPhone: z.string().trim().min(7).max(20),
  }),
};

router.post('/transport/parcels', requireDatabaseAvailable, validate(createParcelSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.createParcelRequest(externalId, req.body);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.status(201).json({ success: true, parcel: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateParcelStatusSchema = {
  body: z.object({
    status: z.enum(['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  }),
};

router.put('/transport/parcels/:id/status', requireDatabaseAvailable, validate(updateParcelStatusSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const result = defaultStore.updateParcelStatus(req.params.id, externalId, req.body.status);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    res.json({ success: true, parcel: result.data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 5. DRIVER ROUTE NETWORK & ATOMIC ASSIGNMENT CLAIMS
// ============================================================================
router.get('/driver/routes', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const showAll = String(req.query.all || '') === 'true';
    const routes = await prisma.driver_routes.findMany({
      where: showAll ? {} : { driver_id: userId },
      include: { users: true },
      orderBy: { selected_at: 'desc' },
    });
    res.json({
      success: true,
      count: routes.length,
      routes: routes.map((r) => ({
        id: `rte_${r.route_id}`,
        driverId: r.users?.external_id || `user_${r.driver_id}`,
        driverName: r.users?.name || 'Driver',
        originLocation: r.source_location,
        destinationLocation: r.destination_location,
        createdAt: r.selected_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/driver/routes/history', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const routes = await prisma.driver_routes.findMany({
      where: { driver_id: userId },
      include: { users: true },
      orderBy: { selected_at: 'desc' },
      take: 10,
    });
    res.json({
      success: true,
      count: routes.length,
      routes: routes.map((r) => ({
        id: `rte_${r.route_id}`,
        originLocation: r.source_location,
        destinationLocation: r.destination_location,
        createdAt: r.selected_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const saveRouteSchema = {
  body: z.object({
    originLocation: z.string().trim().min(1).max(150),
    destinationLocation: z.string().trim().min(1).max(150),
    vehicleType: z.string().trim().max(60).optional().default('Cargo Auto'),
    notes: z.string().trim().max(250).optional().default(''),
  }),
};

router.post('/driver/routes', requireDatabaseAvailable, validate(saveRouteSchema), async (req, res) => {
  try {
    const { userId } = await resolveActor(req);
    const { originLocation, destinationLocation } = req.body;
    const route = await prisma.driver_routes.create({
      data: {
        driver_id: userId,
        source_location: originLocation,
        destination_location: destinationLocation,
      },
      include: { users: true },
    });
    res.status(201).json({
      success: true,
      route: {
        id: `rte_${route.route_id}`,
        originLocation: route.source_location,
        destinationLocation: route.destination_location,
        driverName: route.users?.name || 'Driver',
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/driver/discover', requireDatabaseAvailable, async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const origin = String(req.query.origin || '').trim();
    const destination = String(req.query.destination || '').trim();
    const serviceType = String(req.query.serviceType || 'ALL').toUpperCase();
    const includeAll = String(req.query.includeAll || '') === 'true';

    const results = [];

    // 1. Open Marketplace orders from Prisma (READY_FOR_PICKUP and no active assignment)
    if (serviceType === 'ALL' || serviceType === 'MARKETPLACE') {
      const readyOrders = await prisma.delivery_requests.findMany({
        where: { status: 'READY_FOR_PICKUP' },
        include: {
          users: true,
          products: { include: { users: true } },
          user_address_delivery_requests_delivery_address_idTouser_address: true,
          user_address_delivery_requests_pickup_address_idTouser_address: true,
          delivery_assignments: { where: { is_active: true } },
        },
        orderBy: { created_at: 'desc' },
      });

      for (const r of readyOrders) {
        if (r.delivery_assignments && r.delivery_assignments.length > 0) continue;
        const ord = formatOrder(r);
        if (marketplaceSkips.has(`${externalId}:MARKETPLACE:${ord.id}`)) continue;
        const compatibility = matchesCorridor(ord.pickupLocation, ord.dropLocation, origin, destination);
        if (!includeAll && (origin || destination) && compatibility !== 'EXACT_CORRIDOR') continue;

        results.push({
          id: ord.id,
          serviceType: 'MARKETPLACE',
          title: ord.productTitle,
          subtitle: `Seller: ${ord.sellerName} · Buyer: ${ord.buyerName}`,
          pickupLocation: ord.pickupLocation,
          destinationLocation: ord.dropLocation,
          status: ord.status,
          compatibility: compatibility || 'OUTSIDE_CORRIDOR',
          createdAt: ord.createdAt,
          meta: `${ord.quantity} ${ord.unit} · ₹${ord.totalPrice}`,
          raw: ord,
        });
      }
    }

    // 2. Open Shopping & Parcel requests from defaultStore
    if (serviceType === 'ALL' || serviceType === 'SHOPPING' || serviceType === 'PARCEL') {
      const storeMatches = defaultStore.discoverDriverRequests({
        driverId: externalId,
        origin,
        destination,
        serviceType: serviceType === 'ALL' ? 'ALL' : serviceType,
        includeAll,
      });
      for (const item of storeMatches) {
        if (item.serviceType !== 'MARKETPLACE') {
          results.push(item);
        }
      }
    }

    results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, count: results.length, requests: results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/driver/assignments', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId, externalId } = await resolveActor(req);

    const prismaAssignments = await prisma.delivery_assignments.findMany({
      where: { driver_id: userId, is_active: true },
      include: {
        users: true,
        delivery_requests: {
          include: {
            users: true,
            products: { include: { users: true } },
            user_address_delivery_requests_delivery_address_idTouser_address: true,
            user_address_delivery_requests_pickup_address_idTouser_address: true,
          },
        },
      },
      orderBy: { updated_at: 'desc' },
    });

    const formattedMarketplace = prismaAssignments
      .filter((a) => a.service_type === 'MARKETPLACE')
      .map((a) => {
        const ord = a.delivery_requests ? formatOrder(a.delivery_requests) : null;
        return {
          assignmentId: a.assignment_id,
          serviceType: 'MARKETPLACE',
          id: ord ? ord.id : `ord_${a.reference_id}`,
          title: ord ? ord.productTitle : `Order #${a.reference_id}`,
          pickupLocation: ord?.pickupLocation || 'Seller Village',
          destinationLocation: ord?.dropLocation || 'Buyer Village',
          status: ord?.status || a.status,
          updatedAt: a.updated_at,
          raw: ord,
        };
      });

    const storeAssignments = defaultStore
      .listDriverAssignments(externalId)
      .filter((item) => item.serviceType !== 'MARKETPLACE');

    const combined = [...formattedMarketplace, ...storeAssignments].sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    );

    res.json({ success: true, count: combined.length, assignments: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const driverDecisionSchema = {
  body: z.object({
    serviceType: z.enum(['MARKETPLACE', 'SHOPPING', 'PARCEL']),
    referenceId: z.string().trim().min(1),
  }),
};

router.post('/driver/assignments/accept', requireDatabaseAvailable, validate(driverDecisionSchema), async (req, res) => {
  try {
    const { userId, externalId } = await resolveActor(req);
    const { serviceType, referenceId } = req.body;

    if (serviceType === 'MARKETPLACE') {
      const rawRef = String(referenceId).replace(/^ord_/, '');
      if (!/^\d+$/.test(rawRef)) {
        return res.status(400).json({ success: false, message: 'Invalid marketplace reference ID' });
      }
      const refIdNum = Number(rawRef);

      const claimResult = await prisma.$transaction(async (tx) => {
        const ord = await tx.delivery_requests.findUnique({ where: { request_id: refIdNum } });
        if (!ord) {
          const notFoundErr = new Error('Marketplace order not found');
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }
        if (ord.status !== 'READY_FOR_PICKUP') {
          const conflictErr = new Error('Order is no longer available for driver acceptance');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        const existing = await tx.delivery_assignments.findFirst({
          where: { service_type: 'MARKETPLACE', reference_id: refIdNum, is_active: true },
        });
        if (existing) {
          const conflictErr = new Error('Request already accepted by another driver');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        const assignment = await tx.delivery_assignments.create({
          data: {
            service_type: 'MARKETPLACE',
            reference_id: refIdNum,
            request_id: refIdNum,
            driver_id: userId,
            status: 'ACCEPTED',
            is_active: true,
            accepted_at: new Date(),
          },
        });

        const updatedOrder = await tx.delivery_requests.update({
          where: { request_id: refIdNum },
          data: { status: 'ACCEPTED' },
          include: {
            users: true,
            products: { include: { users: true } },
            user_address_delivery_requests_delivery_address_idTouser_address: true,
            user_address_delivery_requests_pickup_address_idTouser_address: true,
            delivery_assignments: { where: { is_active: true }, include: { users: true } },
          },
        });

        return { assignment, record: formatOrder(updatedOrder) };
      });

      return res.status(200).json({ success: true, ...claimResult });
    }

    // SHOPPING or PARCEL via transactional store
    const result = defaultStore.acceptDriverRequest(externalId, serviceType, referenceId);
    if (result.error) {
      return res.status(result.status || 400).json({ success: false, message: result.error });
    }
    return res.status(200).json({ success: true, ...result.data });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Request already accepted by another driver' });
    }
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({ success: false, message: err.message });
  }
});

router.post('/driver/assignments/reject', requireDatabaseAvailable, validate(driverDecisionSchema), async (req, res) => {
  try {
    const { externalId } = await resolveActor(req);
    const { serviceType, referenceId } = req.body;
    if (serviceType === 'MARKETPLACE') {
      marketplaceSkips.add(`${externalId}:MARKETPLACE:${referenceId}`);
    } else {
      defaultStore.skipDriverRequest(externalId, serviceType, referenceId);
    }
    res.status(200).json({ success: true, message: 'Skipped successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 6. UNIFIED ACTIVITY SUMMARY
// ============================================================================
router.get('/activity', requireDatabaseAvailable, async (req, res) => {
  try {
    const { userId, externalId } = await resolveActor(req);

    const allOrders = await prisma.delivery_requests.findMany({
      include: {
        users: true,
        products: { include: { users: true } },
        user_address_delivery_requests_delivery_address_idTouser_address: true,
        user_address_delivery_requests_pickup_address_idTouser_address: true,
        delivery_assignments: { where: { is_active: true }, include: { users: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    const formattedOrders = allOrders.map(formatOrder);
    const buyerOrders = formattedOrders.filter((o) => o.buyerId === externalId);
    const sellerOrders = formattedOrders.filter((o) => o.sellerId === externalId);

    const prismaAssignments = await prisma.delivery_assignments.findMany({
      where: { driver_id: userId, is_active: true },
      include: {
        delivery_requests: {
          include: {
            users: true,
            products: { include: { users: true } },
            user_address_delivery_requests_delivery_address_idTouser_address: true,
            user_address_delivery_requests_pickup_address_idTouser_address: true,
          },
        },
      },
      orderBy: { updated_at: 'desc' },
    });

    const driverMarketplaceTrips = prismaAssignments
      .filter((a) => a.service_type === 'MARKETPLACE')
      .map((a) => {
        const ord = a.delivery_requests ? formatOrder(a.delivery_requests) : null;
        return {
          serviceType: 'MARKETPLACE',
          id: ord ? ord.id : `ord_${a.reference_id}`,
          title: ord ? ord.productTitle : `Order #${a.reference_id}`,
          pickupLocation: ord?.pickupLocation || 'Seller Village',
          destinationLocation: ord?.dropLocation || 'Buyer Village',
          status: ord?.status || a.status,
          updatedAt: a.updated_at,
        };
      });

    const shopping = defaultStore.shoppingRequests.filter(
      (r) => r.customerId === externalId || r.driverId === externalId
    );
    const parcels = defaultStore.parcelRequests.filter(
      (p) => p.senderId === externalId || p.driverId === externalId
    );
    const storeDriverTrips = defaultStore
      .listDriverAssignments(externalId)
      .filter((item) => item.serviceType !== 'MARKETPLACE');

    res.json({
      success: true,
      activity: {
        buyerOrders,
        sellerOrders,
        shopping,
        parcels,
        driverTrips: [...driverMarketplaceTrips, ...storeDriverTrips],
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 7. GLOBAL AI VOICE NLU INTERPRETER (SERVER-SIDE GEMINI /voice/intent & /voice/interpret)
// ============================================================================
async function handleVoiceInterpretation(req, res) {
  try {
    const parsed = interpretRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_VOICE_PAYLOAD',
        message: 'Invalid voice interpretation payload.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const customClient = req.app.get('geminiAiClient');
    if (!customClient && !env.GEMINI_API_KEY) {
      return res.status(503).json({
        success: false,
        code: 'GEMINI_NOT_CONFIGURED',
        message: 'Gemini voice AI is not configured on the server.',
        diagnostics: {
          status: 'unconfigured',
          geminiConfigured: false,
        },
      });
    }

    const plan = await withGeminiTimeout(
      interpretVoiceWithGemini({
        ...parsed.data,
        geminiClient: customClient,
        apiKey: env.GEMINI_API_KEY,
      }),
      GEMINI_TIMEOUT_MS,
      'Voice interpretation request timed out.'
    );

    // Return structured action JSON at top level for client consumers,
    // plus compatibility `{ success: true, plan }` and diagnostics
    return res.json({
      actions: plan.actions,
      reply: plan.reply,
      replyTe: plan.replyTe,
      needsClarification: plan.needsClarification,
      workflow: plan.workflow,
      success: true,
      provider: 'gemini',
      plan,
      diagnostics: {
        status: 'ok',
        provider: 'gemini',
        model: env.GEMINI_MODEL || 'gemini-4-hydrogen',
        actionCount: plan.actions.length,
        actionTypes: plan.actions.map((a) => a.type),
      },
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'GEMINI_VOICE_FAILED');
    return res.status(classified.status).json({
      success: false,
      code: classified.code,
      message: classified.message,
      diagnostics: {
        status: 'error',
        code: classified.code,
        message: classified.message,
      },
    });
  }
}

router.post('/voice/intent', handleVoiceInterpretation);
router.post('/voice/interpret', handleVoiceInterpretation);

router.resolveActor = resolveActor;

module.exports = router;
