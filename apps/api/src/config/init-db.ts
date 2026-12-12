import { acquireManagedClient } from './database';
import bcrypt from 'bcryptjs';

const SCHEMA_DDL = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tenants Table
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    subdomain VARCHAR(50) UNIQUE NOT NULL,
    logo_url VARCHAR(255),
    plan_tier VARCHAR(20) DEFAULT 'basic' CHECK (plan_tier IN ('basic', 'standard', 'premium', 'enterprise')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Permissions Table
CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(150),
    module VARCHAR(50) NOT NULL
);

-- 3. Roles Table
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    is_system_role BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_role UNIQUE (tenant_id, name)
);

-- 4. Role Permissions Mapping Table
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 5. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    initial_password VARCHAR(255),
    mobile VARCHAR(15) NOT NULL,
    avatar_url VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(100),
    two_factor_enabled BOOLEAN DEFAULT false,
    refresh_token VARCHAR(512),
    shift_type VARCHAR(20) DEFAULT 'day' CHECK (shift_type IN ('day', 'night')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_email UNIQUE (tenant_id, email)
);

-- 6. Branches Table
CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    contact_number VARCHAR(15),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_branch UNIQUE (tenant_id, name)
);

-- 7. Floors Table
CREATE TABLE IF NOT EXISTS floors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    level INTEGER NOT NULL,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_branch_floor UNIQUE (branch_id, level)
);

-- 8. Rooms Table
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    floor_id UUID REFERENCES floors(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Seat Types
CREATE TABLE IF NOT EXISTS seat_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    has_locker BOOLEAN DEFAULT false,
    is_premium BOOLEAN DEFAULT false,
    base_price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Seats Table
CREATE TABLE IF NOT EXISTS seats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
    seat_type_id UUID REFERENCES seat_types(id) ON DELETE RESTRICT,
    seat_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved', 'maintenance')),
    grid_x INTEGER DEFAULT 0,
    grid_y INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_room_seat UNIQUE (room_id, seat_number)
);

-- 11. Shifts Table
CREATE TABLE IF NOT EXISTS shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Students Table
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    student_id_card VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    photo_url VARCHAR(255),
    mobile VARCHAR(15) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    aadhaar_number VARCHAR(12) UNIQUE,
    emergency_contact VARCHAR(15) NOT NULL,
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    assigned_seat_id UUID REFERENCES seats(id) ON DELETE SET NULL,
    assigned_shift_id UUID REFERENCES shifts(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'expired')),
    password_hash VARCHAR(255),
    refresh_token VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Plans Table
CREATE TABLE IF NOT EXISTS plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    duration_months INTEGER NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. Student Subscriptions
CREATE TABLE IF NOT EXISTS student_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES plans(id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    due_amount DECIMAL(10,2) DEFAULT 0.00,
    fine_amount DECIMAL(10,2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. Payments Table
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID REFERENCES student_subscriptions(id) ON DELETE CASCADE,
    transaction_id VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('cash', 'bank_transfer', 'cheque', 'upi', 'card', 'net_banking')),
    payment_status VARCHAR(20) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    collected_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT
);

-- 16. Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    check_in TIMESTAMP WITH TIME ZONE NOT NULL,
    check_out TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'present' CHECK (status IN ('present', 'absent')),
    device_source VARCHAR(30) DEFAULT 'manual' CHECK (device_source IN ('biometric', 'rfid', 'qr_code', 'manual')),
    recorded_by UUID REFERENCES users(id) ON DELETE RESTRICT
);

-- 17. Expenses Table
CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    expense_date DATE NOT NULL,
    remarks TEXT,
    logged_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 18. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    details JSONB,
    ip_address VARCHAR(45) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 19. Login History Table
CREATE TABLE IF NOT EXISTS login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT,
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 20. Complaints Table
CREATE TABLE IF NOT EXISTS complaints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 21. Notifications Log Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    channel VARCHAR(20) DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'whatsapp', 'push')),
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'failed')),
    is_read BOOLEAN DEFAULT false,
    type VARCHAR(30) DEFAULT 'info',
    category VARCHAR(50) DEFAULT 'system',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Add Indexing rules if tables are created clean
CREATE INDEX IF NOT EXISTS idx_students_branch_id ON students(branch_id);
CREATE INDEX IF NOT EXISTS idx_seats_room_id ON seats(room_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_seats_room_status ON seats(room_id, status);
CREATE INDEX IF NOT EXISTS idx_complaints_student ON complaints(student_id);
CREATE INDEX IF NOT EXISTS idx_notifications_student ON notifications(student_id);
CREATE INDEX IF NOT EXISTS idx_floors_branch_level ON floors(branch_id, level ASC);
CREATE INDEX IF NOT EXISTS idx_shifts_branch_start ON shifts(branch_id, start_time ASC);

-- 22. Salary Payments Table
CREATE TABLE IF NOT EXISTS salary_payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES users(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    bonus DECIMAL(10,2) DEFAULT 0.00,
    incentive DECIMAL(10,2) DEFAULT 0.00,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('cash', 'bank_transfer', 'cheque', 'upi')),
    status VARCHAR(20) DEFAULT 'paid' CHECK (status IN ('paid', 'pending', 'cancelled')),
    remarks TEXT,
    paid_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_salary_payments_employee ON salary_payments(employee_id);

-- 23. Employee Salary Profiles Table
CREATE TABLE IF NOT EXISTS employee_salary_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    base_salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    allowances DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    deductions DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    bank_name VARCHAR(100),
    account_number VARCHAR(50),
    ifsc_code VARCHAR(20),
    pan_number VARCHAR(10),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 24. Employee Attendance Table
CREATE TABLE IF NOT EXISTS employee_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES users(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('present', 'absent', 'half_day', 'leave_paid', 'leave_unpaid')),
    check_in TIME,
    check_out TIME,
    shift_type VARCHAR(20) DEFAULT 'day' CHECK (shift_type IN ('day', 'night')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_employee_attendance_date UNIQUE (employee_id, attendance_date)
);

-- 25. Advance Salaries Table
CREATE TABLE IF NOT EXISTS advance_salaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES users(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    repayment_monthly DECIMAL(10,2) NOT NULL,
    remaining_balance DECIMAL(10,2) NOT NULL,
    request_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'fully_paid')),
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 26. Payslips Table
CREATE TABLE IF NOT EXISTS payslips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES users(id) ON DELETE CASCADE,
    month_year VARCHAR(7) NOT NULL,
    base_salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    allowances DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    deductions DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    bonus DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    advance_deduction DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    unpaid_leaves INTEGER DEFAULT 0,
    leave_deduction DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    net_salary DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'cancelled')),
    payment_mode VARCHAR(30) CHECK (payment_mode IN ('cash', 'bank_transfer', 'cheque', 'upi')),
    payment_date TIMESTAMP WITH TIME ZONE,
    remarks TEXT,
    processed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    paid_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_employee_month_year UNIQUE (employee_id, month_year)
);

CREATE INDEX IF NOT EXISTS idx_employee_salary_profiles ON employee_salary_profiles(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_attendance ON employee_attendance(employee_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_advance_salaries ON advance_salaries(employee_id);
CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips(employee_id);

-- 26. Student Leaves Table
CREATE TABLE IF NOT EXISTS student_leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 27. Seat Change Requests Table
CREATE TABLE IF NOT EXISTS seat_change_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    current_seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
    requested_seat_id UUID REFERENCES seats(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_leaves ON student_leaves(student_id);
CREATE INDEX IF NOT EXISTS idx_seat_change_requests ON seat_change_requests(student_id);

-- 28. Waiting List Table
CREATE TABLE IF NOT EXISTS waiting_list (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    requested_seat_type_id UUID REFERENCES seat_types(id) ON DELETE SET NULL,
    requested_floor_id UUID REFERENCES floors(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'waiting' CHECK (status IN ('waiting', 'allocated', 'cancelled')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_waiting_list_student ON waiting_list(student_id);

-- 29. Receipts Table
CREATE TABLE IF NOT EXISTS receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    receipt_number VARCHAR(50) UNIQUE NOT NULL,
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    receipt_pdf_url VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 30. Student Leave History Table
CREATE TABLE IF NOT EXISTS student_leave_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    leave_id UUID NOT NULL REFERENCES student_leaves(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL,
    user_name VARCHAR(100) NOT NULL,
    comments TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_receipts_student ON receipts(student_id);
CREATE INDEX IF NOT EXISTS idx_leave_history ON student_leave_history(leave_id);

-- 31. Attendance Sessions Table
CREATE TABLE IF NOT EXISTS attendance_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    seat_id UUID REFERENCES seats(id) ON DELETE SET NULL,
    check_in_time TIMESTAMP WITH TIME ZONE NOT NULL,
    check_out_time TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER DEFAULT 0,
    status VARCHAR(25) DEFAULT 'NORMAL' CHECK (status IN ('PRESENT', 'ABSENT', 'NORMAL', 'EARLY_EXIT', 'HALF_DAY', 'AUTO_CHECKOUT', 'INVALID_SESSION', 'ACTIVE', 'COMPLETED', 'SYSTEM_CLOSED', 'STAFF_CORRECTED')),
    device_source VARCHAR(30) DEFAULT 'manual' CHECK (device_source IN ('biometric', 'rfid', 'qr_code', 'manual', 'STATIC_QR', 'DYNAMIC_QR')),
    checkout_type VARCHAR(20) DEFAULT 'MANUAL' CHECK (checkout_type IN ('MANUAL', 'QR_SCAN', 'AUTO_CHECKOUT', 'STATIC_QR', 'DYNAMIC_QR', 'SYSTEM_CLOSED', 'STAFF_CORRECTED')),
    is_valid_session BOOLEAN DEFAULT true,
    validation_reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 32. Student Achievements Table
CREATE TABLE IF NOT EXISTS student_achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    achievement_name VARCHAR(100) NOT NULL,
    achievement_type VARCHAR(50) NOT NULL,
    earned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_student_achievement UNIQUE (student_id, achievement_type)
);

-- 33. Attendance Analytics Table
CREATE TABLE IF NOT EXISTS attendance_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_check_in DATE,
    total_study_seconds BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 34. Branch Attendance Configs Table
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

-- 35. Branch QR Codes Table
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

-- 36. Attendance Audit Logs Table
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

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_student ON attendance_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_branch ON attendance_sessions(branch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_check_in ON attendance_sessions(check_in_time);
CREATE INDEX IF NOT EXISTS idx_student_achievements_student ON student_achievements(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_analytics_student ON attendance_analytics(student_id);
CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_lookup ON branch_qr_codes(branch_id, purpose, status);
CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_token_hash ON branch_qr_codes(token_hash);
CREATE INDEX IF NOT EXISTS idx_attendance_audit_branch ON attendance_audit_logs(branch_id, created_at DESC);
`;

export const initializeDatabase = async () => {
  const { client, releaseSafely } = await acquireManagedClient('init-db');
  let initFailed = false;
  try {
    // Fast path: If database schemas already exist, skip full DDL execution to prevent blocking startup
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'tenants'
      ) as exists;
    `);

    if (tableCheck.rows[0]?.exists) {
      console.log('PostgreSQL database schema verified. Ensuring critical performance indexes...');
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_student_subscriptions_student_created ON student_subscriptions(student_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_students_branch_created ON students(branch_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_students_tenant_id ON students(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_branches_tenant_id ON branches(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_tenants_subdomain ON tenants(subdomain);
        CREATE INDEX IF NOT EXISTS idx_floors_branch_level ON floors(branch_id, level ASC);
        CREATE INDEX IF NOT EXISTS idx_shifts_branch_start ON shifts(branch_id, start_time ASC);
        CREATE INDEX IF NOT EXISTS idx_notifications_user_archived_read ON notifications(user_id, is_archived, is_read, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_notifications_student_archived_read ON notifications(student_id, is_archived, is_read, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_notifications_category ON notifications(category);
        CREATE INDEX IF NOT EXISTS idx_notifications_priority ON notifications(priority);
        CREATE INDEX IF NOT EXISTS idx_notification_settings_user ON notification_settings(user_id);
        CREATE INDEX IF NOT EXISTS idx_notification_settings_student ON notification_settings(student_id);
        CREATE INDEX IF NOT EXISTS idx_waiting_list_queue ON waiting_list(status, requested_seat_type_id, created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_waiting_list_student_created ON waiting_list(student_id, created_at DESC);
        CREATE UNIQUE INDEX IF NOT EXISTS unique_active_student_session ON attendance_sessions (student_id) WHERE check_out_time IS NULL;
        CREATE INDEX IF NOT EXISTS idx_attendance_sessions_active ON attendance_sessions(student_id, check_out_time) WHERE check_out_time IS NULL;

        -- Branch attendance configurations & QR tables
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

        CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_lookup ON branch_qr_codes(branch_id, purpose, status);
        CREATE INDEX IF NOT EXISTS idx_branch_qr_codes_token_hash ON branch_qr_codes(token_hash);
        CREATE INDEX IF NOT EXISTS idx_attendance_audit_branch ON attendance_audit_logs(branch_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_attendance_sessions_branch_checkout ON attendance_sessions(branch_id, check_out_time, check_in_time DESC);
        CREATE INDEX IF NOT EXISTS idx_branch_attendance_configs_branch ON branch_attendance_configs(branch_id);

        -- Performance optimization indexes (FK joins, status lookups, and financial aggregations)
        CREATE INDEX IF NOT EXISTS idx_payments_subscription_id ON payments(subscription_id);
        CREATE INDEX IF NOT EXISTS idx_payments_status_date_amount ON payments(payment_status, payment_date) INCLUDE (amount);
        CREATE INDEX IF NOT EXISTS idx_subscriptions_status_end_date ON student_subscriptions(status, end_date);
        CREATE INDEX IF NOT EXISTS idx_students_branch_status ON students(branch_id, status);
        CREATE INDEX IF NOT EXISTS idx_students_admission_date ON students(admission_date);
        CREATE INDEX IF NOT EXISTS idx_attendance_branch_checkin ON attendance_sessions(branch_id, check_in_time);
      `);
      console.log('Database performance indexes verified successfully.');
      return;
    }

    console.log('Initializing fresh PostgreSQL database schemas...');
    await client.query('BEGIN');
    await client.query(SCHEMA_DDL);
    await client.query(`
      CREATE TABLE IF NOT EXISTS seat_allocations (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
        shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        start_date DATE NOT NULL DEFAULT CURRENT_DATE,
        end_date DATE,
        status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'expired')),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_seat_allocations_student ON seat_allocations(student_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_seat_allocations_seat ON seat_allocations(seat_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_seat_allocations_shift ON seat_allocations(shift_id)');

    await client.query(`
      INSERT INTO seat_allocations (student_id, seat_id, shift_id, start_date, status)
      SELECT id, assigned_seat_id, assigned_shift_id, admission_date, 'active'
      FROM students s
      WHERE assigned_seat_id IS NOT NULL 
        AND assigned_shift_id IS NOT NULL 
        AND status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM seat_allocations sa 
          WHERE sa.student_id = s.id AND sa.seat_id = s.assigned_seat_id AND sa.status = 'active'
        )
    `);
    await client.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)');
    await client.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS refresh_token VARCHAR(512)');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE CASCADE');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS initial_password VARCHAR(255)');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS salary DECIMAL(10,2) DEFAULT 0.00');
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS shift_type VARCHAR(20) DEFAULT 'day'");
    await client.query('ALTER TABLE student_subscriptions ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0.00');
    await client.query('ALTER TABLE student_subscriptions ADD COLUMN IF NOT EXISTS seat_type_id UUID REFERENCES seat_types(id) ON DELETE SET NULL');
    await client.query('ALTER TABLE salary_payments ADD COLUMN IF NOT EXISTS bonus DECIMAL(10,2) DEFAULT 0.00');
    await client.query('ALTER TABLE salary_payments ADD COLUMN IF NOT EXISTS incentive DECIMAL(10,2) DEFAULT 0.00');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type VARCHAR(30) DEFAULT \'info\'');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT \'system\'');
    await client.query('ALTER TABLE shifts ADD COLUMN IF NOT EXISTS early_exit_threshold_minutes INTEGER DEFAULT 15');
    
    // SaaS Notification System Schema Migrations
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT \'medium\'');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS destination_page VARCHAR(255) DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS image_url VARCHAR(512) DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS pdf_url VARCHAR(512) DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS external_link VARCHAR(512) DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_button_text VARCHAR(50) DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT false');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMP WITH TIME ZONE DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE DEFAULT NULL');
    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL');

    // Commercial Multi-Tenant Schema Enhancements
    await client.query('ALTER TABLE tenants ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT \'active\'');
    await client.query('ALTER TABLE tenants ADD COLUMN IF NOT EXISTS contact_email VARCHAR(100)');
    await client.query('ALTER TABLE tenants ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(15)');
    await client.query('ALTER TABLE tenants ADD COLUMN IF NOT EXISTS max_branches INTEGER DEFAULT 5');
    await client.query('ALTER TABLE tenants ADD COLUMN IF NOT EXISTS max_students INTEGER DEFAULT 500');
    await client.query('ALTER TABLE branches ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT \'active\'');

    await client.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE');
    await client.query(`
      UPDATE students s
      SET tenant_id = b.tenant_id
      FROM branches b
      WHERE s.branch_id = b.id AND s.tenant_id IS NULL
    `);
    await client.query('CREATE INDEX IF NOT EXISTS idx_students_tenant_id ON students(tenant_id)');

    await client.query('ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL');
    await client.query('ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity_type VARCHAR(50)');
    await client.query('ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity_id UUID');
    await client.query('ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS user_role VARCHAR(50)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant ON audit_logs(tenant_id)');
    
    // Performance indexes for Dashboard Date-Range & Branch Analytics
    await client.query('CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(payment_status)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_expenses_branch ON expenses(branch_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_payslips_date ON payslips(payment_date)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_payslips_status ON payslips(status)');

    // Ensure all organization admins have standard 'Super Admin' role name
    await client.query("UPDATE roles SET name = 'Super Admin' WHERE name = 'Client Admin'");

    await client.query(`
      CREATE TABLE IF NOT EXISTS scheduled_announcements (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
          created_by UUID REFERENCES users(id) ON DELETE CASCADE,
          title VARCHAR(150) NOT NULL,
          body TEXT NOT NULL,
          target VARCHAR(50) NOT NULL,
          branch_id UUID,
          floor_id UUID,
          room_id UUID,
          shift_id UUID,
          priority VARCHAR(20) DEFAULT 'medium',
          channel VARCHAR(20) DEFAULT 'push',
          scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
          is_published BOOLEAN DEFAULT false,
          image_url VARCHAR(512) DEFAULT NULL,
          pdf_url VARCHAR(512) DEFAULT NULL,
          external_link VARCHAR(512) DEFAULT NULL,
          action_button_text VARCHAR(50) DEFAULT NULL,
          destination_page VARCHAR(255) DEFAULT NULL,
          is_pinned BOOLEAN DEFAULT false,
          expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notification_settings (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          student_id UUID REFERENCES students(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          complaints BOOLEAN DEFAULT true,
          seat_requests BOOLEAN DEFAULT true,
          attendance BOOLEAN DEFAULT true,
          payments BOOLEAN DEFAULT true,
          announcements BOOLEAN DEFAULT true,
          payroll BOOLEAN DEFAULT true,
          chat_messages BOOLEAN DEFAULT true,
          system_updates BOOLEAN DEFAULT true,
          sound_enabled BOOLEAN DEFAULT true,
          browser_enabled BOOLEAN DEFAULT false,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT unique_notification_settings_student UNIQUE (student_id),
          CONSTRAINT unique_notification_settings_user UNIQUE (user_id)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_feed (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
          branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
          student_id UUID REFERENCES students(id) ON DELETE SET NULL,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          event_type VARCHAR(50) NOT NULL,
          title VARCHAR(150) NOT NULL,
          description TEXT NOT NULL,
          metadata JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_shift_settings (
          tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
          timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
          day_start_time TIME DEFAULT '09:00:00',
          day_end_time TIME DEFAULT '18:00:00',
          night_start_time TIME DEFAULT '21:00:00',
          night_end_time TIME DEFAULT '06:00:00',
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query('COMMIT');
    console.log('Database schemas verified/created successfully.');

    // Seed Data Setup
    console.log('Seeding initial system data...');
    
    // 1. Seed global Permissions
    const permissions = [
      { name: 'admin:all', desc: 'Complete access to all modules', module: 'system' },
      { name: 'student:create', desc: 'Register new students', module: 'student' },
      { name: 'student:read', desc: 'View student registry details', module: 'student' },
      { name: 'student:write', desc: 'Modify student accounts', module: 'student' },
      { name: 'student:delete', desc: 'Remove student accounts', module: 'student' },
      { name: 'seat:read', desc: 'View layout and status of seats', module: 'seat' },
      { name: 'seat:write', desc: 'Create, modify, or layout seats', module: 'seat' },
      { name: 'billing:collect', desc: 'Collect fees and log transactions', module: 'billing' },
      { name: 'billing:read', desc: 'View financial reports and invoices', module: 'billing' },
      { name: 'expense:write', desc: 'Record operating expenses', module: 'expense' },
      { name: 'employee:read', desc: 'View employee profiles', module: 'employee' },
      { name: 'employee:write', desc: 'Create and modify employee accounts', module: 'employee' },
      { name: 'employee:delete', desc: 'Delete employee accounts', module: 'employee' },
      { name: 'employee:shift_read', desc: 'View staff work shifts and timezones', module: 'employee' },
      { name: 'employee:shift_write', desc: 'Configure staff shift timing rules', module: 'employee' },
      { name: 'platform:manage', desc: 'Manage multi-tenant platform & organizations', module: 'platform' },
    ];

    for (const perm of permissions) {
      await client.query(
        'INSERT INTO permissions (name, description, module) VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING',
        [perm.name, perm.desc, perm.module]
      );
    }

    // Seed Platform Admin System Role & Platform Admin User Account
    let platformRoleResult = await client.query(
      "SELECT id FROM roles WHERE tenant_id IS NULL AND name = 'Platform Admin'"
    );
    let platformRoleId: string;

    if (platformRoleResult.rows.length === 0) {
      const insertRole = await client.query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES (NULL, 'Platform Admin', true) RETURNING id"
      );
      platformRoleId = insertRole.rows[0].id;
      const platformPerm = await client.query("SELECT id FROM permissions WHERE name = 'platform:manage'");
      if (platformPerm.rows.length > 0) {
        await client.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [platformRoleId, platformPerm.rows[0].id]
        );
      }
      console.log(`Created global 'Platform Admin' role with ID: ${platformRoleId}`);
    } else {
      platformRoleId = platformRoleResult.rows[0].id;
    }

    let platformUserResult = await client.query(
      "SELECT id FROM users WHERE email = 'platform@mylibrary.com'"
    );
    if (platformUserResult.rows.length === 0) {
      const platformPasswordHash = await bcrypt.hash('password123', 10);
      await client.query(
        `INSERT INTO users (tenant_id, role_id, name, email, password_hash, mobile, email_verified)
         VALUES (NULL, $1, 'Platform Administrator', 'platform@mylibrary.com', $2, '+910000000000', true)`,
        [platformRoleId, platformPasswordHash]
      );
      console.log("Seeded default Platform Admin User: platform@mylibrary.com / password123");
    }

    // 2. Check if default tenant exists
    let tenantResult = await client.query("SELECT id FROM tenants WHERE subdomain = 'demo'");
    let tenantId: string;

    if (tenantResult.rows.length === 0) {
      const insertTenant = await client.query(
        "INSERT INTO tenants (name, subdomain, plan_tier) VALUES ('Demo Library Hub', 'demo', 'premium') RETURNING id"
      );
      tenantId = insertTenant.rows[0].id;
      console.log(`Created default tenant 'demo' with ID: ${tenantId}`);
    } else {
      tenantId = tenantResult.rows[0].id;
    }

    // Seed default employee shift settings for this tenant
    await client.query(
      `INSERT INTO employee_shift_settings (tenant_id)
       VALUES ($1)
       ON CONFLICT (tenant_id) DO NOTHING`,
      [tenantId]
    );

    // 3. Setup Tenant Roles
    let superAdminRoleResult = await client.query(
      "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Super Admin'",
      [tenantId]
    );
    let superAdminRoleId: string;

    if (superAdminRoleResult.rows.length === 0) {
      const insertRole = await client.query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, 'Super Admin', true) RETURNING id",
        [tenantId]
      );
      superAdminRoleId = insertRole.rows[0].id;

      // Link Super Admin role to 'admin:all' permission
      const adminPermResult = await client.query("SELECT id FROM permissions WHERE name = 'admin:all'");
      if (adminPermResult.rows.length > 0) {
        await client.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)",
          [superAdminRoleId, adminPermResult.rows[0].id]
        );
      }
      console.log(`Created 'Super Admin' role with ID: ${superAdminRoleId}`);
    } else {
      superAdminRoleId = superAdminRoleResult.rows[0].id;
    }

    // Setup Branch Admin Role
    let branchAdminRoleResult = await client.query(
      "SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Branch Admin'",
      [tenantId]
    );
    let branchAdminRoleId: string;

    if (branchAdminRoleResult.rows.length === 0) {
      const insertRole = await client.query(
        "INSERT INTO roles (tenant_id, name, is_system_role) VALUES ($1, 'Branch Admin', true) RETURNING id",
        [tenantId]
      );
      branchAdminRoleId = insertRole.rows[0].id;

      // Link Branch Admin role to scoped permissions
      const branchAdminPerms = [
        'student:create', 'student:read', 'student:write', 'student:delete',
        'seat:read', 'seat:write',
        'billing:collect', 'billing:read',
        'expense:write',
        'employee:read', 'employee:write', 'employee:delete'
      ];
      
      const permsRes = await client.query(
        "SELECT id FROM permissions WHERE name = ANY($1)",
        [branchAdminPerms]
      );
      
      for (const p of permsRes.rows) {
        await client.query(
          "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [branchAdminRoleId, p.id]
        );
      }
      console.log(`Created 'Branch Admin' role with ID: ${branchAdminRoleId}`);
    } else {
      branchAdminRoleId = branchAdminRoleResult.rows[0].id;
    }

    // 4. Setup default User
    let userResult = await client.query(
      "SELECT id FROM users WHERE tenant_id = $1 AND email = 'admin@mylibrary.com'",
      [tenantId]
    );
    
    if (userResult.rows.length === 0) {
      const passwordHash = await bcrypt.hash('password123', 10);
      await client.query(
        `INSERT INTO users (tenant_id, role_id, name, email, password_hash, mobile, email_verified)
         VALUES ($1, $2, 'Amit Sharma', 'admin@mylibrary.com', $3, '+919999999999', true)`,
        [tenantId, superAdminRoleId, passwordHash]
      );
      console.log("Seeded default User: admin@mylibrary.com / password123");
    }

    // 5. Setup default Branch
    let branchResult = await client.query(
      "SELECT id FROM branches WHERE tenant_id = $1 AND name = 'Downtown Library'",
      [tenantId]
    );
    let branchId: string;

    if (branchResult.rows.length === 0) {
      const insertBranch = await client.query(
        `INSERT INTO branches (tenant_id, name, address, contact_number)
         VALUES ($1, 'Downtown Library', '123 Main St, Sector 15, Gurgaon', '+919876543210') RETURNING id`,
        [tenantId]
      );
      branchId = insertBranch.rows[0].id;
      console.log(`Created default branch 'Downtown Library' with ID: ${branchId}`);
    } else {
      branchId = branchResult.rows[0].id;
    }

    // 6. Setup default Floors & Rooms
    let floorResult = await client.query(
      "SELECT id FROM floors WHERE branch_id = $1 AND level = 0",
      [branchId]
    );
    let floorId: string;

    if (floorResult.rows.length === 0) {
      const insertFloor = await client.query(
        "INSERT INTO floors (branch_id, level, name) VALUES ($1, 0, 'Ground Floor') RETURNING id",
        [branchId]
      );
      floorId = insertFloor.rows[0].id;

      // Seed Room
      await client.query(
        "INSERT INTO rooms (floor_id, name) VALUES ($1, 'Room A')",
        [floorId]
      );
      console.log(`Created default Ground Floor and Room A`);
    }

    // 7. Setup default Seat Types
    let seatTypeResult = await client.query(
      "SELECT id FROM seat_types WHERE tenant_id = $1 LIMIT 1",
      [tenantId]
    );
    if (seatTypeResult.rows.length === 0) {
      await client.query(
        `INSERT INTO seat_types (tenant_id, name, has_locker, is_premium, base_price)
         VALUES ($1, 'AC Standard', false, false, 1200.00),
                ($1, 'AC Premium with Locker', true, true, 1500.00)`,
        [tenantId]
      );
      console.log("Seeded default Seat Types: AC Standard, AC Premium with Locker");
    }

    // 8. Setup default Shifts
    let shiftResult = await client.query(
      "SELECT id FROM shifts WHERE branch_id = $1 LIMIT 1",
      [branchId]
    );
    if (shiftResult.rows.length === 0) {
      await client.query(
        `INSERT INTO shifts (branch_id, name, start_time, end_time)
         VALUES ($1, 'Morning Shift', '06:00:00', '12:00:00'),
                ($1, 'Afternoon Shift', '12:00:00', '18:00:00'),
                ($1, 'Evening Shift', '18:00:00', '00:00:00')`,
        [branchId]
      );
      console.log("Seeded default Shifts: Morning, Afternoon, Evening");
    }

    // 9. Setup default Plans
    let planResult = await client.query(
      "SELECT id FROM plans WHERE tenant_id = $1 LIMIT 1",
      [tenantId]
    );
    if (planResult.rows.length === 0) {
      await client.query(
        `INSERT INTO plans (tenant_id, name, duration_months, price)
         VALUES ($1, 'Monthly Gold AC', 1, 1500.00),
                ($1, 'Quarterly Diamond AC', 3, 4200.00)`,
        [tenantId]
      );
      console.log("Seeded default Subscription Plans: Monthly, Quarterly");
    }

    // 10. Setup default Student
    let defaultStudentResult = await client.query(
      "SELECT id FROM students WHERE branch_id = $1 LIMIT 1",
      [branchId]
    );
    if (defaultStudentResult.rows.length === 0) {
      const studentPasswordHash = await bcrypt.hash('password123', 10);
      
      // Let's create a seat and shift
      // Ensure seat exists
      const roomRes = await client.query("SELECT id FROM rooms LIMIT 1");
      const seatTypeRes = await client.query("SELECT id FROM seat_types LIMIT 1");
      let assignedSeatId = null;

      if (roomRes.rows.length > 0 && seatTypeRes.rows.length > 0) {
        const roomId = roomRes.rows[0].id;
        const seatTypeId = seatTypeRes.rows[0].id;
        
        // Check if a seat exists
        const seatRes = await client.query("SELECT id FROM seats WHERE room_id = $1 LIMIT 1", [roomId]);
        if (seatRes.rows.length > 0) {
          assignedSeatId = seatRes.rows[0].id;
        } else {
          const insertSeat = await client.query(
            "INSERT INTO seats (room_id, seat_type_id, seat_number, status) VALUES ($1, $2, 'GF001', 'occupied') RETURNING id",
            [roomId, seatTypeId]
          );
          assignedSeatId = insertSeat.rows[0].id;
        }
      }

      const shiftRes = await client.query("SELECT id FROM shifts LIMIT 1");
      const assignedShiftId = shiftRes.rows[0]?.id || null;

      if (assignedSeatId) {
        await client.query("UPDATE seats SET status = 'occupied' WHERE id = $1", [assignedSeatId]);
      }

      await client.query(
        `INSERT INTO students (
           branch_id, student_id_card, name, mobile, email, address, 
           aadhaar_number, emergency_contact, assigned_seat_id, assigned_shift_id, password_hash
         )
         VALUES ($1, 'STU-2026-0001', 'Rahul Verma', '+919988776655', 'student@mylibrary.com', 'Sector 23, Gurgaon', '123412341234', '+919988776600', $2, $3, $4)
         ON CONFLICT (student_id_card) DO NOTHING`,
        [branchId, assignedSeatId, assignedShiftId, studentPasswordHash]
      );
      console.log("Seeded default Student: student@mylibrary.com / password123");
    }

    console.log('Database seeding completed successfully.');
  } catch (error) {
    initFailed = true;
    console.error('Error during database initialization/seeding:', error);
    throw error;
  } finally {
    releaseSafely(initFailed);
  }
};

// Execute if run directly
if (require.main === module) {
  initializeDatabase()
    .then(() => {
      console.log('Database init script execution completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Database init script failed:', err);
      process.exit(1);
    });
}
