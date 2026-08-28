import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    // Pastikan nilai enum SUPERADMIN ada di tipe "Role" (aman diulang)
    await client.query(`ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPERADMIN'`);

    // ALTER TYPE ... ADD VALUE tidak bisa dipakai di transaksi yang sama utk update,
    // jadi jalankan update di statement terpisah setelah commit implisit di atas.
    await client.query(`
      UPDATE "User" SET role = 'SUPERADMIN', "updatedAt" = NOW()
      WHERE email = 'tfauzyy@mail.com' OR name ILIKE 'tfauzyy'
    `);
    await client.query(`
      UPDATE "User" SET role = 'ADMIN', "updatedAt" = NOW()
      WHERE email = 'amrhdla@mail.com' OR name ILIKE 'amrhdla'
    `);

    const res = await client.query(`
      SELECT u.email, u.name, u.role, u.status, u."coupleId",
             cu.role AS couple_role, c."pairCode", c.status AS couple_status
      FROM "User" u
      LEFT JOIN "CoupleUser" cu ON cu."userId" = u.id
      LEFT JOIN "Couple" c ON c.id = u."coupleId"
      WHERE u.email IN ('tfauzyy@mail.com', 'amrhdla@mail.com')
      ORDER BY u.email
    `);

    console.log('=== Status akun setelah update ===');
    for (const r of res.rows) {
      console.log(`  ${r.email} (${r.name})`);
      console.log(`    app role     : ${r.role}`);
      console.log(`    couple role  : ${r.couple_role ?? '(belum tergabung couple)'}`);
      console.log(`    pairCode     : ${r.pairCode ?? '-'} (${r.couple_status ?? '-'})`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
