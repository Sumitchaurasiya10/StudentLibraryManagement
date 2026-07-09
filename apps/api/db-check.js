const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Read env file manually
const envPath = path.join(__dirname, '../../.env');
console.log('Loading env from:', envPath);
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^\s*([\w.\-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || '';
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.substring(1, value.length - 1);
      } else if (value.startsWith("'") && value.endsWith("'")) {
        value = value.substring(1, value.length - 1);
      }
      process.env[key] = value.trim();
    }
  });
}

console.log('DATABASE_URL:', process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false } // Required for serverless Neon PostgreSQL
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
    console.error('Connection/Execution Error:', err);
  } finally {
    await pool.end();
  }
}

run();
