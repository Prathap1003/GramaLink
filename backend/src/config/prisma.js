const env = require('./env');

function createMockPrisma() {
  console.warn('[AI Studio] Database not connected — using in-memory Prisma mock');

  let nextProductId = 100;
  let nextRequestId = 600;
  let nextRouteId = 10;
  let nextUserId = 10;
  let nextAddressId = 10;
  let nextAssignmentId = 10;

  const mockUsers = [
    {
      user_id: 1,
      external_id: 'user_suresh',
      name: 'Suresh Babu',
      phone: '9876543212',
      created_at: new Date(),
      updated_at: new Date(),
      user_address: [{ address_id: 1, user_id: 1, village: 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522001', is_default: true }],
      user_roles: [{ roles: { role_name: 'buyer' } }],
    },
    {
      user_id: 2,
      external_id: 'user_ramesh',
      name: 'Ramesh Rao',
      phone: '9876543210',
      created_at: new Date(),
      updated_at: new Date(),
      user_address: [{ address_id: 2, user_id: 2, village: 'Mangalagiri', mandal: 'Mangalagiri', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522503', is_default: true }],
      user_roles: [{ roles: { role_name: 'seller' } }],
    },
    {
      user_id: 3,
      external_id: 'user_lakshmi',
      name: 'Lakshmi Devi',
      phone: '9876543211',
      created_at: new Date(),
      updated_at: new Date(),
      user_address: [{ address_id: 3, user_id: 3, village: 'Guntur', mandal: 'Guntur', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522001', is_default: true }],
      user_roles: [{ roles: { role_name: 'seller' } }],
    },
    {
      user_id: 4,
      external_id: 'user_venkatesh',
      name: 'Venkatesh',
      phone: '9849012345',
      created_at: new Date(),
      updated_at: new Date(),
      user_address: [],
      user_roles: [{ roles: { role_name: 'driver' } }],
    },
  ];

  const mockAddresses = [
    { address_id: 1, user_id: 1, village: 'Tenali', mandal: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522001', is_default: true },
    { address_id: 2, user_id: 2, village: 'Mangalagiri', mandal: 'Mangalagiri', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522503', is_default: true },
  ];

  const mockProducts = [
    {
      product_id: 1,
      seller_id: 2,
      product_name: 'Sona Masoori Rice (25 kg Bag)',
      description: 'Aged 12-month Grade-A paddy milled rice suitable for bulk household or catering needs.',
      price: 1380,
      available_quantity: 45,
      image_url: '',
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Ramesh Rao', phone: '9876543210', user_id: 2 },
    },
    {
      product_id: 2,
      seller_id: 2,
      product_name: 'HDPE Drip Irrigation Pipe Roll (16mm)',
      description: 'UV-stabilized 100-meter lateral drip coil for horticulture and vegetable plots.',
      price: 1150,
      available_quantity: 22,
      image_url: '',
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Ramesh Rao', phone: '9876543210', user_id: 2 },
    },
    {
      product_id: 3,
      seller_id: 3,
      product_name: 'Battery Knapsack Sprayer (16L)',
      description: '12V 8Ah rechargeable agricultural sprayer with brass lance and 4 nozzles.',
      price: 2650,
      available_quantity: 12,
      image_url: '',
      village: 'Guntur',
      status: 'ACTIVE',
      created_at: new Date(),
      updated_at: new Date(),
      users: { name: 'Lakshmi Devi', phone: '9876543211', user_id: 3 },
    },
  ];

  const mockRequests = [
    {
      request_id: 501,
      buyer_id: 1,
      product_id: 1,
      pickup_address_id: 2,
      delivery_address_id: 1,
      quantity: 2,
      unit_price_at_request: 1380,
      status: 'PENDING',
      created_at: new Date(),
      updated_at: new Date(),
      products: { ...mockProducts[0] },
      users: { name: 'Suresh Babu', phone: '9876543212', user_id: 1 },
      user_address_delivery_requests_delivery_address_idTouser_address: { village: 'Tenali' },
      user_address_delivery_requests_pickup_address_idTouser_address: { village: 'Mangalagiri' },
    },
  ];

  const mockAssignments = [];
  const mockRoutes = [
    {
      route_id: 1,
      driver_id: 4,
      source_location: 'Mangalagiri',
      destination_location: 'Tenali',
      selected_at: new Date(),
      users: { name: 'Venkatesh', phone: '9849012345' },
    },
  ];

  return {
    $queryRaw: async () => [{ '?column?': 1 }],
    $disconnect: async () => {},
    $transaction: async (fn) => fn(prisma),
    users: {
      findMany: async () => mockUsers,
      findFirst: async ({ where } = {}) => {
        if (where?.user_id) return mockUsers.find((u) => u.user_id === Number(where.user_id)) || null;
        if (where?.phone) return mockUsers.find((u) => u.phone === where.phone) || null;
        if (where?.external_id) return mockUsers.find((u) => u.external_id === where.external_id) || null;
        return mockUsers[0] || null;
      },
      findUnique: async ({ where } = {}) => {
        if (where?.user_id) return mockUsers.find((u) => u.user_id === Number(where.user_id)) || null;
        if (where?.phone) return mockUsers.find((u) => u.phone === where.phone) || null;
        return mockUsers[0] || null;
      },
      create: async ({ data } = {}) => {
        const created = { user_id: ++nextUserId, created_at: new Date(), updated_at: new Date(), ...data, user_address: [], user_roles: [] };
        mockUsers.push(created);
        return created;
      },
      update: async ({ where, data } = {}) => {
        const idx = mockUsers.findIndex((u) => u.user_id === Number(where?.user_id));
        if (idx === -1) throw new Error('User not found');
        mockUsers[idx] = { ...mockUsers[idx], ...data, updated_at: new Date() };
        return mockUsers[idx];
      },
    },
    user_address: {
      create: async ({ data } = {}) => {
        const created = { address_id: ++nextAddressId, created_at: new Date(), ...data };
        mockAddresses.push(created);
        return created;
      },
      findMany: async ({ where } = {}) => mockAddresses.filter((a) => !where?.user_id || a.user_id === Number(where.user_id)),
    },
    products: {
      findMany: async ({ where } = {}) => {
        let results = [...mockProducts];
        if (where?.seller_id) results = results.filter((p) => p.seller_id === Number(where.seller_id));
        if (where?.village) results = results.filter((p) => p.village?.toLowerCase() === where.village.toLowerCase());
        if (where?.status) results = results.filter((p) => p.status === where.status);
        return results;
      },
      findFirst: async ({ where } = {}) => mockProducts.find((p) => p.product_id === Number(where?.product_id)) || mockProducts[0] || null,
      findUnique: async ({ where } = {}) => mockProducts.find((p) => p.product_id === Number(where?.product_id)) || null,
      create: async ({ data } = {}) => {
        const seller = mockUsers.find((u) => u.user_id === Number(data?.seller_id)) || mockUsers[0];
        const created = {
          product_id: ++nextProductId,
          ...data,
          created_at: new Date(),
          updated_at: new Date(),
          users: { name: seller.name, phone: seller.phone, user_id: seller.user_id },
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
        mockProducts[idx] = { ...mockProducts[idx], ...data, updated_at: new Date() };
        return mockProducts[idx];
      },
      delete: async () => ({}),
    },
    delivery_requests: {
      findMany: async ({ where } = {}) => {
        let results = [...mockRequests];
        if (where?.buyer_id) results = results.filter((r) => r.buyer_id === Number(where.buyer_id));
        return results;
      },
      findFirst: async ({ where } = {}) => mockRequests.find((r) => r.request_id === Number(where?.request_id)) || mockRequests[0] || null,
      findUnique: async ({ where } = {}) => mockRequests.find((r) => r.request_id === Number(where?.request_id)) || null,
      create: async ({ data } = {}) => {
        const prod = mockProducts.find((p) => p.product_id === Number(data?.product_id)) || mockProducts[0];
        const buyer = mockUsers.find((u) => u.user_id === Number(data?.buyer_id)) || mockUsers[0];
        const created = {
          request_id: ++nextRequestId,
          ...data,
          created_at: new Date(),
          updated_at: new Date(),
          products: prod,
          users: { name: buyer.name, phone: buyer.phone, user_id: buyer.user_id },
          user_address_delivery_requests_delivery_address_idTouser_address: { village: 'Tenali' },
          user_address_delivery_requests_pickup_address_idTouser_address: { village: prod?.village || 'Mangalagiri' },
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
        mockRequests[idx] = { ...mockRequests[idx], ...data, updated_at: new Date() };
        return mockRequests[idx];
      },
      delete: async () => ({}),
    },
    delivery_assignments: {
      findMany: async ({ where } = {}) => {
        let results = [...mockAssignments];
        if (where?.driver_id) results = results.filter((a) => a.driver_id === Number(where.driver_id));
        if (where?.is_active !== undefined) results = results.filter((a) => a.is_active === where.is_active);
        return results;
      },
      findFirst: async ({ where } = {}) => {
        let results = [...mockAssignments];
        if (where?.service_type) results = results.filter((a) => a.service_type === where.service_type);
        if (where?.reference_id) results = results.filter((a) => a.reference_id === Number(where.reference_id));
        if (where?.is_active !== undefined) results = results.filter((a) => a.is_active === where.is_active);
        return results[0] || null;
      },
      create: async ({ data } = {}) => {
        const created = {
          assignment_id: ++nextAssignmentId,
          ...data,
          created_at: new Date(),
          updated_at: new Date(),
        };
        mockAssignments.unshift(created);
        return created;
      },
      update: async ({ where, data } = {}) => {
        const idx = mockAssignments.findIndex((a) => a.assignment_id === Number(where?.assignment_id));
        if (idx === -1) throw new Error('Assignment not found');
        mockAssignments[idx] = { ...mockAssignments[idx], ...data, updated_at: new Date() };
        return mockAssignments[idx];
      },
    },
    driver_routes: {
      findMany: async ({ where, take } = {}) => {
        let results = [...mockRoutes];
        if (where?.driver_id) results = results.filter((r) => r.driver_id === Number(where.driver_id));
        return take ? results.slice(0, take) : results;
      },
      create: async ({ data } = {}) => {
        const driver = mockUsers.find((u) => u.user_id === Number(data?.driver_id)) || mockUsers[0];
        const created = { route_id: ++nextRouteId, ...data, users: { name: driver.name, phone: driver.phone } };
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
