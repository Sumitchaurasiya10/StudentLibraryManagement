const { Pool } = require('pg');

async function testLocal() {
  const urls = [
    'postgresql://postgres:postgres@localhost:5432/library_db',
    'postgresql://postgres:sumit@localhost:5432/library_db',
    'postgresql://postgres@localhost:5432/library_db'
  ];

  for (const url of urls) {
    console.log(`Trying connection to: ${url}`);
    const pool = new Pool({ connectionString: url });
    try {
      const client = await pool.connect();
      console.log('CONNECTED SUCCESSFULLY TO:', url);
      const res = await client.query('SELECT table_name FROM information_schema.tables WHERE table_schema = \'public\'');
      console.log('Tables:', res.rows.map(r => r.table_name).join(', '));
      
      const studentsRes = await client.query('SELECT id, name FROM students');
      console.log('Students:', studentsRes.rows);
      
      client.release();
      await pool.end();
      return;
    } catch (err) {
      console.log(`Failed for ${url}:`, err.message);
    }
    await pool.end();
  }
}

testLocal();
