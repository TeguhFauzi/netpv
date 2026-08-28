import { config } from 'dotenv';
config({ path: '.env.local' });

import { PrismaClient } from '@prisma/client';
import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import ws from 'ws';
import bcrypt from 'bcryptjs';

neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash('pdace30', 10);

  // Create couple
  const couple = await prisma.couple.create({
    data: {
      pairCode: 'DUAL01',
      status: 'PAIRED',
    },
  });

  // Create User 1: tfauzyy (husband)
  const user1 = await prisma.user.create({
    data: {
      email: 'tfauzyy@mail.com',
      name: 'tfauzyy',
      passwordHash,
      role: 'SUPERADMIN',
      coupleId: couple.id,
    },
  });

  // Link to couple as husband
  await prisma.coupleUser.create({
    data: {
      coupleId: couple.id,
      userId: user1.id,
      role: 'HUSBAND',
    },
  });

  // Create User 2: amrhdla (wife)
  const user2 = await prisma.user.create({
    data: {
      email: 'amrhdla@mail.com',
      name: 'amrhdla',
      passwordHash,
      role: 'ADMIN',
      coupleId: couple.id,
    },
  });

  // Link to couple as wife
  await prisma.coupleUser.create({
    data: {
      coupleId: couple.id,
      userId: user2.id,
      role: 'WIFE',
    },
  });

  console.log('✅ Users created successfully!');
  console.log('  - tfauzyy@gmail.com (Husband)');
  console.log('  - amrhdla@gmail.com (Wife)');
  console.log('  - Password: pdace30');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });