const { Client } = require('pg');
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

async function run() {
  const isNeon = dbUrl.includes('.neon.tech');
  const client = new Client({
    connectionString: dbUrl,
    ssl: isNeon ? { rejectUnauthorized: false } : false
  });
  await client.connect();
  console.log('Connected to Database');

  // Create table
  await client.query(`
    CREATE TABLE IF NOT EXISTS employee_shift_settings (
      tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
      timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
      day_start_time TIME DEFAULT '09:00:00',
      day_end_time TIME DEFAULT '18:00:00',
      night_start_time TIME DEFAULT '21:00:00',
      night_end_time TIME DEFAULT '06:00:00',
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Created employee_shift_settings table');

  // Seed default settings for all existing tenants
  const tenantsRes = await client.query('SELECT id FROM tenants');
  for (const row of tenantsRes.rows) {
    await client.query(`
      INSERT INTO employee_shift_settings (tenant_id)
      VALUES ($1)
      ON CONFLICT (tenant_id) DO NOTHING
    `, [row.id]);
  }
  console.log(`Seeded default shift settings for ${tenantsRes.rows.length} tenants`);

  await client.end();
}

run().catch(console.error);
