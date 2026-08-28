import { config } from 'dotenv';
config({ path: '.env.local' });

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  const passwordHash = '$2b$10$LrLy1YzBpjmfNYQrT.wOHuW4O14KWEIKPpUKVhkkGRBpqxjUyu8Lm'; // pdace30

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    // Create couple
    const coupleResult = await client.query(`
      INSERT INTO "Couple" ("pairCode", "status", "createdAt")
      VALUES ('DUAL01', 'PAIRED', NOW())
      RETURNING id
    `);
    const coupleId = coupleResult.rows[0].id;

    // Create User 1: tfauzyy
    const user1Result = await client.query(`
      INSERT INTO "User" (email, name, password, "coupleId", "createdAt")
      VALUES ('tfauzyy@gmail.com', 'tfauzyy', $1, $2, NOW())
      RETURNING id
    `, [passwordHash, coupleId]);
    const user1Id = user1Result.rows[0].id;

    // Link as HUSBAND
    await client.query(`
      INSERT INTO "CoupleUser" ("coupleId", "userId", "role")
      VALUES ($1, $2, 'HUSBAND')
    `, [coupleId, user1Id]);

    // Create User 2: amrhdla
    const user2Result = await client.query(`
      INSERT INTO "User" (email, name, password, "coupleId", "createdAt")
      VALUES ('amrhdla@gmail.com', 'amrhdla', $1, $2, NOW())
      RETURNING id
    `, [passwordHash, coupleId]);
    const user2Id = user2Result.rows[0].id;

    // Link as WIFE
    await client.query(`
      INSERT INTO "CoupleUser" ("coupleId", "userId", "role")
      VALUES ($1, $2, 'WIFE')
    `, [coupleId, user2Id]);

    await client.query('COMMIT');
    console.log('✅ Users created successfully!');
    console.log('  - tfauzyy@gmail.com (Husband)');
    console.log('  - amrhdla@gmail.com (Wife)');
    console.log('  - Password: pdace30');

  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Error:', e.message);
  } finally {
    client.release();
    await pool.end();
  }
}

main();