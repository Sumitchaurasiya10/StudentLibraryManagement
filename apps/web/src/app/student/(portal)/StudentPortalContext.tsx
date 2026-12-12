'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { apiClient, getAuthStorageItem, clearAuthStorage } from '../../../lib/api-client';
import { io as socketIo } from 'socket.io-client';

interface StudentPortalContextType {
  loading: boolean;
  setLoading: (l: boolean) => void;
  student: any;
  setStudent: (s: any) => void;
  activeSubscription: any;
  setActiveSubscription: (s: any) => void;
  subscriptions: any[];
  setSubscriptions: (s: any[]) => void;
  payments: any[];
  setPayments: (p: any[]) => void;
  attendance: any[];
  setAttendance: (a: any[]) => void;
  plans: any[];
  setPlans: (p: any[]) => void;
  seatTypes: any[];
  setSeatTypes: (s: any[]) => void;
  complaints: any[];
  setComplaints: (c: any[]) => void;
  notifications: any[];
  setNotifications: (n: any[]) => void;
  receipts: any[];
  setReceipts: (r: any[]) => void;
  waitingList: any[];
  setWaitingList: (w: any[]) => void;
  activities: any[];
  setActivities: (a: any[]) => void;
  attendanceAnalytics: any;
  setAttendanceAnalytics: (a: any) => void;
  monthlyAttendance: any[];
  setMonthlyAttendance: (m: any[]) => void;
  weeklyAttendance: any[];
  monthlyAggregateAttendance: any[];
  heatmapLoading: boolean;
  seatLayout: any;
  setSeatLayout: (s: any) => void;
  selectedFloorId: string;
  setSelectedFloorId: (id: string) => void;
  selectedRoomId: string;
  setSelectedRoomId: (id: string) => void;
  zoomLevel: number;
  setZoomLevel: (z: number) => void;
  selectedLeaveForTimeline: any;
  setSelectedLeaveForTimeline: (l: any) => void;
  activeSession: any;
  setActiveSession: (s: any) => void;
  liveDuration: string;
  setLiveDuration: (d: string) => void;
  qrCardData: any;
  setQrCardData: (d: any) => void;
  heatmapData: any[];
  setHeatmapData: (h: any[]) => void;
  heatmapYear: string;
  setHeatmapYear: (y: string) => void;
  heatmapSummary: {
    totalStudyDays: number;
    totalStudySeconds: number;
    currentStreak: number;
    longestStreak: number;
    daysDeltaPct: number | null;
    hoursDeltaPct: number | null;
  } | null;
  heatmapAvailableYears: number[];
  heatmapError: string | null;
  refreshHeatmap: () => void;
  availableSeats: any[];
  setAvailableSeats: (s: any[]) => void;
  leaveRequests: any[];
  setLeaveRequests: (l: any[]) => void;
  seatChangeRequests: any[];
  setSeatChangeRequests: (s: any[]) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (o: boolean) => void;

  // Modals
  showRenewalModal: boolean;
  setShowRenewalModal: (show: boolean) => void;
  renewalForm: any;
  setRenewalForm: (f: any) => void;
  renewalLoading: boolean;
  setRenewalLoading: (l: boolean) => void;
  renewalError: string | null;
  setRenewalError: (e: string | null) => void;
  renewalSuccess: string | null;
  setRenewalSuccess: (s: string | null) => void;
  showComplaintModal: boolean;
  setShowComplaintModal: (show: boolean) => void;
  complaintForm: any;
  setComplaintForm: (f: any) => void;
  leaveForm: any;
  setLeaveForm: (f: any) => void;
  seatChangeForm: any;
  setSeatChangeForm: (f: any) => void;
  waitingForm: any;
  setWaitingForm: (f: any) => void;
  profileForm: any;
  setProfileForm: (f: any) => void;

  // Alerts
  uiError: string | null;
  setUiError: (err: string | null) => void;
  uiSuccess: string | null;
  setUiSuccess: (msg: string | null) => void;
  complaintError: string | null;
  setComplaintError: (err: string | null) => void;
  complaintSuccess: string | null;
  setComplaintSuccess: (msg: string | null) => void;
  leaveError: string | null;
  setLeaveError: (err: string | null) => void;
  leaveSuccess: string | null;
  setLeaveSuccess: (msg: string | null) => void;
  seatChangeError: string | null;
  setSeatChangeError: (err: string | null) => void;
  seatChangeSuccess: string | null;
  setSeatChangeSuccess: (msg: string | null) => void;
  waitingError: string | null;
  setWaitingError: (err: string | null) => void;
  waitingSuccess: string | null;
  setWaitingSuccess: (msg: string | null) => void;
  profileError: string | null;
  setProfileError: (err: string | null) => void;
  profileSuccess: string | null;
  setProfileSuccess: (msg: string | null) => void;

  // Calendar
  currentMonth: Date;
  setCurrentMonth: (d: Date | ((prev: Date) => Date)) => void;

  // Fetch functions
  fetchStudentData: () => Promise<void>;
  fetchLeavesPortal: () => Promise<void>;
  fetchSeatChangesPortal: () => Promise<void>;
  fetchStudentNotifications: () => Promise<void>;
  fetchReceipts: () => Promise<void>;
  fetchActivityTimeline: () => Promise<void>;
  fetchSeatLayout: () => Promise<void>;
  fetchWaitingListInfo: () => Promise<void>;
  fetchQRCard: () => Promise<void>;

  // Handlers
  handleSelfCheckout: () => Promise<void>;
  handleJoinWaitingList: (e: React.FormEvent) => Promise<void>;
  handleCancelWaitingItem: (id: string) => Promise<void>;
  handleMarkNotificationAsRead: (id: string) => Promise<void>;
  handleMarkAllNotificationsRead: () => Promise<void>;
  handleDeleteNotification: (id: string) => Promise<void>;
  handleLogout: () => void;
  handleRenew: (e: React.FormEvent) => Promise<void>;
  handleRaiseComplaint: (e: React.FormEvent) => Promise<void>;
  handleRaiseLeaveSubmit: (e: React.FormEvent) => Promise<void>;
  handleRaiseSeatChangeSubmit: (e: React.FormEvent) => Promise<void>;
  handleUpdateProfileSubmit: (e: React.FormEvent) => Promise<void>;
  handleFloorChange: (floorId: string) => void;
}

const StudentPortalContext = createContext<StudentPortalContextType | undefined>(undefined);

export const StudentPortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<any>(null);
  const [activeSubscription, setActiveSubscription] = useState<any>(null);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [seatTypes, setSeatTypes] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [waitingList, setWaitingList] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [attendanceAnalytics, setAttendanceAnalytics] = useState<any>(null);
  const [monthlyAttendance, setMonthlyAttendance] = useState<any[]>([]);
  const [weeklyAttendance, setWeeklyAttendance] = useState<any[]>([]);
  const [monthlyAggregateAttendance, setMonthlyAggregateAttendance] = useState<any[]>([]);
  const [heatmapLoading, setHeatmapLoading] = useState<boolean>(false);
  const [seatLayout, setSeatLayout] = useState<any>(null);
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedLeaveForTimeline, setSelectedLeaveForTimeline] = useState<any>(null);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [liveDuration, setLiveDuration] = useState<string>('00h 00m 00s');
  const [qrCardData, setQrCardData] = useState<any>(null);
  const [heatmapData, setHeatmapData] = useState<any[]>([]);
  const [heatmapYear, setHeatmapYear] = useState<string>('Current');
  const [heatmapSummary, setHeatmapSummary] = useState<any>(null);
  const [heatmapAvailableYears, setHeatmapAvailableYears] = useState<number[]>([]);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const heatmapCacheRef = useRef<Map<string, { heatmap: any[]; summary: any; availableYears: number[] }>>(new Map());
  const [availableSeats, setAvailableSeats] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [seatChangeRequests, setSeatChangeRequests] = useState<any[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals & Forms
  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [renewalLoading, setRenewalLoading] = useState(false);
  const [renewalError, setRenewalError] = useState<string | null>(null);
  const [renewalSuccess, setRenewalSuccess] = useState<string | null>(null);
  const [renewalForm, setRenewalForm] = useState({
    planId: '',
    seatTypeId: '',
    paymentMode: 'upi' as 'upi' | 'card' | 'net_banking',
  });

  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintForm, setComplaintForm] = useState({
    title: '',
    description: '',
  });

  const [leaveForm, setLeaveForm] = useState({
    reason: '',
    startDate: '',
    endDate: '',
  });

  const [seatChangeForm, setSeatChangeForm] = useState({
    requestedSeatId: '',
    reason: '',
  });

  const [waitingForm, setWaitingForm] = useState({
    requestedSeatTypeId: '',
    requestedFloorId: '',
    remarks: '',
  });

  const [profileForm, setProfileForm] = useState({
    mobile: '',
    email: '',
    photoUrl: '',
    oldPassword: '',
    newPassword: '',
  });

  // Calendar State
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Alerts
  const [uiError, setUiError] = useState<string | null>(null);
  const [uiSuccess, setUiSuccess] = useState<string | null>(null);
  const [complaintError, setComplaintError] = useState<string | null>(null);
  const [complaintSuccess, setComplaintSuccess] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveSuccess, setLeaveSuccess] = useState<string | null>(null);
  const [seatChangeError, setSeatChangeError] = useState<string | null>(null);
  const [seatChangeSuccess, setSeatChangeSuccess] = useState<string | null>(null);
  const [waitingError, setWaitingError] = useState<string | null>(null);
  const [waitingSuccess, setWaitingSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const socketRef = useRef<any>(null);

  // Initialize sockets and data
  useEffect(() => {
    setMounted(true);
    const token = getAuthStorageItem('access_token');
    const userPayload = getAuthStorageItem('user_payload');
    if (!token || !userPayload) {
      window.location.href = '/student/login';
      return;
    }

    fetchStudentData();
    initSocketConnection(token);

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // 1. Live Study Session Timer
  useEffect(() => {
    let timer: any = null;
    if (activeSession && !activeSession.check_out_time) {
      const checkInTime = new Date(activeSession.check_in_time).getTime();
      const updateTimer = () => {
        const diffMs = Date.now() - checkInTime;
        const diffSec = Math.max(0, Math.floor(diffMs / 1000));
        const h = Math.floor(diffSec / 3600);
        const m = Math.floor((diffSec % 3600) / 60);
        const s = diffSec % 60;
        setLiveDuration(
          `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`
        );
      };
      updateTimer();
      timer = setInterval(updateTimer, 1000);
    } else {
      setLiveDuration('00h 00m 00s');
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeSession]);

  const initSocketConnection = (token: string) => {
    try {
      const apiHost = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const socketUrl = new URL(apiHost).origin;
      const socket = socketIo(socketUrl, {
        auth: { token }
      });

      socket.on('connect', () => {
        console.log('[Socket.io] Connected to notification feed');
      });

      socket.on('notification', (payload: any) => {
        console.log('[Socket.io] Notification received:', payload);
        const newNotify = {
          id: `ws-${Date.now()}`,
          title: payload.title,
          body: payload.body,
          created_at: new Date().toISOString(),
          is_read: false
        };
        setNotifications(prev => [newNotify, ...prev]);
        setUiSuccess(`Announcement: ${payload.title} - ${payload.body}`);
        
        // Reload context-specific logs depending on tab/sub tab
        fetchStudentData();
        fetchLeavesPortal();
        fetchSeatChangesPortal();
        fetchWaitingListInfo();
      });

      socket.on('occupancy_update', () => {
        console.log('[Socket.io] Occupancy updated, syncing...');
        fetchStudentData();
      });

      socketRef.current = socket;
    } catch (err) {
      console.error('[Socket.io] Failed connection setup:', err);
    }
  };

  const fetchStudentData = async () => {
    try {
      setLoading(true);
      setUiError(null);
      setUiSuccess(null);

      const res = await apiClient.get('/student-portal/dashboard');
      const std = res.data.student;
      setStudent(std);
      setActiveSubscription(res.data.activeSubscription);
      setSubscriptions(res.data.subscriptions || (res.data.activeSubscription ? [res.data.activeSubscription] : []));
      setPayments(res.data.payments);
      setAttendance(res.data.attendance);
      setComplaints(res.data.complaints || []);
      setNotifications(res.data.notifications || []);

      setProfileForm({
        mobile: std.mobile || '',
        email: std.email || '',
        photoUrl: std.photo_url || '',
        oldPassword: '',
        newPassword: '',
      });

      // Fetch pricing plans Catalog
      const plansRes = await apiClient.get('/admin/plans');
      const loadedPlans = plansRes.data.plans || [];
      setPlans(loadedPlans);

      // Autofill plan and seat type from previous/active subscription
      const activeSub = res.data.activeSubscription;
      const allSubs = res.data.subscriptions || (activeSub ? [activeSub] : []);
      const prevSub = activeSub || (allSubs.length > 0 ? allSubs[0] : null);

      let matchedPlanId = '';
      if (prevSub) {
        const found = loadedPlans.find((p: any) => p.id === prevSub.plan_id || p.name === prevSub.plan_name);
        if (found) matchedPlanId = found.id;
      }
      if (!matchedPlanId && loadedPlans.length > 0) {
        matchedPlanId = loadedPlans[0].id;
      }

      const matchedSeatTypeId = prevSub?.seat_type_id || '';

      setRenewalForm(prev => ({
        ...prev,
        planId: prev.planId || matchedPlanId,
        seatTypeId: prev.seatTypeId !== '' ? prev.seatTypeId : matchedSeatTypeId,
      }));

      // Fetch seat types Catalog
      try {
        const stRes = await apiClient.get('/admin/seat-types');
        setSeatTypes(stRes.data.seatTypes || []);
      } catch (stErr) {
        console.error('Failed to load seat types in dashboard profile:', stErr);
      }

      // Fetch enhanced attendance endpoints
      try {
        const todayRes = await apiClient.get('/attendance/today');
        setActiveSession(todayRes.data.session);
      } catch (todayErr) {
        console.error('Failed to load active session:', todayErr);
      }

      try {
        const analyticsRes = await apiClient.get('/attendance/analytics');
        setAttendanceAnalytics(analyticsRes.data.analytics);
      } catch (analyticsErr) {
        console.error('Failed to load attendance analytics:', analyticsErr);
      }

      heatmapCacheRef.current.clear();
      await loadHeatmapData(heatmapYear, true);

      // Load daily, weekly, and monthly attendance breakdowns
      try {
        const trendRes = await apiClient.get('/student-portal/attendance/monthly');
        setMonthlyAttendance(trendRes.data.monthlyTrend || []);
        setWeeklyAttendance(trendRes.data.weeklyTrend || []);
        setMonthlyAggregateAttendance(trendRes.data.monthlyAggregateTrend || []);
      } catch (trendErr) {
        console.error('Failed to load monthly trend:', trendErr);
      }

    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to load Student Dashboard logs.');
    } finally {
      setLoading(false);
    }
  };

  const loadHeatmapData = async (yearKey: string, forceRefresh = false) => {
    const cached = !forceRefresh ? heatmapCacheRef.current.get(yearKey) : undefined;
    if (cached) {
      setHeatmapError(null);
      setHeatmapData(cached.heatmap);
      setHeatmapSummary(cached.summary);
      setHeatmapAvailableYears(cached.availableYears);
      return;
    }

    try {
      setHeatmapLoading(true);
      setHeatmapError(null);
      const clientTz =
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
          : 'Asia/Kolkata';
      const res = await apiClient.get(
        `/attendance/heatmap?year=${encodeURIComponent(yearKey)}&tz=${encodeURIComponent(clientTz)}`
      );
      const payload = {
        heatmap: res.data.heatmap || [],
        summary: res.data.summary || null,
        availableYears: res.data.availableYears || [],
      };
      heatmapCacheRef.current.set(yearKey, payload);
      setHeatmapData(payload.heatmap);
      setHeatmapSummary(payload.summary);
      setHeatmapAvailableYears(payload.availableYears);
    } catch (err: any) {
      console.error('Failed to load heatmap for year:', yearKey, err);
      setHeatmapError(err?.response?.data?.message || 'Failed to load attendance heatmap.');
    } finally {
      setHeatmapLoading(false);
    }
  };

  const refreshHeatmap = () => {
    heatmapCacheRef.current.delete(heatmapYear);
    void loadHeatmapData(heatmapYear, true);
  };

  // Load cached/fresh heatmap whenever year filter changes (skipping duplicate fetch while initial dashboard load handles it)
  const heatmapMountSkippedRef = useRef(false);
  useEffect(() => {
    if (!heatmapMountSkippedRef.current) {
      heatmapMountSkippedRef.current = true;
      return;
    }
    const token = getAuthStorageItem('access_token');
    if (!token) return;
    void loadHeatmapData(heatmapYear, false);
  }, [heatmapYear]);

  const fetchLeavesPortal = async () => {
    try {
      setLoading(true);
      setLeaveError(null);
      setLeaveSuccess(null);
      const res = await apiClient.get('/student-portal/leaves');
      setLeaveRequests(res.data.leaves || []);
    } catch (err: any) {
      setLeaveError(err.response?.data?.message || 'Failed to fetch leave history.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSeatChangesPortal = async () => {
    try {
      setLoading(true);
      setSeatChangeError(null);
      setSeatChangeSuccess(null);
      const res = await apiClient.get('/student-portal/seat-changes');
      setSeatChangeRequests(res.data.seatChanges || []);
      const seatsRes = await apiClient.get('/student-portal/available-seats');
      setAvailableSeats(seatsRes.data.seats || []);
    } catch (err: any) {
      setSeatChangeError(err.response?.data?.message || 'Failed to fetch seat change data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentNotifications = async () => {
    try {
      const res = await apiClient.get('/student-portal/notifications');
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  const fetchReceipts = async () => {
    try {
      const res = await apiClient.get('/student-portal/receipts');
      setReceipts(res.data.receipts || []);
    } catch (err) {
      console.error('Failed to load receipts:', err);
    }
  };

  const fetchActivityTimeline = async () => {
    try {
      const res = await apiClient.get('/student-portal/activity');
      setActivities(res.data.activities || []);
    } catch (err) {
      console.error('Failed to load activities:', err);
    }
  };

  const fetchSeatLayout = async () => {
    try {
      const res = await apiClient.get('/student-portal/seat-layout');
      setSeatLayout(res.data);
      if (res.data.floors?.length > 0) {
        setSelectedFloorId(res.data.floors[0].id);
        const firstFloorRooms = res.data.rooms.filter((r: any) => r.floor_id === res.data.floors[0].id);
        if (firstFloorRooms.length > 0) {
          setSelectedRoomId(firstFloorRooms[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load seat layout:', err);
    }
  };

  const fetchWaitingListInfo = async () => {
    try {
      setWaitingError(null);
      const wlRes = await apiClient.get('/student-portal/waiting-list');
      setWaitingList(wlRes.data.waitingList || []);

      if (student?.branch_id) {
        const floorsRes = await apiClient.get(`/admin/floors?branchId=${student.branch_id}`);
        setSeatLayout((prev: any) => prev ? { ...prev, floors: floorsRes.data.floors } : { floors: floorsRes.data.floors } as any);
      }
      const stRes = await apiClient.get('/admin/seat-types');
      setSeatTypes(stRes.data.seatTypes || []);
    } catch (err: any) {
      console.error('Failed to load waiting list details:', err);
    }
  };

  const fetchQRCard = async () => {
    try {
      const res = await apiClient.get('/student/qr-card');
      setQrCardData(res.data);
    } catch (err) {
      console.error('Failed to fetch QR card:', err);
    }
  };

  const handleSelfCheckout = async () => {
    try {
      setLoading(true);
      const res = await apiClient.post('/attendance/check-out', { studentId: student?.id, checkoutType: 'MANUAL' });
      setUiSuccess(res.data.message);
      fetchStudentData();
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to check out.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinWaitingList = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaitingError(null);
    setWaitingSuccess(null);
    try {
      await apiClient.post('/student-portal/waiting-list', {
        requestedSeatTypeId: waitingForm.requestedSeatTypeId || null,
        requestedFloorId: waitingForm.requestedFloorId || null,
        remarks: waitingForm.remarks || null,
      });
      setWaitingSuccess('Successfully joined the waiting list!');
      setWaitingForm({ requestedSeatTypeId: '', requestedFloorId: '', remarks: '' });
      fetchWaitingListInfo();
      fetchStudentData();
    } catch (err: any) {
      setWaitingError(err.response?.data?.message || 'Failed to join waiting list.');
    }
  };

  const handleCancelWaitingItem = async (id: string) => {
    try {
      await apiClient.delete(`/student-portal/waiting-list/${id}`);
      fetchWaitingListInfo();
      fetchStudentData();
      setUiSuccess('Left waiting queue successfully.');
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to leave waiting list.');
    }
  };

  const handleMarkNotificationAsRead = async (id: string) => {
    try {
      await apiClient.put(`/student-portal/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err: any) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await apiClient.put('/student-portal/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err: any) {
      console.error('Failed to mark all read:', err);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await apiClient.delete(`/student-portal/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err: any) {
      console.error('Failed to delete notification:', err);
    }
  };

  const handleLogout = () => {
    const refreshToken = getAuthStorageItem('refresh_token');
    apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {}).catch(() => {});
    clearAuthStorage();
    window.location.href = '/student/login';
  };

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renewalLoading) return;
    setRenewalLoading(true);
    setRenewalError(null);
    setRenewalSuccess(null);
    setUiError(null);
    setUiSuccess(null);

    if (!renewalForm.planId) {
      setRenewalError('Please select a membership plan.');
      setRenewalLoading(false);
      return;
    }

    try {
      const res = await apiClient.post('/student-portal/renew', renewalForm);
      const paidMsg = res.data.totalPaid ? `Paid ₹${Number(res.data.totalPaid).toLocaleString()}` : 'Renewed';
      const msg = `Membership renewed successfully! ${paidMsg} (Ref: ${res.data.payment?.transaction_id || res.data.receiptNumber || 'Confirmed'})`;
      setRenewalSuccess(msg);
      setUiSuccess(msg);
      
      await fetchStudentData();
      await fetchReceipts();

      setTimeout(() => {
        setShowRenewalModal(false);
        setRenewalSuccess(null);
      }, 1800);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Renewal payment processing failed. Please try again.';
      setRenewalError(errMsg);
      setUiError(errMsg);
    } finally {
      setRenewalLoading(false);
    }
  };

  const handleRaiseComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setComplaintError(null);
    setComplaintSuccess(null);

    if (!complaintForm.title.trim() || !complaintForm.description.trim()) {
      setComplaintError('Title and description are required.');
      return;
    }

    try {
      const res = await apiClient.post('/complaints', complaintForm);
      if (res.data.success) {
        setComplaintSuccess('Complaint raised successfully!');
        setComplaintForm({ title: '', description: '' });
        setShowComplaintModal(false);
        fetchStudentData();
      } else {
        setComplaintError(res.data.message || 'Failed to raise complaint.');
      }
    } catch (err: any) {
      setComplaintError(err.response?.data?.message || 'Failed to submit complaint.');
    }
  };

  const handleRaiseLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveError(null);
    setLeaveSuccess(null);

    if (!leaveForm.reason.trim() || !leaveForm.startDate || !leaveForm.endDate) {
      setLeaveError('All fields are required.');
      return;
    }

    try {
      const res = await apiClient.post('/student-portal/leaves', leaveForm);
      if (res.data.success) {
        setLeaveSuccess('Leave request submitted successfully!');
        setLeaveForm({ reason: '', startDate: '', endDate: '' });
        fetchLeavesPortal();
      }
    } catch (err: any) {
      setLeaveError(err.response?.data?.message || 'Failed to submit leave request.');
    }
  };

  const handleRaiseSeatChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeatChangeError(null);
    setSeatChangeSuccess(null);

    if (!seatChangeForm.reason.trim()) {
      setSeatChangeError('Please provide a reason for the seat change request.');
      return;
    }

    try {
      const res = await apiClient.post('/student-portal/seat-changes', {
        requestedSeatId: seatChangeForm.requestedSeatId || null,
        reason: seatChangeForm.reason,
      });
      if (res.data.success) {
        setSeatChangeSuccess('Seat change request submitted successfully!');
        setSeatChangeForm({ requestedSeatId: '', reason: '' });
        fetchSeatChangesPortal();
      }
    } catch (err: any) {
      setSeatChangeError(err.response?.data?.message || 'Failed to submit seat change request.');
    }
  };

  const handleUpdateProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    try {
      const res = await apiClient.put('/student-portal/profile', profileForm);
      if (res.data.success) {
        setProfileSuccess('Profile details and password updated successfully.');
        setProfileForm(prev => ({ ...prev, oldPassword: '', newPassword: '' }));
        fetchStudentData();
      }
    } catch (err: any) {
      setProfileError(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handleFloorChange = (floorId: string) => {
    setSelectedFloorId(floorId);
    if (seatLayout) {
      const floorRooms = seatLayout.rooms.filter((r: any) => r.floor_id === floorId);
      if (floorRooms.length > 0) {
        setSelectedRoomId(floorRooms[0].id);
      } else {
        setSelectedRoomId('');
      }
    }
  };

  return (
    <StudentPortalContext.Provider
      value={{
        loading,
        setLoading,
        student,
        setStudent,
        activeSubscription,
        setActiveSubscription,
        subscriptions,
        setSubscriptions,
        payments,
        setPayments,
        attendance,
        setAttendance,
        plans,
        setPlans,
        seatTypes,
        setSeatTypes,
        complaints,
        setComplaints,
        notifications,
        setNotifications,
        receipts,
        setReceipts,
        waitingList,
        setWaitingList,
        activities,
        setActivities,
        attendanceAnalytics,
        setAttendanceAnalytics,
        monthlyAttendance,
        setMonthlyAttendance,
        weeklyAttendance,
        monthlyAggregateAttendance,
        heatmapLoading,
        seatLayout,
        setSeatLayout,
        selectedFloorId,
        setSelectedFloorId,
        selectedRoomId,
        setSelectedRoomId,
        zoomLevel,
        setZoomLevel,
        selectedLeaveForTimeline,
        setSelectedLeaveForTimeline,
        activeSession,
        setActiveSession,
        liveDuration,
        setLiveDuration,
        qrCardData,
        setQrCardData,
        heatmapData,
        setHeatmapData,
        heatmapYear,
        setHeatmapYear,
        heatmapSummary,
        heatmapAvailableYears,
        heatmapError,
        refreshHeatmap,
        availableSeats,
        setAvailableSeats,
        leaveRequests,
        setLeaveRequests,
        seatChangeRequests,
        setSeatChangeRequests,
        sidebarOpen,
        setSidebarOpen,

        // Modals
        showRenewalModal,
        setShowRenewalModal,
        renewalForm,
        setRenewalForm,
        renewalLoading,
        setRenewalLoading,
        renewalError,
        setRenewalError,
        renewalSuccess,
        setRenewalSuccess,
        showComplaintModal,
        setShowComplaintModal,
        complaintForm,
        setComplaintForm,
        leaveForm,
        setLeaveForm,
        seatChangeForm,
        setSeatChangeForm,
        waitingForm,
        setWaitingForm,
        profileForm,
        setProfileForm,

        // Alerts
        uiError,
        setUiError,
        uiSuccess,
        setUiSuccess,
        complaintError,
        setComplaintError,
        complaintSuccess,
        setComplaintSuccess,
        leaveError,
        setLeaveError,
        leaveSuccess,
        setLeaveSuccess,
        seatChangeError,
        setSeatChangeError,
        seatChangeSuccess,
        setSeatChangeSuccess,
        waitingError,
        setWaitingError,
        waitingSuccess,
        setWaitingSuccess,
        profileError,
        setProfileError,
        profileSuccess,
        setProfileSuccess,

        // Calendar
        currentMonth,
        setCurrentMonth,

        // Fetch functions
        fetchStudentData,
        fetchLeavesPortal,
        fetchSeatChangesPortal,
        fetchStudentNotifications,
        fetchReceipts,
        fetchActivityTimeline,
        fetchSeatLayout,
        fetchWaitingListInfo,
        fetchQRCard,

        // Handlers
        handleSelfCheckout,
        handleJoinWaitingList,
        handleCancelWaitingItem,
        handleMarkNotificationAsRead,
        handleMarkAllNotificationsRead,
        handleDeleteNotification,
        handleLogout,
        handleRenew,
        handleRaiseComplaint,
        handleRaiseLeaveSubmit,
        handleRaiseSeatChangeSubmit,
        handleUpdateProfileSubmit,
        handleFloorChange,
      }}
    >
      {children}
    </StudentPortalContext.Provider>
  );
};

export const useStudentPortal = () => {
  const context = useContext(StudentPortalContext);
  if (context === undefined) {
    throw new Error('useStudentPortal must be used within a StudentPortalProvider');
  }
  return context;
};
