import { z } from 'zod';

// ============================================================================
// 1. Authentication Schemas & Types
// ============================================================================

export const studentLoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type StudentLoginRequest = z.infer<typeof studentLoginSchema>;

export interface StudentLoginResponse {
  success: boolean;
  message?: string;
  accessToken: string;
  refreshToken: string;
  student: {
    id: string;
    name: string;
    email: string;
    studentIdCard: string;
    role: 'student';
    permissions: string[];
  };
}

export const tokenRefreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type TokenRefreshRequest = z.infer<typeof tokenRefreshSchema>;

export interface TokenRefreshResponse {
  success: boolean;
  accessToken: string;
}

// ============================================================================
// 2. Student Profile & Dashboard Types
// ============================================================================

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  photo_url?: string | null;
  address?: string | null;
  emergency_contact?: string | null;
  student_id_card: string;
  status: 'active' | 'expired' | 'due' | 'suspended';
  branch_id: string;
  branch_name?: string;
  assigned_seat_id?: string | null;
  seat_number?: string | null;
  seat_type_name?: string | null;
  assigned_shift_id?: string | null;
  shift_name?: string | null;
  admission_date?: string;
  created_at: string;
  updated_at: string;
}

export interface StudentDashboardResponse {
  success: boolean;
  student: StudentProfile;
  activeSubscription: {
    id: string;
    plan_id: string;
    plan_name: string;
    seat_type_id: string;
    seat_type_name: string;
    start_date: string;
    end_date: string;
    status: string;
    price: string | number;
    due_amount: string | number;
  } | null;
  payments: Array<{
    id: string;
    amount: string | number;
    payment_mode: string;
    payment_date: string;
    payment_status: string;
    transaction_id: string;
    plan_name: string;
  }>;
  attendance: Array<{
    id: string;
    attendance_date: string;
    check_in?: string | null;
    check_out?: string | null;
    status: 'present' | 'absent' | 'late';
    duration?: string | null;
  }>;
  complaints: Array<{
    id: string;
    title: string;
    description: string;
    status: 'open' | 'in_progress' | 'resolved' | 'closed';
    created_at: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    created_at: string;
    is_read: boolean;
  }>;
}

export const profileUpdateSchema = z.object({
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid mobile number format').optional().nullable(),
  email: z.string().email('Invalid email address').optional().nullable(),
  photoUrl: z.string().url('Invalid photo URL').or(z.string().length(0)).optional().nullable(),
  oldPassword: z.string().optional().nullable(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').optional().nullable(),
});

export type ProfileUpdateRequest = z.infer<typeof profileUpdateSchema>;

// ============================================================================
// 3. Attendance Analytics & History Types
// ============================================================================

export interface AttendanceRecord {
  id: string;
  student_id: string;
  attendance_date: string;
  check_in?: string | null;
  check_out?: string | null;
  status: 'present' | 'absent' | 'late';
  duration?: string | null;
  late_minutes?: number | null;
}

export interface AttendanceAnalytics {
  overallRate: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  totalHours: string;
}

export interface HeatmapItem {
  date: string;
  count: number;
}

// ============================================================================
// 4. Room, Floor & Seating Layout Types
// ============================================================================

export interface Seat {
  id: string;
  seat_number: string;
  status: 'available' | 'occupied' | 'reserved' | 'maintenance';
  room_id: string;
  seat_type_id: string;
  x?: number;
  y?: number;
}

export interface Room {
  id: string;
  name: string;
  floor_id: string;
}

export interface Floor {
  id: string;
  name: string;
  branch_id: string;
}

export interface SeatLayoutResponse {
  success: boolean;
  floors: Floor[];
  rooms: Room[];
  seats: Seat[];
  assignedSeatId?: string | null;
}

// ============================================================================
// 5. Subscription Catalog & Renewals
// ============================================================================

export interface Plan {
  id: string;
  name: string;
  price: string | number;
  duration_months: number;
  description?: string | null;
}

export interface SeatType {
  id: string;
  name: string;
  base_price: string | number;
  has_locker: boolean;
  is_premium: boolean;
}

export const renewalRequestSchema = z.object({
  planId: z.string().uuid('Invalid Plan ID'),
  seatTypeId: z.string().uuid('Invalid Seat Type ID'),
  paymentMode: z.enum(['upi', 'card', 'net_banking']),
});

export type RenewalRequest = z.infer<typeof renewalRequestSchema>;

// ============================================================================
// 6. Leaves, Complaints & Seat Migrations
// ============================================================================

export const createLeaveSchema = z.object({
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
});

export type CreateLeaveRequest = z.infer<typeof createLeaveSchema>;

export interface LeaveRequest {
  id: string;
  student_id: string;
  reason: string;
  start_date: string;
  end_date: string;
  status: 'pending' | 'approved' | 'rejected';
  remarks?: string | null;
  created_at: string;
}

export const createComplaintSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
});

export type CreateComplaintRequest = z.infer<typeof createComplaintSchema>;

export interface Complaint {
  id: string;
  student_id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  remarks?: string | null;
  created_at: string;
}

export const seatChangeRequestSchema = z.object({
  requestedSeatId: z.string().uuid('Invalid Seat ID').optional().nullable(),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
});

export type SeatChangeRequest = z.infer<typeof seatChangeRequestSchema>;

// ============================================================================
// 7. Waiting Queue Queueing Types
// ============================================================================

export const joinWaitingListSchema = z.object({
  requestedSeatTypeId: z.string().uuid('Invalid Seat Type ID'),
  requestedFloorId: z.string().uuid('Invalid Floor ID'),
  remarks: z.string().optional().nullable(),
});

export type JoinWaitingListRequest = z.infer<typeof joinWaitingListSchema>;

export interface WaitingListItem {
  id: string;
  student_id: string;
  requested_seat_type_id: string;
  requested_floor_id: string;
  seat_type_name: string;
  floor_name: string;
  queue_position: number;
  status: 'active' | 'allocated' | 'cancelled';
  created_at: string;
}
