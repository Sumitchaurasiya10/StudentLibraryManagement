# Database Schema & ER Diagram

This document contains the Entity-Relationship (ER) Diagram and the PostgreSQL DDL schema for the multi-tenant Student Library Management System.

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    tenants ||--o{ branches : "owns"
    tenants ||--o{ roles : "defines"
    roles ||--o{ users : "assigned_to"
    roles ||--|{ role_permissions : "contains"
    permissions ||--|{ role_permissions : "mapped_by"
    
    branches ||--o{ floors : "contains"
    floors ||--o{ rooms : "contains"
    rooms ||--o{ seats : "houses"
    seat_types ||--o{ seats : "categorizes"
    
    branches ||--o{ shifts : "operates"
    branches ||--o{ students : "registers"
    branches ||--o{ expenses : "incurs"
    
    students ||--o{ student_subscriptions : "subscribes"
    plans ||--o{ student_subscriptions : "defines_price"
    
    student_subscriptions ||--o{ payments : "billed_by"
    students ||--o{ attendance : "logs_presence"
    seats ||--o{ students : "reserved_for"
    shifts ||--o{ students : "allocated_to"
    
    users ||--o{ audit_logs : "records_actions"
    users ||--o{ login_history : "logs_sessions"
```

---

## 2. PostgreSQL Schema Definition (DDL)

The schema utilizes standard UUID fields for IDs to facilitate scalable indexing and replication, and implements foreign keys with cascading where appropriate.

```sql
-- Create extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tenants Table (SaaS Account Owners)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    subdomain VARCHAR(50) UNIQUE NOT NULL,
    logo_url VARCHAR(255),
    plan_tier VARCHAR(20) DEFAULT 'basic' CHECK (plan_tier IN ('basic', 'standard', 'premium', 'enterprise')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Permissions Table (Global Reference Table)
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL, -- e.g. "student:create", "payment:collect"
    description VARCHAR(150),
    module VARCHAR(50) NOT NULL -- e.g. "student", "billing"
);

-- 3. Roles Table (Dynamic Roles per Tenant)
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    is_system_role BOOLEAN DEFAULT false, -- Super Admin / Staff system defaults
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_role UNIQUE (tenant_id, name)
);

-- 4. Role Permissions Mapping Table
CREATE TABLE role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 5. Users Table (Super Admins & Employees)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) RESTRICT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    avatar_url VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(100),
    two_factor_enabled BOOLEAN DEFAULT false,
    refresh_token VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_email UNIQUE (tenant_id, email)
);

-- 6. Branches Table
CREATE TABLE branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    contact_number VARCHAR(15),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_branch UNIQUE (tenant_id, name)
);

-- 7. Floors Table
CREATE TABLE floors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    level INTEGER NOT NULL, -- e.g. 0 for Ground, 1 for First
    name VARCHAR(50) NOT NULL, -- e.g. "Ground Floor", "First Floor"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_branch_floor UNIQUE (branch_id, level)
);

-- 8. Rooms Table
CREATE TABLE rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    floor_id UUID REFERENCES floors(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g. "Room A", "Silent Hall"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Seat Types (Custom seat categories per Tenant)
CREATE TABLE seat_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g. "AC Premium with Locker"
    has_locker BOOLEAN DEFAULT false,
    is_premium BOOLEAN DEFAULT false,
    base_price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Seats Table
CREATE TABLE seats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
    seat_type_id UUID REFERENCES seat_types(id) RESTRICT,
    seat_number VARCHAR(20) NOT NULL, -- e.g. "GF001"
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved', 'maintenance')),
    grid_x INTEGER DEFAULT 0, -- Coordinates for visual layouts
    grid_y INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_room_seat UNIQUE (room_id, seat_number)
);

-- 11. Shifts Table
CREATE TABLE shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g. "Morning Shift"
    start_time TIME NOT NULL, -- 06:00:00
    end_time TIME NOT NULL, -- 12:00:00
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Students Table
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    student_id_card VARCHAR(30) NOT NULL UNIQUE, -- Custom generated ID, e.g. STU-2026-0001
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
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Plans Table (Subscription Templates)
CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- e.g. "Monthly Gold AC"
    duration_months INTEGER NOT NULL, -- e.g. 1, 3, 6, 12
    price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. Student Subscriptions (Active/Past Subscription logs)
CREATE TABLE student_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES plans(id) RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    due_amount DECIMAL(10,2) DEFAULT 0.00,
    fine_amount DECIMAL(10,2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. Payments Table (Billed Online/Offline transactions)
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID REFERENCES student_subscriptions(id) ON DELETE CASCADE,
    transaction_id VARCHAR(100), -- Razorpay Order/Payment ID or manual input
    amount DECIMAL(10,2) NOT NULL,
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('cash', 'bank_transfer', 'cheque', 'upi', 'card', 'net_banking')),
    payment_status VARCHAR(20) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    collected_by UUID REFERENCES users(id) RESTRICT, -- Admin/Employee who logged the payment
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT
);

-- 16. Attendance Table
CREATE TABLE attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    check_in TIMESTAMP WITH TIME ZONE NOT NULL,
    check_out TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'half_day', 'early_exit')),
    device_source VARCHAR(30) DEFAULT 'manual' CHECK (device_source IN ('biometric', 'rfid', 'qr_code', 'manual')),
    recorded_by UUID REFERENCES users(id) RESTRICT
);

-- 17. Expenses Table
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL, -- e.g. "electricity_bill", "rent", "salary"
    amount DECIMAL(10,2) NOT NULL,
    expense_date DATE NOT NULL,
    remarks TEXT,
    logged_by UUID REFERENCES users(id) RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 18. Audit Logs Table (For Compliance & Tracking)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL, -- e.g. "student:create", "payment:collect"
    details JSONB, -- Logs details about what changed
    ip_address VARCHAR(45) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 19. Login History Table
CREATE TABLE login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT,
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

## 3. Indexing & Optimization Strategy

To ensure sub-second query response times under high data volume (e.g., thousands of check-ins daily and multiple branches):

1. **B-Tree Index on Foreign Keys**:
   Add indices on all reference columns (`tenant_id`, `branch_id`, `student_id`, `subscription_id`, `seat_id`) to optimize JOIN execution speeds.
   ```sql
   CREATE INDEX idx_students_branch_id ON students(branch_id);
   CREATE INDEX idx_seats_room_id ON seats(room_id);
   CREATE INDEX idx_attendance_student_id ON attendance(student_id);
   ```

2. **Compound Index for Active Shifts & Seats**:
   To query seat occupancy lists in real-time, compound indices are created:
   ```sql
   CREATE INDEX idx_seats_room_status ON seats(room_id, status);
   ```

3. **Optimized Search Indices (GIN / ILIKE)**:
   Ensure that filtering students by name, email, or mobile uses PostgreSQL's full-text search index or pg_trgm.
   ```sql
   CREATE EXTENSION IF NOT EXISTS pg_trgm;
   CREATE INDEX idx_students_search_trgm ON students USING gin (name gin_trgm_ops);
   CREATE INDEX idx_students_mobile ON students(mobile);
   ```

4. **Composite Index on Dates for Analytics Reports**:
   Ensure queries filtering financial collections or student registrations by dates run optimally:
   ```sql
   CREATE INDEX idx_payments_date_status ON payments(payment_date, payment_status);
   CREATE INDEX idx_expenses_date ON expenses(expense_date);
   ```
