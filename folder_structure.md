# Folder & Repository Directory Structure

This document outlines the folder layout for the Student Library Management System. We use a monorepo workspace approach to store both the Frontend client and Backend API service.

---

## 1. Monorepo Root Layout

```
student-library-management-system/
├── apps/
│   ├── web/                    # Next.js 14 Web Portal (Client)
│   └── api/                    # Express.js Rest API (Server)
├── packages/
│   ├── tsconfig/               # Shared TS settings
│   └── validation/             # Shared validation schemas (Zod)
├── docker-compose.yml          # Container orchestrator
├── README.md                   # Setup instructions
└── package.json                # Monorepo workspaces config
```

---

## 2. API Backend Structure (`apps/api`)

The backend follows a modular Model-View-Controller/Routes pattern with Middlewares:

```
apps/api/
├── src/
│   ├── config/
│   │   ├── database.ts         # pg-pool & Knex/Prisma client
│   │   └── redis.ts            # Redis client connection
│   ├── controllers/
│   │   ├── auth.controller.ts  # Token generation, MFA
│   │   ├── student.controller.ts
│   │   ├── seat.controller.ts
│   │   ├── billing.controller.ts
│   │   └── ai.controller.ts
│   ├── middlewares/
│   │   ├── auth.middleware.ts  # JWT parsing & RBAC checking
│   │   ├── rate-limiter.ts     # Redis-backed request limiter
│   │   └── error-handler.ts    # Global exception wrapper
│   ├── models/
│   │   # SQL Query generators or database schemas
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── student.routes.ts
│   │   ├── seat.routes.ts
│   │   └── index.ts
│   ├── services/
│   │   ├── payment.service.ts  # Razorpay webhook processing
│   │   ├── notify.service.ts   # Twilio, WhatsApp, Nodemailer APIs
│   │   └── queue.service.ts    # BullMQ worker initialization
│   ├── index.ts                # App bootstrapper
│   └── types.d.ts              # Express Request additions (tenant_id)
├── Dockerfile                  # Production container builder
├── .env.example
└── package.json
```

---

## 3. Frontend Web Structure (`apps/web`)

The frontend leverages Next.js 14 App Router, Tailwind CSS, and custom hooks:

```
apps/web/
├── public/
│   ├── assets/                 # Icons, logos, sound notifications
│   └── manifest.json           # PWA metadata configuration
├── src/
│   ├── app/
│   │   ├── (auth)/             # Login, signup, password-reset routes
│   │   │   └── login/page.tsx
│   │   ├── (dashboard)/        # Layout-wrapped authenticated dashboard
│   │   │   ├── page.tsx        # Main dashboard analytics page
│   │   │   ├── students/       # Student management view
│   │   │   ├── seats/          # Interactive seat map editor
│   │   │   ├── billing/        # Collection logs and plans
│   │   │   └── settings/       # Permissions, roles, and branch config
│   │   ├── layout.tsx
│   │   └── providers.tsx       # AuthContext, ThemeProvider, QueryClient
│   ├── components/
│   │   ├── ui/                 # Shadcn UI low-level components (Buttons, Input)
│   │   ├── dashboard/          # Metric cards, Recharts chart wrapper
│   │   ├── seats/              # SVG Grid Seat Designer component
│   │   └── sidebar.tsx         # Responsive layout navigation sidebar
│   ├── hooks/
│   │   ├── use-auth.ts         # User session & permissions selector
│   │   └── use-api.ts          # Wrapped TanStack React Query calls
│   ├── lib/
│   │   ├── api-client.ts       # Axios instance with Interceptors (handles 401s)
│   │   └── utils.ts            # Tailwind Merge / styling helpers
│   └── styles/
│       └── globals.css         # Tailwind directives & CSS design tokens
├── Dockerfile
├── next.config.js
├── tailwind.config.js
└── package.json
```
