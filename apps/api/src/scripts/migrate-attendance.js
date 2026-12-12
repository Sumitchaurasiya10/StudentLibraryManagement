const { Pool } = require('pg');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

console.log('Connecting to DB URL prefix:', (process.env.DATABASE_URL || '').substring(0, 30));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log('Starting Attendance & QR Upgrade Database Migration...');
    await client.query('BEGIN');

    // 1. Create branch_attendance_configs table
    console.log('Creating branch_attendance_configs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS branch_attendance_configs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        branch_id UUID UNIQUE NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
        attendance_mode VARCHAR(20) NOT NULL DEFAULT 'STATIC' CHECK (attendance_mode IN ('STATIC', 'DYNAMIC')),
        static_validity_hours INTEGER DEFAULT 24,
        dynamic_rotation_seconds INTEGER DEFAULT 30 CHECK (dynamic_rotation_seconds IN (15, 30, 60, 120, 300)),
        dynamic_grace_seconds INTEGER DEFAULT 10 CHECK (dynamic_grace_seconds IN (0, 5, 10, 15)),
        auto_checkout_time TIME DEFAULT '23:59:59',
        require_seat_assignment BOOLEAN DEFAULT false,
        allow_manual_checkout BOOLEAN DEFAULT true,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Create branch_qr_codes table
    console.log('Creating branch_qr_codes table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS branch_qr_codes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
        qr_type VARCHAR(20) NOT NULL CHECK (qr_type IN ('STATIC', 'DYNAMIC')),
        purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('ENTRY', 'EXIT')),
        token_hash VARCHAR(64) NOT NULL,
        token_preview VARCHAR(16) NOT NULL,
        raw_token TEXT,
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED')),
        valid_from TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        valid_until TIMESTAMP WITH TIME ZONE,
        rotation_interval_seconds INTEGER DEFAULT 30,
        grace_period_seconds INTEGER DEFAULT 10,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        revoked_by UUID REFERENCES users(id) ON DELETE SET NULL,
        revoked_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Create attendance_audit_logs table
    console.log('Creating attendance_audit_logs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS attendance_audit_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
        performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
        action VARCHAR(50) NOT NULL,
        target_type VARCHAR(50) NOT NULL,
        target_id VARCHAR(100),
        details JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Safely adjust check constraints on attendance_sessions
    console.log('Checking and updating constraints on attendance_sessions...');
    const constraintsRes = await client.query(`
      SELECT conname 
      FROM pg_constraint 
      WHERE conrelid = 'attendance_sessions'::regclass 
        AND contype = 'c';
    `);

    for (const row of constraintsRes.rows) {
      const name = row.conname;
      if (name.includes('status') || name.includes('device_source') || name.includes('checkout_type')) {
        console.log(`Dropping constraint: ${name}`);
        await client.query(`ALTER TABLE attendance_sessions DROP CONSTRAINT IF EXISTS "${name}";`);
      }
    }

    // Add updated, flexible check constraints
    await client.query(`
      ALTER TABLE attendance_sessions 
        ADD CONSTRAINT check_attendance_status 
        CHECK (status IN ('NORMAL', 'LATE_ENTRY', 'EARLY_EXIT', 'HALF_DAY', 'AUTO_CHECKOUT', 'INVALID_SESSION', 'ABSENT', 'ACTIVE', 'COMPLETED', 'SYSTEM_CLOSED', 'STAFF_CORRECTED'));
    `);

    await client.query(`
      ALTER TABLE attendance_sessions 
        ADD CONSTRAINT check_attendance_device_source 
        CHECK (device_source IN ('biometric', 'rfid', 'qr_code', 'manual', 'STATIC_QR', 'DYNAMIC_QR'));
    `);

    await client.query(`
      ALTER TABLE attendance_sessions 
        ADD CONSTRAINT check_attendance_checkout_type 
        CHECK (checkout_type IN ('MANUAL', 'QR_SCAN', 'AUTO_CHECKOUT', 'STATIC_QR', 'DYNAMIC_QR', 'SYSTEM_CLOSED', 'STAFF_CORRECTED'));
    `);

    // 5. Create performance indexes
    console.log('Creating performance indexes...');
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_lookup 
        ON branch_qr_codes(branch_id, purpose, status);
      CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_token_hash 
        ON branch_qr_codes(token_hash);
      CREATE INDEX IF NOT EXISTS idx_attendance_audit_branch 
        ON attendance_audit_logs(branch_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_attendance_sessions_branch_checkout 
        ON attendance_sessions(branch_id, check_out_time, check_in_time DESC);
      CREATE INDEX IF NOT EXISTS idx_branch_attendance_configs_branch 
        ON branch_attendance_configs(branch_id);
    `);

    // 6. Seed default branch_attendance_configs for all existing branches
    console.log('Ensuring default attendance configs for existing branches...');
    await client.query(`
      INSERT INTO branch_attendance_configs (branch_id, attendance_mode, static_validity_hours, dynamic_rotation_seconds, dynamic_grace_seconds, auto_checkout_time, require_seat_assignment, allow_manual_checkout)
      SELECT b.id, 'STATIC', 24, 30, 10, '23:59:59', false, true
      FROM branches b
      ON CONFLICT (branch_id) DO NOTHING;
    `);

    await client.query('COMMIT');
    console.log('Migration completed successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
