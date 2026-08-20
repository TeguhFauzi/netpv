const { PrismaClient } = require('@prisma/client');
const { Pool, neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const ws = require('ws');
const bcrypt = require('bcryptjs');

// Load env
require('dotenv').config({ path: '.env.local' });
neonConfig.webSocketConstructor = ws;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is missing');

  const pool = new Pool({ connectionString });
  const adapter = new PrismaNeon(pool);
  const prisma = new PrismaClient({ adapter });

  console.log('Seeding database...');

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@isp.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

  // Check if admin exists
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail }
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const admin = await prisma.user.create({
      data: {
        name: 'Super Admin',
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
      }
    });
    console.log(`Admin created: ${admin.email}`);
  } else {
    console.log(`Admin already exists: ${existingAdmin.email}`);
  }

  // Create some default packages
  const existingPackage = await prisma.package.findFirst();
  if (!existingPackage) {
    await prisma.package.createMany({
      data: [
        { name: 'Basic Home', speedMbps: 20, price: 200000, description: 'Cocok untuk 1-3 perangkat' },
        { name: 'Family Pro', speedMbps: 50, price: 350000, description: 'Cocok untuk 4-7 perangkat' },
        { name: 'Gamer Ultra', speedMbps: 100, price: 500000, description: 'Ping rendah, no lag!' },
      ]
    });
    console.log('Default packages created.');
  } else {
    console.log('Packages already exist.');
  }

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
