# REST API Specification (v1)

This document details the RESTful API endpoints for the Student Library Management System SaaS application.

All API requests and responses are in JSON format. Authenticated requests must include the JWT in the HTTP Authorization header:
`Authorization: Bearer <JWT_ACCESS_TOKEN>`

Furthermore, for multi-tenant isolation, requests should supply the tenant domain identifier:
`X-Tenant-ID: library-subdomain`

---

## 1. Authentication & Security

### 1.1 Secure Login
- **Endpoint**: `POST /api/v1/auth/login`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
```json
{
  "email": "admin@mylibrary.com",
  "password": "SecurePassword123"
}
```
- **Response (200 OK)**:
```json
{
  "success": true,
  "message": "Login successful",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.rf...",
  "user": {
    "id": "c8b41ea9-e85d-4f10-9b41-f671c6bc361c",
    "name": "Amit Sharma",
    "email": "admin@mylibrary.com",
    "role": "Super Admin",
    "permissions": ["student:create", "student:write", "seat:write", "billing:collect"]
  }
}
```

### 1.2 Token Refresh
- **Endpoint**: `POST /api/v1/auth/refresh`
- **Request Body**:
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.rf..."
}
```
- **Response (200 OK)**:
```json
{
  "success": true,
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

## 2. Student Management Module

### 2.1 Add Student
- **Endpoint**: `POST /api/v1/students`
- **Request Body (Multipart Form-Data)**:
  - `name`: "Rohan Verma"
  - `mobile`: "+919876543210"
  - `email`: "rohan.verma@gmail.com"
  - `aadhaarNumber`: "123456789012"
  - `emergencyContact`: "+919988776655"
  - `assignedSeatId`: "e25f82c4-e889-42b7-a37a-360e2db56fb8"
  - `assignedShiftId`: "7a192661-bcfa-4c4f-9556-3b2d1808605c"
  - `photo`: (File upload Binary)
  - `document`: (File upload Binary)
- **Response (201 Created)**:
```json
{
  "success": true,
  "student": {
    "id": "fe56b823-745a-4e20-928d-d2eb96ba5394",
    "studentIdCard": "STU-2026-0492",
    "name": "Rohan Verma",
    "photoUrl": "https://res.cloudinary.com/librarysaas/image/upload/v12/rohan.jpg",
    "assignedSeat": "FF042",
    "assignedShift": "Morning Shift",
    "status": "active"
  }
}
```

### 2.2 Filter & Search Students
- **Endpoint**: `GET /api/v1/students`
- **Query Parameters**:
  - `search`: Rohan
  - `status`: active (or `expired`, `due`)
  - `shiftId`: 7a192661-bcfa-4c4f-9556-3b2d1808605c
  - `floorId`: dd2a8a5f-1492-4f36-9b81-64580ae471de
  - `page`: 1
  - `limit`: 10
- **Response (200 OK)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "fe56b823-745a-4e20-928d-d2eb96ba5394",
      "studentIdCard": "STU-2026-0492",
      "name": "Rohan Verma",
      "mobile": "+919876543210",
      "assignedSeat": "FF042",
      "assignedShift": "Morning Shift",
      "expiryDate": "2026-07-16",
      "status": "active"
    }
  ],
  "pagination": {
    "total": 128,
    "page": 1,
    "limit": 10,
    "pages": 13
  }
}
```

---

## 3. Seat Management Module

### 3.1 Bulk Seat Creation
- **Endpoint**: `POST /api/v1/seats/bulk`
- **Request Body**:
```json
{
  "roomId": "029b82aa-c923-455b-bbf2-b430e3fe0ea4",
  "seatTypeId": "f339cf3d-556c-4860-84c1-4cb5622dfbd3",
  "prefix": "FF",
  "startNumber": 1,
  "endNumber": 100
}
```
- **Response (201 Created)**:
```json
{
  "success": true,
  "message": "100 seats generated successfully.",
  "seatsGenerated": ["FF001", "FF002", "FF003", "...", "FF100"]
}
```

### 3.2 Visual Layout Update (Save Canvas positions)
- **Endpoint**: `PUT /api/v1/seats/layout`
- **Request Body**:
```json
{
  "roomId": "029b82aa-c923-455b-bbf2-b430e3fe0ea4",
  "layoutElements": [
    { "type": "seat", "seatId": "e25f82c4-e889-42b7-a37a-360e2db56fb8", "x": 100, "y": 150 },
    { "type": "seat", "seatId": "f7d75b8e-cfb0-4db7-8e6d-5310b802a4bf", "x": 140, "y": 150 },
    { "type": "wall", "x": 50, "y": 10, "width": 400, "height": 10 },
    { "type": "door", "x": 200, "y": 10 }
  ]
}
```
- **Response (200 OK)**:
```json
{
  "success": true,
  "message": "Layout saved successfully"
}
```

---

## 4. Attendance & Shifts

### 4.1 Log Attendance (Supports QR Code/RFID scanning)
- **Endpoint**: `POST /api/v1/attendance/scan`
- **Request Body**:
```json
{
  "studentIdCard": "STU-2026-0492",
  "deviceSource": "qr_code",
  "action": "check_in"
}
```
- **Response (200 OK)**:
```json
{
  "success": true,
  "message": "Check-in logged for Rohan Verma",
  "checkInTime": "2026-06-16T14:20:00+05:30",
  "status": "present"
}
```

---

## 5. Billing & Subscription Management

### 5.1 Collect Fee (Offline Payment Log)
- **Endpoint**: `POST /api/v1/billing/collect`
- **Request Body**:
```json
{
  "studentId": "fe56b823-745a-4e20-928d-d2eb96ba5394",
  "planId": "8b9f1d0a-c0b7-4e67-bf1b-c1285dbf2c1a",
  "amountPaid": 1500.00,
  "paymentMode": "cash",
  "remarks": "Paid cash to desk manager.",
  "fineAmount": 0.00
}
```
- **Response (200 OK)**:
```json
{
  "success": true,
  "message": "Payment recorded successfully",
  "transactionId": "TXN-MAN-9482012",
  "receiptUrl": "https://librarysaas.s3.amazonaws.com/receipts/REC-2026-98124.pdf"
}
```

---

## 6. AI & Analytics Dashboard

### 6.1 Predict Occupancy
- **Endpoint**: `GET /api/v1/ai/seat-prediction`
- **Query Parameters**:
  - `branchId`: "d19ba5cc-5290-482a-a92c-e1bc1458e0a3"
  - `targetDate`: "2026-06-17"
- **Response (200 OK)**:
```json
{
  "success": true,
  "forecast": [
    { "shiftName": "Morning Shift", "predictedOccupancyPercent": 85.4 },
    { "shiftName": "Afternoon Shift", "predictedOccupancyPercent": 92.1 },
    { "shiftName": "Evening Shift", "predictedOccupancyPercent": 65.0 },
    { "shiftName": "Night Shift", "predictedOccupancyPercent": 18.2 }
  ],
  "availabilityTrend": "high_demand_expected"
}
```
