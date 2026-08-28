import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const users = await client.query(`
      SELECT id, email, name FROM "User"
      WHERE email IN ('tfauzyy@mail.com', 'amrhdla@mail.com')
      ORDER BY email
    `);
    if (users.rows.length !== 2) {
      throw new Error(`Diharapkan 2 user, ditemukan ${users.rows.length}`);
    }
    const amr = users.rows.find((u) => u.email === 'amrhdla@mail.com');
    const tfa = users.rows.find((u) => u.email === 'tfauzyy@mail.com');

    // Pakai couple yang sudah ada bila ada; jika tidak, buat baru
    let couple = await client.query(`SELECT id, "pairCode" FROM "Couple" LIMIT 1`);
    let coupleId;
    if (couple.rows.length > 0) {
      coupleId = couple.rows[0].id;
      await client.query(`UPDATE "Couple" SET status = 'PAIRED', "updatedAt" = NOW() WHERE id = $1`, [coupleId]);
    } else {
      const created = await client.query(`
        INSERT INTO "Couple" ("id", "pairCode", "status", "createdAt", "updatedAt")
        VALUES (gen_random_uuid()::text, 'DUAL01', 'PAIRED', NOW(), NOW())
        RETURNING id
      `);
      coupleId = created.rows[0].id;
    }

    // Tautkan kedua user ke couple
    await client.query(`UPDATE "User" SET "coupleId" = $1, "updatedAt" = NOW() WHERE id = ANY($2)`, [coupleId, [amr.id, tfa.id]]);

    // Buat entri CoupleUser (HUSBAND = tfauzyy, WIFE = amrhdla) - idempoten
    await client.query(`
      INSERT INTO "CoupleUser" ("id", "coupleId", "userId", "role", "createdAt")
      VALUES (gen_random_uuid()::text, $1, $2, 'HUSBAND', NOW())
      ON CONFLICT ("coupleId", "userId") DO UPDATE SET role = EXCLUDED.role
    `, [coupleId, tfa.id]);
    await client.query(`
      INSERT INTO "CoupleUser" ("id", "coupleId", "userId", "role", "createdAt")
      VALUES (gen_random_uuid()::text, $1, $2, 'WIFE', NOW())
      ON CONFLICT ("coupleId", "userId") DO UPDATE SET role = EXCLUDED.role
    `, [coupleId, amr.id]);

    await client.query('COMMIT');

    const res = await client.query(`
      SELECT u.email, u.name, u.role AS app_role, cu.role AS couple_role, c."pairCode", c.status
      FROM "User" u
      JOIN "CoupleUser" cu ON cu."userId" = u.id
      JOIN "Couple" c ON c.id = cu."coupleId"
      ORDER BY u.email
    `);
    console.log('=== Couple terpasang ===');
    for (const r of res.rows) {
      console.log(`  ${r.email} (${r.name}) | app=${r.app_role} | couple=${r.couple_role} | pairCode=${r.pairCode} (${r.status})`);
    }
  } catch (e) {
    await client.query('ROLLBACK');
    console.log('ERROR code:', e.code, '| message:', e.message, '| detail:', e.detail, '| where:', e.where);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => console.log('FATAL:', e.code, '|', e.message, '|', e.stack));
