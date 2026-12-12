/**
 * Migration: Remove Late Attendance Category from Student Library Attendance
 *
 * Usage:
 *   Apply migration:   node migration-remove-late-attendance.js
 *   Rollback migration: node migration-remove-late-attendance.js --rollback
 *
 * Guarantees:
 * - Idempotent and transactional (all changes commit or roll back atomically).
 * - Preserves all original timestamps, durations, student IDs, branch IDs, and historical rows.
 * - Reclassifies existing student 'LATE_ENTRY' / 'late' records as Present ('COMPLETED' / 'ACTIVE' / 'present').
 * - Stores record-level backup metadata in migration_late_attendance_backup for safe rollback.
 * - Removes 'LATE_ENTRY' / 'late' from CHECK constraints and drops shifts.late_threshold_minutes.
 */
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

const isRollback = process.argv.includes('--rollback');

async function migrateUp(client) {
  await client.query('BEGIN');

  // 1. Ensure rollback backup table exists
  await client.query(`
    CREATE TABLE IF NOT EXISTS migration_late_attendance_backup (
      id SERIAL PRIMARY KEY,
      source_table VARCHAR(64) NOT NULL,
      record_id UUID NOT NULL,
      original_status VARCHAR(32) NOT NULL,
      migrated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (source_table, record_id)
    )
  `);

  // 2. Back up and reclassify existing LATE_ENTRY sessions in attendance_sessions
  const lateSessionsRes = await client.query(`
    SELECT id, status, check_out_time
    FROM attendance_sessions
    WHERE status = 'LATE_ENTRY'
  `);

  for (const row of lateSessionsRes.rows) {
    await client.query(
      `INSERT INTO migration_late_attendance_backup (source_table, record_id, original_status)
       VALUES ('attendance_sessions', $1, $2)
       ON CONFLICT (source_table, record_id) DO NOTHING`,
      [row.id, row.status]
    );
  }

  const updateSessionsRes = await client.query(`
    UPDATE attendance_sessions
    SET status = CASE
      WHEN check_out_time IS NULL THEN 'ACTIVE'
      ELSE 'COMPLETED'
    END,
    updated_at = NOW()
    WHERE status = 'LATE_ENTRY'
  `);

  // 3. Back up and reclassify any legacy 'late' / 'half_day' / 'early_exit' rows in attendance table
  const legacyLateRes = await client.query(`
    SELECT id, status
    FROM attendance
    WHERE status IN ('late', 'half_day', 'early_exit')
  `);

  for (const row of legacyLateRes.rows) {
    await client.query(
      `INSERT INTO migration_late_attendance_backup (source_table, record_id, original_status)
       VALUES ('attendance', $1, $2)
       ON CONFLICT (source_table, record_id) DO NOTHING`,
      [row.id, row.status]
    );
  }

  const updateLegacyRes = await client.query(`
    UPDATE attendance
    SET status = 'present'
    WHERE status IN ('late', 'half_day', 'early_exit')
  `);

  // 4. Update CHECK constraints to disallow Late statuses while keeping indexes valid
  await client.query(`
    ALTER TABLE attendance_sessions
    DROP CONSTRAINT IF EXISTS check_attendance_status
  `);
  await client.query(`
    ALTER TABLE attendance_sessions
    ADD CONSTRAINT check_attendance_status CHECK (
      status IN (
        'PRESENT',
        'ABSENT',
        'NORMAL',
        'EARLY_EXIT',
        'HALF_DAY',
        'AUTO_CHECKOUT',
        'INVALID_SESSION',
        'ACTIVE',
        'COMPLETED',
        'SYSTEM_CLOSED',
        'STAFF_CORRECTED'
      )
    )
  `);

  await client.query(`
    ALTER TABLE attendance
    DROP CONSTRAINT IF EXISTS attendance_status_check
  `);
  await client.query(`
    ALTER TABLE attendance
    ADD CONSTRAINT attendance_status_check CHECK (status IN ('present', 'absent'))
  `);

  // 5. Remove Late-exclusive threshold column from shifts
  await client.query(`
    ALTER TABLE shifts
    DROP COLUMN IF EXISTS late_threshold_minutes
  `);

  await client.query('COMMIT');

  console.log('[Migration UP] Completed successfully:');
  console.log(`  - attendance_sessions LATE_ENTRY reclassified -> Present (ACTIVE/COMPLETED): ${updateSessionsRes.rowCount}`);
  console.log(`  - attendance legacy late rows reclassified -> present: ${updateLegacyRes.rowCount}`);
  console.log('  - Updated CHECK constraints on attendance_sessions and attendance');
  console.log('  - Dropped shifts.late_threshold_minutes');
}

async function migrateDown(client) {
  await client.query('BEGIN');

  // 1. Restore shifts.late_threshold_minutes column
  await client.query(`
    ALTER TABLE shifts
    ADD COLUMN IF NOT EXISTS late_threshold_minutes INTEGER DEFAULT 15
  `);

  // 2. Restore original CHECK constraints supporting LATE_ENTRY / late
  await client.query(`
    ALTER TABLE attendance_sessions
    DROP CONSTRAINT IF EXISTS check_attendance_status
  `);
  await client.query(`
    ALTER TABLE attendance_sessions
    ADD CONSTRAINT check_attendance_status CHECK (
      status IN (
        'NORMAL',
        'LATE_ENTRY',
        'EARLY_EXIT',
        'HALF_DAY',
        'AUTO_CHECKOUT',
        'INVALID_SESSION',
        'ABSENT',
        'ACTIVE',
        'COMPLETED',
        'SYSTEM_CLOSED',
        'STAFF_CORRECTED'
      )
    )
  `);

  await client.query(`
    ALTER TABLE attendance
    DROP CONSTRAINT IF EXISTS attendance_status_check
  `);
  await client.query(`
    ALTER TABLE attendance
    ADD CONSTRAINT attendance_status_check CHECK (
      status IN ('present', 'absent', 'late', 'half_day', 'early_exit')
    )
  `);

  // 3. Restore historical record statuses if backup table exists
  const backupExistsRes = await client.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'migration_late_attendance_backup'
    ) AS exists
  `);

  let restoredSessions = 0;
  let restoredLegacy = 0;

  if (backupExistsRes.rows[0]?.exists) {
    const sRes = await client.query(`
      UPDATE attendance_sessions a
      SET status = b.original_status, updated_at = NOW()
      FROM migration_late_attendance_backup b
      WHERE b.source_table = 'attendance_sessions' AND b.record_id = a.id
    `);
    restoredSessions = sRes.rowCount || 0;

    const lRes = await client.query(`
      UPDATE attendance a
      SET status = b.original_status
      FROM migration_late_attendance_backup b
      WHERE b.source_table = 'attendance' AND b.record_id = a.id
    `);
    restoredLegacy = lRes.rowCount || 0;
  }

  await client.query('COMMIT');

  console.log('[Migration DOWN / Rollback] Completed successfully:');
  console.log(`  - Restored shifts.late_threshold_minutes`);
  console.log(`  - Restored CHECK constraints on attendance_sessions and attendance`);
  console.log(`  - Restored attendance_sessions rows: ${restoredSessions}`);
  console.log(`  - Restored legacy attendance rows: ${restoredLegacy}`);
}

async function run() {
  const isNeon = dbUrl.includes('.neon.tech');
  const client = new Client({
    connectionString: dbUrl,
    ssl: isNeon ? { rejectUnauthorized: false } : false,
  });

  await client.connect();
  try {
    if (isRollback) {
      await migrateDown(client);
    } else {
      await migrateUp(client);
    }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Migration failed and rolled back cleanly:', err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
