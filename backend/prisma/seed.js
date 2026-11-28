
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  try {
/**
 * Prisma Seed Script for GramaLink
 * Creates sample database records for testing buyer/seller/driver identities.
 * Can be run repeatedly without creating duplicate records.
 * Run with: prisma migrate dev --seed
 */
exports.up = async () => {
// 1. Create Roles (upsert by role_name which is @unique)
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

    // 2. Create Users (upsert by phone which is @unique)
    const buyerUser = await prisma.users.upsert({
      where: { phone: '9876501234' },
      update: { name: 'Buyer User' },
      create: { name: 'Buyer User', phone: '9876501234' },
    });
    const sellerUser = await prisma.users.upsert({
      where: { phone: '9876501235' },
      update: { name: 'Seller User' },
      create: { name: 'Seller User', phone: '9876501235' },
    });
    const driverUser = await prisma.users.upsert({
      where: { phone: '9876501236' },
      update: { name: 'Driver User' },
      create: { name: 'Driver User', phone: '9876501236' },
    });

    // Assign roles (skipDuplicates to avoid duplicates on re-run)
const upsertUserAddress = async (userId, addressData) => {
      const existing = await prisma.user_address.findFirst({
        where: { user_id: userId },
      });
      if (existing) {
        await prisma.user_address.update({
          where: { address_id: existing.address_id },
          data: addressData,
        });
      } else {
        await prisma.user_address.create({
          data: { user_id: userId, ...addressData },
        });
      }
    };

    upsertUserAddress(buyerUser.user_id, {
      village: 'Tenali',
      mandal: 'Tenali',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      pincode: '522001',
      address_line: 'Door No. 1-10-50, Tenali',
      is_default: true,
    });
const upsertProduct = async (productData) => {
      const existing = await prisma.products.findFirst({
        where: {
          product_name: productData.product_name,
          seller_id: productData.seller_id,
        },
      });
      if (existing) {
        await prisma.products.update({
          where: { product_id: existing.product_id },
          data: productData,
        });
        return existing.product_id;
      } else {
        const newProduct = await prisma.products.create({
          data: productData,
        });
        return newProduct.product_id;
      }
    };

    // Capture product IDs for later use (delivery requests, etc.)
    const riceProductId = await upsertProduct({
      product_name: 'Sona Masoori Rice',
      category: 'Grains',
      price: 56,
      available_quantity: 250,
      village: 'Mangalagiri',
      status: 'ACTIVE',
      seller_id: sellerUser.user_id,
// 5. Create Delivery Requests (findFirst by buyer_id + product_id + quantity, then update or create)
    const upsertDeliveryRequest = async (requestData) => {
      const existing = await prisma.delivery_requests.findFirst({
        where: {
          buyer_id: requestData.buyer_id,
          product_id: requestData.product_id,
          quantity: requestData.quantity,
        },
      });
      if (existing) {
        await prisma.delivery_requests.update({
          where: { request_id: existing.request_id },
          data: requestData,
        });
      } else {
        await prisma.delivery_requests.create({
          data: requestData,
        });
      }
    };

    upsertDeliveryRequest({
      buyer_id: buyerUser.user_id,
      product_id: riceProductId,
      quantity: 5,
// 6. Create Driver Routes (findFirst by driver_id + source + destination, then update or create)
    const existingRoute = await prisma.driver_routes.findFirst({
      where: {
        driver_id: driverUser.user_id,
        source_location: 'Mangalagiri',
        destination_location: 'Tenali',
      },
    });
    if (existingRoute) {
      await prisma.driver_routes.update({
        where: { route_id: existingRoute.route_id },
        data: {
          source_location: 'Mangalagiri',
          destination_location: 'Tenali',
        },
      });
    } else {
      await prisma.driver_routes.create({
        data: {
          driver_id: driverUser.user_id,
          source_location: 'Mangalagiri',
          destination_location: 'Tenali',
        },
      });
    }

    console.log('Database seeded successfully!');
    console.log(`Buyer ID: ${buyerUser.user_id}`);
    console.log(`Seller ID: ${sellerUser.user_id}`);
    console.log(`Driver ID: ${driverUser.user_id}`);
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
};

exports.up();
//
// };
      