const { Client } = require('pg');
require('dotenv').config();

async function run() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/library_db'
  });
  await client.connect();
  console.log('Connected to PG');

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
