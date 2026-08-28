import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
import bcrypt from 'bcryptjs';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Kandidat password yang muncul di script seed project
const CANDIDATES = ['pdace30'];

async function main() {
  const client = await pool.connect();
  try {
    const res = await client.query(`
      SELECT email, name, "passwordHash"
      FROM "User"
      WHERE email IN ('tfauzyy@mail.com', 'amrhdla@mail.com',
                      'tfauzyy@gmail.com', 'amrhdla@gmail.com')
    `);

    for (const u of res.rows) {
      let matched = null;
      if (u.passwordHash) {
        for (const c of CANDIDATES) {
          if (await bcrypt.compare(c, u.passwordHash)) { matched = c; break; }
        }
      }
      console.log(`email=${u.email} name=${u.name}`);
      console.log(`  hash prefix : ${u.passwordHash ? u.passwordHash.slice(0, 7) : '(kosong)'}`);
      console.log(`  password cocok: ${matched ?? 'TIDAK ada kandidat yang cocok'}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
