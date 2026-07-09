# System Architecture, Tech Stack & AI Integration

This document outlines the System Architecture, Tech Stack, and AI Capabilities of the Student Library Management System SaaS application.

---

## 1. High-Level System Architecture

The application is structured as a cloud-native, multi-tenant SaaS application using a decoupled Single-Page Application (SPA) / Server-side Rendered (SSR) Frontend with Next.js, communicating via RESTful API and WebSockets with an Express.js/Node.js backend, backed by PostgreSQL and Redis.

```mermaid
graph TD
    %% Clients
    subgraph Clients ["Client Layer"]
        Web[Web Application - Next.js]
        PWA[Progressive Web App - React]
    end

    %% Edge
    subgraph Edge ["DNS & Security Layer"]
        DNS[Cloudflare DNS / CDN]
        LB[Nginx Reverse Proxy / Load Balancer]
    end

    %% Application Server
    subgraph AppServer ["Application Backend (Node.js/Express)"]
        API[REST API Server]
        WS[WebSocket Server - Real-time Seats & Chat]
        Worker[BullMQ Worker - Background Tasks & Emails]
        AI[AI Engine - Python/FastAPI Service]
    end

    %% Database & Cache
    subgraph Database ["Data & Cache Layer"]
        PG[(PostgreSQL Primary - Write/Read)]
        PG_Repl[(PostgreSQL Replica - Read-Only)]
        Redis[(Redis Cache & Message Broker)]
        S3[(AWS S3 / Cloudinary - Media/Doc Storage)]
    end

    %% External Services
    subgraph External ["Third-Party Integrations"]
        Gateway[Razorpay / Stripe Payment Gateway]
        SMS[Twilio / SMS Gateway]
        WhatsApp[WhatsApp Business API]
        Mail[Nodemailer / SES Email Service]
    end

    %% Connections
    Web --> DNS
    PWA --> DNS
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
    
    %% Read Replication
    PG -.->|Replication| PG_Repl
    API -.->|Read Queries| PG_Repl

    %% External connections
    Worker --> SMS
    Worker --> WhatsApp
    Worker --> Mail
    API --> Gateway
```

---

## 2. Component Decoupling & Workflow

### 2.1 Multi-Tenant Separation
- **Logical Separation**: All data in the database is separated by `branch_id` and `tenant_id` (representing the library owner organization).
- **Subdomain Routing**: Each organization can access their dashboard via `tenant-name.librarysaas.com`. The frontend inspects the hostname and forwards the tenant identifier in request headers (`X-Tenant-ID`).

### 2.2 Async Background Job Processing
- High-latency workflows like generating PDF receipts, sending emails, dispatching WhatsApp notifications, and recalculating seat occupancy schedules are pushed to a Redis-backed **BullMQ** queue.
- This ensures the REST API server responds in sub-100ms ranges for end users.

---

## 3. Technology Stack Choice Justification

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React + Next.js 14 | React provides reactive, state-driven components (ideal for the Interactive Seat Grid). Next.js offers server-side rendering for landing pages, SEO optimization, and static exports for PWA integration. |
| **Styling** | Tailwind CSS + ShadCN UI | Tailwind ensures responsive, modern visual styles without custom stylesheet bloat. ShadCN UI utilizes Radix UI primitives to ensure high accessibility (WAI-ARIA compliance) and easy customization. |
| **Backend** | Node.js + Express.js | Event-driven, asynchronous model handles a large number of concurrent connections (like real-time seat tracking and checking-in/out). Massive ecosystem of npm libraries. |
| **Database** | PostgreSQL | Robust transactional guarantees (ACID), strong relational support for complex seat-floor-shift assignments, and rich indexing (B-Tree, GIN for search, PostGIS for location-based branches). |
| **Cache & Queue**| Redis | Primary cache for session keys, rate-limiting counters, and the backing message queue engine for asynchronous workers (BullMQ). |
| **Storage** | Cloudinary / AWS S3 | Dedicated CDN-backed object storage for student identity cards (Aadhaar), profile pictures, and PDF receipt backups. |
| **Payment Gateways**| Razorpay API | Popular developer-friendly payment platform supporting UPI Auto-Pay (crucial for SaaS library subscription renewals), Credit/Debit Cards, Net Banking, and instant refunds. |
| **AI Processing** | Python (FastAPI/Scikit-learn) | Separate lightweight FastAPI microservice for AI modeling. Keeps memory-intensive machine learning algorithms decoupled from the Node.js API process. |

---

## 4. Advanced AI Features

The platform implements machine learning models to optimize library management operations and provide library owners with strategic analytics.

### 4.1 Predict Seat Availability
- **Goal**: Help students know when to come to the library by predicting the probability of seat availability in particular shifts.
- **Algorithm**: Linear Regression and XGBoost models trained on historical occupancy datasets (parameters: Day of week, current time, branch location, exam season like UPSC/JEE schedules).
- **Endpoint**: `GET /api/v1/seats/prediction` - returns an occupancy percentage forecast for the next 24 hours.

### 4.2 Revenue Forecasting
- **Goal**: Predict the next 3 to 6 months of financial revenue, showing recurring subscription collection values and outstanding receivables.
- **Algorithm**: ARIMA (AutoRegressive Integrated Moving Average) time-series analysis based on payment collection history, monthly active subscribers, and seasonality coefficients.
- **Endpoint**: `GET /api/v1/analytics/revenue-forecast`

### 4.3 Student Retention Prediction (Churn Risk)
- **Goal**: Identify students who are likely to discontinue their subscription at the end of their current cycle.
- **Features**: Low attendance records (< 40% in the last 15 days), delay in payment notifications, frequency of change in seats/shifts.
- **Output**: Flags high-risk profiles in the Admin Dashboard, enabling proactive discount/renewal offers.

### 4.4 Smart Auto-Scheduling for Notifications
- **Goal**: Analyze the optimal time to send SMS/WhatsApp notifications to individual students to achieve the highest immediate payment response rate.
- **Methodology**: Reinforcement Learning (Multi-Armed Bandit) analyzing historical user clicks and payment completion times post-alert.
