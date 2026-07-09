const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/library_db'
});

async function run() {
  try {
    // 1. Fetch all students
    const studentsRes = await pool.query('SELECT id, name, email FROM students');
    console.log('Students:');
    console.log(studentsRes.rows);

    for (const student of studentsRes.rows) {
      console.log(`\n========================================`);
      console.log(`Student: ${student.name} (ID: ${student.id})`);
      
      // 2. Fetch analytics
      const analyticsRes = await pool.query('SELECT * FROM attendance_analytics WHERE student_id = $1', [student.id]);
      console.log('Attendance Analytics:');
      console.log(analyticsRes.rows);
      
      // 3. Fetch attendance sessions
      const sessionsRes = await pool.query(
        'SELECT id, check_in_time, check_out_time, duration_seconds, status, is_valid_session FROM attendance_sessions WHERE student_id = $1 ORDER BY check_in_time DESC LIMIT 10',
        [student.id]
      );
      console.log('Attendance Sessions:');
      console.log(sessionsRes.rows);
    }
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();
