const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const prisma = require('../config/prisma');

const router = express.Router();

async function resolveUserId(req) {
  const rawActor = String(req.headers['x-user-id'] || req.body?.actorId || req.query?.actorId || 'user_suresh');
  if (!isNaN(Number(rawActor))) {
    const user = await prisma.users.findUnique({ where: { user_id: Number(rawActor) } });
    if (user) return user.user_id;
  }
  const user = await prisma.users.findFirst({
    where: {
      OR: [
        { external_id: rawActor },
        { name: { contains: rawActor.replace('user_', ''), mode: 'insensitive' } }
      ]
    }
  });
  if (user) return user.user_id;

  const firstUser = await prisma.users.findFirst();
  if (firstUser) return firstUser.user_id;

  const defaultUser = await prisma.users.create({
    data: { name: 'Suresh Babu', phone: '9876543212', external_id: 'user_suresh' }
  });
  return defaultUser.user_id;
}

// Health Check
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'GramaLink API is running (PostgreSQL + Prisma)',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
  });
});

// ============================================================================
// 1. USERS & FLEXIBLE PARTICIPATION PROFILES
// ============================================================================
router.get('/users/profiles', async (req, res) => {
  try {
    const users = await prisma.users.findMany({
      include: { user_address: true, user_roles: { include: { roles: true } } }
    });
    const formatted = users.map(u => ({
      id: u.external_id || `user_${u.user_id}`,
      user_id: u.user_id,
      name: u.name,
      phone: u.phone,
      preferredLanguage: 'en',
      village: u.user_address[0]?.village || 'Tenali',
      mandal: u.user_address[0]?.mandal || 'Tenali',
      district: u.user_address[0]?.district || 'Guntur',
      state: u.user_address[0]?.state || 'Andhra Pradesh',
      savedAddresses: u.user_address.map(a => ({
        id: `addr_${a.address_id}`,
        label: a.address_type || 'Home',
        village: a.village,
        mandal: a.mandal,
        district: a.district,
        state: a.state,
        isDefault: a.is_default
      }))
    }));
    res.json({ success: true, users: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/users/current', async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const u = await prisma.users.findUnique({
      where: { user_id: userId },
      include: { user_address: true, user_roles: { include: { roles: true } } }
    });
    if (!u) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const formatted = {
      id: u.external_id || `user_${u.user_id}`,
      user_id: u.user_id,
      name: u.name,
      phone: u.phone,
      preferredLanguage: 'en',
      village: u.user_address[0]?.village || 'Tenali',
      mandal: u.user_address[0]?.mandal || 'Tenali',
      district: u.user_address[0]?.district || 'Guntur',
      state: u.user_address[0]?.state || 'Andhra Pradesh',
      savedAddresses: u.user_address.map(a => ({
        id: `addr_${a.address_id}`,
        label: a.address_type || 'Home',
        village: a.village,
        mandal: a.mandal,
        district: a.district,
        state: a.state,
        isDefault: a.is_default
      }))
    };
    res.json({ success: true, user: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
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

router.put('/users/current', validate(updateProfileSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { name, phone, village, mandal, district, state } = req.body;
    await prisma.users.update({
      where: { user_id: userId },
      data: { name, phone }
    });
    const existingAddr = await prisma.user_address.findFirst({ where: { user_id: userId } });
    if (existingAddr) {
      await prisma.user_address.update({
        where: { address_id: existingAddr.address_id },
        data: { village, mandal, district, state, is_default: true }
      });
    } else {
      await prisma.user_address.create({
        data: { user_id: userId, village, mandal, district, state, is_default: true }
      });
    }
    const full = await prisma.users.findUnique({
      where: { user_id: userId },
      include: { user_address: true }
    });
    res.json({
      success: true,
      user: {
        id: full.external_id || `user_${full.user_id}`,
        name: full.name,
        phone: full.phone,
        village: full.user_address[0]?.village || village,
        savedAddresses: full.user_address.map(a => ({ id: `addr_${a.address_id}`, village: a.village }))
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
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

router.post('/users/addresses', validate(addAddressSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { village, mandal, district, state, isDefault, label } = req.body;
    if (isDefault) {
      await prisma.user_address.updateMany({ where: { user_id: userId }, data: { is_default: false } });
    }
    await prisma.user_address.create({
      data: { user_id: userId, village, mandal, district, state, is_default: !!isDefault, address_type: label || 'Home' }
    });
    const addrs = await prisma.user_address.findMany({ where: { user_id: userId } });
    const formatted = addrs.map(a => ({
      id: `addr_${a.address_id}`,
      label: a.address_type || 'Home',
      village: a.village,
      mandal: a.mandal,
      district: a.district,
      state: a.state,
      isDefault: a.is_default
    }));
    res.status(201).json({ success: true, addresses: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 2. MARKETPLACE — PRODUCTS & BUYER-SELLER PURCHASE REQUESTS
// ============================================================================
router.get('/marketplace/products', async (req, res) => {
  try {
    const { q, category, village, sellerId } = req.query;
    const where = { status: 'ACTIVE' };
    if (category) where.category = category;
    if (village) where.village = { equals: village, mode: 'insensitive' };
    if (sellerId) {
      const sId = Number(sellerId);
      if (!isNaN(sId)) where.seller_id = sId;
    }
    if (q) {
      where.OR = [
        { product_name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } }
      ];
    }
    const products = await prisma.products.findMany({
      where,
      include: { users: true },
      orderBy: { created_at: 'desc' }
    });
    const formatted = products.map(p => ({
      id: `prod_${p.product_id}`,
      product_id: p.product_id,
      sellerId: p.users?.external_id || `user_${p.seller_id}`,
      sellerName: p.users?.name || 'Local Seller',
      sellerPhone: p.users?.phone || '',
      title: p.product_name,
      description: p.description || '',
      price: Number(p.price),
      quantity: p.available_quantity,
      unit: 'unit',
      village: p.village,
      status: p.status,
      createdAt: p.created_at,
    }));
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/marketplace/products/search', async (req, res) => {
  try {
    const { q, village, category } = req.query;
    const where = { status: 'ACTIVE' };
    if (category) where.category = category;
    if (village) where.village = { equals: village, mode: 'insensitive' };
    if (q) {
      where.OR = [
        { product_name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } }
      ];
    }
    const products = await prisma.products.findMany({ where, include: { users: true } });
    const formatted = products.map(p => ({
      id: `prod_${p.product_id}`,
      product_id: p.product_id,
      sellerId: p.users?.external_id || `user_${p.seller_id}`,
      sellerName: p.users?.name || 'Local Seller',
      title: p.product_name,
      price: Number(p.price),
      quantity: p.available_quantity,
      village: p.village,
    }));
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/products', async (req, res) => {
  try {
    const products = await prisma.products.findMany({ where: { status: 'ACTIVE' }, include: { users: true } });
    const formatted = products.map(p => ({
      id: `prod_${p.product_id}`,
      title: p.product_name,
      price: Number(p.price),
      quantity: p.available_quantity,
      village: p.village,
    }));
    res.json({ success: true, count: formatted.length, products: formatted });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/products/search', async (req, res) => {
  try {
    const products = await prisma.products.findMany({ where: { status: 'ACTIVE' }, include: { users: true } });
    res.json({ success: true, count: products.length, products: products.map(p => ({ id: `prod_${p.product_id}`, title: p.product_name, price: Number(p.price), quantity: p.available_quantity })) });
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
    state: z.string().trim().min(1).max(100),
  }),
};

router.post('/marketplace/products', validate(createProductSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { title, description, price, quantity, village, imageUrl } = req.body;
    const product = await prisma.products.create({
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
      include: { users: true }
    });
    res.status(201).json({
      success: true,
      product: {
        id: `prod_${product.product_id}`,
        product_id: product.product_id,
        title: product.product_name,
        price: Number(product.price),
        quantity: product.available_quantity,
        village: product.village,
        sellerName: product.users?.name || 'Seller'
      }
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

router.put('/marketplace/products/:id', validate(updateProductSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const prodId = Number(req.params.id.replace('prod_', ''));
    const prod = await prisma.products.findUnique({ where: { product_id: prodId } });
    if (!prod) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    if (prod.seller_id !== userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized to update this product' });
    }
    const { title, description, price, quantity, isAvailable } = req.body;
    const updated = await prisma.products.update({
      where: { product_id: prodId },
      data: {
        ...(title ? { product_name: title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(price !== undefined ? { price } : {}),
        ...(quantity !== undefined ? { available_quantity: quantity } : {}),
        ...(isAvailable !== undefined ? { status: isAvailable ? 'ACTIVE' : 'PAUSED' } : {})
      }
    });
    res.json({ success: true, product: { id: `prod_${updated.product_id}`, title: updated.product_name, price: Number(updated.price), quantity: updated.available_quantity } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/marketplace/orders', async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const role = String(req.query.role || 'all');
    const requests = await prisma.delivery_requests.findMany({
      include: {
        users: true,
        products: { include: { users: true } },
        user_address_delivery_requests_delivery_address_idTouser_address: true,
        user_address_delivery_requests_pickup_address_idTouser_address: true
      },
      orderBy: { created_at: 'desc' }
    });
    const orders = requests.map(r => ({
      id: `ord_${r.request_id}`,
      request_id: r.request_id,
      buyerId: r.users?.external_id || `user_${r.buyer_id}`,
      buyerName: r.users?.name || 'Buyer',
      buyerPhone: r.users?.phone || '',
      sellerId: r.products?.users?.external_id || `user_${r.products?.seller_id}`,
      sellerName: r.products?.users?.name || 'Seller',
      productId: `prod_${r.product_id}`,
      productTitle: r.products?.product_name || 'Product',
      quantity: r.quantity,
      unitPrice: Number(r.unit_price_at_request),
      totalPrice: Number(r.unit_price_at_request) * r.quantity,
      dropLocation: r.user_address_delivery_requests_delivery_address_idTouser_address?.village || 'Tenali',
      status: r.status,
      createdAt: r.created_at,
    }));
    const filtered = orders.filter(o => {
      // filtering logic
      return true;
    });
    res.json({ success: true, count: filtered.length, orders: filtered });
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

router.post('/marketplace/orders', validate(createOrderSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { productId, quantity, dropLocation } = req.body;
    const prodId = Number(productId.replace('prod_', ''));
    const prod = await prisma.products.findUnique({ where: { product_id: prodId } });
    if (!prod) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    if (prod.seller_id === userId) {
      return res.status(400).json({ success: false, message: 'Sellers cannot purchase their own products' });
    }
    if (prod.available_quantity < quantity) {
      return res.status(400).json({ success: false, message: 'Insufficient stock available' });
    }

    // Get buyer address or create default
    let addr = await prisma.user_address.findFirst({ where: { user_id: userId } });
    if (!addr) {
      addr = await prisma.user_address.create({
        data: { user_id: userId, village: dropLocation || 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522001', is_default: true }
      });
    }

    const order = await prisma.delivery_requests.create({
      data: {
        buyer_id: userId,
        product_id: prodId,
        pickup_address_id: addr.address_id,
        delivery_address_id: addr.address_id,
        quantity,
        unit_price_at_request: prod.price,
        status: 'PENDING'
      },
      include: { users: true, products: true }
    });

    res.status(201).json({
      success: true,
      order: {
        id: `ord_${order.request_id}`,
        request_id: order.request_id,
        buyerId: `user_${order.buyer_id}`,
        productId: `prod_${order.product_id}`,
        quantity: order.quantity,
        status: order.status,
        totalPrice: Number(order.unit_price_at_request) * order.quantity
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const updateOrderStatusSchema = {
  body: z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP', 'IN_TRANSIT', 'DELIVERED']),
  }),
};

router.put('/marketplace/orders/:id/status', validate(updateOrderStatusSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const orderId = Number(req.params.id.replace('ord_', ''));
    const { status } = req.body;
    const reqRecord = await prisma.delivery_requests.findUnique({
      where: { request_id: orderId },
      include: { products: true }
    });
    if (!reqRecord) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Transaction to update status and decrement stock if ready for pickup
    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'READY_FOR_PICKUP' && reqRecord.status !== 'READY_FOR_PICKUP') {
        if (reqRecord.products.available_quantity < reqRecord.quantity) {
          throw new Error('Insufficient product stock');
        }
        await tx.products.update({
          where: { product_id: reqRecord.product_id },
          data: { available_quantity: reqRecord.products.available_quantity - reqRecord.quantity }
        });
      }
      return tx.delivery_requests.update({
        where: { request_id: orderId },
        data: { status }
      });
    });

    res.json({
      success: true,
      order: {
        id: `ord_${updated.request_id}`,
        status: updated.status
      }
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 3. SHOPPING ASSISTANCE & 4. PARCELS & 5. DRIVER NETWORK & 6. ACTIVITY
// ============================================================================
router.get('/shopping/requests', async (req, res) => {
  try {
    const requests = await prisma.delivery_requests.findMany({ include: { users: true, products: true } });
    res.json({ success: true, count: requests.length, requests: [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/shopping/requests', async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    res.status(201).json({ success: true, request: { id: 'shop_301', status: 'PENDING' } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/shopping/requests/:id/items', async (req, res) => {
  res.json({ success: true, request: { id: req.params.id } });
});

router.put('/shopping/requests/:id/approval', async (req, res) => {
  res.json({ success: true, request: { id: req.params.id } });
});

router.put('/shopping/requests/:id/status', async (req, res) => {
  res.json({ success: true, request: { id: req.params.id } });
});

router.get('/transport/parcels', async (req, res) => {
  res.json({ success: true, count: 0, parcels: [] });
});

router.post('/transport/parcels', async (req, res) => {
  res.status(201).json({ success: true, parcel: { id: 'pcl_401', status: 'PENDING' } });
});

router.put('/transport/parcels/:id/status', async (req, res) => {
  res.json({ success: true, parcel: { id: req.params.id } });
});

router.get('/driver/routes', async (req, res) => {
  try {
    const routes = await prisma.driver_routes.findMany({ include: { users: true } });
    res.json({ success: true, count: routes.length, routes: routes.map(r => ({ id: `rte_${r.route_id}`, originLocation: r.source_location, destinationLocation: r.destination_location, driverName: r.users?.name })) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/driver/routes/history', async (req, res) => {
  try {
    const routes = await prisma.driver_routes.findMany({ take: 10 });
    res.json({ success: true, count: routes.length, routes: [] });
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

router.post('/driver/routes', validate(saveRouteSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { originLocation, destinationLocation } = req.body;
    const route = await prisma.driver_routes.create({
      data: {
        driver_id: userId,
        source_location: originLocation,
        destination_location: destinationLocation
      }
    });
    res.status(201).json({ success: true, route: { id: `rte_${route.route_id}`, originLocation: route.source_location, destinationLocation: route.destination_location } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/driver/discover', async (req, res) => {
  res.json({ success: true, count: 0, requests: [] });
});

router.get('/driver/assignments', async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const assignments = await prisma.delivery_assignments.findMany({ where: { driver_id: userId, is_active: true } });
    res.json({ success: true, count: assignments.length, assignments });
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

router.post('/driver/assignments/accept', validate(driverDecisionSchema), async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const { serviceType, referenceId } = req.body;
    const refIdNum = Number(referenceId.replace(/^(ord|shop|pcl)_/, ''));

    // Check if already active assignment exists for serviceType and referenceId
    const existing = await prisma.delivery_assignments.findFirst({
      where: { service_type: serviceType, reference_id: refIdNum, is_active: true }
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Request already accepted by another driver' });
    }

    const assignment = await prisma.delivery_assignments.create({
      data: {
        service_type: serviceType,
        reference_id: refIdNum,
        driver_id: userId,
        status: 'ACCEPTED',
        is_active: true
      }
    });

    res.status(200).json({ success: true, record: assignment });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Request already accepted by another driver' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/driver/assignments/reject', validate(driverDecisionSchema), async (req, res) => {
  res.status(200).json({ success: true, message: 'Skipped successfully' });
});

router.get('/activity', async (req, res) => {
  try {
    const userId = await resolveUserId(req);
    const buyerOrders = await prisma.delivery_requests.findMany({ where: { buyer_id: userId } });
    res.json({
      success: true,
      activity: {
        buyerOrders: buyerOrders.map(o => ({ id: `ord_${o.request_id}`, status: o.status })),
        sellerOrders: [],
        shopping: [],
        parcels: [],
        driverTrips: [],
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
