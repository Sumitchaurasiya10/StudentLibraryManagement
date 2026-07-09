# Student Library Management System (SaaS) - Master Documentation

Welcome to the comprehensive, developer-ready documentation for the **Student Library Management System (SaaS)**. This document serves as the single source of truth for the entire ecosystem, describing the architecture, database layout, API endpoints, code structure, visual workflows, local development setup, and deployment guides.

---

## 🗺️ Table of Contents
1. [Project Overview & Key Features](#1-project-overview--key-features)
2. [System Architecture](#2-system-architecture)
3. [Monorepo Directory Layout](#3-monorepo-directory-layout)
4. [Database Architecture & Indexes](#4-database-architecture--indexes)
5. [REST API Specification (v1)](#5-rest-api-specification-v1)
6. [Core Workflows & Logic Flows](#6-core-workflows--logic-flows)
7. [Local Development Setup](#7-local-development-setup)
8. [Production Deployment Guide](#8-production-deployment-guide)

---

## 1. Project Overview & Key Features

The **Student Library Management System** is a modern multi-tenant SaaS application tailored for private libraries, reading rooms, self-study centers, and test-prep coaching halls. It automates seat allocation, attendance tracking, shift scheduling, and fee collections.

### Key Capabilities
* **Multi-Tenant Separation**: Organizations (libraries) get unique subdomains (`tenant-name.librarysaas.com`) with clean logical isolation in the PostgreSQL database.
* **Interactive Visual Seat Grid**: Admins design room layouts on a canvas drag-and-drop grid. Students select and view seats dynamically.
* **Smart Attendance**: Real-time check-in and check-out logs via manual desk admin commands, RFID scanners, or Student QR codes scanned at the library.
* **Robust Subscriptions**: Multi-duration plans (1 month, 3 months, 6 months) with automatic expiry alerts, grace periods, and late payment fine calculations.
* **Multi-Platform Access**: A Next.js web application for admins and students, alongside an Expo React Native mobile application for student dashboards, QR codes, and logs.

---

## 2. System Architecture

The application is structured as a cloud-native, multi-tenant SaaS application using a decoupled Next.js web application, communicating via RESTful API and WebSockets with an Express.js/Node.js backend, backed by PostgreSQL and Redis.

```mermaid
graph TD
    %% Clients
    subgraph Clients ["Client Layer"]
        Web[Web Application - Next.js]
        Mobile[Mobile Application - Expo React Native]
    end

    %% Edge
    subgraph Edge ["DNS & Security Layer"]
        DNS[Cloudflare DNS / CDN]
        LB[Nginx Reverse Proxy / Load Balancer]
    end

    %% Application Server
    subgraph AppServer ["Application Backend (Node.js/Express)"]
        API[REST API Server]
        WS[WebSocket Server - Real-time Seats]
        Worker[BullMQ Worker - Background Tasks & Emails]
        AI[AI Engine - Python/FastAPI Service]
    end

    %% Database & Cache
    subgraph Database ["Data & Cache Layer"]
        PG[(PostgreSQL Primary)]
        Redis[(Redis Cache & Message Broker)]
        S3[(AWS S3 / Cloudinary - Storage)]
    end

    %% External Services
    subgraph External ["Third-Party Integrations"]
        Gateway[Razorpay / Stripe Payment Gateway]
        SMS[Twilio / SMS Gateway]
        Mail[Nodemailer / SES Email Service]
    end

    %% Connections
    Web --> DNS
    Mobile --> DNS
    DNS --> LB
    LB --> API
    LB --> WS

    API --> PG
    API --> Redis
    API --> S3
    
    WS --> Redis
    Worker --> Redis
    Worker --> PG
    
    API --> AI
    AI --> PG

    %% External connections
    Worker --> SMS
    Worker --> Mail
    API --> Gateway
```

### Infrastructure Components
1. **Frontend Web App (Next.js)**: Utilizes App Router, React Context, Tailwind CSS, and TanStack React Query.
2. **Backend API Service (Express.js)**: REST API with token authentication, Rate-Limiting middleware, and logical multi-tenancy.
3. **Mobile Client (Expo)**: Built using React Native, Expo Camera, AsyncStorage, and Socket.io-client.
4. **Database (PostgreSQL)**: Handles all relational data including students, subscriptions, check-in history, rooms, and billing transactions.
5. **Cache & Queues (Redis & BullMQ)**: Manages rate-limiting counters, temporary tokens, and background worker queues for dispatching transactional alerts.

---

## 3. Monorepo Directory Layout

The workspace utilizes an npm-workspace monorepo to maintain codebase alignment between client portals and the backend.

```
student-library-management-system/
├── apps/
│   ├── api/                    # Express.js Rest API (Server)
│   │   ├── src/
│   │   │   ├── config/         # DB & Redis client setups
│   │   │   ├── controllers/    # Route controllers (Auth, Student, Seats)
│   │   │   ├── middlewares/    # Auth, Rate limiting, Error wrappers
│   │   │   ├── models/         # Database models & raw SQL executors
│   │   │   └── routes/         # Express endpoint mappings
│   │   ├── db-check.js         # DB diagnostics
│   │   └── package.json
│   │
│   ├── web/                    # Next.js 16 Web Portal (Client)
│   │   ├── src/
│   │   │   ├── app/            # App router page structure & layouts
│   │   │   ├── components/     # UI elements & interactive canvas grid
│   │   │   ├── hooks/          # React hooks for Auth & API queries
│   │   │   └── lib/            # Axios API instances & utilities
│   │   └── package.json
│   │
│   ├── mobile/                 # React Native App (Expo)
│   │   ├── src/
│   │   │   ├── api/            # Mobile API clients
│   │   │   ├── screens/        # Attendance, QR Scanner, settings screens
│   │   │   └── navigation/     # Stack and Tab screens router
│   │   └── package.json
│   │
│   └── shared/                 # Shared validation schemas (Zod)
│
├── package.json                # Monorepo workspaces config
└── tsconfig.json               # Root TS configurations
```

---

## 4. Database Architecture & Indexes

### Entity-Relationship Diagram (ERD)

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

### PostgreSQL DDL Schema

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tenants Table
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    subdomain VARCHAR(50) UNIQUE NOT NULL,
    logo_url VARCHAR(255),
    plan_tier VARCHAR(20) DEFAULT 'basic' CHECK (plan_tier IN ('basic', 'standard', 'premium', 'enterprise')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Permissions Table
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(150),
    module VARCHAR(50) NOT NULL
);

-- 3. Roles Table
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    is_system_role BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_tenant_role UNIQUE (tenant_id, name)
);

-- 4. Role Permissions Mapping
CREATE TABLE role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 5. Users Table (Staff & Owners)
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
    level INTEGER NOT NULL,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_branch_floor UNIQUE (branch_id, level)
);

-- 8. Rooms Table
CREATE TABLE rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    floor_id UUID REFERENCES floors(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Seat Types
CREATE TABLE seat_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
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
    seat_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved', 'maintenance')),
    grid_x INTEGER DEFAULT 0,
    grid_y INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_room_seat UNIQUE (room_id, seat_number)
);

-- 11. Shifts Table
CREATE TABLE shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Students Table
CREATE TABLE students (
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
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Plans Table
CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    duration_months INTEGER NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 14. Student Subscriptions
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

-- 15. Payments Table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscription_id UUID REFERENCES student_subscriptions(id) ON DELETE CASCADE,
    transaction_id VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('cash', 'bank_transfer', 'cheque', 'upi', 'card', 'net_banking')),
    payment_status VARCHAR(20) DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    collected_by UUID REFERENCES users(id) RESTRICT,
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
```

### Key Performance Indexes
To ensure sub-second response times under thousands of active daily shifts:
* **Reference Fields**: Indices on `tenant_id`, `branch_id`, `student_id`, and `room_id`.
* **Search Optimization**: PostgreSQL Trigram GIN index on `students(name)` to speed up instant search suggestions in portals.
* **Analytics Speedups**: Compound index on `payments(payment_date, payment_status)` and `expenses(expense_date)` to enable real-time dashboard calculations.

---

## 5. REST API Specification (v1)

### Authentication
* **Endpoint**: `POST /api/v1/auth/login`
* **Request Body**:
  ```json
  { "email": "admin@mylibrary.com", "password": "SecurePassword123" }
  ```
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "refreshToken": "eyJhbGciOiJIUzI1Ni...",
    "user": { "id": "uuid-1", "name": "Amit Sharma", "role": "Super Admin" }
  }
  ```

### Student Management
* **Endpoint**: `POST /api/v1/students`
* **Request Body**: Multipart form data with student name, mobile, Aadhaar, emergency contact, plan selection, seat and shift assignments, and profile photo/docs binaries.

### Interactive Seats
* **Endpoint**: `PUT /api/v1/seats/layout`
* **Request Body**:
  ```json
  {
    "roomId": "room-uuid",
    "layoutElements": [
      { "type": "seat", "seatId": "seat-1", "x": 100, "y": 120 },
      { "type": "wall", "x": 50, "y": 10, "width": 200, "height": 10 }
    ]
  }
  ```

### Attendance Tracking
* **Endpoint**: `POST /api/v1/attendance/scan`
* **Request Body**:
  ```json
  { "studentIdCard": "STU-2026-0492", "deviceSource": "qr_code", "action": "check_in" }
  ```

---

## 6. Core Workflows & Logic Flows

### 1. Interactive Grid Canvas Layout Workflow
```
[Admin Opens Seat Designer] ---> [Fetches Room Shapes & Assigned Coordinates]
                                       |
  [Drags & drops seats, walls, doors on grid canvas]
                                       |
[Click Save] ---> [Sends Coordinates Array to API PUT /seats/layout]
                                       |
  [Updates grid_x, grid_y in seats table] ---> [Real-time Push to Dashboard]
```

### 2. QR / Scanner Attendance Workflow
```
[Student scans QR Code on App] ---> [App generates signed timestamped Payload]
                                           |
  [Biometric RFID Scanner / Scanner reads custom student card ID]
                                           |
[API: POST /attendance/scan] ---> [Verifies student subscription status]
                                           |
[Logs check_in time in attendance table] ---> [WebSocket Broadcast to Desk Monitor]
```

---

## 7. Local Development Setup

### Prerequisites
* **Node.js** (v18.x or newer)
* **npm** (v9.x or newer)
* **PostgreSQL** (v14 or newer)

### Step-by-Step Installation
1. Clone the repository and navigate to the folder.
2. Install all node packages at the root workspace:
   ```bash
   npm install
   ```
3. Setup the local `.env` environment in the root directory:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://postgres:password@localhost:5432/library_db
   JWT_SECRET=development_secret_key_1234
   NODE_ENV=development
   ```
4. Run diagnostic databases checking scripts:
   ```bash
   node apps/api/db-check.js
   ```
5. Run the development workspace:
   * **Run All (API + Web Portals concurrently)**: `npm run dev`
   * **Run Backend API only**: `npm run dev:api`
   * **Run Web client only**: `npm run dev:web`
   * **Run Mobile app (Expo)**: `npm run dev:mobile`

---

## 8. Production Deployment Guide

### Backend Services (Docker Compose VPS Setup)
Save a `docker-compose.prod.yml` file in the root workspace folder to orchestrate the Node.js API container and Redis cache:
```yaml
version: '3.8'
services:
  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    environment:
      - PORT=5000
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:pass@rds-host:5432/db
      - REDIS_URL=redis://redis-host:6379
      - JWT_SECRET=ProductionSecretStringHere
    ports:
      - "5000:5000"
    restart: always
```

### Web Portal (Next.js Vercel Host)
1. Add a project in the Vercel dashboard and connect the repo.
2. Set root directory to `apps/web`.
3. Set environment variable: `NEXT_PUBLIC_API_URL` to your production API server url.
4. Deploy the site.

### Mobile Client (Expo EAS Compilation)
1. Install EAS CLI globally: `npm install -g eas-cli`
2. Update backend url in `apps/mobile/src/api/client.ts`.
3. Run compiler build command:
   * **Android APK Build**: `eas build --platform android --profile preview`
   * **iOS IPA Build**: `eas build --platform ios`
