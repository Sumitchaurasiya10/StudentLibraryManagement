# Student Library Management System (SaaS)

Welcome to the **Student Library Management System** (SaaS). This repository is a monorepo containing the complete architecture, API service, web portal, and mobile application for managing private libraries, reading rooms, coaching institutes, and study centers.

---

## 📸 Preview Screenshots

### 🖥️ Web Portal Dashboard
![Web Portal Dashboard](./assets/web_app_1.png)

### 📱 Mobile Application Screens
<p align="center">
  <img src="./assets/mobile_app_1.jpg" width="30%" alt="Mobile Screen 1" />
  <img src="./assets/mobile_app_2.jpg" width="30%" alt="Mobile Screen 2" />
  <img src="./assets/mobile_app_3.jpg" width="30%" alt="Mobile Screen 3" />
</p>

---

## 🏛️ Project Architecture & Design Specs

To explore the architectural specifications and design guides, refer to the following documents:
- [System Architecture](file:///E:/student-library-management-system/architecture.md)
- [Database Schema & ERD](file:///E:/student-library-management-system/database.md)
- [API Documentation](file:///E:/student-library-management-system/api.md)
- [UI/UX Design Spec](file:///E:/student-library-management-system/ui_ux.md)
- [Folder Structure Layout](file:///E:/student-library-management-system/folder_structure.md)
- [Production Deployment & Security](file:///E:/student-library-management-system/deployment.md)

---

## 🚀 Getting Started

### 📋 Prerequisites
Make sure you have the following installed on your local machine:
- **Node.js** (v18.x or higher)
- **npm** (v9.x or higher)
- **PostgreSQL** (v14 or higher)

---

### 🛠️ Step 1: Installation & Setup

1. **Install Root Dependencies:**
   Run npm install at the root folder to install all monorepo dependencies:
   ```bash
   npm install
   ```

2. **Configure Environment Variables:**
   Create a `.env` file in the root directory (based on the sample config):
   ```env
   PORT=5000
   DATABASE_URL=postgresql://username:password@localhost:5432/library_db
   JWT_SECRET=dev_secret_key_123_please_change
   NODE_ENV=development
   ```

---

### 🏃‍♂️ Step 2: Running the Applications

You can run individual workspaces or run the entire frontend + backend stack concurrently.

#### A. Run API Backend and Web Portal Concurrently (Recommended)
This starts both the API server (on port 5000) and the Vite Web App (on port 5173):
```bash
npm run dev
```

#### B. Run Backend API only
```bash
npm run dev:api
```

#### C. Run Frontend Web App only
```bash
npm run dev:web
```

#### D. Run Mobile App (Expo)
```bash
npm run dev:mobile
```

---

### 🔑 Default Credentials & Login URLs

When the backend API starts, it automatically seeds default accounts for development and testing. You can access the portals and log in using the following details:

#### 🖥️ Admin / Owner / Branch Admin Portal
- **Login URL:** [http://localhost:5173/login](http://localhost:5173/login)
- **Default Email:** `admin@mylibrary.com`
- **Default Password:** `password123`

#### 🎓 Student Portal
- **Login URL:** [http://localhost:5173/student/login](http://localhost:5173/student/login)
- **Default Email:** `student@mylibrary.com`
- **Default Password:** `password123`

---

### 🗄️ Database Checks & Migrations

To verify database connections or manually run checks, you can use the built-in diagnostic scripts in the `apps/api` folder:
- **Check DB connection:** `node apps/api/db-check.js`
- **Verify shift migrations:** `node apps/api/migration-shift-settings.js`

---

### 🐙 Git Initialization & Remote Push

If you are pushing this repository to GitHub/GitLab for the first time, run the following commands:

1. **Initialize Git Repository:**
   ```bash
   git init
   ```

2. **Stage and Commit all files:**
   ```bash
   git add .
   git commit -m "feat: setup library management system monorepo workspace"
   ```

3. **Link to your remote GitHub Repository:**
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   ```

4. **Push to Remote:**
   ```bash
   git push -u origin main
   ```
