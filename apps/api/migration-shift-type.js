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

  // Add shift_type to users
  await client.query(`
    ALTER TABLE users 
    ADD COLUMN IF NOT EXISTS shift_type VARCHAR(20) DEFAULT 'day' 
    CHECK (shift_type IN ('day', 'night'));
  `);
  console.log('Added shift_type to users');

  // Add shift_type to employee_attendance
  await client.query(`
    ALTER TABLE employee_attendance 
    ADD COLUMN IF NOT EXISTS shift_type VARCHAR(20) DEFAULT 'day' 
    CHECK (shift_type IN ('day', 'night'));
  `);
  console.log('Added shift_type to employee_attendance');

  await client.end();
}

run().catch(console.error);
