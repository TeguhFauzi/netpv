import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    // Inspect the actual columns of the User table
    const cols = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'User'
      ORDER BY ordinal_position
    `);
    console.log('=== Kolom tabel "User" ===');
    for (const c of cols.rows) {
      console.log(`  - ${c.column_name} (${c.data_type}, nullable=${c.is_nullable})`);
    }

    const hasPasswordHash = cols.rows.some((c) => c.column_name === 'passwordHash');
    const hasPassword = cols.rows.some((c) => c.column_name === 'password');

    // Look up the two target accounts
    const res = await client.query(`
      SELECT id, email, name, role, status,
             ${hasPasswordHash ? `("passwordHash" IS NOT NULL) AS has_password_hash` : `false AS has_password_hash`},
             ${hasPassword ? `("password" IS NOT NULL) AS has_password_col` : `false AS has_password_col`}
      FROM "User"
      WHERE email IN ('tfauzyy@gmail.com', 'amrhdla@gmail.com')
         OR name ILIKE 'tfauzyy' OR name ILIKE 'amrhdla'
    `);

    console.log('\n=== Hasil pencarian akun ===');
    if (res.rows.length === 0) {
      console.log('  TIDAK DITEMUKAN akun tfauzyy maupun amrhdla.');
    } else {
      for (const u of res.rows) {
        console.log(`  - email=${u.email} name=${u.name} role=${u.role} status=${u.status} passwordHash?=${u.has_password_hash} password?=${u.has_password_col}`);
      }
    }

    const total = await client.query('SELECT COUNT(*)::int AS n FROM "User"');
    console.log(`\nTotal user di database: ${total.rows[0].n}`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error('ERROR:', e.message);
  process.exit(1);
});
