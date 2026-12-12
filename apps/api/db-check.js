const { Pool } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const dbUrl = process.env.DATABASE_URL;

if (!dbUrl || dbUrl.trim() === '') {
  console.error('FATAL ERROR: DATABASE_URL environment variable is missing.');
  process.exit(1);
}

try {
  const parsed = new URL(dbUrl);
  console.log(`[DB Check] Host: ${parsed.hostname} | Database: ${parsed.pathname.replace(/^\//, '')} | User: ${parsed.username}`);
} catch (e) {
  console.log('[DB Check] Using configured DATABASE_URL');
}

const isNeon = dbUrl.includes('.neon.tech');
const pool = new Pool({
  connectionString: dbUrl,
  ssl: isNeon ? { rejectUnauthorized: false } : false
});

async function run() {
  try {
    console.log('Connecting to database...');
    const client = await pool.connect();
    console.log('Connected successfully!');

    // Query list of tables
    console.log('\n--- Tables in Database ---');
    const tablesRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    const tables = tablesRes.rows.map(r => r.table_name);
    console.log('Tables found:', tables.join(', '));

    // Query record counts on each table
    for (const table of tables) {
      try {
        const countRes = await client.query(`SELECT COUNT(*) FROM "${table}"`);
        console.log(`Table: ${table.padEnd(25)} | Count: ${countRes.rows[0].count}`);
      } catch (err) {
        console.error(`Error querying table ${table}:`, err.message);
      }
    }

    client.release();
  } catch (err) {
    console.error('Connection/Execution Error:', err.message);
  } finally {
    await pool.end();
  }
}

run();
