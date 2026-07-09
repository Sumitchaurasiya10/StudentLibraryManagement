# UI/UX & Dashboard Design Specification

This document details the visual style guide, user experience rules, layouts, and panels for the multi-tenant SaaS.

---

## 1. Visual Style Guide

### 1.1 Color Palette (HSL Tailored)

The interface uses a sophisticated dark-mode default with a light-mode toggle option, avoiding generic colors in favor of balanced HSL tones.

| Color Token | Light Theme HSL | Dark Theme HSL | Purpose / Semantic Name |
| :--- | :--- | :--- | :--- |
| **Primary (Brand)** | `hsl(262, 80%, 50%)` | `hsl(262, 83%, 65%)` | Deep Purple (Active, admissions) |
| **Secondary** | `hsl(210, 40%, 96%)` | `hsl(217, 33%, 12%)` | Light Grey / Slate (Card background) |
| **Accent** | `hsl(320, 80%, 60%)` | `hsl(320, 85%, 65%)` | Neon Magenta (Active hover states) |
| **Available Status**| `hsl(142, 72%, 40%)` | `hsl(142, 69%, 45%)` | Emerald Green (Available Seats / Paid) |
| **Occupied Status** | `hsl(346, 84%, 55%)` | `hsl(346, 84%, 60%)` | Crimson Red (Occupied Seats / Expired) |
| **Reserved Status** | `hsl(45, 93%, 47%)` | `hsl(47, 95%, 55%)` | Amber Yellow (Reserved Seats / Near Expiry) |
| **Maintenance** | `hsl(215, 16%, 47%)` | `hsl(215, 20%, 35%)` | Cool Grey (Maintenance Seats / Inactive) |

### 1.2 Typography & Shadows
- **Primary Typography**: **Outfit** (for headings, metrics, display numbers) and **Inter** (for UI actions, labels, tables, body copy).
- **Shadows & Glassmorphism**: Cards use `backdrop-filter: blur(16px)` with a very fine border `border: 1px solid rgba(255, 255, 255, 0.08)` and subtle drop shadows `box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1)` to feel premium.

---

## 2. Main Admin Panel Layout

The Super Admin interface uses a collapsible, fixed left-sidebar navigation with a top global search bar and profile context selector.

```
+----------------------------------------------------------------------------------+
| Logo | Search Students, Seats, Txns...   (Branch Selector) | (P) Profile & Theme|
+------+-----------------------------------------------------+---------------------+
| (db) |                                                                           |
| Dash |                                                                           |
| (st) |                      MAIN APPLICATION CANVAS AREA                         |
| Stud |                                                                           |
| (se) |                      - Renders Dashboards                                 |
| Seat |                      - Student Directory Grid                             |
| (bi) |                      - Interactive Layout Builder                         |
| Bill |                      - Reports & Settings views                           |
| (em) |                                                                           |
| Empl |                                                                           |
| (st) |                                                                           |
| Sett |                                                                           |
+----------------------------------------------------------------------------------+
```

---

## 3. Employee Panel Layout (RBAC Driven)

The Employee Panel dynamically changes based on permissions stored in the JWT session:
- **Permission Checking Utility**: Custom React hook `usePermission('student:delete')` checks the employee's active role.
- **Dynamic Render**: If an employee has only `student:create` and `billing:collect` permissions:
  - The "Delete Student" buttons are hidden/disabled.
  - The "Settings", "Employee Salaries", and "Multi-Branch Configurations" side menu options are hidden.
  - A banners displays: *"Logged in as Staff (Limited View)"*.

---

## 4. Interactive Seat Layout Grid

The **Seat Management** canvas represents the physical layout of the library. It can display seats dynamically.

### 4.1 Grid Visualization
- **Canvas Size**: Responsive SVG or 2D HTML Canvas grid.
- **Color Indicators**:
  - **Green (Emerald)**: `Available` seat (Ready to assign).
  - **Red (Crimson)**: `Occupied` seat (Click to view student profile tooltip).
  - **Yellow (Amber)**: `Reserved` seat (Assigned but student checking in later).
  - **Grey (Cool Slate)**: `Maintenance` seat (Broken chair, locker repair).
- **Interactive Tooltip**: Hovering over an occupied seat pops open a mini-card:
  ```
  +-------------------------------+
  | STU-2026-0492: Rohan Verma    |
  | Shift: Morning (06:00 - 12:00)|
  | Expiring in: 14 Days (Active) |
  | [View Profile]  [Mark Absent] |
  +-------------------------------+
  ```

---

## 5. Main Dashboard Design & Analytics Metrics

The Admin Dashboard provides key metrics divided into four main cards, utilizing clean chart components powered by Recharts (React chart engine):

### 5.1 Analytics Layout Grid

#### Row 1: Key Performance Metrics (Metric + Sparkline)
- **Student Analytics**: Total: 420 | Active: 390 | Expired: 12 | Due: 18. (Sparkline showing admissions growth over 30 days).
- **Financial Analytics**: Total Revenue: ₹4,20,000 | Monthly: ₹1,50,000 | Dues: ₹25,000. (Green progress bar showing monthly goal completion).
- **Seat Analytics**: Total: 200 | Occupied: 160 (80%) | Available: 30 | Maintenance: 10. (Radial pie chart displaying seat occupancy).
- **Employee Analytics**: Active Staff: 4 | Pending check-ins: 0.

#### Row 2: Interactive Analytics Charts
- **Revenue vs Expenses Chart**: Grouped dual-bar charts comparing weekly collection against operating expenses (rent, salaries, electricity).
- **Shift Occupancy Heatmap**: Visual bar block detailing percentage occupancy of shifts across branches:
  - Morning (90% capacity) - **High Demand**
  - Afternoon (65% capacity)
  - Evening (80% capacity)
  - Night (12% capacity) - **Under-utilized**

#### Row 3: Live Feeds
- **Recent Activities / Audit Log Feed**: Real-time listing (WebSocket connected) showing actions (e.g., *"Staff Raj check-in registered for seat GF012"*, *"Online payment ₹1500 received for Rohan Verma"*).
- **Expiry Warnings Grid**: Red-bordered warning cards of students whose subscriptions expire in < 3 days, with a one-click WhatsApp/SMS reminder trigger.
