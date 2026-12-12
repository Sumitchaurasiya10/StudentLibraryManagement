'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import { io as socketIo } from 'socket.io-client';
import dynamic from 'next/dynamic';
import {
  Users,
  QrCode,
  Building,
  Clock,
  Download,
  AlertCircle,
  Search,
  Trophy,
  UserCheck,
  Camera,
  MapPin,
  UserX,
  Settings,
  Tv,
  X,
  Check,
  FileSpreadsheet,
  Armchair,
  Timer,
  BarChart3,
  Box,
  Info,
  RefreshCw,
  Calendar,
  AlertTriangle,
  ChevronDown
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis
} from 'recharts';

const QRScanner = dynamic<any>(() => import('../../../components/QRScanner'), { ssr: false });

// Helper to generate dynamic SVG sparkline paths from real data points
function generateSparklinePath(data: number[], width = 100, height = 40): { path: string; fillPath: string } {
  if (!data || data.length === 0) {
    const mid = height / 2;
    return {
      path: `M 0,${mid} L ${width},${mid}`,
      fillPath: `M 0,${mid} L ${width},${mid} L ${width},${height} L 0,${height} Z`
    };
  }
  const max = Math.max(1, ...data);
  const min = Math.min(0, ...data);
  const range = max - min || 1;
  const step = width / Math.max(1, data.length - 1);
  const points = data.map((val, i) => {
    const x = i * step;
    const y = height - ((val - min) / range) * (height * 0.7) - height * 0.15;
    return { x, y };
  });

  const path = points.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x},${pt.y}`;
    const prev = points[i - 1];
    const cp1x = prev.x + (pt.x - prev.x) / 2;
    const cp1y = prev.y;
    const cp2x = prev.x + (pt.x - prev.x) / 2;
    const cp2y = pt.y;
    return `${acc} C ${cp1x},${cp1y} ${cp2x},${cp2y} ${pt.x},${pt.y}`;
  }, '');

  const fillPath = `${path} L ${width},${height} L 0,${height} Z`;
  return { path, fillPath };
}

export default function AdminAttendancePage() {
  const { user } = useAuth();

  // Branch & Filter state
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [timeRange, setTimeRange] = useState<'Today' | 'Last 7 Days' | 'Last 30 Days' | 'This Month'>('Last 7 Days');
  const [activityTimeFilter, setActivityTimeFilter] = useState<'1h' | '6h' | '24h'>('6h');

  // Loading & Error states
  const [loadingDashboard, setLoadingDashboard] = useState<boolean>(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Dynamic Dashboard Data State (Real data from /attendance/dashboard-summary)
  const [dashboardData, setDashboardData] = useState<{
    summary: {
      totalCheckIns: number;
      totalCheckOuts: number;
      activeSessions: number;
      avgStayDurationSeconds: number;
      avgStayDurationFormatted: string;
      checkInGrowth: number;
      checkOutGrowth: number;
      avgDurationGrowth: number;
      sparklines: {
        checkIns: number[];
        checkOuts: number[];
      };
    };
    occupancy: {
      totalSeats: number;
      occupiedSeats: number;
      availableSeats: number;
      occupancyPercent: number;
    };
    branch: any;
    busiestHours: Array<{ hour: string; hourNum: number; count: number }>;
    activityChart: Array<{ time: string; count: number }>;
    peakActivity: { time: string; count: number };
    leaderboard: Array<{
      rank: number;
      id: string;
      name: string;
      student_id_card: string;
      attendedDays: number;
      attendedDaysFormatted: string;
      percentage: number;
      durationFormatted: string;
    }>;
  }>({
    summary: {
      totalCheckIns: 0,
      totalCheckOuts: 0,
      activeSessions: 0,
      avgStayDurationSeconds: 0,
      avgStayDurationFormatted: '0m',
      checkInGrowth: 0,
      checkOutGrowth: 0,
      avgDurationGrowth: 0,
      sparklines: { checkIns: [], checkOuts: [] }
    },
    occupancy: { totalSeats: 0, occupiedSeats: 0, availableSeats: 0, occupancyPercent: 0 },
    branch: null,
    busiestHours: [],
    activityChart: [],
    peakActivity: { time: '—', count: 0 },
    leaderboard: []
  });

  // Recent Attendance list (Table on dashboard)
  const [recentAttendance, setRecentAttendance] = useState<any[]>([]);
  const [loadingRecent, setLoadingRecent] = useState<boolean>(true);

  // QR Management
  const [activeQRs, setActiveQRs] = useState<{ entry: any; exit: any } | null>(null);
  const [loadingQRs, setLoadingQRs] = useState<boolean>(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [regenerateModal, setRegenerateModal] = useState<{ purpose: 'ENTRY' | 'EXIT'; validityHours: number; customExpiry: string } | null>(null);

  // Dynamic Kiosk / Live Display
  const [kioskOpen, setKioskOpen] = useState(false);
  const [kioskPurpose, setKioskPurpose] = useState<'ENTRY' | 'EXIT'>('ENTRY');
  const [dynamicQRData, setDynamicQRData] = useState<any>(null);
  const [dynamicCountdown, setDynamicCountdown] = useState<number>(30);

  // Station & Scanner Modal
  const [stationCameraOpen, setStationCameraOpen] = useState(false);
  const [manualStudentInput, setManualStudentInput] = useState('');
  const [manualAction, setManualAction] = useState<'CHECK_IN' | 'CHECK_OUT'>('CHECK_IN');
  const [stationSubmitting, setStationSubmitting] = useState(false);
  const [stationToast, setStationToast] = useState<{ success: boolean; message: string } | null>(null);

  // Live Sessions & Checkout Modals
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [checkoutModalStudent, setCheckoutModalStudent] = useState<any>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);

  // Seat Occupancy Modal (detailed floor/room breakdown)
  const [occupancyModalOpen, setOccupancyModalOpen] = useState(false);
  const [detailedOccupancy, setDetailedOccupancy] = useState<any>(null);

  // Attendance Records Modal (Full Ledger Table)
  const [recordsModalOpen, setRecordsModalOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('ALL');
  const [historySource, setHistorySource] = useState('ALL');
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLimit] = useState(10);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Attendance Settings Modal
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [branchConfig, setBranchConfig] = useState<any>({
    attendance_mode: 'STATIC',
    static_validity_hours: 24,
    dynamic_rotation_seconds: 30,
    dynamic_grace_seconds: 10,
    auto_checkout_time: '23:59:59',
    require_seat_assignment: false,
    allow_manual_checkout: true
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configToast, setConfigToast] = useState<{ success: boolean; message: string } | null>(null);

  // Current wall-clock time for kiosk
  const [clockTime, setClockTime] = useState<string>('');

  useEffect(() => {
    const timer = setInterval(() => {
      setClockTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Listen for branch changes from layout topbar
  useEffect(() => {
    const handleBranchChange = (e: any) => {
      if (e.detail && e.detail !== selectedBranchId) {
        setSelectedBranchId(e.detail);
      }
    };
    window.addEventListener('branchChange', handleBranchChange);
    return () => window.removeEventListener('branchChange', handleBranchChange);
  }, [selectedBranchId]);

  // Fetch initial branches
  useEffect(() => {
    fetchBranches();
  }, []);

  // When selected branch or date range changes, refresh all dynamic data
  useEffect(() => {
    if (selectedBranchId) {
      loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter);
    }
  }, [selectedBranchId, timeRange, activityTimeFilter]);

  // Dynamic QR polling & countdown timer
  useEffect(() => {
    let countdownInterval: any;
    if (kioskOpen || qrModalOpen) {
      fetchLiveDynamicQR(kioskPurpose);

      countdownInterval = setInterval(() => {
        setDynamicCountdown((prev) => {
          if (prev <= 1) {
            fetchLiveDynamicQR(kioskPurpose);
            return 30;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(countdownInterval);
  }, [kioskOpen, kioskPurpose, qrModalOpen, selectedBranchId]);

  // Socket.io for live updates
  useEffect(() => {
    const socket = socketIo(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000', {
      transports: ['websocket', 'polling']
    });

    socket.on('occupancy_update', () => {
      if (selectedBranchId) {
        loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter);
      }
    });

    socket.on('attendance_config_updated', () => {
      if (selectedBranchId) {
        fetchBranchConfig(selectedBranchId);
      }
    });

    socket.on('qr_regenerated', () => {
      if (selectedBranchId) {
        fetchActiveQRs(selectedBranchId);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedBranchId, timeRange, activityTimeFilter]);

  // Helper: Format duration
  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  // ----------------------------------------------------
  // API Fetch Functions
  // ----------------------------------------------------
  const fetchBranches = async () => {
    try {
      const res = await apiClient.get('/admin/branches');
      if (res.data?.branches && res.data.branches.length > 0) {
        setBranches(res.data.branches);
        const initial = user?.branchId || res.data.branches[0]?.id || '';
        setSelectedBranchId(initial);
      }
    } catch (e) {
      console.error('Failed to load branches:', e);
    }
  };

  const loadAllBranchData = async (bId: string, range: string, interval: string) => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      await Promise.all([
        fetchDashboardSummary(bId, range, interval),
        fetchActiveQRs(bId),
        fetchBranchConfig(bId),
        fetchLiveSessions(bId),
        fetchOccupancyData(bId),
        fetchRecentAttendance(bId)
      ]);
    } catch (err: any) {
      console.error('Error refreshing dashboard:', err);
      setDashboardError(err.response?.data?.message || 'Failed to load real-time attendance data.');
    } finally {
      setLoadingDashboard(false);
    }
  };

  const fetchDashboardSummary = async (bId: string, range: string, interval: string) => {
    try {
      const res = await apiClient.get('/attendance/dashboard-summary', {
        params: { branchId: bId, timeRange: range, activityInterval: interval }
      });
      if (res.data?.success && res.data.data) {
        setDashboardData(res.data.data);
      }
    } catch (e: any) {
      console.error('Failed to load dashboard summary:', e);
    }
  };

  const fetchActiveQRs = async (bId: string) => {
    try {
      setLoadingQRs(true);
      const res = await apiClient.get(`/attendance/qr/active/${bId}`);
      if (res.data?.success) {
        setActiveQRs({ entry: res.data.entry || null, exit: res.data.exit || null });
      }
    } catch (e) {
      console.error('Failed to load active QRs:', e);
    } finally {
      setLoadingQRs(false);
    }
  };

  const fetchLiveDynamicQR = async (purpose: 'ENTRY' | 'EXIT') => {
    if (!selectedBranchId) return;
    try {
      const res = await apiClient.get(`/attendance/qr/dynamic/${selectedBranchId}?purpose=${purpose}`);
      if (res.data?.success && res.data.qr) {
        setDynamicQRData(res.data.qr);
        setDynamicCountdown(res.data.qr.remainingSeconds || 30);
      }
    } catch (e) {
      console.error('Failed to fetch dynamic QR:', e);
    }
  };

  const fetchBranchConfig = async (bId: string) => {
    try {
      const res = await apiClient.get(`/attendance/config/${bId}`);
      if (res.data?.success && res.data.config) {
        setBranchConfig(res.data.config);
      }
    } catch (e) {
      console.error('Failed to load branch attendance config:', e);
    }
  };

  const fetchLiveSessions = async (bId: string) => {
    try {
      const res = await apiClient.get(`/attendance/live-sessions/${bId}`);
      if (res.data?.success) {
        setLiveSessions(res.data.sessions || []);
      }
    } catch (e) {
      console.error('Failed to load live sessions:', e);
    }
  };

  const fetchOccupancyData = async (bId: string) => {
    try {
      const res = await apiClient.get('/attendance/occupancy', {
        params: { branchId: bId }
      });
      if (res.data?.success && res.data.occupancy) {
        setDetailedOccupancy(res.data.occupancy);
      }
    } catch (e) {
      console.error('Failed to load detailed occupancy:', e);
    }
  };

  const fetchRecentAttendance = async (bId: string) => {
    try {
      setLoadingRecent(true);
      const res = await apiClient.get('/attendance/history', {
        params: { branchId: bId, page: 1, limit: 5 }
      });
      if (res.data?.success) {
        const raw = res.data.history || [];
        const formatted = raw.map((item: any, idx: number) => {
          const isAbsent =
            item.is_valid_session === false ||
            ['ABSENT', 'INVALID_SESSION'].includes(String(item.status || '').toUpperCase());
          return {
            id: item.id || String(idx + 1),
            studentCard: item.student_id_card || '—',
            name: item.student_name || 'Student',
            seatShift: item.seat_number ? `Seat ${item.seat_number}` : (item.room_name || 'General Admission'),
            checkIn: item.check_in_time ? new Date(item.check_in_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—',
            checkOut: item.check_out_time ? new Date(item.check_out_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—',
            duration: item.duration_seconds ? formatDuration(item.duration_seconds) : (item.check_out_time ? '0s' : 'Active'),
            source: item.device_source?.toUpperCase().includes('QR') ? 'QR' : (item.device_source || 'Manual'),
            status: isAbsent ? 'ABSENT' : (item.check_out_time ? 'PRESENT' : 'ACTIVE_PRESENT')
          };
        });
        setRecentAttendance(formatted);
      }
    } catch (e) {
      console.error('Failed to load recent attendance:', e);
    } finally {
      setLoadingRecent(false);
    }
  };

  const fetchHistory = async (
    bId: string,
    pageNum: number = 1,
    customFilters?: {
      search?: string;
      status?: string;
      source?: string;
      startDate?: string;
      endDate?: string;
    }
  ) => {
    try {
      setLoadingHistory(true);
      const searchVal = customFilters?.search !== undefined ? customFilters.search : historySearch;
      const statusVal = customFilters?.status !== undefined ? customFilters.status : historyStatus;
      const sourceVal = customFilters?.source !== undefined ? customFilters.source : historySource;
      const startVal = customFilters?.startDate !== undefined ? customFilters.startDate : historyStartDate;
      const endVal = customFilters?.endDate !== undefined ? customFilters.endDate : historyEndDate;

      const res = await apiClient.get('/attendance/history', {
        params: {
          branchId: bId,
          page: pageNum,
          limit: historyLimit,
          search: searchVal || undefined,
          status: statusVal !== 'ALL' ? statusVal : undefined,
          source: sourceVal !== 'ALL' ? sourceVal : undefined,
          startDate: startVal || undefined,
          endDate: endVal || undefined
        }
      });
      if (res.data?.success) {
        setHistoryList(res.data.history || []);
        setHistoryTotal(res.data.total || 0);
        setHistoryPage(res.data.page || 1);
      }
    } catch (e) {
      console.error('Failed to load attendance history:', e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const setQuickDatePreset = (preset: 'ALL' | 'TODAY' | 'YESTERDAY' | '7D' | 'MONTH') => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let start = '';
    let end = '';

    if (preset === 'TODAY') {
      start = fmt(today);
      end = fmt(today);
    } else if (preset === 'YESTERDAY') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      start = fmt(y);
      end = fmt(y);
    } else if (preset === '7D') {
      const past = new Date();
      past.setDate(past.getDate() - 6);
      start = fmt(past);
      end = fmt(today);
    } else if (preset === 'MONTH') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      start = fmt(first);
      end = fmt(today);
    }

    setHistoryStartDate(start);
    setHistoryEndDate(end);
    fetchHistory(selectedBranchId, 1, {
      startDate: start,
      endDate: end
    });
  };

  const handleResetFilters = () => {
    setHistorySearch('');
    setHistoryStatus('ALL');
    setHistorySource('ALL');
    setHistoryStartDate('');
    setHistoryEndDate('');
    fetchHistory(selectedBranchId, 1, {
      search: '',
      status: 'ALL',
      source: 'ALL',
      startDate: '',
      endDate: ''
    });
  };

  // ----------------------------------------------------
  // Action Handlers
  // ----------------------------------------------------
  const handleStationScan = async (scannedPayload: string) => {
    setStationSubmitting(true);
    setStationToast(null);
    try {
      const res = await apiClient.post('/attendance/verify-gate-qr', {
        qrData: scannedPayload
      });

      if (res.data?.success) {
        setStationToast({ success: true, message: res.data.message });
        setStationCameraOpen(false);
        loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter);
        fetchHistory(selectedBranchId, historyPage);
      } else {
        setStationToast({ success: false, message: res.data?.message || 'Verification rejected.' });
      }
    } catch (err: any) {
      setStationToast({
        success: false,
        message: err.response?.data?.message || 'Access Denied / Verification error.'
      });
    } finally {
      setStationSubmitting(false);
    }
  };

  const handleManualActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualStudentInput.trim()) return;

    setStationSubmitting(true);
    setStationToast(null);
    try {
      const searchRes = await apiClient.get('/admin/students', {
        params: { search: manualStudentInput.trim(), branchId: selectedBranchId }
      });

      const foundStudent = searchRes.data?.students?.[0];
      if (!foundStudent) {
        setStationToast({ success: false, message: `No student found matching "${manualStudentInput}".` });
        setStationSubmitting(false);
        return;
      }

      const res = await apiClient.post('/attendance/manual-action', {
        studentId: foundStudent.id,
        branchId: selectedBranchId,
        action: manualAction,
        remarks: 'Manual action via Attendance Station'
      });

      if (res.data?.success) {
        setStationToast({ success: true, message: res.data.message });
        setManualStudentInput('');
        loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter);
        fetchHistory(selectedBranchId, historyPage);
      } else {
        setStationToast({ success: false, message: res.data?.message || 'Manual action failed.' });
      }
    } catch (err: any) {
      setStationToast({
        success: false,
        message: err.response?.data?.message || 'Failed to execute manual action.'
      });
    } finally {
      setStationSubmitting(false);
    }
  };

  const handleConfirmRegenerate = async () => {
    if (!regenerateModal) return;
    try {
      const res = await apiClient.post('/attendance/qr/generate', {
        branchId: selectedBranchId,
        purpose: regenerateModal.purpose,
        qrType: 'STATIC',
        validityHours: regenerateModal.validityHours,
        customExpiry: regenerateModal.customExpiry || undefined
      });

      if (res.data?.success) {
        setRegenerateModal(null);
        await fetchActiveQRs(selectedBranchId);
      }
    } catch (e: any) {
      alert(e.response?.data?.message || 'Failed to regenerate QR code.');
    }
  };

  const handleConfirmStudentCheckout = async () => {
    if (!checkoutModalStudent || checkoutSubmitting) return;
    setCheckoutSubmitting(true);
    try {
      const studentIdToCheckout = checkoutModalStudent.student_id || checkoutModalStudent.studentId || checkoutModalStudent.id;
      const branchIdToCheckout = checkoutModalStudent.branch_id || selectedBranchId;
      const res = await apiClient.post('/attendance/manual-action', {
        studentId: studentIdToCheckout,
        branchId: branchIdToCheckout,
        action: 'CHECK_OUT',
        remarks: 'Staff initiated manual checkout'
      });
      if (res.data?.success) {
        // Optimistically update local historyList if the session is currently displayed
        setHistoryList((prev: any[]) =>
          prev.map((row) =>
            row.id === checkoutModalStudent.id || row.student_id === studentIdToCheckout
              ? {
                  ...row,
                  check_out_time: new Date().toISOString(),
                  status: 'COMPLETED'
                }
              : row
          )
        );
        setCheckoutModalStudent(null);
        await Promise.all([
          loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter),
          fetchHistory(selectedBranchId, historyPage)
        ]);
      }
    } catch (e: any) {
      alert(e.response?.data?.message || 'Checkout failed.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigToast(null);
    try {
      const res = await apiClient.put(`/attendance/config/${selectedBranchId}`, {
        attendanceMode: branchConfig.attendance_mode,
        staticValidityHours: branchConfig.static_validity_hours,
        dynamicRotationSeconds: branchConfig.dynamic_rotation_seconds,
        dynamicGraceSeconds: branchConfig.dynamic_grace_seconds,
        autoCheckoutTime: branchConfig.auto_checkout_time,
        requireSeatAssignment: branchConfig.require_seat_assignment,
        allowManualCheckout: branchConfig.allow_manual_checkout
      });

      if (res.data?.success) {
        setConfigToast({ success: true, message: 'Branch attendance settings updated successfully!' });
        setBranchConfig(res.data.config);
      }
    } catch (err: any) {
      setConfigToast({
        success: false,
        message: err.response?.data?.message || 'Failed to update settings.'
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDownloadQR = (qrDataUrl: string, purpose: string) => {
    if (!qrDataUrl) {
      alert('QR code image is not available yet.');
      return;
    }
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${(branchInfo?.name || 'Library').replace(/\s+/g, '-')}-${purpose}-QR.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleExportCSV = async () => {
    try {
      const res = await apiClient.get('/attendance/export', {
        params: {
          branchId: selectedBranchId,
          search: historySearch || undefined,
          status: historyStatus !== 'ALL' ? historyStatus : undefined,
          source: historySource !== 'ALL' ? historySource : undefined,
          startDate: historyStartDate || undefined,
          endDate: historyEndDate || undefined
        },
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance-ledger-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('CSV Export failure', err);
      alert('Failed to generate CSV export.');
    }
  };

  // Sparkline curves derived from real database check-ins and check-outs
  const checkInSparkline = useMemo(
    () => generateSparklinePath(dashboardData.summary.sparklines.checkIns),
    [dashboardData.summary.sparklines.checkIns]
  );
  const checkOutSparkline = useMemo(
    () => generateSparklinePath(dashboardData.summary.sparklines.checkOuts),
    [dashboardData.summary.sparklines.checkOuts]
  );

  const branchInfo = dashboardData.branch || branches.find((b) => b.id === selectedBranchId) || {
    name: 'Downtown Library',
    address: '123 Main St, Sector 15, Gurgaon',
    status: 'active'
  };

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100 font-sans pb-16">
      {/* ---------------------------------------------------- */}
      {/* 1. Top Controls: Time Range Filter Pills */}
      {/* ---------------------------------------------------- */}
      <div className="flex items-center justify-end pt-1">
        {/* Real Date Range Filter Pills */}
        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-purple-100/80 dark:border-white/10 p-1 rounded-2xl shadow-xs">
          {(['Today', 'Last 7 Days', 'Last 30 Days', 'This Month'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setTimeRange(filter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                timeRange === filter
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {filter}
            </button>
          ))}
          <button
            onClick={() => loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter)}
            className="p-1.5 rounded-xl text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Refresh All Real Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDashboard ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {dashboardError && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/30 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>{dashboardError}</span>
          </div>
          <button
            onClick={() => loadAllBranchData(selectedBranchId, timeRange, activityTimeFilter)}
            className="font-bold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* 2. Top Row: 4 KPI Cards (Connected to real database metrics) */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4.5">
        {/* Card 1: Total Check-ins */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <span className="p-2.5 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                {loadingDashboard ? '—' : dashboardData.summary.totalCheckIns}
              </div>
              <div className="text-xs font-medium text-slate-400 mt-1">Total Check-ins</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-0.5">
              <span className="text-xs">↑</span> {dashboardData.summary.checkInGrowth >= 0 ? `+${dashboardData.summary.checkInGrowth}%` : `${dashboardData.summary.checkInGrowth}%`}
            </span>
            {/* Real Teal Sparkline */}
            <div className="w-16 h-8">
              <svg viewBox="0 0 100 40" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="tealGradReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#53D6D0" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#53D6D0" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <path d={checkInSparkline.fillPath} fill="url(#tealGradReal)" />
                <path d={checkInSparkline.path} fill="none" stroke="#187F83" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Total Check-outs */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <span className="p-2.5 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <UserCheck className="w-5 h-5" />
            </span>
            <div>
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                {loadingDashboard ? '—' : dashboardData.summary.totalCheckOuts}
              </div>
              <div className="text-xs font-medium text-slate-400 mt-1">Total Check-outs</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-0.5">
              <span className="text-xs">↑</span> {dashboardData.summary.checkOutGrowth >= 0 ? `+${dashboardData.summary.checkOutGrowth}%` : `${dashboardData.summary.checkOutGrowth}%`}
            </span>
            {/* Real Emerald Sparkline */}
            <div className="w-16 h-8">
              <svg viewBox="0 0 100 40" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="emeraldGradReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d={checkOutSparkline.fillPath} fill="url(#emeraldGradReal)" />
                <path d={checkOutSparkline.path} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Active Sessions */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <span className="p-2.5 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </span>
            <div>
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                {loadingDashboard ? '—' : dashboardData.summary.activeSessions}
              </div>
              <div className="text-xs font-medium text-slate-400 mt-1">Active Sessions</div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse mt-1" />
            <span className="text-[10px] font-bold text-slate-400">Live inside</span>
          </div>
        </div>

        {/* Card 4: Occupied Seats */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <span className="p-2.5 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Armchair className="w-5 h-5" />
              </span>
              <div>
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                  {loadingDashboard ? '—' : `${dashboardData.occupancy.occupiedSeats} / ${dashboardData.occupancy.totalSeats}`}
                </div>
                <div className="text-xs font-medium text-slate-400 mt-1">Occupied Seats</div>
              </div>
            </div>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {dashboardData.occupancy.occupancyPercent}%
            </span>
          </div>
          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-2">
            <div
              className="h-full bg-sky-400 rounded-full transition-all duration-700"
              style={{ width: `${dashboardData.occupancy.occupancyPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* 3. Middle Row 1: (Live Seat Occupancy, Library Activity, QR Management) */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Col 1: Live Seat Occupancy */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-purple-600" />
              <span>Live Seat Occupancy</span>
            </h3>
            <button
              onClick={() => setOccupancyModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-600/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100 transition cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live &gt;</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-4 my-auto">
            {/* 3D Purple Chair Graphic Illustration */}
            <div className="w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-22 h-22 drop-shadow-md">
                <ellipse cx="50" cy="92" rx="32" ry="5" fill="#e2e8f0" opacity="0.6" />
                <path d="M 40,55 L 60,55 L 53,85 L 47,85 Z" fill="#64748b" />
                <path d="M 50,83 L 30,90 M 50,83 L 70,90 M 50,83 L 50,92" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
                <circle cx="30" cy="90" r="3" fill="#334155" />
                <circle cx="70" cy="90" r="3" fill="#334155" />
                <circle cx="50" cy="92" r="3" fill="#334155" />
                <path d="M 28,48 C 28,42 72,42 72,48 C 72,56 28,56 28,48 Z" fill="url(#seatPurpleReal)" />
                <path d="M 33,18 C 33,12 67,12 67,18 L 65,45 C 65,47 35,47 35,45 Z" fill="url(#backPurpleReal)" rx="6" />
                <path d="M 27,34 C 27,28 32,28 32,38 L 32,48" stroke="#a855f7" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                <path d="M 73,34 C 73,28 68,28 68,38 L 68,48" stroke="#a855f7" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                <defs>
                  <linearGradient id="seatPurpleReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                  <linearGradient id="backPurpleReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c084fc" />
                    <stop offset="100%" stopColor="#9333ea" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* Circular Donut Radial Gauge */}
            <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="8" className="dark:stroke-slate-800" />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="url(#donutGradReal)"
                  strokeWidth="8"
                  strokeDasharray="238.7"
                  strokeDashoffset={238.7 - (238.7 * (dashboardData.occupancy.occupancyPercent || 0)) / 100}
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="donutGradReal" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-xl font-extrabold text-slate-800 dark:text-white leading-none">
                  {dashboardData.occupancy.occupancyPercent}%
                </span>
                <span className="text-[10px] font-medium text-slate-400 mt-0.5">Occupied</span>
              </div>
            </div>

            {/* Legend */}
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#6366f1]" />
                <span className="text-slate-600 dark:text-slate-300 font-medium">Occupied {dashboardData.occupancy.occupiedSeats}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-300" />
                <span className="text-slate-600 dark:text-slate-300 font-medium">Available {dashboardData.occupancy.availableSeats}</span>
              </div>
              <div className="text-[11px] text-slate-400 pt-1 font-medium">
                Total Seats <span className="font-bold text-slate-600 dark:text-slate-300">{dashboardData.occupancy.totalSeats}</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Info className="w-3.5 h-3.5 text-purple-500" />
            <span>Real-time seat status across all floors</span>
          </div>
        </div>

        {/* Col 2: Library Activity */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Box className="w-4 h-4 text-purple-600" />
              <span>Library Activity</span>
            </h3>
            {/* Filter Pills */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-medium">
              {(['1h', '6h', '24h'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setActivityTimeFilter(filter)}
                  className={`px-2.5 py-1 rounded-md text-[11px] transition cursor-pointer ${
                    activityTimeFilter === filter
                      ? 'bg-purple-600 text-white shadow-xs font-semibold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Area Chart with Real Tooltip Badge */}
          <div className="relative w-full h-44 pt-2">
            {dashboardData.peakActivity && dashboardData.peakActivity.count > 0 && (
              <div className="absolute top-2 left-[52%] -translate-x-1/2 z-10 flex flex-col items-center pointer-events-none">
                <div className="px-2.5 py-1 rounded-lg bg-[#2e1065] text-white text-[11px] font-bold shadow-md whitespace-nowrap">
                  {dashboardData.peakActivity.count} Check-ins at {dashboardData.peakActivity.time}
                </div>
                <div className="w-2 h-2 bg-[#2e1065] rotate-45 -mt-1" />
              </div>
            )}

            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboardData.activityChart} margin={{ top: 25, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="actPurpleGradReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="url(#actPurpleGradReal)"
                  dot={{ r: 3, fill: '#7c3aed', strokeWidth: 2, stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Col 3: QR Management */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-purple-600" />
              <span>QR Management</span>
            </h3>
            <button
              onClick={() => setQrModalOpen(true)}
              className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Manage</span>
              <span>&rarr;</span>
            </button>
          </div>

          {/* Dual QR Passes Side-by-Side (Real active tokens) */}
          <div className="grid grid-cols-2 gap-3 pt-3">
            {/* Entry QR Pass */}
            <div className="p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 flex flex-col items-center text-center space-y-2">
              <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Entry QR</span>
              </div>
              <div className="w-20 h-20 bg-white p-1 rounded-xl shadow-xs border border-slate-100 dark:border-white/10 flex items-center justify-center">
                {activeQRs?.entry?.dataUrl ? (
                  <img src={activeQRs.entry.dataUrl} alt="Entry QR" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-[10px] text-slate-400 font-medium">No Active Entry QR</div>
                )}
              </div>
              <div className="flex items-center gap-1 text-[9px] text-slate-500 font-medium">
                <span className={`w-1.5 h-1.5 rounded-full ${activeQRs?.entry?.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span>{activeQRs?.entry?.status === 'ACTIVE' ? `Valid for: ${activeQRs.entry.validity_hours || 24}h` : 'Generate Pass'}</span>
              </div>
              <button
                disabled={!activeQRs?.entry?.dataUrl}
                onClick={() => handleDownloadQR(activeQRs?.entry?.dataUrl, 'Entry')}
                className="w-full py-1.5 px-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900 text-purple-700 dark:text-purple-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3 h-3" />
                <span>Download</span>
              </button>
            </div>

            {/* Exit QR Pass */}
            <div className="p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 flex flex-col items-center text-center space-y-2">
              <div className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Exit QR</span>
              </div>
              <div className="w-20 h-20 bg-white p-1 rounded-xl shadow-xs border border-slate-100 dark:border-white/10 flex items-center justify-center">
                {activeQRs?.exit?.dataUrl ? (
                  <img src={activeQRs.exit.dataUrl} alt="Exit QR" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-[10px] text-slate-400 font-medium">No Active Exit QR</div>
                )}
              </div>
              <div className="flex items-center gap-1 text-[9px] text-slate-500 font-medium">
                <span className={`w-1.5 h-1.5 rounded-full ${activeQRs?.exit?.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span>{activeQRs?.exit?.status === 'ACTIVE' ? `Valid for: ${activeQRs.exit.validity_hours || 24}h` : 'Generate Pass'}</span>
              </div>
              <button
                disabled={!activeQRs?.exit?.dataUrl}
                onClick={() => handleDownloadQR(activeQRs?.exit?.dataUrl, 'Exit')}
                className="w-full py-1.5 px-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900 text-purple-700 dark:text-purple-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3 h-3" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* 4. Middle Row 2: (Branch Overview, Busiest Hours, Student Attendance Leaderboard) */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Col 1: Branch Overview */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building className="w-4 h-4 text-purple-600" />
              <span>Branch Overview</span>
            </h3>
            <Link
              href={`/admin/branches/${selectedBranchId}`}
              className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View Details</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="flex items-center gap-4 py-3 my-auto">
            {/* Building Photo Thumbnail */}
            <div className="w-24 h-20 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-100 shadow-sm relative">
              <svg viewBox="0 0 100 80" className="w-full h-full object-cover">
                <rect width="100" height="80" fill="#cbd5e1" />
                <path d="M 10,75 L 90,75 L 85,25 L 15,25 Z" fill="#475569" />
                <rect x="25" y="32" width="50" height="43" fill="#38bdf8" opacity="0.75" />
                <line x1="50" y1="32" x2="50" y2="75" stroke="#fff" strokeWidth="1.5" />
                <line x1="25" y1="52" x2="75" y2="52" stroke="#fff" strokeWidth="1.5" />
                <polygon points="12,25 50,8 88,25" fill="#1e293b" />
                <rect x="42" y="55" width="16" height="20" fill="#f8fafc" />
                <circle cx="20" cy="65" r="8" fill="#10b981" />
                <circle cx="80" cy="65" r="8" fill="#10b981" />
              </svg>
            </div>

            {/* Real Branch Info */}
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {branchInfo.name || 'Downtown Library'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-bold border border-emerald-200 capitalize">
                  {branchInfo.status || 'Active'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 line-clamp-1">
                <MapPin className="w-3 h-3 text-red-400 shrink-0" />
                <span>{branchInfo.address || '123 Main St, Sector 15, Gurgaon'}</span>
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {dashboardData.occupancy.occupiedSeats} / {dashboardData.occupancy.totalSeats} Occupied
                </span>
                {/* Real Mini Donut Circle */}
                <div className="relative w-8 h-8 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="14" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="3"
                      strokeDasharray="88"
                      strokeDashoffset={88 - (88 * (dashboardData.occupancy.occupancyPercent || 0)) / 100}
                    />
                  </svg>
                  <span className="absolute text-[8px] font-bold text-slate-600 dark:text-slate-300">
                    {dashboardData.occupancy.occupancyPercent}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Col 2: Busiest Hours (Real Database Distribution) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-purple-600" />
            <span>Busiest Hours</span>
          </h3>

          <div className="w-full h-36 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboardData.busiestHours} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="barGradReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9333ea" />
                    <stop offset="100%" stopColor="#c084fc" />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                <Bar dataKey="count" fill="url(#barGradReal)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Col 3: Student Attendance Leaderboard (Real Top Students) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Student Attendance Leaderboard</span>
            </h3>
            <button
              onClick={() => setRecordsModalOpen(true)}
              className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All</span>
              <span>&rarr;</span>
            </button>
          </div>

          <div className="space-y-3 pt-2 my-auto">
            {dashboardData.leaderboard.length > 0 ? (
              dashboardData.leaderboard.slice(0, 3).map((st) => (
                <div key={st.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-400 w-3">{st.rank}</span>
                    <span className={`w-7 h-7 rounded-full ${st.rank === 1 ? 'bg-amber-100 text-amber-700' : st.rank === 2 ? 'bg-blue-100 text-blue-700' : 'bg-rose-100 text-rose-700'} font-bold text-xs flex items-center justify-center`}>
                      {st.rank}
                    </span>
                    <div>
                      <div className="font-bold text-xs text-slate-800 dark:text-slate-100 leading-tight">{st.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{st.student_id_card || 'STU-—'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${st.percentage}%` }} />
                    </div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {st.attendedDaysFormatted}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-400 text-center py-6">
                No attendance recorded yet for this branch.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* 5. Bottom Row: Recent Attendance Full-Width Table Card (Real Records) */}
      {/* ---------------------------------------------------- */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/50 border border-purple-100/80 dark:border-white/5 shadow-[0_4px_20px_rgba(100,100,120,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Clock className="w-4 h-4" />
            </span>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Recent Attendance</h3>
          </div>
          <button
            onClick={() => {
              setRecordsModalOpen(true);
              fetchHistory(selectedBranchId, 1);
            }}
            className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View All Records</span>
            <span>&rarr;</span>
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 font-semibold border-b border-slate-100 dark:border-white/5">
              <tr>
                <th className="pb-3 font-semibold text-slate-400 w-8">#</th>
                <th className="pb-3 font-semibold text-slate-400">Student Card</th>
                <th className="pb-3 font-semibold text-slate-400">Name</th>
                <th className="pb-3 font-semibold text-slate-400">Seat / Shift</th>
                <th className="pb-3 font-semibold text-slate-400">Check-In</th>
                <th className="pb-3 font-semibold text-slate-400">Check-Out</th>
                <th className="pb-3 font-semibold text-slate-400">Duration</th>
                <th className="pb-3 font-semibold text-slate-400">Source</th>
                <th className="pb-3 font-semibold text-slate-400">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5 font-medium">
              {loadingRecent ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    Loading attendance records...
                  </td>
                </tr>
              ) : recentAttendance.length > 0 ? (
                recentAttendance.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                    <td className="py-3.5 text-slate-400">{idx + 1}</td>
                    <td className="py-3.5 font-mono text-slate-600 dark:text-slate-300">{row.studentCard}</td>
                    <td className="py-3.5 font-bold text-slate-900 dark:text-white">{row.name}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.seatShift}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.checkIn}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.checkOut}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.duration}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.source}</td>
                    <td className="py-3.5">
                      {row.status === 'ABSENT' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-[11px] font-bold border border-rose-200 dark:border-rose-700/30">
                          <X className="w-3 h-3 stroke-[3]" />
                          <span>Absent</span>
                        </span>
                      ) : row.status === 'ACTIVE_PRESENT' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-200 dark:border-emerald-700/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Present</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[11px] font-bold border border-blue-200 dark:border-blue-700/30">
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>Present</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No attendance records found for this branch.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================================================== */}
      {/* MODAL 1: GATE SCANNER / ATTENDANCE STATION */}
      {/* ==================================================== */}
      {stationCameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                  <Camera className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base">Gate Attendance Scanner</h3>
                  <p className="text-xs text-slate-400">Point webcam at student QR code or enter Student ID</p>
                </div>
              </div>
              <button
                onClick={() => setStationCameraOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-950">
              <QRScanner onScanSuccess={handleStationScan} isScanning={stationCameraOpen} />
            </div>

            <form onSubmit={handleManualActionSubmit} className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManualAction('CHECK_IN')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl border transition cursor-pointer ${
                    manualAction === 'CHECK_IN'
                      ? 'bg-emerald-500 text-white border-emerald-500'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-transparent'
                  }`}
                >
                  Check In
                </button>
                <button
                  type="button"
                  onClick={() => setManualAction('CHECK_OUT')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl border transition cursor-pointer ${
                    manualAction === 'CHECK_OUT'
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-transparent'
                  }`}
                >
                  Check Out
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Enter Student ID Card (e.g. STU-2026-0002)..."
                  value={manualStudentInput}
                  onChange={(e) => setManualStudentInput(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
                <button
                  type="submit"
                  disabled={stationSubmitting || !manualStudentInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
                >
                  Submit
                </button>
              </div>
            </form>

            {stationToast && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  stationToast.success
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {stationToast.message}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 2: FULL ATTENDANCE RECORDS (VIEW ALL RECORDS) */}
      {/* ==================================================== */}
      {recordsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-2xl space-y-4 text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE8E5] dark:border-[#315057]">
              <div className="flex items-center gap-2.5">
                <span className="p-2.5 rounded-xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0]">
                  <FileSpreadsheet className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-lg text-[#172C30] dark:text-[#EDF7F5]">Full Attendance Ledger</h3>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                    Comprehensive verified gate check-in & check-out history for {branchInfo.name}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B] text-[#123D43] dark:text-[#53D6D0] text-xs font-bold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => setRecordsModalOpen(false)}
                  className="p-1 rounded-lg text-[#718589] hover:text-[#172C30] dark:hover:text-[#EDF7F5] transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Enhanced Filters Section */}
            <div className="p-4 rounded-2xl bg-[#EDF4F2] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] space-y-3">
              {/* Row 1: Search, Status, Source */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-2.5">
                {/* Search */}
                <div className="md:col-span-5 relative">
                  <Search className="w-3.5 h-3.5 text-[#718589] dark:text-[#91AAA7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search student name, ID card, or email..."
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchHistory(selectedBranchId, 1)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:ring-2 focus:ring-[#53D6D0]/30 focus:border-[#187F83] dark:focus:border-[#53D6D0] transition shadow-xs"
                  />
                </div>

                {/* Status Dropdown */}
                <div className="md:col-span-4">
                  <select
                    value={historyStatus}
                    onChange={(e) => setHistoryStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:ring-2 focus:ring-[#53D6D0]/30 focus:border-[#187F83] dark:focus:border-[#53D6D0] transition shadow-xs"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PRESENT">Present</option>
                    <option value="ABSENT">Absent</option>
                  </select>
                </div>

                {/* Source / Method Dropdown */}
                <div className="md:col-span-3">
                  <select
                    value={historySource}
                    onChange={(e) => setHistorySource(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:ring-2 focus:ring-[#53D6D0]/30 focus:border-[#187F83] dark:focus:border-[#53D6D0] transition shadow-xs"
                  >
                    <option value="ALL">All Sources</option>
                    <option value="STATIC_QR">Static QR</option>
                    <option value="DYNAMIC_QR">Dynamic QR</option>
                    <option value="manual">Manual Admin</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Date From, Date To, Quick Date Presets, Apply & Reset Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-[#DCE8E5]/60 dark:border-[#315057]/60">
                {/* Date Inputs */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] px-2.5 py-1.5 rounded-xl shadow-xs">
                    <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                    <span className="text-[11px] font-semibold text-[#526A6D] dark:text-[#B4CAC7]">From:</span>
                    <input
                      type="date"
                      value={historyStartDate}
                      onChange={(e) => setHistoryStartDate(e.target.value)}
                      className="text-xs bg-transparent text-[#172C30] dark:text-[#EDF7F5] focus:outline-none cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] px-2.5 py-1.5 rounded-xl shadow-xs">
                    <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                    <span className="text-[11px] font-semibold text-[#526A6D] dark:text-[#B4CAC7]">To:</span>
                    <input
                      type="date"
                      value={historyEndDate}
                      onChange={(e) => setHistoryEndDate(e.target.value)}
                      className="text-xs bg-transparent text-[#172C30] dark:text-[#EDF7F5] focus:outline-none cursor-pointer"
                    />
                  </div>

                  {/* Quick Preset Pills */}
                  <div className="hidden lg:flex items-center gap-1 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-0.5 rounded-xl shadow-xs">
                    {[
                      { label: 'All', val: 'ALL' },
                      { label: 'Today', val: 'TODAY' },
                      { label: 'Yesterday', val: 'YESTERDAY' },
                      { label: '7 Days', val: '7D' },
                      { label: 'This Month', val: 'MONTH' }
                    ].map((p) => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => setQuickDatePreset(p.val as any)}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] hover:text-[#187F83] dark:hover:text-[#53D6D0] transition cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Filter Actions */}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-3 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] text-[#526A6D] dark:text-[#B4CAC7] text-xs font-semibold transition cursor-pointer"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => fetchHistory(selectedBranchId, 1)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#123D43] to-[#187F83] hover:opacity-90 text-white font-bold text-xs shadow-sm transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply Filters</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-200 dark:border-white/10">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3">ID Card</th>
                    <th className="p-3">Check In</th>
                    <th className="p-3">Check Out</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Source</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {loadingHistory ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        Loading ledger history...
                      </td>
                    </tr>
                  ) : historyList.length > 0 ? (
                    historyList.map((row: any) => (
                      <tr key={row.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-semibold">{row.student_name}</td>
                        <td className="p-3 text-slate-400 font-mono">{row.student_id_card || 'STU-—'}</td>
                        <td className="p-3 text-slate-500">
                          {row.check_in_time ? new Date(row.check_in_time).toLocaleTimeString() : '—'}
                        </td>
                        <td className="p-3 text-slate-500">
                          {row.check_out_time ? new Date(row.check_out_time).toLocaleTimeString() : 'In Progress'}
                        </td>
                        <td className="p-3 font-medium">
                          {row.duration_seconds ? formatDuration(row.duration_seconds) : 'Active'}
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[11px] font-semibold">
                            {row.checkin_type || row.source || 'QR'}
                          </span>
                        </td>
                        <td className="p-3">
                          {row.is_valid_session === false || ['ABSENT', 'INVALID_SESSION'].includes(String(row.status || '').toUpperCase()) ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-[11px] font-bold border border-rose-200 dark:border-rose-700/30">
                              <X className="w-3 h-3 stroke-[3]" />
                              <span>Absent</span>
                            </span>
                          ) : !row.check_out_time ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold border border-emerald-200 dark:border-emerald-700/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>Present</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[11px] font-bold border border-blue-200 dark:border-blue-700/30">
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Present</span>
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {!row.check_out_time ? (
                            <button
                              onClick={() => setCheckoutModalStudent(row)}
                              title="Admin: Manually check out active student"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C65353] hover:bg-[#b04545] text-white font-bold text-[11px] shadow-sm transition cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>Check Out</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        No attendance records found for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
              <div>Total records: {historyTotal}</div>
              <div className="flex items-center gap-2">
                <button
                  disabled={historyPage <= 1}
                  onClick={() => fetchHistory(selectedBranchId, historyPage - 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-semibold text-slate-800 dark:text-white">Page {historyPage}</span>
                <button
                  disabled={historyPage * historyLimit >= historyTotal}
                  onClick={() => fetchHistory(selectedBranchId, historyPage + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 3: QR MANAGEMENT MODAL */}
      {/* ==================================================== */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                  <QrCode className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base">QR Gate Passes Management</h3>
                  <p className="text-xs text-slate-400">Manage gate credentials for {branchInfo.name}</p>
                </div>
              </div>
              <button
                onClick={() => setQrModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Entry Pass Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 space-y-3 flex flex-col items-center text-center">
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                  ENTRY PASS
                </span>
                <div className="w-40 h-40 bg-white p-2 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center">
                  {activeQRs?.entry?.dataUrl ? (
                    <img src={activeQRs.entry.dataUrl} alt="Entry QR" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400 font-bold">No Active Entry QR</span>
                  )}
                </div>
                <div className="flex items-center gap-2 w-full pt-1">
                  <button
                    disabled={!activeQRs?.entry?.dataUrl}
                    onClick={() => handleDownloadQR(activeQRs?.entry?.dataUrl, 'Entry')}
                    className="flex-1 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition cursor-pointer disabled:opacity-40"
                  >
                    Download PNG
                  </button>
                  <button
                    onClick={() => setRegenerateModal({ purpose: 'ENTRY', validityHours: 24, customExpiry: '' })}
                    className="px-3 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>
              </div>

              {/* Exit Pass Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 space-y-3 flex flex-col items-center text-center">
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                  EXIT PASS
                </span>
                <div className="w-40 h-40 bg-white p-2 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center">
                  {activeQRs?.exit?.dataUrl ? (
                    <img src={activeQRs.exit.dataUrl} alt="Exit QR" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400 font-bold">No Active Exit QR</span>
                  )}
                </div>
                <div className="flex items-center gap-2 w-full pt-1">
                  <button
                    disabled={!activeQRs?.exit?.dataUrl}
                    onClick={() => handleDownloadQR(activeQRs?.exit?.dataUrl, 'Exit')}
                    className="flex-1 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition cursor-pointer disabled:opacity-40"
                  >
                    Download PNG
                  </button>
                  <button
                    onClick={() => setRegenerateModal({ purpose: 'EXIT', validityHours: 24, customExpiry: '' })}
                    className="px-3 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-white/10">
              <button
                onClick={() => {
                  setQrModalOpen(false);
                  setKioskOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-xs shadow-md hover:brightness-110 cursor-pointer"
              >
                <Tv className="w-4 h-4" />
                <span>Launch Gate Kiosk Display</span>
              </button>
              <button
                onClick={() => setQrModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 4: ENTRANCE KIOSK / DISPLAY (FULLSCREEN) */}
      {/* ==================================================== */}
      {kioskOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-between p-8 bg-slate-950 text-white animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <span className="p-3 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-500 text-white shadow-lg">
                <Tv className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-xl font-black">{branchInfo.name} Gate Terminal</h2>
                <p className="text-xs text-slate-400">Live attendance verification display</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="font-mono text-xl font-extrabold text-purple-400 bg-white/5 px-4 py-2 rounded-2xl border border-white/10">
                {clockTime}
              </div>
              <button
                onClick={() => setKioskOpen(false)}
                className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <X className="w-6 h-6 text-slate-300" />
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center space-y-6 my-auto text-center">
            <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white/5 border border-white/10">
              <button
                onClick={() => setKioskPurpose('ENTRY')}
                className={`px-6 py-2.5 rounded-xl font-bold text-sm transition cursor-pointer flex items-center gap-2 ${
                  kioskPurpose === 'ENTRY' ? 'bg-emerald-500 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>ENTRY PASS</span>
              </button>
              <button
                onClick={() => setKioskPurpose('EXIT')}
                className={`px-6 py-2.5 rounded-xl font-bold text-sm transition cursor-pointer flex items-center gap-2 ${
                  kioskPurpose === 'EXIT' ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserX className="w-4 h-4" />
                <span>EXIT PASS</span>
              </button>
            </div>

            <div className="p-6 rounded-3xl bg-white text-slate-900 shadow-2xl border-4 border-purple-500/20 max-w-sm w-full space-y-4">
              <div className="text-center space-y-1">
                <div className="text-xs font-black uppercase tracking-wider text-purple-700">
                  {kioskPurpose === 'ENTRY' ? 'Scan to Check-In' : 'Scan to Check-Out'}
                </div>
                <div className="text-sm font-bold text-slate-800">Point phone camera to scan</div>
              </div>

              <div className="flex justify-center p-2">
                {dynamicQRData?.dataUrl || activeQRs?.[kioskPurpose.toLowerCase() as 'entry' | 'exit']?.dataUrl ? (
                  <img
                    src={
                      branchConfig.attendance_mode === 'DYNAMIC'
                        ? dynamicQRData?.dataUrl
                        : activeQRs?.[kioskPurpose.toLowerCase() as 'entry' | 'exit']?.dataUrl
                    }
                    alt="Gate QR"
                    className="w-64 h-64 object-contain rounded-xl"
                  />
                ) : (
                  <div className="w-64 h-64 flex items-center justify-center font-bold text-xs text-slate-400">
                    Generating Gate QR...
                  </div>
                )}
              </div>

              {branchConfig.attendance_mode === 'DYNAMIC' && (
                <div className="space-y-1 pt-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span>Rotating Token</span>
                    <span className="font-mono text-purple-600">{dynamicCountdown}s remaining</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-1000"
                      style={{
                        width: `${(dynamicCountdown / (branchConfig.dynamic_rotation_seconds || 30)) * 100}%`
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-400 max-w-md">
              Open the student portal on your mobile phone and tap &quot;Scan Gate QR&quot; to verify your library session.
            </p>
          </div>

          <div className="flex items-center justify-between pt-6 border-t border-white/10 text-xs text-slate-500">
            <div>
              Mode: <span className="text-white font-bold">{branchConfig.attendance_mode}</span> | Branch:{' '}
              <span className="text-white font-bold">{branchInfo.name}</span>
            </div>
            <div>Powered by StudyNest Gate Security Engine</div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 5: SEAT OCCUPANCY MODAL (FLOOR & ROOM BREAKDOWN) */}
      {/* ==================================================== */}
      {occupancyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                  <Armchair className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base">Live Seat Occupancy Breakdown</h3>
                  <p className="text-xs text-slate-400">Floor & room occupancy details for {branchInfo.name}</p>
                </div>
              </div>
              <button
                onClick={() => setOccupancyModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-white/5">
                <div className="text-xs font-bold text-slate-500">Total Seats</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">{dashboardData.occupancy.totalSeats}</div>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 text-purple-700 dark:text-purple-300">
                <div className="text-xs font-bold">Occupied</div>
                <div className="text-xl font-extrabold">{dashboardData.occupancy.occupiedSeats}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 text-emerald-700 dark:text-emerald-300">
                <div className="text-xs font-bold">Available</div>
                <div className="text-xl font-extrabold">{dashboardData.occupancy.availableSeats}</div>
              </div>
            </div>

            {/* Floor Breakdown */}
            {detailedOccupancy?.floors && detailedOccupancy.floors.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Floor-wise Occupancy:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailedOccupancy.floors.map((fl: any) => (
                    <div key={fl.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-xs">
                      <span className="font-semibold">{fl.name}</span>
                      <span className="font-bold text-purple-600 dark:text-purple-400">
                        {fl.occupiedSeats} / {fl.totalSeats} seats
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Sessions List */}
            <div className="text-xs text-slate-500 pt-2 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-300">Currently Active Students:</div>
              {liveSessions.length > 0 ? (
                liveSessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-white">{s.student_name}</span>
                      <span className="text-[10px] text-slate-400 ml-2">Seat {s.seat_number || 'General'}</span>
                    </div>
                    <span className="font-mono text-purple-600 font-bold">{s.elapsedFormatted || 'Active'}</span>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-center text-slate-400">
                  No active students currently inside {branchInfo.name}.
                </div>
              )}
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setOccupancyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 6: REGENERATE QR CONFIRMATION */}
      {/* ==================================================== */}
      {regenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md p-6 rounded-3xl bg-slate-900 border border-white/10 shadow-2xl space-y-4 text-white">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <AlertCircle className="w-6 h-6" />
              </span>
              <div>
                <h3 className="font-bold text-base">Regenerate {regenerateModal.purpose} Gate QR?</h3>
                <p className="text-xs text-slate-400">This will revoke the previous active QR immediately.</p>
              </div>
            </div>

            <div className="space-y-2 py-2">
              <label className="text-xs font-bold text-slate-300">Validity Preset</label>
              <select
                value={regenerateModal.validityHours}
                onChange={(e) => setRegenerateModal({ ...regenerateModal, validityHours: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
              >
                <option value={1}>1 Hour</option>
                <option value={8}>8 Hours</option>
                <option value={12}>12 Hours</option>
                <option value={24}>24 Hours (1 Day)</option>
                <option value={168}>7 Days (1 Week)</option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleConfirmRegenerate}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition cursor-pointer"
              >
                Yes, Regenerate QR Code
              </button>
              <button
                onClick={() => setRegenerateModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 7: CONFIRM MANUAL STUDENT CHECKOUT */}
      {/* ==================================================== */}
      {checkoutModalStudent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-2xl space-y-4 text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#C65353] dark:text-[#F08080] border border-rose-200 dark:border-rose-800/40">
                <UserX className="w-6 h-6" />
              </span>
              <div>
                <h3 className="font-bold text-base text-[#172C30] dark:text-[#EDF7F5]">Manual Student Check-Out</h3>
                <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                  End active study session for <span className="font-semibold">{checkoutModalStudent.student_name}</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#EDF4F2] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] space-y-1.5 text-xs text-[#526A6D] dark:text-[#B4CAC7]">
              <div>
                <span className="text-[#172C30] dark:text-[#EDF7F5] font-semibold">Student:</span> {checkoutModalStudent.student_name}
              </div>
              <div>
                <span className="text-[#172C30] dark:text-[#EDF7F5] font-semibold">ID Card:</span> {checkoutModalStudent.student_id_card || 'STU-—'}
              </div>
              <div>
                <span className="text-[#172C30] dark:text-[#EDF7F5] font-semibold">Check-In:</span>{' '}
                {checkoutModalStudent.check_in_time ? new Date(checkoutModalStudent.check_in_time).toLocaleTimeString() : '—'}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                disabled={checkoutSubmitting}
                onClick={handleConfirmStudentCheckout}
                className="flex-1 py-2.5 rounded-xl bg-[#C65353] hover:bg-[#b04545] disabled:opacity-50 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                {checkoutSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking Out...</span>
                  </>
                ) : (
                  <span>Confirm Check-Out</span>
                )}
              </button>
              <button
                disabled={checkoutSubmitting}
                onClick={() => setCheckoutModalStudent(null)}
                className="px-4 py-2.5 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B] text-[#526A6D] dark:text-[#B4CAC7] font-bold text-xs cursor-pointer transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
