// GramaLink Transactional Domain Store
// Separates Marketplace, Shopping Assistance, and Independent Parcel Transport
// while unifying route-compatible discovery and single-driver assignment locks.

const MARKETPLACE_TRANSITIONS = {
  PENDING: ['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP'],
  ACCEPTED: ['READY_FOR_PICKUP', 'IN_TRANSIT', 'DELIVERED'],
  READY_FOR_PICKUP: ['ACCEPTED', 'IN_TRANSIT', 'DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
  REJECTED: [],
};

const SHOPPING_TRANSITIONS = {
  PENDING: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['SHOPPING', 'APPROVAL_NEEDED', 'PURCHASED', 'IN_TRANSIT'],
  SHOPPING: ['APPROVAL_NEEDED', 'PURCHASED', 'IN_TRANSIT'],
  APPROVAL_NEEDED: ['SHOPPING', 'PURCHASED', 'CANCELLED'],
  PURCHASED: ['IN_TRANSIT', 'DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const PARCEL_TRANSITIONS = {
  PENDING: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['PICKED_UP', 'IN_TRANSIT'],
  PICKED_UP: ['IN_TRANSIT', 'DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function createDataStore() {
  let seq = 1000;
  const nextId = (prefix) => `${prefix}_${++seq}`;

  const users = [
    {
      id: 'user_suresh',
      name: 'Suresh Babu',
      phone: '9876543212',
      preferredLanguage: 'en',
      village: 'Tenali',
      mandal: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      savedAddresses: [
        {
          id: 'addr_1',
          label: 'Home - Tenali',
          village: 'Tenali',
          mandal: 'Tenali',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          isDefault: true,
        },
      ],
    },
    {
      id: 'user_ramesh',
      name: 'Ramesh Rao',
      phone: '9876543210',
      preferredLanguage: 'te',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      savedAddresses: [
        {
          id: 'addr_2',
          label: 'Shop - Mangalagiri Main Rd',
          village: 'Mangalagiri',
          mandal: 'Mangalagiri',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          isDefault: true,
        },
      ],
    },
    {
      id: 'user_lakshmi',
      name: 'Lakshmi Devi',
      phone: '9876543211',
      preferredLanguage: 'te',
      village: 'Guntur',
      mandal: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      savedAddresses: [
        {
          id: 'addr_3',
          label: 'Depot - Guntur Auto Nagar',
          village: 'Guntur',
          mandal: 'Guntur',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          isDefault: true,
        },
      ],
    },
    {
      id: 'user_venkatesh',
      name: 'Venkatesh',
      phone: '9849012345',
      preferredLanguage: 'en',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      savedAddresses: [],
    },
  ];

  const products = [
    {
      id: 'prod_1',
      sellerId: 'user_ramesh',
      sellerName: 'Ramesh Rao',
      sellerPhone: '9876543210',
      businessName: 'Sri Sai Agri & Hardware Depot',
      title: 'Sona Masoori Rice (25 kg Bag)',
      titleTelugu: 'సోనా మసూరి బియ్యం (25 కిలోల బస్తా)',
      description: 'Aged 12-month Grade-A paddy milled rice suitable for bulk household or catering needs.',
      category: 'Grains & Commodities',
      price: 1380,
      quantity: 45,
      unit: 'bag (25kg)',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-27T08:00:00.000Z',
      updatedAt: '2026-11-27T08:00:00.000Z',
    },
    {
      id: 'prod_2',
      sellerId: 'user_ramesh',
      sellerName: 'Ramesh Rao',
      sellerPhone: '9876543210',
      businessName: 'Sri Sai Agri & Hardware Depot',
      title: 'HDPE Drip Irrigation Pipe Roll (16mm)',
      titleTelugu: 'డ్రిప్ ఇరిగేషన్ పైపు రోల్ (16mm)',
      description: 'UV-stabilized 100-meter lateral drip coil for horticulture and vegetable plots.',
      category: 'Farm Equipment',
      price: 1150,
      quantity: 22,
      unit: 'roll (100m)',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-27T09:15:00.000Z',
      updatedAt: '2026-11-27T09:15:00.000Z',
    },
    {
      id: 'prod_3',
      sellerId: 'user_lakshmi',
      sellerName: 'Lakshmi Devi',
      sellerPhone: '9876543211',
      businessName: 'Annapurna Rural Traders',
      title: 'Battery Knapsack Sprayer (16L)',
      titleTelugu: 'బ్యాటరీ స్ప్రేయర్ పంపు (16 లీటర్లు)',
      description: '12V 8Ah rechargeable agricultural sprayer with brass lance and 4 nozzles.',
      category: 'Tools & Machinery',
      price: 2650,
      quantity: 12,
      unit: 'piece',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Guntur',
      mandal: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-27T10:30:00.000Z',
      updatedAt: '2026-11-27T10:30:00.000Z',
    },
    {
      id: 'prod_4',
      sellerId: 'user_lakshmi',
      sellerName: 'Lakshmi Devi',
      sellerPhone: '9876543211',
      businessName: 'Annapurna Rural Traders',
      title: 'Portland Pozzolana Cement (50 kg)',
      titleTelugu: 'సిమెంట్ బస్తా (50 కిలోలు)',
      description: 'Fresh batch PPC construction cement bags for rural home repairs and masonry.',
      category: 'Building Materials',
      price: 385,
      quantity: 140,
      unit: 'bag (50kg)',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Guntur',
      mandal: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-28T06:40:00.000Z',
      updatedAt: '2026-11-28T06:40:00.000Z',
    },
    {
      id: 'prod_5',
      sellerId: 'user_suresh',
      sellerName: 'Suresh Babu',
      sellerPhone: '9876543212',
      businessName: 'Tenali Looms & General Store',
      title: 'Mangalagiri Handloom Cotton Sarees (Pack of 3)',
      titleTelugu: 'మంగళగిరి హ్యాండ్లూమ్ కాటన్ చీరలు',
      description: 'Pure 80-count combed cotton woven sarees direct from local weaver co-op.',
      category: 'Clothing & Textiles',
      price: 2400,
      quantity: 18,
      unit: 'pack',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Tenali',
      mandal: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-28T07:10:00.000Z',
      updatedAt: '2026-11-28T07:10:00.000Z',
    },
    {
      id: 'prod_6',
      sellerId: 'user_ramesh',
      sellerName: 'Ramesh Rao',
      sellerPhone: '9876543210',
      businessName: 'Sri Sai Agri & Hardware Depot',
      title: 'Solar LED Rechargeable Lantern & Phone Charger',
      titleTelugu: 'సోలార్ LED లాంతరు & ఫోన్ ఛార్జర్',
      description: '6W solar panel with dual USB output and 18-hour backup for farm & home use.',
      category: 'Electronics & Accessories',
      price: 890,
      quantity: 30,
      unit: 'unit',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Mangalagiri',
      mandal: 'Mangalagiri',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-28T08:00:00.000Z',
      updatedAt: '2026-11-28T08:00:00.000Z',
    },
    {
      id: 'prod_7',
      sellerId: 'user_lakshmi',
      sellerName: 'Lakshmi Devi',
      sellerPhone: '9876543211',
      businessName: 'Annapurna Rural Traders',
      title: 'Guntur Teja Red Chillies (10 kg Lot)',
      titleTelugu: 'గుంటూరు తేజా ఎండు మిర్చి (10 కిలోలు)',
      description: 'Sun-dried, stemmed export-grade red chillies packed in moisture-sealed jute sacks.',
      category: 'Agricultural Produce',
      price: 2100,
      quantity: 25,
      unit: 'lot (10kg)',
      imageKey: 'marketplace',
      imageUrl: '',
      village: 'Guntur',
      mandal: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      isAvailable: true,
      createdAt: '2026-11-28T08:45:00.000Z',
      updatedAt: '2026-11-28T08:45:00.000Z',
    },
  ];

  const marketplaceOrders = [
    {
      id: 'ord_201',
      buyerId: 'user_suresh',
      buyerName: 'Suresh Babu',
      buyerPhone: '9876543212',
      sellerId: 'user_ramesh',
      sellerName: 'Ramesh Rao',
      productId: 'prod_1',
      productTitle: 'Sona Masoori Rice (25 kg Bag)',
      productTitleTelugu: 'సోనా మసూరి బియ్యం (25 కిలోల బస్తా)',
      quantity: 2,
      unit: 'bag (25kg)',
      unitPrice: 1380,
      totalPrice: 2760,
      pickupLocation: 'Mangalagiri, Guntur',
      dropLocation: 'Tenali, Guntur',
      notes: 'Unload near Tenali Rice Mill Junction',
      status: 'READY_FOR_PICKUP',
      needsDriver: true,
      driverId: null,
      driverName: null,
      createdAt: '2026-11-28T09:00:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
  ];

  const shoppingRequests = [
    {
      id: 'shop_301',
      customerId: 'user_suresh',
      customerName: 'Suresh Babu',
      customerPhone: '9876543212',
      title: 'Monthly Household & Kitchen Restock',
      shoppingLocation: 'Mangalagiri Main Market',
      deliveryLocation: 'Tenali, Guntur',
      budgetCeiling: 1850,
      instructions: 'Prefer sealed packets; call if brand differs by more than ₹40.',
      allowSubstitutions: true,
      approvalStatus: 'NONE',
      actualTotal: 0,
      status: 'PENDING',
      sourceType: 'text',
      driverId: null,
      driverName: null,
      items: [
        { id: 'sitem_1', name: 'Toor Dal', quantity: 2, unit: 'kg', status: 'PENDING', actualPrice: 0, note: '' },
        { id: 'sitem_2', name: 'Sunflower Cooking Oil', quantity: 2, unit: 'litre', status: 'PENDING', actualPrice: 0, note: '' },
        { id: 'sitem_3', name: 'Detergent Powder', quantity: 1, unit: 'pack (2kg)', status: 'PENDING', actualPrice: 0, note: '' },
        { id: 'sitem_4', name: 'LED Bulb 9W', quantity: 4, unit: 'piece', status: 'PENDING', actualPrice: 0, note: '' },
      ],
      createdAt: '2026-11-28T10:15:00.000Z',
      updatedAt: '2026-11-28T10:15:00.000Z',
    },
  ];

  const parcelRequests = [
    {
      id: 'pcl_401',
      senderId: 'user_lakshmi',
      senderName: 'Lakshmi Devi',
      senderPhone: '9876543211',
      parcelName: 'Water Pump Spare Impeller & Seals',
      description: 'Sealed cardboard box containing submersible pump coupling and rubber seals.',
      size: 'MEDIUM',
      weightKg: 4.5,
      handlingNotes: 'Keep dry, do not stack heavy sacks on top.',
      pickupLocation: 'Mangalagiri, Guntur',
      destinationLocation: 'Tenali, Guntur',
      receiverName: 'Kiran Kumar',
      receiverPhone: '9988776655',
      status: 'PENDING',
      driverId: null,
      driverName: null,
      createdAt: '2026-11-28T10:45:00.000Z',
      updatedAt: '2026-11-28T10:45:00.000Z',
    },
  ];

  const driverRoutes = [
    {
      id: 'rte_1',
      driverId: 'user_venkatesh',
      driverName: 'Venkatesh',
      originLocation: 'Mangalagiri',
      destinationLocation: 'Tenali',
      vehicleType: 'Cargo Auto (Up to 500 kg)',
      notes: 'Daily morning & afternoon trip via Duggirala',
      createdAt: '2026-11-28T07:30:00.000Z',
    },
    {
      id: 'rte_2',
      driverId: 'user_venkatesh',
      driverName: 'Venkatesh',
      originLocation: 'Guntur',
      destinationLocation: 'Tenali',
      vehicleType: 'Cargo Auto (Up to 500 kg)',
      notes: 'Evening return corridor',
      createdAt: '2026-11-27T16:00:00.000Z',
    },
  ];

  // Keyed by `${serviceType}_${referenceId}` to prevent concurrent double acceptance
  const driverAssignments = new Map();
  // Keyed by `${driverId}:${serviceType}:${referenceId}` for skipped items
  const driverSkips = new Set();

  function getUser(userId) {
    return users.find((u) => u.id === userId) || users[0];
  }

  function updateUser(userId, patch) {
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...patch };
    return users[idx];
  }

  function addAddress(userId, addr) {
    const user = users.find((u) => u.id === userId);
    if (!user) return null;
    const entry = {
      id: nextId('addr'),
      label: addr.label || addr.village,
      village: addr.village,
      mandal: addr.mandal || '',
      district: addr.district || '',
      state: addr.state || '',
      isDefault: Boolean(addr.isDefault),
    };
    if (entry.isDefault) {
      user.savedAddresses = user.savedAddresses.map((a) => ({ ...a, isDefault: false }));
    }
    user.savedAddresses = [entry, ...user.savedAddresses];
    return user.savedAddresses;
  }

  function listProducts({ query = '', category = '', village = '', mandal = '', district = '', state = '', sellerId = '' } = {}) {
    const q = String(query || '').trim().toLowerCase();
    const cat = String(category || '').trim().toLowerCase();
    return products.filter((p) => {
      if (sellerId && p.sellerId !== sellerId) return false;
      if (cat && cat !== 'all' && p.category.toLowerCase() !== cat) return false;
      if (state && p.state.toLowerCase() !== state.toLowerCase()) return false;
      if (district && p.district.toLowerCase() !== district.toLowerCase()) return false;
      if (mandal && p.mandal.toLowerCase() !== mandal.toLowerCase()) return false;
      if (village && p.village.toLowerCase() !== village.toLowerCase()) return false;
      if (!q) return true;
      const haystack = [p.title, p.titleTelugu, p.description, p.category, p.village, p.mandal, p.district, p.sellerName, p.businessName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (haystack.includes(q)) return true;
      const tokens = q.split(/\s+/).filter((t) => t.length > 1);
      return tokens.some((t) => haystack.includes(t));
    });
  }

  function createProduct(sellerId, payload) {
    const seller = getUser(sellerId);
    const now = new Date().toISOString();
    const product = {
      id: nextId('prod'),
      sellerId: seller.id,
      sellerName: seller.name,
      sellerPhone: seller.phone,
      businessName: payload.businessName || `${seller.name} Enterprise`,
      title: payload.title.trim(),
      titleTelugu: (payload.titleTelugu || payload.title).trim(),
      description: (payload.description || '').trim(),
      category: payload.category,
      price: Number(payload.price),
      quantity: Number(payload.quantity),
      unit: payload.unit.trim(),
      imageKey: payload.imageKey || 'marketplace',
      imageUrl: payload.imageUrl || '',
      village: payload.village,
      mandal: payload.mandal || '',
      district: payload.district || '',
      state: payload.state || 'Andhra Pradesh',
      isAvailable: Number(payload.quantity) > 0,
      createdAt: now,
      updatedAt: now,
    };
    products.unshift(product);
    return product;
  }

  function updateProduct(productId, actorId, patch) {
    const idx = products.findIndex((p) => p.id === productId);
    if (idx === -1) return { error: 'Product not found', status: 404 };
    if (products[idx].sellerId !== actorId) {
      return { error: 'Only the product seller can update this listing', status: 403 };
    }
    const nextQty = patch.quantity !== undefined ? Number(patch.quantity) : products[idx].quantity;
    products[idx] = {
      ...products[idx],
      ...patch,
      price: patch.price !== undefined ? Number(patch.price) : products[idx].price,
      quantity: nextQty,
      isAvailable: patch.isAvailable !== undefined ? Boolean(patch.isAvailable) : nextQty > 0,
      updatedAt: new Date().toISOString(),
    };
    return { data: products[idx] };
  }

  function createMarketplaceOrder(buyerId, payload) {
    const buyer = getUser(buyerId);
    const product = products.find((p) => p.id === payload.productId);
    if (!product) return { error: 'Product not found', status: 404 };
    if (!product.isAvailable || product.quantity <= 0) {
      return { error: 'Product is currently unavailable', status: 400 };
    }
    const qty = Number(payload.quantity);
    if (qty <= 0 || qty > product.quantity) {
      return { error: `Requested quantity must be between 1 and ${product.quantity}`, status: 400 };
    }
    if (product.sellerId === buyer.id) {
      return { error: 'You cannot place a buyer purchase request on your own listing', status: 400 };
    }

    const now = new Date().toISOString();
    const order = {
      id: nextId('ord'),
      buyerId: buyer.id,
      buyerName: buyer.name,
      buyerPhone: buyer.phone,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
      productId: product.id,
      productTitle: product.title,
      productTitleTelugu: product.titleTelugu,
      quantity: qty,
      unit: product.unit,
      unitPrice: product.price,
      totalPrice: qty * product.price,
      pickupLocation: [product.village, product.district].filter(Boolean).join(', '),
      dropLocation: payload.dropLocation.trim(),
      notes: (payload.notes || '').trim(),
      status: 'PENDING',
      needsDriver: Boolean(payload.needsDriver ?? true),
      driverId: null,
      driverName: null,
      createdAt: now,
      updatedAt: now,
    };
    marketplaceOrders.unshift(order);
    return { data: order };
  }

  function updateMarketplaceOrderStatus(orderId, actorId, nextStatus) {
    const idx = marketplaceOrders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { error: 'Order not found', status: 404 };
    const order = marketplaceOrders[idx];
    const allowed = MARKETPLACE_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      return { error: `Invalid transition from ${order.status} to ${nextStatus}`, status: 400 };
    }

    const isSellerAction = ['ACCEPTED', 'REJECTED', 'READY_FOR_PICKUP'].includes(nextStatus) && order.status === 'PENDING';
    const isSellerDispatch = nextStatus === 'READY_FOR_PICKUP' && order.status === 'ACCEPTED';
    if (isSellerAction || isSellerDispatch) {
      if (order.sellerId !== actorId) {
        return { error: 'Only the listing seller can accept, reject, or ready this order', status: 403 };
      }
      if (nextStatus === 'ACCEPTED' || nextStatus === 'READY_FOR_PICKUP') {
        const prod = products.find((p) => p.id === order.productId);
        if (prod && prod.quantity >= order.quantity && order.status === 'PENDING') {
          prod.quantity -= order.quantity;
          if (prod.quantity <= 0) prod.isAvailable = false;
        }
      }
    } else if (nextStatus === 'IN_TRANSIT' || nextStatus === 'DELIVERED') {
      if (order.driverId !== actorId && order.sellerId !== actorId) {
        return { error: 'Only the assigned driver or seller can update delivery progress', status: 403 };
      }
    }

    marketplaceOrders[idx] = {
      ...order,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    syncAssignmentStatus('MARKETPLACE', orderId, nextStatus);
    return { data: marketplaceOrders[idx] };
  }

  function createShoppingRequest(customerId, payload) {
    const customer = getUser(customerId);
    const now = new Date().toISOString();
    const request = {
      id: nextId('shop'),
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      title: payload.title.trim(),
      shoppingLocation: payload.shoppingLocation.trim(),
      deliveryLocation: payload.deliveryLocation.trim(),
      budgetCeiling: payload.budgetCeiling ? Number(payload.budgetCeiling) : 0,
      instructions: (payload.instructions || '').trim(),
      allowSubstitutions: Boolean(payload.allowSubstitutions),
      approvalStatus: 'NONE',
      actualTotal: 0,
      status: 'PENDING',
      sourceType: payload.sourceType || 'manual',
      driverId: null,
      driverName: null,
      items: payload.items.map((item) => ({
        id: nextId('sitem'),
        name: item.name.trim(),
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        status: 'PENDING',
        actualPrice: 0,
        note: (item.note || '').trim(),
      })),
      createdAt: now,
      updatedAt: now,
    };
    shoppingRequests.unshift(request);
    return { data: request };
  }

  function updateShoppingItems(requestId, actorId, itemsPatch) {
    const idx = shoppingRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) return { error: 'Shopping request not found', status: 404 };
    const req = shoppingRequests[idx];
    if (req.driverId !== actorId && req.customerId !== actorId) {
      return { error: 'Only the assigned driver or customer can update shopping items', status: 403 };
    }

    const updatedItems = req.items.map((item) => {
      const patch = itemsPatch.find((p) => p.id === item.id);
      if (!patch) return item;
      return {
        ...item,
        status: patch.status || item.status,
        actualPrice: patch.actualPrice !== undefined ? Number(patch.actualPrice) : item.actualPrice,
        note: patch.note !== undefined ? String(patch.note) : item.note,
      };
    });

    const actualTotal = updatedItems.reduce((sum, item) => sum + Number(item.actualPrice || 0), 0);
    const hasPendingApproval = updatedItems.some(
      (i) => i.status === 'UNAVAILABLE' || i.status === 'SUBSTITUTE_PROPOSED'
    ) || (req.budgetCeiling > 0 && actualTotal > req.budgetCeiling);

    shoppingRequests[idx] = {
      ...req,
      items: updatedItems,
      actualTotal,
      approvalStatus: hasPendingApproval && req.approvalStatus !== 'APPROVED' ? 'APPROVAL_NEEDED' : req.approvalStatus,
      status: hasPendingApproval && req.approvalStatus !== 'APPROVED' ? 'APPROVAL_NEEDED' : req.status,
      updatedAt: new Date().toISOString(),
    };
    return { data: shoppingRequests[idx] };
  }

  function approveShoppingVariance(requestId, actorId, decision) {
    const idx = shoppingRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) return { error: 'Shopping request not found', status: 404 };
    const req = shoppingRequests[idx];
    if (req.customerId !== actorId) {
      return { error: 'Only the customer can approve or decline substitutions/price changes', status: 403 };
    }
    const nextStatus = decision === 'APPROVED' ? 'SHOPPING' : 'CANCELLED';
    shoppingRequests[idx] = {
      ...req,
      approvalStatus: decision,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    return { data: shoppingRequests[idx] };
  }

  function updateShoppingStatus(requestId, actorId, nextStatus) {
    const idx = shoppingRequests.findIndex((r) => r.id === requestId);
    if (idx === -1) return { error: 'Shopping request not found', status: 404 };
    const req = shoppingRequests[idx];
    const allowed = SHOPPING_TRANSITIONS[req.status] || [];
    if (!allowed.includes(nextStatus)) {
      return { error: `Invalid transition from ${req.status} to ${nextStatus}`, status: 400 };
    }
    if (nextStatus === 'CANCELLED' && req.customerId !== actorId) {
      return { error: 'Only the customer can cancel a pending request', status: 403 };
    }
    if (nextStatus !== 'CANCELLED' && req.driverId !== actorId) {
      return { error: 'Only the assigned driver can advance shopping status', status: 403 };
    }
    if (nextStatus === 'PURCHASED' && req.approvalStatus === 'APPROVAL_NEEDED') {
      return { error: 'Customer approval is required before completing purchase with variance', status: 400 };
    }

    shoppingRequests[idx] = {
      ...req,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    syncAssignmentStatus('SHOPPING', requestId, nextStatus);
    return { data: shoppingRequests[idx] };
  }

  function createParcelRequest(senderId, payload) {
    const sender = getUser(senderId);
    const now = new Date().toISOString();
    const parcel = {
      id: nextId('pcl'),
      senderId: sender.id,
      senderName: sender.name,
      senderPhone: sender.phone,
      parcelName: payload.parcelName.trim(),
      description: (payload.description || '').trim(),
      size: payload.size,
      weightKg: Number(payload.weightKg),
      handlingNotes: (payload.handlingNotes || '').trim(),
      pickupLocation: payload.pickupLocation.trim(),
      destinationLocation: payload.destinationLocation.trim(),
      receiverName: payload.receiverName.trim(),
      receiverPhone: payload.receiverPhone.trim(),
      status: 'PENDING',
      driverId: null,
      driverName: null,
      createdAt: now,
      updatedAt: now,
    };
    parcelRequests.unshift(parcel);
    return { data: parcel };
  }

  function updateParcelStatus(parcelId, actorId, nextStatus) {
    const idx = parcelRequests.findIndex((p) => p.id === parcelId);
    if (idx === -1) return { error: 'Parcel request not found', status: 404 };
    const parcel = parcelRequests[idx];
    const allowed = PARCEL_TRANSITIONS[parcel.status] || [];
    if (!allowed.includes(nextStatus)) {
      return { error: `Invalid transition from ${parcel.status} to ${nextStatus}`, status: 400 };
    }
    if (nextStatus === 'CANCELLED') {
      if (parcel.senderId !== actorId) {
        return { error: 'Only the sender can cancel a pending parcel request', status: 403 };
      }
    } else if (parcel.driverId !== actorId) {
      return { error: 'Only the assigned driver can update parcel transit status', status: 403 };
    }

    parcelRequests[idx] = {
      ...parcel,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    syncAssignmentStatus('PARCEL', parcelId, nextStatus);
    return { data: parcelRequests[idx] };
  }

  function saveDriverRoute(driverId, payload) {
    const driver = getUser(driverId);
    const route = {
      id: nextId('rte'),
      driverId: driver.id,
      driverName: driver.name,
      originLocation: payload.originLocation.trim(),
      destinationLocation: payload.destinationLocation.trim(),
      vehicleType: (payload.vehicleType || 'Cargo Auto').trim(),
      notes: (payload.notes || '').trim(),
      createdAt: new Date().toISOString(),
    };
    // Deduplicate same origin -> destination to keep recent list clean
    const existingIdx = driverRoutes.findIndex(
      (r) =>
        r.driverId === driver.id &&
        r.originLocation.toLowerCase() === route.originLocation.toLowerCase() &&
        r.destinationLocation.toLowerCase() === route.destinationLocation.toLowerCase()
    );
    if (existingIdx !== -1) driverRoutes.splice(existingIdx, 1);
    driverRoutes.unshift(route);
    return route;
  }

  function matchesRouteCorridor(pickup, drop, origin, destination) {
    const p = (pickup || '').toLowerCase();
    const d = (drop || '').toLowerCase();
    const o = (origin || '').trim().toLowerCase();
    const dest = (destination || '').trim().toLowerCase();
    const originMatch = !o || p.includes(o);
    const destMatch = !dest || d.includes(dest);
    if (originMatch && destMatch) return 'EXACT_CORRIDOR';
    if (originMatch || destMatch) return 'PARTIAL_CORRIDOR';
    return null;
  }

  function discoverDriverRequests({ driverId, origin = '', destination = '', serviceType = 'ALL', includeAll = false } = {}) {
    const results = [];

    const pushIfCompatible = (type, item, pickup, drop, title, subtitle, meta) => {
      if (serviceType !== 'ALL' && serviceType !== type) return;
      if (driverSkips.has(`${driverId}:${type}:${item.id}`)) return;
      const compatibility = matchesRouteCorridor(pickup, drop, origin, destination);
      if (!includeAll && (origin || destination) && compatibility !== 'EXACT_CORRIDOR') return;
      results.push({
        id: item.id,
        serviceType: type,
        title,
        subtitle,
        pickupLocation: pickup,
        destinationLocation: drop,
        status: item.status,
        compatibility: compatibility || 'OUTSIDE_CORRIDOR',
        createdAt: item.createdAt,
        meta,
        raw: item,
      });
    };

    for (const ord of marketplaceOrders) {
      if (ord.status === 'READY_FOR_PICKUP' && !ord.driverId) {
        pushIfCompatible(
          'MARKETPLACE',
          ord,
          ord.pickupLocation,
          ord.dropLocation,
          ord.productTitle,
          `Seller: ${ord.sellerName} · Buyer: ${ord.buyerName}`,
          `${ord.quantity} ${ord.unit} · ₹${ord.totalPrice}`
        );
      }
    }

    for (const req of shoppingRequests) {
      if (req.status === 'PENDING' && !req.driverId) {
        pushIfCompatible(
          'SHOPPING',
          req,
          req.shoppingLocation,
          req.deliveryLocation,
          req.title,
          `Customer: ${req.customerName} · ${req.items.length} items`,
          req.budgetCeiling ? `Budget cap: ₹${req.budgetCeiling}` : `${req.items.length} items`
        );
      }
    }

    for (const pcl of parcelRequests) {
      if (pcl.status === 'PENDING' && !pcl.driverId) {
        pushIfCompatible(
          'PARCEL',
          pcl,
          pcl.pickupLocation,
          pcl.destinationLocation,
          pcl.parcelName,
          `Sender: ${pcl.senderName} → Receiver: ${pcl.receiverName}`,
          `${pcl.size} · ${pcl.weightKg} kg`
        );
      }
    }

    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function acceptDriverRequest(driverId, serviceType, referenceId) {
    const driver = getUser(driverId);
    const lockKey = `${serviceType}_${referenceId}`;
    const existingLock = driverAssignments.get(lockKey);
    if (existingLock && existingLock.status !== 'RELEASED') {
      return { error: 'This request has already been accepted by another driver', status: 409 };
    }

    let record = null;
    if (serviceType === 'MARKETPLACE') {
      const ord = marketplaceOrders.find((o) => o.id === referenceId);
      if (!ord) return { error: 'Marketplace order not found', status: 404 };
      if (ord.status !== 'READY_FOR_PICKUP' || ord.driverId) {
        return { error: 'Order is no longer available for driver acceptance', status: 409 };
      }
      ord.driverId = driver.id;
      ord.driverName = driver.name;
      ord.status = 'ACCEPTED';
      ord.updatedAt = new Date().toISOString();
      record = ord;
    } else if (serviceType === 'SHOPPING') {
      const req = shoppingRequests.find((r) => r.id === referenceId);
      if (!req) return { error: 'Shopping request not found', status: 404 };
      if (req.status !== 'PENDING' || req.driverId) {
        return { error: 'Shopping request is already claimed or closed', status: 409 };
      }
      req.driverId = driver.id;
      req.driverName = driver.name;
      req.status = 'ACCEPTED';
      req.updatedAt = new Date().toISOString();
      record = req;
    } else if (serviceType === 'PARCEL') {
      const pcl = parcelRequests.find((p) => p.id === referenceId);
      if (!pcl) return { error: 'Parcel request not found', status: 404 };
      if (pcl.status !== 'PENDING' || pcl.driverId) {
        return { error: 'Parcel request is already claimed or closed', status: 409 };
      }
      pcl.driverId = driver.id;
      pcl.driverName = driver.name;
      pcl.status = 'ACCEPTED';
      pcl.updatedAt = new Date().toISOString();
      record = pcl;
    } else {
      return { error: 'Unsupported service type', status: 400 };
    }

    const assignment = {
      id: lockKey,
      driverId: driver.id,
      driverName: driver.name,
      serviceType,
      referenceId,
      status: 'ACCEPTED',
      acceptedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    driverAssignments.set(lockKey, assignment);
    return { data: { assignment, record } };
  }

  function skipDriverRequest(driverId, serviceType, referenceId) {
    driverSkips.add(`${driverId}:${serviceType}:${referenceId}`);
    return { skipped: true };
  }

  function syncAssignmentStatus(serviceType, referenceId, status) {
    const lockKey = `${serviceType}_${referenceId}`;
    const existing = driverAssignments.get(lockKey);
    if (existing) {
      driverAssignments.set(lockKey, {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  function listDriverAssignments(driverId) {
    const items = [];
    for (const ord of marketplaceOrders) {
      if (ord.driverId === driverId) {
        items.push({
          serviceType: 'MARKETPLACE',
          id: ord.id,
          title: ord.productTitle,
          pickupLocation: ord.pickupLocation,
          destinationLocation: ord.dropLocation,
          status: ord.status,
          updatedAt: ord.updatedAt,
          raw: ord,
        });
      }
    }
    for (const req of shoppingRequests) {
      if (req.driverId === driverId) {
        items.push({
          serviceType: 'SHOPPING',
          id: req.id,
          title: req.title,
          pickupLocation: req.shoppingLocation,
          destinationLocation: req.deliveryLocation,
          status: req.status,
          updatedAt: req.updatedAt,
          raw: req,
        });
      }
    }
    for (const pcl of parcelRequests) {
      if (pcl.driverId === driverId) {
        items.push({
          serviceType: 'PARCEL',
          id: pcl.id,
          title: pcl.parcelName,
          pickupLocation: pcl.pickupLocation,
          destinationLocation: pcl.destinationLocation,
          status: pcl.status,
          updatedAt: pcl.updatedAt,
          raw: pcl,
        });
      }
    }
    return items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  return {
    users,
    products,
    marketplaceOrders,
    shoppingRequests,
    parcelRequests,
    driverRoutes,
    getUser,
    updateUser,
    addAddress,
    listProducts,
    createProduct,
    updateProduct,
    createMarketplaceOrder,
    updateMarketplaceOrderStatus,
    createShoppingRequest,
    updateShoppingItems,
    approveShoppingVariance,
    updateShoppingStatus,
    createParcelRequest,
    updateParcelStatus,
    saveDriverRoute,
    discoverDriverRequests,
    acceptDriverRequest,
    skipDriverRequest,
    listDriverAssignments,
  };
}

const defaultStore = createDataStore();

module.exports = {
  createDataStore,
  defaultStore,
  MARKETPLACE_TRANSITIONS,
  SHOPPING_TRANSITIONS,
  PARCEL_TRANSITIONS,
};
