const env = require('./env');

function createMockPrisma() {
  console.warn('[AI Studio] Database not connected — using in-memory Prisma mock');

  let nextProductId = 100;
  let nextRequestId = 600;
  let nextRouteId = 10;

  const mockProducts = [
    {
      product_id: 1,
      seller_id: 1,
      product_name: 'Tomatoes',
      name_telugu: 'టమాటాలు',
      category: 'Vegetables',
      price: 30,
      unit: 'kg',
      available_quantity: 120,
      village: 'Tenali',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Ramesh Rao', phone: '9876543210' },
    },
    {
      product_id: 2,
      seller_id: 1,
      product_name: 'Onions',
      name_telugu: 'ఉల్లిపాయలు',
      category: 'Vegetables',
      price: 38,
      unit: 'kg',
      available_quantity: 85,
      village: 'Tenali',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Ramesh Rao', phone: '9876543210' },
    },
    {
      product_id: 3,
      seller_id: 2,
      product_name: 'Sona Masoori Rice',
      name_telugu: 'సోనా మసూరి బియ్యం',
      category: 'Grains',
      price: 56,
      unit: 'kg',
      available_quantity: 250,
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Lakshmi Devi', phone: '9876543211' },
    },
    {
      product_id: 4,
      seller_id: 2,
      product_name: 'Fresh Buffalo Milk',
      name_telugu: 'తాజా గేదె పాలు',
      category: 'Dairy',
      price: 65,
      unit: 'litre',
      available_quantity: 40,
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Lakshmi Devi', phone: '9876543211' },
    },
    {
      product_id: 5,
      seller_id: 3,
      product_name: 'Green Chillies',
      name_telugu: 'పచ్చిమిర్చి',
      category: 'Vegetables',
      price: 45,
      unit: 'kg',
      available_quantity: 60,
      village: 'Kurnool',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Narasimha Reddy', phone: '9849012345' },
    },
    {
      product_id: 6,
      seller_id: 4,
      product_name: 'Banganapalli Mangoes',
      name_telugu: 'బంగినపల్లి మామిడి',
      category: 'Fruits',
      price: 80,
      unit: 'kg',
      available_quantity: 95,
      village: 'Nandyal',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Padmavathi', phone: '9912345678' },
    },
  ];

  const mockRequests = [
    {
      request_id: 501,
      buyer_id: 101,
      product_id: 1,
      quantity: 15,
      unit_price_at_request: 30,
      status: 'PENDING',
      notes: 'Deliver near Guntur Rythu Bazaar gate',
      created_at: new Date(),
      products: { ...mockProducts[0] },
      users: { name: 'Suresh Babu', phone: '9876543212' },
    },
  ];

  const mockRoutes = [
    {
      route_id: 1,
      driver_id: 3,
      source_location: 'Tenali',
      destination_location: 'Guntur',
      selected_at: new Date(),
    },
  ];

  function matchesFilter(item, where = {}) {
    if (!where || Object.keys(where).length === 0) return true;
    if (Array.isArray(where.OR)) {
      const qTerm = where.OR[0]?.product_name?.contains?.toLowerCase();
      if (qTerm) {
        const haystack = [item.product_name, item.name_telugu, item.category, item.village]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const tokens = qTerm.split(/\s+/).filter((w) => w.length > 1 && w !== 'packet' && w !== 'packets');
        const matched = haystack.includes(qTerm) || tokens.some((t) => haystack.includes(t));
        if (!matched) return false;
      }
    }
    if (where.category?.equals) {
      if ((item.category || '').toLowerCase() !== where.category.equals.toLowerCase()) return false;
    }
    if (where.status?.equals) {
      if ((item.status || '').toLowerCase() !== where.status.equals.toLowerCase()) return false;
    }
    return true;
  }

  return {
    $queryRaw: async () => [{ '?column?': 1 }],
    $disconnect: async () => {},
    products: {
      findMany: async ({ where } = {}) => mockProducts.filter((p) => matchesFilter(p, where)),
      findFirst: async ({ where } = {}) => mockProducts.find((p) => matchesFilter(p, where)) || null,
      findUnique: async ({ where } = {}) =>
        mockProducts.find((p) => p.product_id === Number(where?.product_id)) || null,
      create: async ({ data } = {}) => {
        const created = {
          product_id: ++nextProductId,
          seller_id: data?.seller_id || 1,
          ...data,
          users: { name: 'Local Seller', phone: '' },
        };
        mockProducts.unshift(created);
        return created;
      },
      update: async ({ where, data } = {}) => {
        const idx = mockProducts.findIndex((p) => p.product_id === Number(where?.product_id));
        if (idx === -1) {
          const err = new Error('Record not found');
          err.code = 'P2025';
          throw err;
        }
        mockProducts[idx] = { ...mockProducts[idx], ...data };
        return mockProducts[idx];
      },
      delete: async () => ({}),
    },
    delivery_requests: {
      findMany: async ({ where } = {}) => mockRequests.filter((r) => matchesFilter(r, where)),
      findFirst: async () => mockRequests[0] || null,
      findUnique: async ({ where } = {}) =>
        mockRequests.find((r) => r.request_id === Number(where?.request_id)) || null,
      create: async ({ data } = {}) => {
        const prod = mockProducts.find((p) => p.product_id === Number(data?.product_id)) || mockProducts[0];
        const created = {
          request_id: ++nextRequestId,
          ...data,
          products: prod,
          users: { name: 'Buyer User', phone: '9876501234' },
        };
        mockRequests.unshift(created);
        return created;
      },
      update: async ({ where, data } = {}) => {
        const idx = mockRequests.findIndex((r) => r.request_id === Number(where?.request_id));
        if (idx === -1) {
          const err = new Error('Record not found');
          err.code = 'P2025';
          throw err;
        }
        mockRequests[idx] = { ...mockRequests[idx], ...data };
        return mockRequests[idx];
      },
      delete: async () => ({}),
    },
    driver_routes: {
      findMany: async ({ take } = {}) => (take ? mockRoutes.slice(0, take) : [...mockRoutes]),
      create: async ({ data } = {}) => {
        const created = { route_id: ++nextRouteId, ...data };
        mockRoutes.unshift(created);
        return created;
      },
    },
  };
}

let prisma;
if (!env.DATABASE_URL) {
  prisma = createMockPrisma();
} else {
  try {
    const { PrismaClient } = require('@prisma/client');
    const globalForPrisma = globalThis;
    prisma =
      globalForPrisma.prisma ||
      new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      });
    if (process.env.NODE_ENV !== 'production') {
      globalForPrisma.prisma = prisma;
    }
  } catch (err) {
    console.warn('[AI Studio] Failed to initialize PrismaClient:', err.message);
    prisma = createMockPrisma();
  }
}

module.exports = prisma;
