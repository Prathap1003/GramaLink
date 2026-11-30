const env = require('./env');

function cloneValue(val) {
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(cloneValue);
  if (val && typeof val === 'object') {
    const out = {};
    for (const key of Object.keys(val)) {
      out[key] = cloneValue(val[key]);
    }
    return out;
  }
  return val;
}

function matchesStringFilter(actual, filter) {
  if (filter === undefined) return true;
  if (typeof filter === 'string') return actual === filter;
  if (filter && typeof filter === 'object') {
    const val = String(actual || '');
    if (filter.equals !== undefined) {
      return filter.mode === 'insensitive'
        ? val.toLowerCase() === String(filter.equals).toLowerCase()
        : val === String(filter.equals);
    }
    if (filter.contains !== undefined) {
      return filter.mode === 'insensitive'
        ? val.toLowerCase().includes(String(filter.contains).toLowerCase())
        : val.includes(String(filter.contains));
    }
  }
  return true;
}

function createMockPrisma() {
  console.warn('[GramaLink] DATABASE_URL not configured — running development in-memory Prisma mock');

  let nextProductId = 100;
  let nextRequestId = 600;
  let nextRouteId = 10;
  let nextUserId = 10;
  let nextAddressId = 10;
  let nextAssignmentId = 10;

  let mockUsers = [
    {
      user_id: 1,
      external_id: 'user_suresh',
      name: 'Suresh Babu',
      phone: '9876543212',
      created_at: new Date('2026-11-27T08:00:00.000Z'),
      updated_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      user_id: 2,
      external_id: 'user_ramesh',
      name: 'Ramesh Rao',
      phone: '9876543210',
      created_at: new Date('2026-11-27T08:00:00.000Z'),
      updated_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      user_id: 3,
      external_id: 'user_lakshmi',
      name: 'Lakshmi Devi',
      phone: '9876543211',
      created_at: new Date('2026-11-27T08:00:00.000Z'),
      updated_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      user_id: 4,
      external_id: 'user_venkatesh',
      name: 'Venkatesh',
      phone: '9849012345',
      created_at: new Date('2026-11-27T08:00:00.000Z'),
      updated_at: new Date('2026-11-27T08:00:00.000Z'),
    },
  ];

  let mockAddresses = [
    {
      address_id: 1,
      user_id: 1,
      address_line: 'Home - Tenali',
      village: 'Tenali',
      mandal: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      pincode: '522001',
      address_type: 'Home - Tenali',
      is_default: true,
      created_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      address_id: 2,
      user_id: 2,
      address_line: 'Shop - Mangalagiri Main Rd',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      pincode: '522503',
      address_type: 'Shop - Mangalagiri Main Rd',
      is_default: true,
      created_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      address_id: 3,
      user_id: 3,
      address_line: 'Depot - Guntur Auto Nagar',
      village: 'Guntur',
      mandal: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      pincode: '522001',
      address_type: 'Depot - Guntur Auto Nagar',
      is_default: true,
      created_at: new Date('2026-11-27T08:00:00.000Z'),
    },
  ];

  let mockProducts = [
    {
      product_id: 1,
      external_id: 'prod_1',
      seller_id: 2,
      product_name: 'Sona Masoori Rice (25 kg Bag)',
      description: 'Aged 12-month Grade-A paddy milled rice suitable for bulk household or catering needs.',
      price: 1380,
      available_quantity: 45,
      image_url: '',
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date('2026-11-27T08:00:00.000Z'),
      updated_at: new Date('2026-11-27T08:00:00.000Z'),
    },
    {
      product_id: 2,
      external_id: 'prod_2',
      seller_id: 2,
      product_name: 'HDPE Drip Irrigation Pipe Roll (16mm)',
      description: 'UV-stabilized 100-meter lateral drip coil for horticulture and vegetable plots.',
      price: 1150,
      available_quantity: 22,
      image_url: '',
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date('2026-11-27T09:15:00.000Z'),
      updated_at: new Date('2026-11-27T09:15:00.000Z'),
    },
    {
      product_id: 3,
      external_id: 'prod_3',
      seller_id: 3,
      product_name: 'Battery Knapsack Sprayer (16L)',
      description: '12V 8Ah rechargeable agricultural sprayer with brass lance and 4 nozzles.',
      price: 2650,
      available_quantity: 12,
      image_url: '',
      village: 'Guntur',
      status: 'ACTIVE',
      created_at: new Date('2026-11-27T10:30:00.000Z'),
      updated_at: new Date('2026-11-27T10:30:00.000Z'),
    },
    {
      product_id: 4,
      external_id: 'prod_4',
      seller_id: 3,
      product_name: 'Portland Pozzolana Cement (50 kg)',
      description: 'Fresh batch PPC construction cement bags for rural home repairs and masonry.',
      price: 385,
      available_quantity: 140,
      image_url: '',
      village: 'Guntur',
      status: 'ACTIVE',
      created_at: new Date('2026-11-28T06:40:00.000Z'),
      updated_at: new Date('2026-11-28T06:40:00.000Z'),
    },
    {
      product_id: 5,
      external_id: 'prod_5',
      seller_id: 1,
      product_name: 'Mangalagiri Handloom Cotton Sarees (Pack of 3)',
      description: 'Pure 80-count combed cotton woven sarees direct from local weaver co-op.',
      price: 2400,
      available_quantity: 18,
      image_url: '',
      village: 'Tenali',
      status: 'ACTIVE',
      created_at: new Date('2026-11-28T07:10:00.000Z'),
      updated_at: new Date('2026-11-28T07:10:00.000Z'),
    },
    {
      product_id: 6,
      external_id: 'prod_6',
      seller_id: 2,
      product_name: 'Solar LED Rechargeable Lantern & Phone Charger',
      description: '6W solar panel with dual USB output and 18-hour backup for farm & home use.',
      price: 890,
      available_quantity: 30,
      image_url: '',
      village: 'Mangalagiri',
      status: 'ACTIVE',
      created_at: new Date('2026-11-28T08:00:00.000Z'),
      updated_at: new Date('2026-11-28T08:00:00.000Z'),
    },
    {
      product_id: 7,
      external_id: 'prod_7',
      seller_id: 3,
      product_name: 'Guntur Teja Red Chillies (10 kg Lot)',
      description: 'Sun-dried, stemmed export-grade red chillies packed in moisture-sealed jute sacks.',
      price: 2100,
      available_quantity: 25,
      image_url: '',
      village: 'Guntur',
      status: 'ACTIVE',
      created_at: new Date('2026-11-28T08:45:00.000Z'),
      updated_at: new Date('2026-11-28T08:45:00.000Z'),
    },
  ];

  let mockRequests = [
    {
      request_id: 201,
      buyer_id: 1,
      product_id: 1,
      pickup_address_id: 2,
      delivery_address_id: 1,
      quantity: 2,
      unit_price_at_request: 1380,
      status: 'READY_FOR_PICKUP',
      created_at: new Date('2026-11-28T09:00:00.000Z'),
      updated_at: new Date('2026-11-28T09:30:00.000Z'),
    },
  ];

  let mockAssignments = [];
  let mockRoutes = [
    {
      route_id: 1,
      driver_id: 4,
      source_location: 'Mangalagiri',
      destination_location: 'Tenali',
      selected_at: new Date('2026-11-28T07:30:00.000Z'),
    },
    {
      route_id: 2,
      driver_id: 4,
      source_location: 'Guntur',
      destination_location: 'Tenali',
      selected_at: new Date('2026-11-27T16:00:00.000Z'),
    },
  ];

  const roleMap = {
    1: [{ roles: { role_name: 'buyer' } }],
    2: [{ roles: { role_name: 'seller' } }],
    3: [{ roles: { role_name: 'seller' } }],
    4: [{ roles: { role_name: 'driver' } }],
  };

  function hydrateUser(user) {
    if (!user) return null;
    const addrs = mockAddresses.filter((a) => a.user_id === user.user_id);
    return {
      ...user,
      user_address: addrs,
      user_roles: roleMap[user.user_id] || [],
    };
  }

  function hydrateProduct(prod) {
    if (!prod) return null;
    const seller = hydrateUser(mockUsers.find((u) => u.user_id === prod.seller_id));
    return {
      ...prod,
      users: seller || { user_id: prod.seller_id, external_id: `user_${prod.seller_id}`, name: 'Seller', phone: '', user_address: [] },
    };
  }

  function hydrateRequest(reqRecord) {
    if (!reqRecord) return null;
    const buyer = hydrateUser(mockUsers.find((u) => u.user_id === reqRecord.buyer_id));
    const prod = hydrateProduct(mockProducts.find((p) => p.product_id === reqRecord.product_id));
    const deliveryAddr = mockAddresses.find((a) => a.address_id === reqRecord.delivery_address_id) || null;
    const pickupAddr = mockAddresses.find((a) => a.address_id === reqRecord.pickup_address_id) || null;
    const assignments = mockAssignments
      .filter((a) => a.service_type === 'MARKETPLACE' && a.reference_id === reqRecord.request_id)
      .map((a) => ({
        ...a,
        users: hydrateUser(mockUsers.find((u) => u.user_id === a.driver_id)),
      }));
    return {
      ...reqRecord,
      users: buyer,
      products: prod,
      user_address_delivery_requests_delivery_address_idTouser_address: deliveryAddr,
      user_address_delivery_requests_pickup_address_idTouser_address: pickupAddr,
      delivery_assignments: assignments,
    };
  }

  function hydrateAssignment(a) {
    if (!a) return null;
    const driver = hydrateUser(mockUsers.find((u) => u.user_id === a.driver_id));
    const reqRecord = a.request_id
      ? hydrateRequest(mockRequests.find((r) => r.request_id === a.request_id))
      : null;
    return {
      ...a,
      users: driver,
      delivery_requests: reqRecord,
    };
  }

  function matchUserWhere(u, where) {
    if (!where) return true;
    if (where.user_id !== undefined && u.user_id !== Number(where.user_id)) return false;
    if (where.phone !== undefined && u.phone !== where.phone) return false;
    if (where.external_id !== undefined && u.external_id !== where.external_id) return false;
    if (where.name !== undefined && !matchesStringFilter(u.name, where.name)) return false;
    if (Array.isArray(where.OR)) {
      return where.OR.some((clause) => matchUserWhere(u, clause));
    }
    return true;
  }

  function matchProductWhere(p, where) {
    if (!where) return true;
    if (where.product_id !== undefined && p.product_id !== Number(where.product_id)) return false;
    if (where.seller_id !== undefined && p.seller_id !== Number(where.seller_id)) return false;
    if (where.status !== undefined && p.status !== where.status) return false;
    if (where.village !== undefined && !matchesStringFilter(p.village, where.village)) return false;
    if (where.product_name !== undefined && !matchesStringFilter(p.product_name, where.product_name)) return false;
    if (where.description !== undefined && !matchesStringFilter(p.description, where.description)) return false;
    if (Array.isArray(where.OR)) {
      return where.OR.some((clause) => matchProductWhere(p, clause));
    }
    return true;
  }

  function matchAddressWhere(a, where) {
    if (!where) return true;
    if (where.address_id !== undefined && a.address_id !== Number(where.address_id)) return false;
    if (where.user_id !== undefined && a.user_id !== Number(where.user_id)) return false;
    if (where.is_default !== undefined && Boolean(a.is_default) !== Boolean(where.is_default)) return false;
    if (where.village !== undefined && !matchesStringFilter(a.village, where.village)) return false;
    return true;
  }

  function matchRequestWhere(r, where) {
    if (!where) return true;
    if (where.request_id !== undefined && r.request_id !== Number(where.request_id)) return false;
    if (where.buyer_id !== undefined && r.buyer_id !== Number(where.buyer_id)) return false;
    if (where.product_id !== undefined && r.product_id !== Number(where.product_id)) return false;
    if (where.status !== undefined && r.status !== where.status) return false;
    if (Array.isArray(where.OR)) {
      return where.OR.some((clause) => matchRequestWhere(r, clause));
    }
    return true;
  }

  const client = {
    $queryRaw: async () => [{ '?column?': 1 }],
    $disconnect: async () => {},
    $transaction: async (fn) => {
      const snapshot = {
        mockUsers: cloneValue(mockUsers),
        mockAddresses: cloneValue(mockAddresses),
        mockProducts: cloneValue(mockProducts),
        mockRequests: cloneValue(mockRequests),
        mockAssignments: cloneValue(mockAssignments),
        mockRoutes: cloneValue(mockRoutes),
        nextProductId,
        nextRequestId,
        nextRouteId,
        nextUserId,
        nextAddressId,
        nextAssignmentId,
      };
      try {
        return await fn(client);
      } catch (err) {
        mockUsers = snapshot.mockUsers;
        mockAddresses = snapshot.mockAddresses;
        mockProducts = snapshot.mockProducts;
        mockRequests = snapshot.mockRequests;
        mockAssignments = snapshot.mockAssignments;
        mockRoutes = snapshot.mockRoutes;
        nextProductId = snapshot.nextProductId;
        nextRequestId = snapshot.nextRequestId;
        nextRouteId = snapshot.nextRouteId;
        nextUserId = snapshot.nextUserId;
        nextAddressId = snapshot.nextAddressId;
        nextAssignmentId = snapshot.nextAssignmentId;
        throw err;
      }
    },
    users: {
      findMany: async ({ where } = {}) =>
        mockUsers.filter((u) => matchUserWhere(u, where)).map(hydrateUser),
      findFirst: async ({ where } = {}) => {
        const found = mockUsers.find((u) => matchUserWhere(u, where));
        return hydrateUser(found || null);
      },
      findUnique: async ({ where } = {}) => {
        const found = mockUsers.find((u) => matchUserWhere(u, where));
        return hydrateUser(found || null);
      },
      create: async ({ data } = {}) => {
        if (data?.phone && mockUsers.some((u) => u.phone === data.phone)) {
          const err = new Error('Unique constraint failed on the fields: (`phone`)');
          err.code = 'P2002';
          throw err;
        }
        const created = {
          user_id: ++nextUserId,
          external_id: data?.external_id || `user_${nextUserId}`,
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        mockUsers.push(created);
        return hydrateUser(created);
      },
      update: async ({ where, data } = {}) => {
        const idx = mockUsers.findIndex((u) => matchUserWhere(u, where));
        if (idx === -1) {
          const err = new Error('Record to update not found.');
          err.code = 'P2025';
          throw err;
        }
        if (data?.phone && mockUsers.some((u, i) => i !== idx && u.phone === data.phone)) {
          const err = new Error('Unique constraint failed on the fields: (`phone`)');
          err.code = 'P2002';
          throw err;
        }
        mockUsers[idx] = { ...mockUsers[idx], ...data, updated_at: new Date() };
        return hydrateUser(mockUsers[idx]);
      },
    },
    user_address: {
      findFirst: async ({ where } = {}) => {
        const matches = mockAddresses.filter((a) => matchAddressWhere(a, where));
        return matches.find((a) => a.is_default) || matches[0] || null;
      },
      findMany: async ({ where } = {}) => mockAddresses.filter((a) => matchAddressWhere(a, where)),
      create: async ({ data } = {}) => {
        const created = {
          address_id: ++nextAddressId,
          country: 'India',
          pincode: '522001',
          mandal: data?.village || 'Unassigned',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          is_default: false,
          created_at: new Date(),
          ...data,
        };
        mockAddresses.unshift(created);
        return created;
      },
      update: async ({ where, data } = {}) => {
        const idx = mockAddresses.findIndex((a) => matchAddressWhere(a, where));
        if (idx === -1) {
          const err = new Error('Address record not found.');
          err.code = 'P2025';
          throw err;
        }
        mockAddresses[idx] = { ...mockAddresses[idx], ...data };
        return mockAddresses[idx];
      },
      updateMany: async ({ where, data } = {}) => {
        let count = 0;
        mockAddresses = mockAddresses.map((a) => {
          if (matchAddressWhere(a, where)) {
            count += 1;
            return { ...a, ...data };
          }
          return a;
        });
        return { count };
      },
    },
    products: {
      findMany: async ({ where, orderBy } = {}) => {
        const results = mockProducts.filter((p) => matchProductWhere(p, where)).map(hydrateProduct);
        if (orderBy?.created_at === 'desc') {
          results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }
        return results;
      },
      findFirst: async ({ where } = {}) => {
        const found = mockProducts.find((p) => matchProductWhere(p, where));
        return hydrateProduct(found || null);
      },
      findUnique: async ({ where } = {}) => {
        const found = mockProducts.find((p) => matchProductWhere(p, where));
        return hydrateProduct(found || null);
      },
      create: async ({ data } = {}) => {
        const id = ++nextProductId;
        const created = {
          product_id: id,
          external_id: data?.external_id || `prod_${id}`,
          description: '',
          image_url: '',
          status: 'ACTIVE',
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        mockProducts.unshift(created);
        return hydrateProduct(created);
      },
      update: async ({ where, data } = {}) => {
        const idx = mockProducts.findIndex((p) => matchProductWhere(p, where));
        if (idx === -1) {
          const err = new Error('Product record not found.');
          err.code = 'P2025';
          throw err;
        }
        mockProducts[idx] = { ...mockProducts[idx], ...data, updated_at: new Date() };
        return hydrateProduct(mockProducts[idx]);
      },
      delete: async ({ where } = {}) => {
        const idx = mockProducts.findIndex((p) => matchProductWhere(p, where));
        if (idx === -1) {
          const err = new Error('Product record not found.');
          err.code = 'P2025';
          throw err;
        }
        const [removed] = mockProducts.splice(idx, 1);
        return removed;
      },
    },
    delivery_requests: {
      findMany: async ({ where, orderBy } = {}) => {
        const results = mockRequests.filter((r) => matchRequestWhere(r, where)).map(hydrateRequest);
        if (orderBy?.created_at === 'desc') {
          results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }
        return results;
      },
      findFirst: async ({ where } = {}) => {
        const found = mockRequests.find((r) => matchRequestWhere(r, where));
        return hydrateRequest(found || null);
      },
      findUnique: async ({ where } = {}) => {
        const found = mockRequests.find((r) => matchRequestWhere(r, where));
        return hydrateRequest(found || null);
      },
      create: async ({ data } = {}) => {
        const created = {
          request_id: ++nextRequestId,
          status: 'PENDING',
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        mockRequests.unshift(created);
        return hydrateRequest(created);
      },
      update: async ({ where, data } = {}) => {
        const idx = mockRequests.findIndex((r) => matchRequestWhere(r, where));
        if (idx === -1) {
          const err = new Error('Delivery request record not found.');
          err.code = 'P2025';
          throw err;
        }
        mockRequests[idx] = { ...mockRequests[idx], ...data, updated_at: new Date() };
        return hydrateRequest(mockRequests[idx]);
      },
      delete: async ({ where } = {}) => {
        const idx = mockRequests.findIndex((r) => matchRequestWhere(r, where));
        if (idx === -1) {
          const err = new Error('Delivery request record not found.');
          err.code = 'P2025';
          throw err;
        }
        const [removed] = mockRequests.splice(idx, 1);
        return removed;
      },
    },
    delivery_assignments: {
      findMany: async ({ where, orderBy } = {}) => {
        let results = [...mockAssignments];
        if (where?.driver_id !== undefined) results = results.filter((a) => a.driver_id === Number(where.driver_id));
        if (where?.service_type !== undefined) results = results.filter((a) => a.service_type === where.service_type);
        if (where?.reference_id !== undefined) results = results.filter((a) => a.reference_id === Number(where.reference_id));
        if (where?.is_active !== undefined) results = results.filter((a) => a.is_active === where.is_active);
        if (orderBy?.updated_at === 'desc') {
          results.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
        }
        return results.map(hydrateAssignment);
      },
      findFirst: async ({ where } = {}) => {
        const results = await client.delivery_assignments.findMany({ where });
        return results[0] || null;
      },
      create: async ({ data } = {}) => {
        const isActive = data?.is_active !== false;
        if (
          isActive &&
          mockAssignments.some(
            (a) =>
              a.is_active === true &&
              a.service_type === data?.service_type &&
              a.reference_id === Number(data?.reference_id)
          )
        ) {
          const err = new Error('Unique constraint failed on the fields: (`service_type`, `reference_id`)');
          err.code = 'P2002';
          throw err;
        }
        const created = {
          assignment_id: ++nextAssignmentId,
          is_active: isActive,
          accepted_at: new Date(),
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        mockAssignments.unshift(created);
        return hydrateAssignment(created);
      },
      update: async ({ where, data } = {}) => {
        const idx = mockAssignments.findIndex((a) => a.assignment_id === Number(where?.assignment_id));
        if (idx === -1) {
          const err = new Error('Assignment record not found.');
          err.code = 'P2025';
          throw err;
        }
        mockAssignments[idx] = { ...mockAssignments[idx], ...data, updated_at: new Date() };
        return hydrateAssignment(mockAssignments[idx]);
      },
      updateMany: async ({ where, data } = {}) => {
        let count = 0;
        mockAssignments = mockAssignments.map((a) => {
          const matchDriver = where?.driver_id === undefined || a.driver_id === Number(where.driver_id);
          const matchType = where?.service_type === undefined || a.service_type === where.service_type;
          const matchRef = where?.reference_id === undefined || a.reference_id === Number(where.reference_id);
          const matchActive = where?.is_active === undefined || a.is_active === where.is_active;
          if (matchDriver && matchType && matchRef && matchActive) {
            count += 1;
            return { ...a, ...data, updated_at: new Date() };
          }
          return a;
        });
        return { count };
      },
    },
    driver_routes: {
      findMany: async ({ where, take, orderBy } = {}) => {
        let results = [...mockRoutes];
        if (where?.driver_id !== undefined) results = results.filter((r) => r.driver_id === Number(where.driver_id));
        if (orderBy?.selected_at === 'desc') {
          results.sort((a, b) => new Date(b.selected_at) - new Date(a.selected_at));
        }
        results = take ? results.slice(0, take) : results;
        return results.map((r) => ({
          ...r,
          users: hydrateUser(mockUsers.find((u) => u.user_id === r.driver_id)),
        }));
      },
      findFirst: async ({ where } = {}) => {
        const found = mockRoutes.find((r) => {
          if (where?.driver_id !== undefined && r.driver_id !== Number(where.driver_id)) return false;
          if (where?.source_location && !matchesStringFilter(r.source_location, where.source_location)) return false;
          if (where?.destination_location && !matchesStringFilter(r.destination_location, where.destination_location)) return false;
          return true;
        });
        return found || null;
      },
      create: async ({ data } = {}) => {
        const created = {
          route_id: ++nextRouteId,
          selected_at: new Date(),
          ...data,
        };
        mockRoutes.unshift(created);
        return {
          ...created,
          users: hydrateUser(mockUsers.find((u) => u.user_id === created.driver_id)),
        };
      },
      update: async ({ where, data } = {}) => {
        const idx = mockRoutes.findIndex((r) => r.route_id === Number(where?.route_id));
        if (idx === -1) {
          const err = new Error('Route record not found.');
          err.code = 'P2025';
          throw err;
        }
        mockRoutes[idx] = { ...mockRoutes[idx], ...data };
        return {
          ...mockRoutes[idx],
          users: hydrateUser(mockUsers.find((u) => u.user_id === mockRoutes[idx].driver_id)),
        };
      },
    },
  };

  return client;
}

let activePrisma = null;
let isMockMode = false;
let prismaInitError = null;
let isProbingDatabase = false;
const isDatabaseConfigured = Boolean(env.DATABASE_URL && env.DATABASE_URL.trim());

if (!isDatabaseConfigured) {
  if (env.NODE_ENV === 'production') {
    prismaInitError = 'DATABASE_URL is missing in production environment.';
    console.error(`[GramaLink] ${prismaInitError}`);
  } else {
    activePrisma = createMockPrisma();
    isMockMode = true;
  }
} else {
  try {
    const { PrismaClient } = require('@prisma/client');
    const globalForPrisma = globalThis;
    activePrisma =
      globalForPrisma.prisma ||
      new PrismaClient({
        log: [
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ],
      });
    if (typeof activePrisma.$on === 'function' && !activePrisma.__gramalinkLogAttached) {
      activePrisma.__gramalinkLogAttached = true;
      activePrisma.$on('warn', (e) => {
        if (!isProbingDatabase && env.NODE_ENV === 'development') {
          console.warn(`[GramaLink Prisma Warning] ${e.message}`);
        }
      });
      activePrisma.$on('error', (e) => {
        if (!isProbingDatabase) {
          console.error(`[GramaLink Prisma Error] ${e.message}`);
        }
      });
    }
    if (env.NODE_ENV !== 'production') {
      globalForPrisma.prisma = activePrisma;
    }
  } catch (err) {
    prismaInitError = err.message;
    console.error('[GramaLink] Failed to initialize PrismaClient:', err.message);
    if (env.NODE_ENV !== 'production') {
      activePrisma = createMockPrisma();
      isMockMode = true;
    }
  }
}

async function ensureDevelopmentDatabaseOrFallback() {
  if (env.NODE_ENV !== 'development' || isMockMode || !activePrisma || typeof activePrisma.$queryRaw !== 'function') {
    return;
  }
  let timerId = null;
  isProbingDatabase = true;
  try {
    await Promise.race([
      activePrisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timerId = setTimeout(() => reject(new Error('PostgreSQL connection check timed out.')), 2500);
      }),
    ]);
  } catch (err) {
    prismaInitError = err.message;
    const summaryLine = String(err.message || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-2)
      .join(' ');
    console.warn(`[GramaLink] PostgreSQL unreachable in development (${summaryLine}) — using development in-memory Prisma mock.`);
    const prevClient = activePrisma;
    if (prevClient && typeof prevClient.$disconnect === 'function') {
      prevClient.$disconnect().catch(() => {});
    }
    if (globalThis.prisma === prevClient) {
      delete globalThis.prisma;
    }
    activePrisma = createMockPrisma();
    isMockMode = true;
  } finally {
    isProbingDatabase = false;
    if (timerId) clearTimeout(timerId);
  }
}

async function verifyDatabaseConnection() {
  if (isMockMode) {
    return {
      connected: false,
      mode: 'in-memory-mock',
      configured: isDatabaseConfigured,
      error: prismaInitError || 'DATABASE_URL is not configured; using development in-memory mock.',
    };
  }
  if (!activePrisma) {
    return {
      connected: false,
      mode: 'unconfigured',
      configured: isDatabaseConfigured,
      error: prismaInitError || 'Prisma client is not initialized.',
    };
  }
  try {
    await activePrisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      mode: 'postgresql',
      configured: true,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'postgresql-unreachable',
      configured: true,
      error: err.message,
    };
  }
}

const prismaProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'isMockMode') return isMockMode;
      if (prop === 'isDatabaseConfigured') return isDatabaseConfigured;
      if (prop === 'prismaInitError') return prismaInitError;
      if (prop === 'isDatabaseUnavailable') return !isMockMode && !isDatabaseConfigured;
      if (prop === 'verifyDatabaseConnection') return verifyDatabaseConnection;
      if (prop === 'ensureDevelopmentDatabaseOrFallback') return ensureDevelopmentDatabaseOrFallback;
      if (prop === 'createMockPrisma') return createMockPrisma;
      if (!activePrisma) return undefined;
      const value = activePrisma[prop];
      return typeof value === 'function' ? value.bind(activePrisma) : value;
    },
  }
);

module.exports = prismaProxy;
