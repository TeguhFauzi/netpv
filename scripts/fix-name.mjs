import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    // Tampilkan seluruh nama user dulu untuk inspeksi.
    const before = await client.query(`
      SELECT id, email, name FROM "User" ORDER BY email
    `);
    console.log('=== Nama user saat ini ===');
    for (const r of before.rows) {
      console.log(`  ${r.email} -> "${r.name}"`);
    }

    // Perbaiki nama yang punya huruf kapital agar jadi huruf kecil semua,
    // hanya untuk baris yang benar-benar berubah.
    const res = await client.query(`
      UPDATE "User"
      SET name = LOWER(name), "updatedAt" = NOW()
      WHERE name IS NOT NULL AND name <> LOWER(name)
      RETURNING email, name
    `);

    console.log('\n=== Nama yang diperbaiki ===');
    if (res.rowCount === 0) {
      console.log('  (tidak ada yang perlu diubah)');
    } else {
      for (const r of res.rows) {
        console.log(`  ${r.email} -> "${r.name}"`);
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
