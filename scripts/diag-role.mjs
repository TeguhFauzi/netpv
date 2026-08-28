import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    const r = await client.query(`SELECT unnest(enum_range(NULL::"Role")) AS v`);
    console.log('Nilai enum Role saat ini:', r.rows.map((x) => x.v).join(', '));
  } catch (e) {
    console.log('ERR baca enum -> code:', e.code, '| msg:', e.message);
  }

  try {
    await client.query(`ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPERADMIN'`);
    console.log('ALTER TYPE SUPERADMIN: ok');
  } catch (e) {
    console.log('ERR alter -> code:', e.code, '| msg:', e.message, '| detail:', e.detail);
  }

  client.release();
  await pool.end();
}

main().catch((e) => console.log('FATAL:', e.code, e.message));
