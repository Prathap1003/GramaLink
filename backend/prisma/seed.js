const { loadProjectEnv } = require('../src/config/loadEnv');

loadProjectEnv();

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// --------------------------------------------------
// Helper: Create or update a user's address
// --------------------------------------------------
async function upsertUserAddress(userId, addressData) {
  const existing = await prisma.user_address.findFirst({
    where: { user_id: userId },
  });

  if (existing) {
    return prisma.user_address.update({
      where: { address_id: existing.address_id },
      data: addressData,
    });
  }

  return prisma.user_address.create({
    data: {
      user_id: userId,
      ...addressData,
    },
  });
}

// --------------------------------------------------
// Helper: Create or update a seller's product
// --------------------------------------------------
async function upsertProduct(productData) {
  const existing = await prisma.products.findFirst({
    where: {
      product_name: productData.product_name,
      seller_id: productData.seller_id,
    },
  });

  if (existing) {
    const updated = await prisma.products.update({
      where: { product_id: existing.product_id },
      data: productData,
    });

    return updated.product_id;
  }

  const created = await prisma.products.create({
    data: productData,
  });

  return created.product_id;
}

// --------------------------------------------------
// Helper: Create or update a delivery request
// --------------------------------------------------
async function upsertDeliveryRequest(requestData) {
  const existing = await prisma.delivery_requests.findFirst({
    where: {
      buyer_id: requestData.buyer_id,
      product_id: requestData.product_id,
      quantity: requestData.quantity,
    },
  });

  if (existing) {
    return prisma.delivery_requests.update({
      where: { request_id: existing.request_id },
      data: requestData,
    });
  }

  return prisma.delivery_requests.create({
    data: requestData,
  });
}

// --------------------------------------------------
// Helper: Create or update a driver's route
// --------------------------------------------------
async function upsertDriverRoute(driverId, source, destination) {
  const existing = await prisma.driver_routes.findFirst({
    where: {
      driver_id: driverId,
      source_location: source,
      destination_location: destination,
    },
  });

  if (existing) {
    return prisma.driver_routes.update({
      where: { route_id: existing.route_id },
      data: {
        source_location: source,
        destination_location: destination,
      },
    });
  }

  return prisma.driver_routes.create({
    data: {
      driver_id: driverId,
      source_location: source,
      destination_location: destination,
    },
  });
}

// --------------------------------------------------
// Main seed function
// --------------------------------------------------
async function main() {
  console.log('Starting GramaLink database seeding...');

  // 1. Create roles
  const sellerRole = await prisma.roles.upsert({
    where: { role_name: 'seller' },
    update: {},
    create: { role_name: 'seller' },
  });

  const buyerRole = await prisma.roles.upsert({
    where: { role_name: 'buyer' },
    update: {},
    create: { role_name: 'buyer' },
  });

  const driverRole = await prisma.roles.upsert({
    where: { role_name: 'driver' },
    update: {},
    create: { role_name: 'driver' },
  });

  // 2. Create demo users
  const buyerUser = await prisma.users.upsert({
    where: { phone: '9876501234' },
    update: { name: 'Buyer User', external_id: 'user_buyer_seed' },
    create: {
      external_id: 'user_buyer_seed',
      name: 'Buyer User',
      phone: '9876501234',
    },
  });

  const sellerUser = await prisma.users.upsert({
    where: { phone: '9876501235' },
    update: { name: 'Seller User', external_id: 'user_seller_seed' },
    create: {
      external_id: 'user_seller_seed',
      name: 'Seller User',
      phone: '9876501235',
    },
  });

  const driverUser = await prisma.users.upsert({
    where: { phone: '9876501236' },
    update: { name: 'Driver User', external_id: 'user_driver_seed' },
    create: {
      external_id: 'user_driver_seed',
      name: 'Driver User',
      phone: '9876501236',
    },
  });

  // 3. Assign roles to users
  await prisma.user_roles.createMany({
    data: [
      {
        user_id: buyerUser.user_id,
        role_id: buyerRole.role_id,
      },
      {
        user_id: sellerUser.user_id,
        role_id: sellerRole.role_id,
      },
      {
        user_id: driverUser.user_id,
        role_id: driverRole.role_id,
      },
    ],
    skipDuplicates: true,
  });

  // 4. Create buyer address
  const buyerAddress = await upsertUserAddress(buyerUser.user_id, {
    village: 'Tenali',
    mandal: 'Tenali',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    pincode: '522001',
    address_line: 'Door No. 1-10-50, Tenali',
    is_default: true,
  });

  // 5. Create seller address
  const sellerAddress = await upsertUserAddress(sellerUser.user_id, {
    village: 'Mangalagiri',
    mandal: 'Mangalagiri',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    pincode: '522503',
    address_line: 'Mangalagiri Main Road',
    is_default: true,
  });

  // 6. Create sample product
  const riceProductId = await upsertProduct({
    product_name: 'Sona Masoori Rice',
    description: 'Aged Grade-A paddy milled rice.',
    price: 56,
    available_quantity: 250,
    village: 'Mangalagiri',
    status: 'ACTIVE',
    seller_id: sellerUser.user_id,
  });

  // 7. Create sample delivery request
  await upsertDeliveryRequest({
    buyer_id: buyerUser.user_id,
    product_id: riceProductId,
    pickup_address_id: sellerAddress.address_id,
    delivery_address_id: buyerAddress.address_id,
    quantity: 5,
    unit_price_at_request: 56,
    status: 'PENDING',
  });

  // 8. Create driver's route
  await upsertDriverRoute(
    driverUser.user_id,
    'Mangalagiri',
    'Tenali'
  );

  // 9. Display results
  console.log('\nGramaLink database seeded successfully!');
  console.log('----------------------------------------');
  console.log(`Buyer ID:  ${buyerUser.user_id}`);
  console.log(`Seller ID: ${sellerUser.user_id}`);
  console.log(`Driver ID: ${driverUser.user_id}`);
  console.log(`Rice Product ID: ${riceProductId}`);
  console.log('----------------------------------------');
}

// --------------------------------------------------
// Execute and disconnect safely
// --------------------------------------------------
main()
  .catch((error) => {
    console.error('GramaLink seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
