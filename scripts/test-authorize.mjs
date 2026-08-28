import { config } from 'dotenv';
config({ path: '.env.local' });

import { PrismaClient } from '@prisma/client';
import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import ws from 'ws';
import bcrypt from 'bcryptjs';

neonConfig.webSocketConstructor = ws;

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function tryLogin(identifier, password) {
  console.log(`\n=== Coba login: "${identifier}" ===`);
  try {
    const user = await prisma.user.findUnique({ where: { email: identifier } })
      || await prisma.user.findFirst({ where: { name: { equals: identifier, mode: 'insensitive' } } });

    if (!user) { console.log('  -> user TIDAK ditemukan'); return; }
    console.log(`  -> ditemukan: email=${user.email} name=${user.name} hasHash=${Boolean(user.passwordHash)}`);
    if (!user.passwordHash) { console.log('  -> passwordHash kosong'); return; }

    const ok = await bcrypt.compare(password, user.passwordHash);
    console.log(`  -> password cocok: ${ok}`);
  } catch (e) {
    console.log(`  -> ERROR saat lookup/compare: ${e.constructor.name}: ${e.message}`);
  }
}

async function main() {
  await tryLogin('tfauzyy', 'pdace30');
  await tryLogin('amrhdla', 'pdace30');
  await tryLogin('tfauzyy@mail.com', 'pdace30');
}

main()
  .catch((e) => { console.error('FATAL:', e.message); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
