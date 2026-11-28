const express = require('express');
const prisma = require('../config/prisma');

const router = express.Router();

// GET /api/health - Health check endpoint
router.get('/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch (err) {
    dbStatus = 'disconnected';
  }

  res.status(200).json({
    status: 'ok',
    message: 'GramaLink API is up and running',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
    database: dbStatus,
  });
});

// POST /api/seller/products
router.post('/seller/products', async (req, res) => {
  try {
    const { name, nameTelugu, category, price, availableQty, location, unit } = req.body;

    if (!name || !category || price == null || availableQty == null || !location) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, price, availableQty, and location are required',
      });
    }

    const newProduct = await prisma.products.create({
      data: {
        product_name: name,
        name_telugu: nameTelugu,
        category,
        price: Number(price),
        available_quantity: Number(availableQty),
        village: location,
        status: 'ACTIVE',
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    res.status(201).json({
      success: true,
      product: newProduct,
    });
  } catch (err) {
    console.error('Add product error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// PUT /api/seller/products/:id
router.put('/seller/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, nameTelugu, category, price, availableQty, location } = req.body;

    const updatedProduct = await prisma.products.update({
      where: { product_id: Number(id) },
      data: {
        product_name: name,
        name_telugu: nameTelugu,
        category,
        price: price != null ? Number(price) : undefined,
        available_quantity: availableQty != null ? Number(availableQty) : undefined,
        village: location,
        updated_at: new Date(),
      },
    });

    res.status(200).json({
      success: true,
      product: updatedProduct,
    });
  } catch (err) {
    console.error('Update product error:', err);
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// POST /api/delivery-requests
router.post('/delivery-requests', async (req, res) => {
  try {
    const { productId, quantity, dropLocation, notes, buyer_id } = req.body;

    if (!productId || !quantity || !dropLocation) {
      return res.status(400).json({
        success: false,
        message: 'Product ID, quantity, and drop location are required',
      });
    }

    if (!buyer_id) {
      return res.status(400).json({
        success: false,
        message: 'buyer_id is required',
      });
    }

    // Get product details to find seller
    const product = await prisma.products.findUnique({
      where: { product_id: Number(productId) },
      include: { users: true },
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const newRequest = await prisma.delivery_requests.create({
      data: {
        buyer_id: Number(buyer_id),
        product_id: Number(productId),
        pickup_address_id: product.pickup_address_id || null,
        delivery_address_id: null,
        quantity,
        unit_price_at_request: product.price,
        status: 'PENDING',
        notes: notes || '',
        created_at: new Date(),
      },
      include: {
        users: { select: { name: true, phone: true } },
        products: true,
      },
    });

    res.status(201).json({
      success: true,
      request: newRequest,
    });
  } catch (err) {
    console.error('Create delivery request error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// GET /api/delivery-requests
router.get('/delivery-requests', async (req, res) => {
  try {
    const { status } = req.query;
    let where = {};

    if (status) {
      where.status = { equals: status, mode: 'insensitive' };
    }

    const requests = await prisma.delivery_requests.findMany({
      where,
      include: {
        products: {
          include: {
            users: { select: { name: true } },
          },
        },
        users: { select: { name: true, phone: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (err) {
    console.error('List delivery requests error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// PUT /api/delivery-requests/:id/status
router.put('/delivery-requests/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required',
      });
    }

    const validStatuses = ['PENDING', 'ACCEPTED', 'IN_TRANSIT', 'DELIVERED'];
    if (!validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const updatedRequest = await prisma.delivery_requests.update({
      where: { request_id: Number(id) },
      data: { status },
      include: {
        products: {
          include: {
            users: { select: { name: true } },
          },
        },
        users: { select: { name: true, phone: true } },
      },
    });

    res.status(200).json({
      success: true,
      request: updatedRequest,
    });
  } catch (err) {
    console.error('Update request status error:', err);
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// GET /api/products/search
router.get('/products/search', async (req, res) => {
  try {
    const { q, category, state, district, mandal, village } = req.query;
    let where = {};

    if (q) {
      where.OR = [
        { product_name: { contains: String(q), mode: 'insensitive' } },
        { category: { contains: String(q), mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.category = { equals: String(category), mode: 'insensitive' };
    }

    // Filter by location attributes if provided
    if (state || district || mandal || village) {
      where.village = {};
      if (village) where.village = { ...where.village, contains: String(village), mode: 'insensitive' };
      if (mandal) {
        where.mandal = { ...(where.mandal || {}), contains: String(mandal), mode: 'insensitive' };
      }
      if (district) {
        where.district = { ...(where.district || {}), contains: String(district), mode: 'insensitive' };
      }
      if (state) {
        where.state = { ...(where.state || {}), contains: String(state), mode: 'insensitive' };
      }
    }

    const products = await prisma.products.findMany({
      where,
      include: {
        users: {
          select: { name: true, phone: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (err) {
    console.error('Product search error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// GET /api/products
router.get('/products', async (req, res) => {
  try {
    const { category, status } = req.query;
    let where = {};

    if (category) {
      where.category = { equals: String(category), mode: 'insensitive' };
    }

    const products = await prisma.products.findMany({
      where,
      include: {
        users: {
          select: { name: true, phone: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (err) {
    console.error('List products error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// POST /api/driver/routes/save
router.post('/driver/routes/save', async (req, res) => {
  try {
    const { origin, destination, driver_id } = req.body;

    if (!origin || !destination) {
      return res.status(400).json({
        success: false,
        message: 'Origin and destination are required',
      });
    }

    if (!driver_id) {
      return res.status(400).json({
        success: false,
        message: 'driver_id is required',
      });
    }

    const newRoute = await prisma.driver_routes.create({
      data: {
        driver_id: Number(driver_id),
        source_location: origin,
        destination_location: destination,
        selected_at: new Date(),
      },
    });

    res.status(201).json({
      success: true,
      route: newRoute,
    });
  } catch (err) {
    console.error('Save driver route error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

// GET /api/driver/routes/history
router.get('/driver/routes/history', async (req, res) => {
  try {
    const routes = await prisma.driver_routes.findMany({
      orderBy: { selected_at: 'desc' },
      take: 10,
    });

    res.status(200).json({
      success: true,
      count: routes.length,
      routes,
    });
  } catch (err) {
    console.error('Get route history error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

module.exports = router;
