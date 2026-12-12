const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

async function seedData() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL environment variable is missing.');
  }
  const isNeon = dbUrl.includes('.neon.tech');
  const client = new Client({
    connectionString: dbUrl,
    ssl: isNeon ? { rejectUnauthorized: false } : false
  });
  await client.connect();

  try {
    console.log('Starting seed-real-data process...');
    await client.query('BEGIN');

    // 1. Resolve Tenant ID for 'demo'
    const tenantRes = await client.query("SELECT id FROM tenants WHERE subdomain = 'demo'");
    if (tenantRes.rows.length === 0) {
      throw new Error('Tenant demo not found');
    }
    const tenantId = tenantRes.rows[0].id;
    console.log('Resolved Tenant ID:', tenantId);

    // 2. Resolve Branch ID for 'Study Library'
    const branchRes = await client.query("SELECT id FROM branches WHERE name = 'Study Library'");
    if (branchRes.rows.length === 0) {
      throw new Error('Branch Study Library not found');
    }
    const branchId = branchRes.rows[0].id;
    console.log('Resolved Branch ID:', branchId);

    // 3. Ensure Shifts exist for Study Library
    console.log('Seeding shifts...');
    const shiftsToSeed = [
      { name: 'Morning Shift', start: '06:00:00', end: '12:00:00' },
      { name: 'Afternoon Shift', start: '12:00:00', end: '18:00:00' },
      { name: 'Evening Shift', start: '18:00:00', end: '00:00:00' }
    ];
    const shiftMap = {};
    for (const s of shiftsToSeed) {
      let sRes = await client.query(
        "SELECT id FROM shifts WHERE branch_id = $1 AND name = $2",
        [branchId, s.name]
      );
      if (sRes.rows.length === 0) {
        sRes = await client.query(
          "INSERT INTO shifts (branch_id, name, start_time, end_time) VALUES ($1, $2, $3, $4) RETURNING id",
          [branchId, s.name, s.start, s.end]
        );
      }
      shiftMap[s.name] = sRes.rows[0].id;
    }
    console.log('Shifts resolved/seeded:', Object.keys(shiftMap));

    // 4. Resolve Room A for Study Library
    const roomRes = await client.query(
      "SELECT r.id FROM rooms r JOIN floors f ON r.floor_id = f.id WHERE f.branch_id = $1 AND r.name = 'Room A' LIMIT 1",
      [branchId]
    );
    if (roomRes.rows.length === 0) {
      throw new Error('Room A not found on Study Library');
    }
    const roomId = roomRes.rows[0].id;
    console.log('Resolved Room A ID:', roomId);

    // 5. Resolve Seat Types
    const seatTypeRes = await client.query(
      "SELECT id, name, base_price FROM seat_types WHERE tenant_id = $1",
      [tenantId]
    );
    if (seatTypeRes.rows.length === 0) {
      throw new Error('Seat types not found. Run main init-db first.');
    }
    const seatTypes = seatTypeRes.rows;
    console.log('Resolved Seat Types:', seatTypes.map(st => st.name));

    // 6. Ensure we have 50 seats in Room A and get their IDs
    console.log('Verifying seats in Room A...');
    const seatsQuery = await client.query(
      "SELECT id, seat_number, status FROM seats WHERE room_id = $1 ORDER BY seat_number ASC",
      [roomId]
    );
    let seatsList = seatsQuery.rows;
    if (seatsList.length < 50) {
      console.log(`Only found ${seatsList.length} seats. Generating up to 50 seats...`);
      const needed = 50 - seatsList.length;
      const typeId = seatTypes[0].id;
      for (let i = 1; i <= needed; i++) {
        const num = `SL-${String(seatsList.length + i).padStart(3, '0')}`;
        await client.query(
          "INSERT INTO seats (room_id, seat_type_id, seat_number, status) VALUES ($1, $2, $3, 'available')",
          [roomId, typeId, num]
        );
      }
      const reQuery = await client.query(
        "SELECT id, seat_number, status FROM seats WHERE room_id = $1 ORDER BY seat_number ASC",
        [roomId]
      );
      seatsList = reQuery.rows;
    }
    console.log(`Resolved ${seatsList.length} seats in Room A.`);

    // 7. Resolve Subscription Plans
    const plansRes = await client.query(
      "SELECT id, name, price, duration_months FROM plans WHERE tenant_id = $1",
      [tenantId]
    );
    if (plansRes.rows.length === 0) {
      throw new Error('Subscription plans not found. Run init-db first.');
    }
    const plans = plansRes.rows;
    console.log('Plans resolved:', plans.map(p => p.name));

    // 8. Delete existing attendance, payments, subscriptions, and students to start fresh for Study Library
    // (This ensures no duplicate key or constraint errors)
    console.log('Cleaning up existing students data for Study Library to re-seed clean...');
    await client.query(`
      DELETE FROM attendance WHERE student_id IN (SELECT id FROM students WHERE branch_id = $1)
    `, [branchId]);
    await client.query(`
      DELETE FROM payments WHERE subscription_id IN (SELECT id FROM student_subscriptions WHERE student_id IN (SELECT id FROM students WHERE branch_id = $1))
    `, [branchId]);
    await client.query(`
      DELETE FROM student_subscriptions WHERE student_id IN (SELECT id FROM students WHERE branch_id = $1)
    `, [branchId]);
    await client.query(`
      DELETE FROM complaints WHERE student_id IN (SELECT id FROM students WHERE branch_id = $1)
    `, [branchId]);
    await client.query(`
      DELETE FROM students WHERE branch_id = $1 AND student_id_card != 'STU-2026-0002'
    `, [branchId]);

    // Ensure Rohan verma is preserved and update his details
    let rohanRes = await client.query("SELECT id FROM students WHERE student_id_card = 'STU-2026-0002'");
    let rohanId;
    if (rohanRes.rows.length === 0) {
      const studentPass = await bcrypt.hash('password123', 10);
      const insRohan = await client.query(`
        INSERT INTO students (branch_id, student_id_card, name, mobile, email, address, emergency_contact, status, password_hash)
        VALUES ($1, 'STU-2026-0002', 'Rohan verma', '+919999888877', 'rohan@gmail.com', '123 Study Lane, Gurugram', '+919999888800', 'active', $2)
        RETURNING id
      `, [branchId, studentPass]);
      rohanId = insRohan.rows[0].id;
    } else {
      rohanId = rohanRes.rows[0].id;
    }
    console.log('Preserved student Rohan verma ID:', rohanId);

    // 9. Seed 12 Students
    console.log('Seeding students list...');
    const studentsData = [
      { name: 'Amit Kumar', card: 'STU-2026-0003', mobile: '+919876543201', email: 'amit.k@gmail.com', status: 'active' },
      { name: 'Neha Sharma', card: 'STU-2026-0004', mobile: '+919876543202', email: 'neha.s@gmail.com', status: 'active' },
      { name: 'Vikram Singh', card: 'STU-2026-0005', mobile: '+919876543203', email: 'vikram.s@gmail.com', status: 'active' },
      { name: 'Anjali Gupta', card: 'STU-2026-0006', mobile: '+919876543204', email: 'anjali.g@gmail.com', status: 'active' },
      { name: 'Sandeep Yadav', card: 'STU-2026-0007', mobile: '+919876543205', email: 'sandeep.y@gmail.com', status: 'active' },
      { name: 'Priya Patel', card: 'STU-2026-0008', mobile: '+919876543206', email: 'priya.p@gmail.com', status: 'active' },
      { name: 'Ravi Teja', card: 'STU-2026-0009', mobile: '+919876543207', email: 'ravi.t@gmail.com', status: 'active' },
      { name: 'Deepika Sen', card: 'STU-2026-0010', mobile: '+919876543208', email: 'deepika.s@gmail.com', status: 'active' },
      { name: 'Karan Malhotra', card: 'STU-2026-0011', mobile: '+919876543209', email: 'karan.m@gmail.com', status: 'expired' },
      { name: 'Shreya Ghoshal', card: 'STU-2026-0012', mobile: '+919876543211', email: 'shreya.g@gmail.com', status: 'active' },
      { name: 'Abhishek Roy', card: 'STU-2026-0013', mobile: '+919876543212', email: 'abhishek.r@gmail.com', status: 'active' }
    ];

    const studentIds = [rohanId];
    const studentPass = await bcrypt.hash('password123', 10);
    for (const sd of studentsData) {
      const sInsert = await client.query(`
        INSERT INTO students (branch_id, student_id_card, name, mobile, email, address, emergency_contact, status, password_hash)
        VALUES ($1, $2, $3, $4, $5, 'Sector 45, Gurugram', '+919876543200', $6, $7)
        RETURNING id
      `, [branchId, sd.card, sd.name, sd.mobile, sd.email, sd.status, studentPass]);
      studentIds.push(sInsert.rows[0].id);
    }
    console.log(`Seeded ${studentIds.length} total students.`);

    // 10. Allocate seats and shifts to students, and update seat statuses
    console.log('Allocating seats and shifts...');
    const totalStudentsCount = studentIds.length;
    // Let's reset all seats status in Study Library Room A to available first
    await client.query("UPDATE seats SET status = 'available' WHERE room_id = $1", [roomId]);

    const activeShiftIds = Object.values(shiftMap);
    for (let i = 0; i < totalStudentsCount; i++) {
      const studentId = studentIds[i];
      const seat = seatsList[i]; // Pick i-th seat
      const shiftId = activeShiftIds[i % activeShiftIds.length];

      // Assign student to seat and shift
      await client.query(
        "UPDATE students SET assigned_seat_id = $1, assigned_shift_id = $2 WHERE id = $3",
        [seat.id, shiftId, studentId]
      );
      // Mark seat as occupied
      await client.query(
        "UPDATE seats SET status = 'occupied' WHERE id = $1",
        [seat.id]
      );
    }
    // Set 2 seats to maintenance and 2 to reserved for nice chart distribution
    await client.query("UPDATE seats SET status = 'maintenance' WHERE id = $1", [seatsList[48].id]);
    await client.query("UPDATE seats SET status = 'maintenance' WHERE id = $1", [seatsList[49].id]);
    await client.query("UPDATE seats SET status = 'reserved' WHERE id = $1", [seatsList[46].id]);
    await client.query("UPDATE seats SET status = 'reserved' WHERE id = $1", [seatsList[47].id]);

    console.log('Seats allocated. Occupied: 12, Maintenance: 2, Reserved: 2, Available: 34.');

    // 11. Seed Subscriptions & Payments historically (Last 6 Months)
    console.log('Seeding subscriptions and payments...');
    const monthlyPlan = plans.find(p => p.duration_months === 1) || plans[0];
    const quarterlyPlan = plans.find(p => p.duration_months === 3) || plans[0];
    
    // We will generate payments for January, February, March, April, May, June 2026.
    // Date formats (local timezone adjustments)
    const baseDate = new Date(); // Today is June 19, 2026

    // Let's seed historic subscriptions
    // Student 1 (Rohan): active subscription, started June 1, expires July 1
    const sub1 = await client.query(
      "INSERT INTO student_subscriptions (student_id, plan_id, start_date, end_date, due_amount, status) VALUES ($1, $2, '2026-06-01', '2026-07-01', 0.00, 'active') RETURNING id",
      [rohanId, monthlyPlan.id]
    );
    await client.query(
      "INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, payment_date) VALUES ($1, 'TXN_JUN01', $2, 'upi', 'completed', '2026-06-01 10:00:00')",
      [sub1.rows[0].id, monthlyPlan.price]
    );

    // Let's seed payments for historical months from other students
    const monthData = [
      { monthName: 'Jan', startDate: '2026-01-05', endDate: '2026-02-05', payDate: '2026-01-05 11:30:00', studentIdx: 1, amount: 1500 },
      { monthName: 'Jan', startDate: '2026-01-10', endDate: '2026-02-10', payDate: '2026-01-10 14:00:00', studentIdx: 2, amount: 1500 },
      { monthName: 'Feb', startDate: '2026-02-04', endDate: '2026-03-04', payDate: '2026-02-04 09:15:00', studentIdx: 3, amount: 1500 },
      { monthName: 'Feb', startDate: '2026-02-15', endDate: '2026-03-15', payDate: '2026-02-15 16:45:00', studentIdx: 4, amount: 1500 },
      { monthName: 'Mar', startDate: '2026-03-01', endDate: '2026-06-01', payDate: '2026-03-01 10:20:00', studentIdx: 5, amount: 4200 }, // Quarterly
      { monthName: 'Mar', startDate: '2026-03-12', endDate: '2026-04-12', payDate: '2026-03-12 12:10:00', studentIdx: 6, amount: 1500 },
      { monthName: 'Apr', startDate: '2026-04-05', endDate: '2026-05-05', payDate: '2026-04-05 11:00:00', studentIdx: 7, amount: 1500 },
      { monthName: 'Apr', startDate: '2026-04-18', endDate: '2026-05-18', payDate: '2026-04-18 15:30:00', studentIdx: 8, amount: 1500 },
      { monthName: 'May', startDate: '2026-05-02', endDate: '2026-06-02', payDate: '2026-05-02 10:00:00', studentIdx: 1, amount: 1500 },
      { monthName: 'May', startDate: '2026-05-15', endDate: '2026-06-15', payDate: '2026-05-15 13:40:00', studentIdx: 2, amount: 1500 },
      { monthName: 'May', startDate: '2026-05-20', endDate: '2026-08-20', payDate: '2026-05-20 17:15:00', studentIdx: 3, amount: 4200 }, // Quarterly
      // Current Month (June) payments
      { monthName: 'Jun', startDate: '2026-06-05', endDate: '2026-07-05', payDate: '2026-06-05 10:00:00', studentIdx: 4, amount: 1500 },
      { monthName: 'Jun', startDate: '2026-06-10', endDate: '2026-07-10', payDate: '2026-06-10 11:15:00', studentIdx: 5, amount: 1500 },
      { monthName: 'Jun', startDate: '2026-06-12', endDate: '2026-07-12', payDate: '2026-06-12 14:30:00', studentIdx: 6, amount: 1500 },
      // Today (June 19) payment
      { monthName: 'Jun', startDate: '2026-06-19', endDate: '2026-07-19', payDate: '2026-06-19 12:00:00', studentIdx: 7, amount: 1500 }
    ];

    for (const item of monthData) {
      const studentId = studentIds[item.studentIdx];
      const planId = item.amount > 1500 ? quarterlyPlan.id : monthlyPlan.id;
      
      const sub = await client.query(
        "INSERT INTO student_subscriptions (student_id, plan_id, start_date, end_date, due_amount, status) VALUES ($1, $2, $3, $4, 0.00, 'active') RETURNING id",
        [studentId, planId, item.startDate, item.endDate]
      );
      await client.query(
        "INSERT INTO payments (subscription_id, transaction_id, amount, payment_mode, payment_status, payment_date) VALUES ($1, $2, $3, 'cash', 'completed', $4)",
        [sub.rows[0].id, `TXN_HIST_${item.monthName}_${item.studentIdx}`, item.amount, item.payDate]
      );
    }

    // Seed 2 expiring subscriptions (ends in next 7 days, e.g. June 22 and June 24, 2026)
    // One critical (expires tomorrow - June 20)
    const criticalSub = await client.query(
      "INSERT INTO student_subscriptions (student_id, plan_id, start_date, end_date, due_amount, status) VALUES ($1, $2, '2026-05-20', '2026-06-20', 0.00, 'active') RETURNING id",
      [studentIds[8], monthlyPlan.id]
    );
    const warningSub = await client.query(
      "INSERT INTO student_subscriptions (student_id, plan_id, start_date, end_date, due_amount, status) VALUES ($1, $2, '2026-05-24', '2026-06-24', 500.00, 'active') RETURNING id",
      [studentIds[9], monthlyPlan.id]
    );
    console.log('Seeded expiring subscriptions & warnings.');

    // 12. Seed Attendance Records for Today (June 19, 2026)
    console.log('Seeding attendance...');
    // We want 6 check-ins today. 3 of them have checked-out, 3 are currently present (check_out IS NULL)
    const checkIns = [
      { studentIdx: 0, checkIn: '2026-06-19 08:30:00', checkOut: '2026-06-19 11:30:00' },
      { studentIdx: 1, checkIn: '2026-06-19 09:00:00', checkOut: '2026-06-19 12:00:00' },
      { studentIdx: 2, checkIn: '2026-06-19 09:15:00', checkOut: '2026-06-19 13:00:00' },
      { studentIdx: 3, checkIn: '2026-06-19 07:45:00', checkOut: null },
      { studentIdx: 4, checkIn: '2026-06-19 08:15:00', checkOut: null },
      { studentIdx: 5, checkIn: '2026-06-19 13:30:00', checkOut: null }
    ];

    for (const att of checkIns) {
      const studentId = studentIds[att.studentIdx];
      await client.query(
        "INSERT INTO attendance (student_id, check_in, check_out, status, device_source) VALUES ($1, $2, $3, 'present', 'manual')",
        [studentId, att.checkIn, att.checkOut]
      );
    }
    console.log('Attendance records seeded. Total check-ins today: 6. Present: 3.');

    // 13. Seed Operating Expenses (Electricity, Internet, Rent, Maintenance) for Last 6 Months
    console.log('Seeding expenses...');
    // Clean up past expenses for Study Library first
    await client.query("DELETE FROM expenses WHERE branch_id = $1", [branchId]);
    
    const expData = [
      { category: 'Rent', amount: 8000, date: '2026-01-01' },
      { category: 'Electricity', amount: 2000, date: '2026-01-10' },
      { category: 'Internet', amount: 1000, date: '2026-01-12' },
      { category: 'Rent', amount: 8000, date: '2026-02-01' },
      { category: 'Electricity', amount: 2200, date: '2026-02-10' },
      { category: 'Internet', amount: 1000, date: '2026-02-12' },
      { category: 'Rent', amount: 8000, date: '2026-03-01' },
      { category: 'Electricity', amount: 1800, date: '2026-03-10' },
      { category: 'Internet', amount: 1000, date: '2026-03-12' },
      { category: 'Maintenance', amount: 1500, date: '2026-03-15' },
      { category: 'Rent', amount: 8000, date: '2026-04-01' },
      { category: 'Electricity', amount: 2400, date: '2026-04-10' },
      { category: 'Internet', amount: 1000, date: '2026-04-12' },
      { category: 'Rent', amount: 8000, date: '2026-05-01' },
      { category: 'Electricity', amount: 2600, date: '2026-05-10' },
      { category: 'Internet', amount: 1000, date: '2026-05-12' },
      { category: 'Rent', amount: 8000, date: '2026-06-01' },
      { category: 'Electricity', amount: 2900, date: '2026-06-10' },
      { category: 'Internet', amount: 1000, date: '2026-06-12' },
      { category: 'Maintenance', amount: 1200, date: '2026-06-15' }
    ];

    for (const exp of expData) {
      await client.query(
        "INSERT INTO expenses (branch_id, category, amount, expense_date, remarks) VALUES ($1, $2, $3, $4, 'Seeded monthly operational cost')",
        [branchId, exp.category, exp.amount, exp.date]
      );
    }
    console.log('Expenses seeded successfully.');

    // 14. Seed Employee Salary Profile & Payslips for Rajat (Employee)
    console.log('Seeding employee salary profile & payslips...');
    const rajatEmail = 'rajat@gmail.com';
    const rajatRes = await client.query("SELECT id FROM users WHERE email = $1", [rajatEmail]);
    if (rajatRes.rows.length === 0) {
      throw new Error(`Rajat employee user not found in database!`);
    }
    const rajatId = rajatRes.rows[0].id;

    // Check if salary profile exists
    const salProfRes = await client.query("SELECT id FROM employee_salary_profiles WHERE employee_id = $1", [rajatId]);
    if (salProfRes.rows.length === 0) {
      await client.query(
        "INSERT INTO employee_salary_profiles (employee_id, base_salary, allowances, deductions, bank_name, account_number) VALUES ($1, 10000.00, 1000.00, 500.00, 'SBI', '100020003000')",
        [rajatId]
      );
    }

    // Clean up past payslips to reseed historically
    await client.query("DELETE FROM payslips WHERE employee_id = $1", [rajatId]);
    
    // Seed payslips for Jan, Feb, Mar, Apr, May 2026
    const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05'];
    for (const m of months) {
      await client.query(
        `INSERT INTO payslips (employee_id, month_year, base_salary, allowances, deductions, bonus, net_salary, status, payment_mode, payment_date)
         VALUES ($1, $2, 10000.00, 1000.00, 500.00, 0.00, 10500.00, 'paid', 'bank_transfer', $3)`,
        [rajatId, m, `${m}-28 17:00:00`]
      );
    }
    console.log('Employee salary profile and payslips seeded successfully.');

    await client.query('COMMIT');
    console.log('SUCCESS: Database successfully seeded with rich, realistic data for Study Library!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('FAILED seeding process:', err);
  } finally {
    await client.end();
  }
}

seedData();
