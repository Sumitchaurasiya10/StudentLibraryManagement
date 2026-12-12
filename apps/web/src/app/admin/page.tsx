'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  RotateCcw,
  Users, 
  TrendingUp, 
  Armchair, 
  IndianRupee, 
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Sparkles,
  ShieldCheck,
  Clock,
  X,
  Building,
  Briefcase,
  TrendingDown,
  ChevronRight,
  Receipt,
  UserPlus,
  PlusCircle,
  FileText,
  UserCheck,
  Calendar,
  Coins,
  Check,
  Trophy,
  ChevronDown,
  BarChart3,
  Wallet
} from 'lucide-react';
import { 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  LineChart,
  Line,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { apiClient } from '../../lib/api-client';
import { useAuth } from '../providers';

// Pie chart color palette mapping
const PIE_COLORS = [
  'hsl(142, 69%, 45%)', // Emerald Green (Available)
  'hsl(346, 84%, 60%)', // Crimson Red (Occupied)
  'hsl(47, 95%, 55%)',  // Amber Yellow (Reserved)
  'hsl(215, 20%, 35%)'   // Cool Slate (Maintenance)
];

const EXPENSE_PIE_COLORS = [
  '#a855f7', // Purple (Payroll)
  '#f59e0b', // Amber (Electricity)
  '#3b82f6', // Blue (Internet)
  '#ef4444', // Red (Maintenance)
  '#10b981', // Emerald (Rent)
  '#ec4899', // Pink (Stationery)
  '#14b8a6', // Teal (Marketing)
  '#64748b'  // Slate (Miscellaneous)
];



function getPresetDateLabel(preset: string, customStart?: string, customEnd?: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  
  if (preset === 'custom' && customStart && customEnd) {
    const s = new Date(customStart);
    const e = new Date(customEnd);
    return `${months[s.getMonth()]} ${s.getDate()} – ${months[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
  }

  const end = new Date(now);
  const start = new Date(now);

  switch (preset) {
    case 'today':
      return `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    case 'yesterday': {
      start.setDate(now.getDate() - 1);
      return `${months[start.getMonth()]} ${start.getDate()}, ${start.getFullYear()}`;
    }
    case 'last_7_days': {
      start.setDate(now.getDate() - 6);
      return `${months[start.getMonth()]} ${start.getDate()} – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'last_3_months': {
      start.setMonth(now.getMonth() - 3);
      return `${months[start.getMonth()]} ${start.getDate()} – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'last_6_months': {
      start.setMonth(now.getMonth() - 6);
      return `${months[start.getMonth()]} ${start.getDate()} – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'last_1_year': {
      start.setFullYear(now.getFullYear() - 1);
      return `${months[start.getMonth()]} ${start.getDate()} – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'this_month': {
      start.setDate(1);
      return `${months[start.getMonth()]} 1 – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'previous_month': {
      const prevM = new Date(now.getFullYear(), now.getMonth(), 0);
      const prevMStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return `${months[prevMStart.getMonth()]} 1 – ${months[prevM.getMonth()]} ${prevM.getDate()}, ${prevM.getFullYear()}`;
    }
    case 'this_year': {
      return `Jan 1 – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'all_time': {
      return `All Records – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
    case 'last_30_days':
    default: {
      start.setDate(now.getDate() - 29);
      return `${months[start.getMonth()]} ${start.getDate()} – ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    }
  }
}

const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'last_6_months', label: 'Last 6 Months' },
  { id: 'last_1_year', label: 'Last 1 Year' },
  { id: 'this_month', label: 'This Month' },
  { id: 'previous_month', label: 'Previous Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'all_time', label: 'All Time' },
];

interface DashboardStats {
  periodCollection?: number;
  periodRevenue?: number;
  periodExpenses?: number;
  periodPayroll?: number;
  periodNetProfit?: number;
  collectionsGrowth?: string;
  expensesGrowth?: string;
  netProfitGrowth?: string;
  range?: {
    preset: string;
    label: string;
    formattedSubtitle: string;
    startDate: string;
    endDate: string;
  };
  totalBranches: number;
  totalStudents: number;
  activeStudentsCount: number;
  expiredStudentsCount: number;
  totalEmployees: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  totalPayroll: number;
  availableSeats: number;
  occupiedSeats: number;
  totalSeats: number;
  seatOccupancyPercent: number;
  todayCollection: number;
  monthlyRevenueVal: number;
  pendingCollectionsVal: number;
  seatDistributionData: { name: string; value: number }[];
  financialData: { name: string; Revenue: number; Expenses: number; Payroll?: number; Profit?: number }[];
  expiryWarnings: { id: string | number; name: string; seat: string; expiry: string; status: string }[];
  recentLogs: { id: number; action: string; detail: string; time: string }[];
  todayCheckInsCount?: number;
  currentlyPresentCount?: number;
  pendingRenewalsCount: number;
  monthlyPayrollVal?: number;
  monthlyExpensesVal?: number;
  monthlyNetProfit?: number;
  expenseBreakdown?: { category: string; amount: number }[];
  recentSalaryPayments?: { id: string; employeeName: string; monthYear: string; netSalary: number; paymentMode: string; paymentDate: string }[];
  recentFeeCollections?: { id: string; studentName: string; planName: string; amount: number; paymentMode: string; paymentDate: string }[];
  branchComparisonData?: {
    id: string;
    name: string;
    activeStudentsCount: number;
    monthlyRevenue: number;
    periodRevenue?: number;
    totalSeats: number;
    occupiedSeats: number;
    occupancyPercent: number;
    pendingCollections: number;
  }[];
  studentGrowthData?: { name: string; Students: number }[];
}

export default function DashboardHome() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  // AI Insights stats
  const [aiSeats, setAiSeats] = useState<any[]>([]);
  const [aiRevenue, setAiRevenue] = useState<any[]>([]);
  const [overallDemand, setOverallDemand] = useState('stable_occupancy');
  const [predictedBranchName, setPredictedBranchName] = useState<string>('');

  // Branch filter states
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Date range filter states
  const [selectedPreset, setSelectedPreset] = useState<string>('last_30_days');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const datePickerRef = React.useRef<HTMLDivElement>(null);

  // Branch custom dropdown popover state
  const [showBranchPicker, setShowBranchPicker] = useState<boolean>(false);
  const branchPickerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target as Node)) {
        setShowDatePicker(false);
      }
      if (branchPickerRef.current && !branchPickerRef.current.contains(event.target as Node)) {
        setShowBranchPicker(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Attendance Simulator Modal State
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [scannerCardId, setScannerCardId] = useState('');
  const [scannerAction, setScannerAction] = useState<'check_in' | 'check_out'>('check_in');
  const [scannerLoading, setScannerLoading] = useState(false);
  const [scannerSuccessMsg, setScannerSuccessMsg] = useState<string | null>(null);
  const [scannerErrorMsg, setScannerErrorMsg] = useState<string | null>(null);

  const isSuperAdmin = user?.role === 'Super Admin';
  const isBranchAdmin = user?.role === 'Branch Admin';
  const isEmployee = user?.role === 'Employee';

  useEffect(() => {
    if (user) {
      apiClient.get('/admin/branches')
        .then(res => {
          if (res.data.success) {
            setBranches(res.data.branches);
          }
        })
        .catch(err => console.error('Failed to load branches:', err));
    }
  }, [user]);

  const fetchDashboardData = async (
    branchFilterId = selectedBranch, 
    presetVal = selectedPreset, 
    startVal = customStartDate, 
    endVal = customEndDate
  ) => {
    try {
      setLoading(true);
      setErrorMsg(null);

      // Fetch dashboard statistics with query parameters
      const params = new URLSearchParams();
      if (branchFilterId) params.append('branchId', branchFilterId);
      if (presetVal) params.append('preset', presetVal);
      if (presetVal === 'custom') {
        if (startVal) params.append('startDate', startVal);
        if (endVal) params.append('endDate', endVal);
      }
      const qStr = params.toString() ? `?${params.toString()}` : '';
      const statsRes = await apiClient.get(`/admin/dashboard-stats${qStr}`);
      if (statsRes.data.success) {
        setStats(statsRes.data.stats);
      } else {
        throw new Error(statsRes.data.message || 'Failed to fetch dashboard stats.');
      }
      
      // Fetch live AI predictions using existing branch state (eliminates duplicate /admin/branches round-trips)
      let targetBranchId = user?.branchId ? user.branchId : branchFilterId;
      if (!targetBranchId) {
        if (branches.length > 0) {
          targetBranchId = branches[0]?.id;
        } else {
          const branchRes = await apiClient.get('/admin/branches');
          if (branchRes.data.success && branchRes.data.branches) {
            setBranches(branchRes.data.branches);
            targetBranchId = branchRes.data.branches[0]?.id;
          }
        }
      }
      
      if (targetBranchId) {
        const seatsRes = await apiClient.get(`/ai/seat-prediction?branchId=${targetBranchId}`);
        if (seatsRes.data.success) {
          setAiSeats(seatsRes.data.forecast);
          setOverallDemand(seatsRes.data.overallDemandStatus);
          setPredictedBranchName(seatsRes.data.branchName || '');
        }
      }
      
      const revRes = await apiClient.get(`/ai/revenue-forecast${qStr}`);
      if (revRes.data.success) {
        setAiRevenue(revRes.data.forecast);
      }
    } catch (err: any) {
      console.error('Error loading dashboard stats:', err);
      setErrorMsg('Failed to sync real-time dashboard analytics. Please verify database connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboardData(selectedBranch, selectedPreset, customStartDate, customEndDate);
    }
  }, [user, selectedBranch]);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    setIsCustomMode(false);
    setShowDatePicker(false);
    setCustomError(null);
    fetchDashboardData(selectedBranch, presetId);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStartDate || !customEndDate) {
      setCustomError('Please choose both start and end dates.');
      return;
    }
    if (new Date(customStartDate) > new Date(customEndDate)) {
      setCustomError('Start date cannot be after end date.');
      return;
    }
    const todayStr = new Date().toISOString().split('T')[0];
    if (customEndDate > todayStr) {
      setCustomError('Future dates are not allowed.');
      return;
    }
    setCustomError(null);
    setSelectedPreset('custom');
    setShowDatePicker(false);
    fetchDashboardData(selectedBranch, 'custom', customStartDate, customEndDate);
  };

  const handleResetFilters = () => {
    setSelectedPreset('last_30_days');
    setSelectedBranch('');
    setCustomStartDate('');
    setCustomEndDate('');
    setIsCustomMode(false);
    setShowDatePicker(false);
    setShowBranchPicker(false);
    setCustomError(null);
    fetchDashboardData('', 'last_30_days');
  };

  const handleRecordScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannerCardId.trim()) {
      setScannerErrorMsg('Card ID is required');
      return;
    }

    try {
      setScannerLoading(true);
      setScannerErrorMsg(null);
      setScannerSuccessMsg(null);

      const res = await apiClient.post('/attendance/scan', {
        studentIdCard: scannerCardId.trim(),
        action: scannerAction,
        deviceSource: 'manual'
      });

      if (res.data.success) {
        setScannerSuccessMsg(res.data.message);
        setScannerCardId('');
        fetchDashboardData(selectedBranch);
      } else {
        setScannerErrorMsg(res.data.message || 'Failed to record scan');
      }
    } catch (err: any) {
      console.error('Scan error:', err);
      setScannerErrorMsg(err.response?.data?.message || 'Error occurred while recording attendance scan.');
    } finally {
      setScannerLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-24 rounded-3xl bg-slate-900/40 border border-white/5" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-900/40 border border-white/5" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[350px] rounded-3xl bg-slate-900/40 border border-white/5" />
          <div className="h-[350px] rounded-3xl bg-slate-900/40 border border-white/5" />
        </div>
      </div>
    );
  }

  if (errorMsg && !stats) {
    return (
      <div className="flex flex-col items-center justify-center p-12 rounded-3xl bg-red-950/10 border border-red-500/20 text-center gap-4">
        <AlertTriangle className="w-12 h-12 text-red-400 animate-bounce" />
        <div>
          <h3 className="text-lg font-bold text-white">Database Sync Error</h3>
          <p className="text-sm text-slate-400 max-w-md mt-1">{errorMsg}</p>
        </div>
        <button
          onClick={() => fetchDashboardData(selectedBranch)}
          className="px-5 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white border border-white/5 transition-all text-xs font-semibold cursor-pointer"
        >
          Try Reconnecting
        </button>
      </div>
    );
  }

  const currentBranchName = branches.find(b => b.id === user?.branchId)?.name || 'assigned branch';

  // Render Dashboard based on Role
  return (
    <div className="space-y-4">
      {/* Dashboard Global Filter Toolbar */}
      {isSuperAdmin && (
        <div className="flex items-center justify-start sm:justify-end flex-wrap gap-2 sm:gap-2.5">
          {/* 1. Date Range Filter Popover */}
          <div className="relative" ref={datePickerRef}>
            <button
              onClick={() => {
                setShowDatePicker(!showDatePicker);
                setShowBranchPicker(false);
              }}
              className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm text-left hover:border-[#187F83] dark:hover:border-[#53D6D0] transition-all cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">
                  {stats?.range?.label || (selectedPreset === 'custom' ? 'Custom Range' : DATE_PRESETS.find(p => p.id === selectedPreset)?.label || 'Last 30 Days')}
                </span>
                <span className="text-[10px] text-[#718589] dark:text-[#91AAA7] leading-tight">
                  {stats?.range?.formattedSubtitle || getPresetDateLabel(selectedPreset, customStartDate, customEndDate)}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-[#718589] dark:text-[#91AAA7] transition-transform ${showDatePicker ? 'rotate-180' : ''}`} />
            </button>

            {/* Popover Dropdown matching reference UI */}
            {showDatePicker && (
              <div className="absolute right-0 sm:left-0 mt-2 z-50 flex flex-col md:flex-row bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-2xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[#DCE8E5] dark:divide-[#315057] animate-fadeIn min-w-[280px]">
                {/* Left Presets List */}
                <div className="p-3 w-64 space-y-1">
                  <p className="text-[11px] font-bold text-[#718589] dark:text-[#91AAA7] px-2 py-1 uppercase tracking-wider">
                    Select Date Range
                  </p>
                  
                  {/* Preset items: Today, Yesterday, Last 7 Days, Last 30 Days, Last 3 Months, Last 6 Months, Last 1 Year */}
                  {DATE_PRESETS.slice(0, 7).map((p) => {
                    const isSelected = selectedPreset === p.id && !isCustomMode;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelectPreset(p.id)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                            : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Calendar className={`w-3.5 h-3.5 ${isSelected ? 'text-[#187F83] dark:text-[#53D6D0]' : 'text-[#718589] dark:text-[#91AAA7]'}`} />
                          <span>{p.label}</span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />}
                      </button>
                    );
                  })}

                  <div className="my-1.5 border-t border-[#DCE8E5] dark:border-[#315057]" />

                  {/* Preset items: This Month, Previous Month, This Year, All Time */}
                  {DATE_PRESETS.slice(7).map((p) => {
                    const isSelected = selectedPreset === p.id && !isCustomMode;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelectPreset(p.id)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                            : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Calendar className={`w-3.5 h-3.5 ${isSelected ? 'text-[#187F83] dark:text-[#53D6D0]' : 'text-[#718589] dark:text-[#91AAA7]'}`} />
                          <span>{p.label}</span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />}
                      </button>
                    );
                  })}

                  <div className="my-1.5 border-t border-[#DCE8E5] dark:border-[#315057]" />

                  {/* Custom Range Toggle Button */}
                  <button
                    onClick={() => setIsCustomMode(!isCustomMode)}
                    className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isCustomMode || selectedPreset === 'custom'
                        ? 'bg-gradient-to-r from-[#123D43] to-[#187F83] text-white shadow-md'
                        : 'bg-[#EDF4F2] dark:bg-[#203A41] text-[#123D43] dark:text-[#53D6D0] hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B]'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Custom Range</span>
                  </button>
                </div>

                {/* Right Custom Range Input Form */}
                {isCustomMode && (
                  <form onSubmit={handleApplyCustom} className="p-4 w-72 space-y-3.5">
                    <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">
                      Custom Range
                    </p>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#526A6D] dark:text-[#B4CAC7]">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={customStartDate}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] text-xs font-semibold text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0]"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#526A6D] dark:text-[#B4CAC7]">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={customEndDate}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] text-xs font-semibold text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0]"
                        required
                      />
                    </div>

                    {customError && (
                      <p className="text-[11px] font-medium text-[#C65353] dark:text-[#F08080]">
                        {customError}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomMode(false);
                          setCustomError(null);
                        }}
                        className="flex-1 py-1.5 rounded-xl text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-1.5 rounded-xl bg-gradient-to-r from-[#123D43] to-[#187F83] hover:opacity-90 text-xs font-bold text-white transition-opacity shadow-sm cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* 2. Branch Filter Popover (Identical design to Date Filter) */}
          <div className="relative" ref={branchPickerRef}>
            <button
              type="button"
              onClick={() => {
                setShowBranchPicker(!showBranchPicker);
                setShowDatePicker(false);
              }}
              className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm text-left hover:border-[#187F83] dark:hover:border-[#53D6D0] transition-all cursor-pointer"
            >
              <Building className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">
                  {selectedBranch ? (branches.find(b => b.id === selectedBranch)?.name || 'Selected Branch') : 'All Branches'}
                </span>
                <span className="text-[10px] text-[#718589] dark:text-[#91AAA7] leading-tight">
                  {selectedBranch ? 'Single branch view' : 'Across all branches'}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-[#718589] dark:text-[#91AAA7] transition-transform ${showBranchPicker ? 'rotate-180' : ''}`} />
            </button>

            {/* Custom Branch Popover Dropdown */}
            {showBranchPicker && (
              <div className="absolute right-0 sm:left-0 mt-2 z-50 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-2xl overflow-hidden p-3 w-64 space-y-1 animate-fadeIn">
                <p className="text-[11px] font-bold text-[#718589] dark:text-[#91AAA7] px-2 py-1 uppercase tracking-wider">
                  Select Branch
                </p>

                {/* All Branches option */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBranch('');
                    setShowBranchPicker(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    !selectedBranch
                      ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                      : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Building className={`w-3.5 h-3.5 ${!selectedBranch ? 'text-[#187F83] dark:text-[#53D6D0]' : 'text-[#718589] dark:text-[#91AAA7]'}`} />
                    <div className="flex flex-col text-left">
                      <span className="leading-tight">All Branches</span>
                      <span className="text-[10px] text-[#718589] dark:text-[#91AAA7] leading-tight">Aggregate all branches</span>
                    </div>
                  </div>
                  {!selectedBranch && <Check className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />}
                </button>

                {branches.length > 0 && <div className="my-1.5 border-t border-[#DCE8E5] dark:border-[#315057]" />}

                {/* Individual Branches list */}
                <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                  {branches.map((b) => {
                    const isSelected = selectedBranch === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedBranch(b.id);
                          setShowBranchPicker(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-[#285A5B] dark:text-[#EDF7F5] font-bold'
                            : 'text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Building className={`w-3.5 h-3.5 ${isSelected ? 'text-[#187F83] dark:text-[#53D6D0]' : 'text-[#718589] dark:text-[#91AAA7]'}`} />
                          <div className="flex flex-col text-left">
                            <span className="leading-tight">{b.name}</span>
                            {b.address && (
                              <span className="text-[10px] text-[#718589] dark:text-[#91AAA7] truncate max-w-[140px] leading-tight">
                                {b.address}
                              </span>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3. Reset Filters Button */}
          <button
            onClick={handleResetFilters}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#193138] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] shadow-sm text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] transition-all cursor-pointer"
            title="Reset to default (Last 30 Days & All Branches)"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
            <span>Reset</span>
          </button>
        </div>
      )}

      {isSuperAdmin && (
        <SuperAdminDashboard 
          stats={stats!} 
          selectedBranch={selectedBranch} 
          selectedPreset={selectedPreset}
          aiSeats={aiSeats} 
          aiRevenue={aiRevenue} 
          overallDemand={overallDemand} 
          predictedBranchName={predictedBranchName} 
        />
      )}
      
      {isBranchAdmin && <BranchAdminDashboard stats={stats!} setShowScannerModal={setShowScannerModal} aiSeats={aiSeats} aiRevenue={aiRevenue} overallDemand={overallDemand} predictedBranchName={predictedBranchName} />}
      
      {isEmployee && (
        <EmployeeDashboard 
          stats={stats!} 
          setShowScannerModal={setShowScannerModal} 
          aiSeats={aiSeats}
          aiRevenue={aiRevenue}
          overallDemand={overallDemand}
        />
      )}

      {/* Attendance Scanner Modal */}
      {showScannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6 relative animate-scaleIn">
            <button
              onClick={() => setShowScannerModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" />
                Attendance Scanner Simulator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter student card code to record desk entry/exit logs.
              </p>
            </div>

            {scannerSuccessMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs font-semibold text-emerald-400">
                {scannerSuccessMsg}
              </div>
            )}

            {scannerErrorMsg && (
              <div className="p-3.5 rounded-xl bg-red-950/20 border border-red-500/20 text-xs font-semibold text-red-400">
                {scannerErrorMsg}
              </div>
            )}

            <form onSubmit={handleRecordScan} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400">Select Scan Action</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setScannerAction('check_in');
                      setScannerSuccessMsg(null);
                      setScannerErrorMsg(null);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      scannerAction === 'check_in'
                        ? 'bg-primary/20 border-primary text-white'
                        : 'bg-white/3 border-white/5 text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    Check In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScannerAction('check_out');
                      setScannerSuccessMsg(null);
                      setScannerErrorMsg(null);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      scannerAction === 'check_out'
                        ? 'bg-primary/20 border-primary text-white'
                        : 'bg-white/3 border-white/5 text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    Check Out
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="studentCardId" className="text-xs font-semibold text-slate-400">
                  Student Card ID / Barcode
                </label>
                <input
                  id="studentCardId"
                  type="text"
                  placeholder="e.g. STU001, CARD_12345"
                  value={scannerCardId}
                  onChange={(e) => setScannerCardId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={scannerLoading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-primary to-accent-pink hover:opacity-90 disabled:opacity-50 text-xs font-bold text-white transition-all shadow-[0_4px_20px_rgba(168,85,247,0.2)] cursor-pointer flex items-center justify-center gap-2"
              >
                {scannerLoading ? (
                  'Recording Scan...'
                ) : (
                  <>
                    <Clock className="w-4 h-4" />
                    Record Scanner Entry
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function CardWatermark({ type }: { type: string }) {
  switch (type) {
    case 'branches':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#187F83" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#53D6D0" strokeWidth="1.5" fill="none" />
          <rect x="60" y="14" width="22" height="50" rx="3" className="fill-[#D8F0EC]/75 dark:fill-[#187F83]/50 dark:stroke-[#53D6D0]/50" />
          <rect x="65" y="20" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="73" y="20" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="65" y="28" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="73" y="28" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="65" y="36" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="73" y="36" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="42" y="24" width="20" height="40" rx="3" className="fill-[#EDF4F2]/85 dark:fill-[#203A41]/60 dark:stroke-[#53D6D0]/40" />
          <rect x="47" y="30" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="54" y="30" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="47" y="38" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="54" y="38" width="4" height="4" rx="1" fill="#FFFFFF" fillOpacity="0.9" />
        </svg>
      );
    case 'students':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#2563EB" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#3B82F6" strokeWidth="1.5" fill="none" />
          {/* Back sphere */}
          <circle cx="56" cy="28" r="8" className="fill-[#93C5FD]/60 dark:fill-[#2563EB]/70" />
          <path d="M44 54 C44 43 50 38 56 38 C62 38 68 43 68 54 Z" className="fill-[#93C5FD]/50 dark:fill-[#2563EB]/60" />
          {/* Front sphere */}
          <circle cx="76" cy="24" r="10" className="fill-[#60A5FA]/80 dark:fill-[#3B82F6]/90" />
          <path d="M60 54 C60 41 68 35 76 35 C84 35 92 41 92 54 Z" className="fill-[#60A5FA]/70 dark:fill-[#3B82F6]/80" />
        </svg>
      );
    case 'activeStudents':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#059669" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#10B981" strokeWidth="1.5" fill="none" />
          {/* Back sphere */}
          <circle cx="56" cy="28" r="8" className="fill-[#6EE7B7]/60 dark:fill-[#059669]/70" />
          <path d="M44 54 C44 43 50 38 56 38 C62 38 68 43 68 54 Z" className="fill-[#6EE7B7]/50 dark:fill-[#059669]/60" />
          {/* Front sphere */}
          <circle cx="76" cy="24" r="10" className="fill-[#34D399]/80 dark:fill-[#10B981]/90" />
          <path d="M60 54 C60 41 68 35 76 35 C84 35 92 41 92 54 Z" className="fill-[#34D399]/70 dark:fill-[#10B981]/80" />
        </svg>
      );
    case 'expiredStudents':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#E11D48" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#F43F5E" strokeWidth="1.5" fill="none" />
          <path d="M63 9 C66 9 68.5 12.5 70.5 16.5 L87 46.5 C89 50.5 87 55 82 55 L44 55 C39 55 37 50.5 39 46.5 L55.5 16.5 C57.5 12.5 60 9 63 9 Z" className="fill-[#FECDD3]/80 dark:fill-[#EF4444]/40 dark:stroke-[#F43F5E]/60" />
          <rect x="61" y="24" width="4" height="15" rx="2" className="fill-[#F43F5E]/85 dark:fill-[#FDA4AF]" />
          <circle cx="63" cy="46" r="2.5" className="fill-[#F43F5E]/85 dark:fill-[#FDA4AF]" />
        </svg>
      );
    case 'employees':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#D97706" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#F59E0B" strokeWidth="1.5" fill="none" />
          {/* Harmonious dune ridges aligned with the same graceful slope ending */}
          <path d="M28,64 Q52,48 74,54 T96,42 L96,64 Z" className="fill-[#FDBA74]/50 dark:fill-[#F59E0B]/30" />
          <path d="M28,64 Q52,48 74,54 T96,42" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.6" fill="none" />
          <path d="M50,64 Q68,54 82,58 T96,50 L96,64 Z" className="fill-[#FED7AA]/60 dark:fill-[#D97706]/40" />
          <path d="M50,64 Q68,54 82,58 T96,50" stroke="#FBBF24" strokeWidth="1" strokeOpacity="0.5" fill="none" />
        </svg>
      );
    case 'collection':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#0891B2" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#06B6D4" strokeWidth="1.5" fill="none" />
          {/* Faceted 3D Gemstone Matching Mockup */}
          <polygon points="68,14 84,23 84,43 68,54 52,43 52,23" className="fill-[#BAE6FD]/70 dark:fill-[#0891B2]/50 dark:stroke-[#22D3EE] dark:stroke-width-1" />
          <polygon points="68,14 84,23 68,34 52,23" className="fill-[#7DD3FC]/80 dark:fill-[#67E8F9]/70" />
          <polygon points="68,34 84,23 84,43 68,54" className="fill-[#38BDF8]/80 dark:fill-[#0E7490]/70" />
          <polygon points="68,34 52,23 52,43 68,54" className="fill-[#0284C7]/80 dark:fill-[#06B6D4]/80" />
        </svg>
      );
    case 'revenue':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#059669" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#10B981" strokeWidth="1.5" fill="none" />
          {/* Glowing Ascending Arrow Pointing Up-Right Matching Mockup */}
          <path d="M44,48 Q62,38 76,24" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
          <polygon points="85,15 67,23 79,35" fill="#10B981" />
        </svg>
      );
    case 'expenses':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#C026D3" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#D946EF" strokeWidth="1.5" fill="none" />
          {/* Faceted 3D Crystal in Fuchsia Matching Mockup */}
          <polygon points="68,14 84,23 84,43 68,54 52,43 52,23" className="fill-[#F472B6]/70 dark:fill-[#C026D3]/50 dark:stroke-[#F0ABFC] dark:stroke-width-1" />
          <polygon points="68,14 84,23 68,34 52,23" className="fill-[#FBCFE8]/80 dark:fill-[#F5D0FE]/70" />
          <polygon points="68,34 84,23 84,43 68,54" className="fill-[#E879F9]/80 dark:fill-[#A21CAF]/70" />
          <polygon points="68,34 52,23 52,43 68,54" className="fill-[#D946EF]/80 dark:fill-[#D946EF]/80" />
        </svg>
      );
    case 'payroll':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#187F83" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#53D6D0" strokeWidth="1.5" fill="none" />
          <rect x="42" y="16" width="44" height="38" rx="6" className="fill-[#D8F0EC]/80 dark:fill-[#187F83]/40 dark:stroke-[#53D6D0]/50" />
          <path d="M42 26 H86" stroke="#187F83" strokeWidth="2.5" />
          <rect x="50" y="10" width="4" height="8" rx="2" className="fill-[#187F83]/70 dark:fill-[#53D6D0]" />
          <rect x="74" y="10" width="4" height="8" rx="2" className="fill-[#187F83]/70 dark:fill-[#53D6D0]" />
          <rect x="49" y="32" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="58" y="32" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="67" y="32" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="76" y="32" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="49" y="41" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="58" y="41" width="5" height="4" rx="1" className="fill-[#187F83] dark:fill-[#53D6D0]" />
          <rect x="67" y="41" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
          <rect x="76" y="41" width="5" height="4" rx="1" fill="#53D6D0" fillOpacity="0.6" />
        </svg>
      );
    case 'profit':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#0D9488" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#14B8A6" strokeWidth="1.5" fill="none" />
          {/* Faceted 3D Crystal in Teal Matching Mockup */}
          <polygon points="68,14 84,23 84,43 68,54 52,43 52,23" className="fill-[#A7F3D0]/80 dark:fill-[#0D9488]/50 dark:stroke-[#5EEAD4] dark:stroke-width-1" />
          <polygon points="68,14 84,23 68,34 52,23" className="fill-[#CCFBF1]/80 dark:fill-[#99F6E4]/70" />
          <polygon points="68,34 84,23 84,43 68,54" className="fill-[#2DD4BF]/80 dark:fill-[#0F766E]/70" />
          <polygon points="68,34 52,23 52,43 68,54" className="fill-[#14B8A6]/80 dark:fill-[#14B8A6]/80" />
        </svg>
      );
    case 'availableSeats':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#2563EB" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#3B82F6" strokeWidth="1.5" fill="none" />
          <rect x="50" y="14" width="28" height="24" rx="6" className="fill-[#BAE6FD]/80 dark:fill-[#3B82F6]/50 dark:stroke-[#3B82F6]/60" />
          <rect x="47" y="32" width="34" height="13" rx="4" className="fill-[#7DD3FC]/90 dark:fill-[#60A5FA]/60" />
          <rect x="43" y="24" width="7" height="20" rx="3.5" className="fill-[#93C5FD]/85 dark:fill-[#3B82F6]/70" />
          <rect x="78" y="24" width="7" height="20" rx="3.5" className="fill-[#93C5FD]/85 dark:fill-[#3B82F6]/70" />
          <rect x="50" y="45" width="3.5" height="7" rx="1.5" className="fill-[#60A5FA]/70 dark:fill-[#93C5FD]" />
          <rect x="74.5" y="45" width="3.5" height="7" rx="1.5" className="fill-[#60A5FA]/70 dark:fill-[#93C5FD]" />
        </svg>
      );
    case 'occupiedSeats':
      return (
        <svg className="w-28 h-16 pointer-events-none" viewBox="0 0 96 64" fill="none">
          <path d="M0,64 Q40,36 65,46 T96,30 L96,64 L0,64 Z" className="opacity-20 dark:opacity-40" fill="#DB2777" />
          <path d="M0,64 Q40,36 65,46 T96,30" className="opacity-35 dark:opacity-80" stroke="#EC4899" strokeWidth="1.5" fill="none" />
          <rect x="50" y="14" width="28" height="24" rx="6" className="fill-[#DDD6FE]/80 dark:fill-[#EC4899]/50 dark:stroke-[#EC4899]/60" />
          <rect x="47" y="32" width="34" height="13" rx="4" className="fill-[#C4B5FD]/90 dark:fill-[#F472B6]/60" />
          <rect x="43" y="24" width="7" height="20" rx="3.5" className="fill-[#A78BFA]/85 dark:fill-[#EC4899]/70" />
          <rect x="78" y="24" width="7" height="20" rx="3.5" className="fill-[#A78BFA]/85 dark:fill-[#EC4899]/70" />
          <rect x="50" y="45" width="3.5" height="7" rx="1.5" className="fill-[#8B5CF6]/70 dark:fill-[#FBCFE8]" />
          <rect x="74.5" y="45" width="3.5" height="7" rx="1.5" className="fill-[#8B5CF6]/70 dark:fill-[#FBCFE8]" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * --------------------------------------------------
 * SUPER ADMIN DASHBOARD
 * --------------------------------------------------
 */
function SuperAdminDashboard({ 
  stats, 
  selectedBranch,
  selectedPreset,
  aiSeats,
  aiRevenue,
  overallDemand,
  predictedBranchName
}: { 
  stats: DashboardStats; 
  selectedBranch: string;
  selectedPreset: string;
  aiSeats: any[];
  aiRevenue: any[];
  overallDemand: string;
  predictedBranchName: string;
}) {
  // 12 Cards configuration logically grouped (Live Operations vs Filtered Period Financials)
  const cardSurfaceClass = 'bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm hover:border-[#187F83]/50 dark:hover:border-[#53D6D0]/50';

  const cards = [
    // --- ROW 1: Library System & Student Enrollment (Live Snapshots) ---
    { 
      title: 'Total Branches', 
      value: stats.totalBranches || 1, 
      growth: '+0%', 
      isPositive: true,
      icon: Building, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#187F83] to-[#123D43] text-[#53D6D0]',
      watermarkType: 'branches',
      link: '/admin/branches',
      isPeriodMetric: false
    },
    { 
      title: 'Total Students', 
      value: stats.totalStudents || 2, 
      growth: '+0%', 
      isPositive: true,
      icon: Users, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white',
      watermarkType: 'students',
      link: '/admin/students',
      isPeriodMetric: false
    },
    { 
      title: 'Active Students', 
      value: stats.activeStudentsCount || 2, 
      growth: '+0%', 
      isPositive: true,
      icon: UserCheck, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#10B981] to-[#059669] text-white',
      watermarkType: 'activeStudents',
      link: '/admin/students',
      isPeriodMetric: false
    },
    { 
      title: 'Expired Students', 
      value: stats.expiredStudentsCount || 0, 
      growth: '-0%', 
      isPositive: false,
      icon: AlertTriangle, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white',
      watermarkType: 'expiredStudents',
      link: '/admin/students',
      isPeriodMetric: false
    },

    // --- ROW 2: Physical Capacity & Period Collections ---
    { 
      title: 'Available Seats', 
      value: stats.availableSeats ?? 1, 
      growth: '-0%', 
      isPositive: false,
      icon: Armchair, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#06B6D4] to-[#0891B2] text-white',
      watermarkType: 'availableSeats',
      link: '/admin/spaces',
      isPeriodMetric: false
    },
    { 
      title: 'Occupied Seats', 
      value: stats.occupiedSeats ?? 2, 
      growth: '+0%', 
      isPositive: true,
      icon: Armchair, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-white',
      watermarkType: 'occupiedSeats',
      link: '/admin/spaces',
      isPeriodMetric: false
    },
    { 
      title: 'Total Employees', 
      value: stats.totalEmployees || 0, 
      growth: '-0%', 
      isPositive: false,
      icon: Briefcase, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white',
      watermarkType: 'employees',
      link: '/admin/employees',
      isPeriodMetric: false
    },
    { 
      title: selectedPreset === 'today' ? "Today's Collection" : "Selected Period Collection", 
      value: `₹${((selectedPreset === 'today' ? stats.todayCollection : (stats.periodCollection ?? stats.todayCollection)) || 0).toLocaleString('en-IN')}`, 
      growth: stats.collectionsGrowth || '-0%', 
      isPositive: (stats.periodCollection ?? 0) > 0,
      icon: IndianRupee, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#06B6D4] to-[#0284C7] text-white',
      watermarkType: 'collection',
      isPeriodMetric: true
    },

    // --- ROW 3: Overall Period Financial Performance ---
    { 
      title: 'Total Revenue', 
      value: `₹${(stats.periodRevenue ?? stats.totalRevenue ?? 4000).toLocaleString('en-IN')}`, 
      growth: stats.collectionsGrowth || '+0%', 
      isPositive: true,
      icon: TrendingUp, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#10B981] to-[#059669] text-white',
      watermarkType: 'revenue',
      link: '/admin/billing',
      isPeriodMetric: true
    },
    { 
      title: 'Total Expenses', 
      value: `₹${(stats.periodExpenses ?? stats.totalExpenses ?? 0).toLocaleString('en-IN')}`, 
      growth: stats.expensesGrowth || '+0%', 
      isPositive: false,
      icon: Wallet, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#8B5CF6] to-[#7C3AED] text-white',
      watermarkType: 'expenses',
      isPeriodMetric: true
    },
    { 
      title: 'Total Payroll', 
      value: `₹${(stats.periodPayroll ?? stats.totalPayroll ?? 0).toLocaleString('en-IN')}`, 
      growth: '-0%', 
      isPositive: false,
      icon: Calendar, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white',
      watermarkType: 'payroll',
      link: '/admin/payroll',
      isPeriodMetric: true
    },
    { 
      title: 'Net Profit', 
      value: `₹${(stats.periodNetProfit ?? stats.netProfit ?? 4000).toLocaleString('en-IN')}`, 
      growth: stats.netProfitGrowth || '-100%', 
      isPositive: (stats.periodNetProfit ?? stats.netProfit ?? 0) >= 0,
      icon: Trophy, 
      cardBg: cardSurfaceClass,
      iconBg: 'bg-gradient-to-br from-[#14B8A6] to-[#0D9488] text-white',
      watermarkType: 'profit',
      isPeriodMetric: true
    },
  ];

  // Branch table comparison rows
  const branchRows = (stats.branchComparisonData && stats.branchComparisonData.length > 0)
    ? stats.branchComparisonData
    : [
        {
          id: 'b-default',
          name: 'Downtown Library',
          activeStudentsCount: stats.activeStudentsCount || 2,
          occupancyPercent: stats.seatOccupancyPercent || 67,
          monthlyRevenue: stats.periodRevenue ?? stats.monthlyRevenueVal ?? 0,
          pendingCollections: stats.pendingCollectionsVal || 0
        }
      ];

  // Occupancy percentage and counts
  const availableCount = stats.availableSeats ?? 1;
  const occupiedCount = stats.occupiedSeats ?? 2;
  const totalCount = availableCount + occupiedCount;
  const occupancyPercent = totalCount > 0 ? Math.round((occupiedCount / totalCount) * 100) : (stats.seatOccupancyPercent || 67);

  const seatDonutData = [
    { name: 'Available', value: availableCount, color: '#53D6D0' },
    { name: 'Occupied', value: occupiedCount, color: '#187F83' },
  ];

  // Monthly revenue chart data (Jun - Nov)
  const lineChartData = [
    { name: 'Jun', Revenue: 0 },
    { name: 'Jul', Revenue: 0 },
    { name: 'Aug', Revenue: 0 },
    { name: 'Sep', Revenue: 4 },
    { name: 'Oct', Revenue: 4 },
    { name: 'Nov', Revenue: 0 },
  ];

  // Dynamic financial chart data from backend stats or default fallback
  const chartData = (stats.financialData && stats.financialData.length > 0)
    ? stats.financialData.map(d => ({
        name: d.name,
        Revenue: d.Revenue / 1000,
        rawRevenue: d.Revenue
      }))
    : lineChartData.map(d => ({ ...d, rawRevenue: d.Revenue * 1000 }));

  return (
    <div className="space-y-6">
      {/* 1. 12 Metric Cards Grid (4 cols x 3 rows) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map((card, i) => {
          const Icon = card.icon;
          const cardContent = (
            <div className={`${card.cardBg} rounded-2xl p-3.5 sm:p-4.5 relative overflow-hidden flex items-center justify-between group hover:shadow-md hover:scale-[1.01] transition-all duration-200 h-full`}>
              {/* Subtle visual badge indicating whether card is Period-filtered or Live-state */}
              {card.isPeriodMetric ? (
                <span className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-20 inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#EDF4F2] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] border border-[#DCE8E5] dark:border-[#315057] shadow-xs">
                  <Calendar className="w-2.5 h-2.5 text-[#187F83] dark:text-[#53D6D0]" />
                  Period
                </span>
              ) : (
                <span className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-20 inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#EDF4F2] dark:bg-[#102A24] text-[#16866B] dark:text-[#50C7A1] border border-[#DCE8E5] dark:border-[#16866B]/30 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16866B] dark:bg-[#50C7A1] animate-pulse" />
                  Live
                </span>
              )}

              <div className="flex items-center gap-3 sm:gap-3.5 z-10 min-w-0 pr-10 sm:pr-12">
                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${card.iconBg}`}>
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] truncate max-w-[130px] sm:max-w-none">{card.title}</p>
                  <div className="flex items-baseline gap-1.5 sm:gap-2 mt-0.5">
                    <h3 className="text-xl sm:text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight">{card.value}</h3>
                    <span className={`text-[11px] sm:text-xs font-bold ${card.isPositive ? 'text-[#16866B] dark:text-[#50C7A1]' : 'text-[#718589] dark:text-[#91AAA7]'}`}>
                      {card.growth}
                    </span>
                  </div>
                </div>
              </div>
              {/* Colored glowing wave & illustration at bottom-right matching exact mockup */}
              <div className="pointer-events-none absolute -right-0 -bottom-0 shrink-0 opacity-90 dark:opacity-100 transition-transform group-hover:scale-105 duration-300">
                <CardWatermark type={card.watermarkType} />
              </div>
            </div>
          );

          if (card.link) {
            return (
              <Link key={i} href={card.link} className="block transition-transform hover:scale-[1.01]">
                {cardContent}
              </Link>
            );
          }

          return <div key={i}>{cardContent}</div>;
        })}
      </div>

      {/* 2. Middle Row: Branch Registry (2 cols) & Revenue by Branch (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Branch Registry & Performance Table */}
        <div className="lg:col-span-2 bg-white dark:bg-[#193138] rounded-2xl p-5 shadow-sm border border-[#DCE8E5] dark:border-[#315057] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE8E5] dark:border-[#315057]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#EDF4F2] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Branch Registry & Performance</h3>
              </div>
              <Link 
                href="/admin/branches"
                className="text-xs font-bold text-[#187F83] dark:text-[#53D6D0] hover:text-[#123D43] dark:hover:text-[#38B9B1] flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="text-[#718589] dark:text-[#91AAA7] font-semibold text-[11px] border-b border-[#DCE8E5] dark:border-[#315057]">
                    <th className="py-2.5 px-2 font-semibold">Branch Name</th>
                    <th className="py-2.5 px-2 text-center font-semibold">Active Students</th>
                    <th className="py-2.5 px-2 font-semibold">Seat Occupancy</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Monthly Revenue</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Pending Dues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE8E5]/60 dark:divide-[#315057]/60 text-[#172C30] dark:text-[#EDF7F5]">
                  {branchRows.map((branch) => (
                    <tr key={branch.id} className="hover:bg-[#EDF4F2]/50 dark:hover:bg-[#203A41]/50 transition-colors">
                      <td className="py-3 px-2 font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#187F83] dark:bg-[#53D6D0] shrink-0" />
                        <span className="truncate max-w-[160px]">{branch.name}</span>
                      </td>
                      <td className="py-3 px-2 text-center font-semibold text-[#172C30] dark:text-[#EDF7F5]">
                        {branch.activeStudentsCount}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#172C30] dark:text-[#EDF7F5] text-xs w-8">{branch.occupancyPercent}%</span>
                          <div className="h-2 w-20 sm:w-24 bg-[#EDF4F2] dark:bg-[#203A41] rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full bg-gradient-to-r from-[#187F83] to-[#53D6D0]" 
                              style={{ width: `${Math.min(100, branch.occupancyPercent)}%` }} 
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right font-extrabold text-[#16866B] dark:text-[#50C7A1]">
                        ₹{branch.monthlyRevenue.toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-right font-extrabold text-[#C65353] dark:text-[#F08080]">
                        ₹{branch.pendingCollections.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Revenue by Branch Donut Gauge */}
        <div className="bg-white dark:bg-[#193138] rounded-2xl p-5 shadow-sm border border-[#DCE8E5] dark:border-[#315057] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#EDF4F2] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Revenue by Branch</h3>
                <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">Share of monthly collections</p>
              </div>
            </div>

            <div className="flex items-center justify-between mt-4">
              {/* Donut Chart with Center Text */}
              <div className="w-36 h-36 relative flex items-center justify-center shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={seatDonutData}
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={62}
                      paddingAngle={3}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                    >
                      {seatDonutData.map((entry, index) => (
                        <Cell key={`donut-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-black text-[#172C30] dark:text-[#EDF7F5] leading-none">{occupancyPercent}%</span>
                  <span className="text-[8px] font-bold text-[#718589] dark:text-[#91AAA7] uppercase tracking-widest mt-1">OCCUPANCY</span>
                </div>
              </div>

              {/* Legend on right */}
              <div className="space-y-3 pl-3 flex-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#53D6D0]" />
                    <span className="text-[#526A6D] dark:text-[#B4CAC7] font-medium">Available</span>
                  </div>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{availableCount}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#187F83]" />
                    <span className="text-[#526A6D] dark:text-[#B4CAC7] font-medium">Occupied</span>
                  </div>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{occupiedCount}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom Row: Monthly Revenue Chart (2 cols) & AI Insights (1 col) matching mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-[#193138] rounded-2xl p-5 shadow-sm border border-[#DCE8E5] dark:border-[#315057] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-[#EDF4F2] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Monthly Revenue Chart</h3>
            </div>
            
            <div className="h-[165px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 15, right: 15, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGlowArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#53D6D0" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#53D6D0" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B820" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="#718589" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={{ stroke: '#DCE8E5' }} 
                  />
                  <YAxis 
                    stroke="#718589" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false}
                    domain={[0, 4]} 
                    ticks={[0, 1, 2, 3, 4]} 
                  />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div 
                            className="chart-tooltip bg-[#14282E] px-3.5 py-2 rounded-xl shadow-2xl border border-[#315057] text-right pointer-events-none"
                            style={{ backgroundColor: '#14282E', color: '#EDF7F5' }}
                          >
                            <p 
                              className="tooltip-label text-[10px] font-bold tracking-wide"
                              style={{ color: '#53D6D0' }}
                            >
                              {label}
                            </p>
                            <p 
                              className="tooltip-value text-xs font-black tracking-tight mt-0.5"
                              style={{ color: '#EDF7F5' }}
                            >
                              Revenue : ₹{(((payload[0].payload as any)?.rawRevenue ?? (Number(payload[0].value) * 1000)) || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                    cursor={{ stroke: '#53D6D0', strokeWidth: 1.5, strokeDasharray: '3 3' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="Revenue" 
                    stroke="#187F83" 
                    strokeWidth={2.5} 
                    fillOpacity={1}
                    fill="url(#revenueGlowArea)"
                    dot={{ fill: '#FFFFFF', stroke: '#187F83', strokeWidth: 2, r: 3 }} 
                    activeDot={{ r: 5, fill: '#53D6D0', stroke: '#FFFFFF', strokeWidth: 2 }} 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* AI Insights & Predictions Card */}
        <div className="lg:col-span-1 rounded-2xl p-5 shadow-sm border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4.5 h-4.5 text-[#187F83] dark:text-[#53D6D0]" />
                <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">AI Insights & Predictions</h3>
              </div>
              <span className="text-[10px] font-bold text-[#187F83] dark:text-[#53D6D0] border border-[#DCE8E5] dark:border-[#315057] rounded-full px-2.5 py-0.5 bg-[#EDF4F2] dark:bg-[#203A41] shadow-sm">
                Beta
              </span>
            </div>

            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] leading-relaxed font-medium mt-3.5 max-w-[85%] z-10 relative">
              {overallDemand === 'critical_demand_surge'
                ? 'High reservation surge forecast detected. Recommend opening backup shift desks.'
                : 'Stable occupancy. Optimal student retention forecasts. No immediate churn warning alerts triggered.'}
            </p>
          </div>

          {/* Glowing ascending chart graphic vector at bottom right matching reference image */}
          <div className="absolute -bottom-2 -right-1 pointer-events-none opacity-80 dark:opacity-90">
            <svg className="w-28 h-28" viewBox="0 0 120 120" fill="none">
              <path d="M0,105 C35,100 65,85 120,50 L120,120 L0,120 Z" fill="#187F83" fillOpacity="0.15" />
              <path d="M15,115 C50,110 80,95 120,70 L120,120 L15,120 Z" fill="#53D6D0" fillOpacity="0.25" />
              <rect x="25" y="75" width="14" height="35" rx="3" fill="#187F83" fillOpacity="0.6" />
              <rect x="45" y="60" width="14" height="50" rx="3" fill="#187F83" fillOpacity="0.75" />
              <rect x="65" y="44" width="14" height="66" rx="3" fill="#38B9B1" fillOpacity="0.9" />
              <rect x="85" y="24" width="14" height="86" rx="3" fill="#53D6D0" />
              <path d="M22,70 Q55,48 95,18" stroke="#53D6D0" strokeWidth="3" strokeLinecap="round" />
              <polygon points="98,14 84,18 92,26" fill="#53D6D0" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * --------------------------------------------------
 * BRANCH ADMIN DASHBOARD
 * --------------------------------------------------
 */
function BranchAdminDashboard({ 
  stats,
  setShowScannerModal,
  aiSeats,
  aiRevenue,
  overallDemand,
  predictedBranchName
}: { 
  stats: DashboardStats;
  setShowScannerModal: (open: boolean) => void;
  aiSeats: any[];
  aiRevenue: any[];
  overallDemand: string;
  predictedBranchName: string;
}) {
  const cards = [
    { title: 'Total Students', value: stats.totalStudents, icon: Users, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]' },
    { title: 'Active Students', value: stats.activeStudentsCount, icon: UserCheck, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#16866B] dark:text-[#50C7A1]' },
    { title: 'Expired Students', value: stats.expiredStudentsCount, icon: AlertTriangle, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#C65353] dark:text-[#F08080]' },
    { title: 'Total Employees', value: stats.totalEmployees, icon: Briefcase, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#B77932] dark:text-[#E5B16A]', link: '/admin/employees' },
    { title: 'Available Seats', value: stats.availableSeats, icon: Armchair, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]' },
    { title: 'Occupied Seats', value: stats.occupiedSeats, icon: Armchair, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#327CA6] dark:text-[#72BCE0]' },
    { title: "Today's Collection", value: `₹${stats.todayCollection.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#16866B] dark:text-[#50C7A1]' },
    { title: 'Monthly Revenue', value: `₹${stats.monthlyRevenueVal.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]' },
    { title: 'Total Payroll', value: `₹${stats.totalPayroll.toLocaleString('en-IN')}`, icon: Coins, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]', link: '/admin/payroll' },
    { title: 'Pending Collections', value: `₹${stats.pendingCollectionsVal.toLocaleString('en-IN')}`, icon: AlertTriangle, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#B77932] dark:text-[#E5B16A]' },
  ];

  return (
    <div className="space-y-8">
      {/* Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          const cardContent = (
            <>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider">{card.title}</p>
                <h3 className="text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight">{card.value}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057]">
                <Icon className="w-5 h-5" />
              </div>
            </>
          );

          const className = `p-5 rounded-2xl border shadow-sm flex items-center justify-between transition-all duration-200 hover:scale-[1.01] ${card.color}`;

          if (card.link) {
            return (
              <Link key={i} href={card.link} className={className}>
                {cardContent}
              </Link>
            );
          }

          return (
            <div key={i} className={className}>
              {cardContent}
            </div>
          );
        })}
      </div>

      {/* Quick Actions & Self Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mb-4">Quick Branch Actions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <button
                onClick={() => setShowScannerModal(true)}
                className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-left transition-all group cursor-pointer"
              >
                <Clock className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Log Attendance</h4>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Check-in / check-out students</p>
              </button>

              <Link href="/admin/spaces" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-left transition-all group block">
                <Armchair className="w-5 h-5 text-[#B77932] dark:text-[#E5B16A] group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Assign Seats</h4>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Configure room layout</p>
              </Link>

              <Link href="/admin/students" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-left transition-all group block">
                <Users className="w-5 h-5 text-[#16866B] dark:text-[#50C7A1] group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Add Students</h4>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Register new students</p>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-left transition-all group block">
                <IndianRupee className="w-5 h-5 text-[#327CA6] dark:text-[#72BCE0] group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Collect Fees</h4>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Log billing transactions</p>
              </Link>

              <Link href="/admin/payroll" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-left transition-all group block">
                <Coins className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">Manage Payroll</h4>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Disburse salaries & HRMS</p>
              </Link>
            </div>
          </div>
        </div>
        <div>
          <SelfAttendanceCard />
        </div>
      </div>

      {/* Reports & Activity row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Occupancy Report Pie Chart */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between h-[320px]">
          <div>
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">Occupancy Report</h3>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">Total capacity allocation</p>
          </div>
          <div className="h-[150px] flex items-center justify-center relative my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.seatDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={60}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.seatDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-black text-[#172C30] dark:text-[#EDF7F5]">{stats.seatOccupancyPercent}%</span>
              <span className="text-[8px] text-[#718589] dark:text-[#91AAA7] uppercase tracking-widest font-bold">Occupied</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9px]">
            {stats.seatDistributionData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057]">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="text-[#526A6D] dark:text-[#B4CAC7] truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Desk Activity */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col h-[320px]">
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 shrink-0">Recent Desk Activity</h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar">
            {stats.recentLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-[#EDF4F2]/50 dark:bg-[#203A41]/50 border border-[#DCE8E5] dark:border-[#315057] flex gap-3 text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="w-1.5 h-1.5 rounded-full bg-[#187F83] dark:bg-[#53D6D0] mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between">
                    <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">{log.action}</p>
                    <span className="text-[10px] text-[#718589] dark:text-[#91AAA7]">{log.time}</span>
                  </div>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] truncate">{log.detail}</p>
                </div>
              </div>
            ))}
            {stats.recentLogs.length === 0 && (
              <p className="text-xs text-[#718589] dark:text-[#91AAA7] text-center py-12">No recent logs recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* Financial Overview Section */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-6">
        <div>
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">Financial Overview</h3>
          <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">Monthly branch revenue, operational payroll expense, and net profits</p>
        </div>

        {/* Financial Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div className="p-5 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#718589] dark:text-[#91AAA7] uppercase tracking-wider">Monthly Revenue</span>
              <h3 className="text-xl font-extrabold text-[#172C30] dark:text-[#EDF7F5]">₹{(stats.monthlyRevenueVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#718589] dark:text-[#91AAA7] uppercase tracking-wider">Payroll Expense</span>
              <h3 className="text-xl font-extrabold text-[#172C30] dark:text-[#EDF7F5]">₹{(stats.monthlyPayrollVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#718589] dark:text-[#91AAA7] uppercase tracking-wider">Other Expenses</span>
              <h3 className="text-xl font-extrabold text-[#172C30] dark:text-[#EDF7F5]">₹{(stats.monthlyExpensesVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#C65353] dark:text-[#F08080]">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#718589] dark:text-[#91AAA7] uppercase tracking-wider">Net Profit</span>
              <h3 className={`text-xl font-extrabold tracking-tight ${
                (stats.monthlyNetProfit || 0) >= 0 ? 'text-[#16866B] dark:text-[#50C7A1]' : 'text-[#C65353] dark:text-[#F08080]'
              }`}>
                ₹{(stats.monthlyNetProfit || 0).toLocaleString('en-IN')}
              </h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#16866B] dark:text-[#50C7A1]">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Financial Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue vs Expenses vs Payroll Chart */}
          <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057]">
            <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
              Monthly Comparison (Revenue vs Expenses vs Payroll)
            </h4>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.financialData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E520" />
                  <XAxis dataKey="name" stroke="#718589" fontSize={10} />
                  <YAxis stroke="#718589" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#14282E', border: '1px solid #315057', borderRadius: '16px', color: '#EDF7F5' }} formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                  <Bar dataKey="Revenue" fill="#187F83" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#C65353" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Payroll" fill="#53D6D0" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Expense Breakdown Pie Chart */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] flex flex-col justify-between">
            <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] mb-2 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#C65353] dark:text-[#F08080]" />
              Expense Breakdown
            </h4>
            <div className="h-[140px] flex items-center justify-center relative my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.expenseBreakdown || []}
                    cx="50%"
                    cy="50%"
                    innerRadius={35}
                    outerRadius={50}
                    paddingAngle={4}
                    dataKey="amount"
                    nameKey="category"
                  >
                    {(stats.expenseBreakdown || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={EXPENSE_PIE_COLORS[index % EXPENSE_PIE_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[9px] mt-1">
              {(stats.expenseBreakdown || []).map((item, index) => (
                <div key={item.category} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057]">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: EXPENSE_PIE_COLORS[index % EXPENSE_PIE_COLORS.length] }} />
                  <span className="text-[#526A6D] dark:text-[#B4CAC7] truncate">{item.category}: ₹{item.amount.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Profit Trend Chart Row */}
        <div className="grid grid-cols-1 gap-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057]">
            <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#16866B] dark:text-[#50C7A1]" />
              Monthly Profit Growth Trend
            </h4>
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.financialData}>
                  <defs>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16866B" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#16866B" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E520" />
                  <XAxis dataKey="name" stroke="#718589" fontSize={10} />
                  <YAxis stroke="#718589" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#14282E', border: '1px solid #315057', borderRadius: '16px', color: '#EDF7F5' }} formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Area type="monotone" dataKey="Profit" stroke="#16866B" fillOpacity={1} fill="url(#colorProfit)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Feeds & Expirations Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Fee Collections */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5 shrink-0">
            <IndianRupee className="w-4 h-4 text-[#16866B] dark:text-[#50C7A1]" />
            Recent Fee Collections
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar">
            {(stats.recentFeeCollections || []).map((fee) => (
              <div key={fee.id} className="p-3 rounded-xl bg-[#EDF4F2]/50 dark:bg-[#203A41]/50 border border-[#DCE8E5] dark:border-[#315057] flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{fee.studentName}</h4>
                  <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">{fee.planName} • {fee.paymentMode.toUpperCase()}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-[#16866B] dark:text-[#50C7A1]">₹{fee.amount}</span>
                  <p className="text-[9px] text-[#718589] dark:text-[#91AAA7] font-mono">
                    {new Date(fee.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentFeeCollections || stats.recentFeeCollections.length === 0) && (
              <p className="text-xs text-[#718589] dark:text-[#91AAA7] text-center py-12">No collections recorded.</p>
            )}
          </div>
        </div>

        {/* Recent Salary Payments */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5 shrink-0">
            <Coins className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
            Recent Salary Disbursements
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar">
            {(stats.recentSalaryPayments || []).map((sal) => (
              <div key={sal.id} className="p-3 rounded-xl bg-[#EDF4F2]/50 dark:bg-[#203A41]/50 border border-[#DCE8E5] dark:border-[#315057] flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{sal.employeeName}</h4>
                  <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">Month: {sal.monthYear} • {sal.paymentMode?.toUpperCase() || 'BANK'}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-[#187F83] dark:text-[#53D6D0]">₹{sal.netSalary}</span>
                  <p className="text-[9px] text-[#718589] dark:text-[#91AAA7] font-mono">
                    {sal.paymentDate ? new Date(sal.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentSalaryPayments || stats.recentSalaryPayments.length === 0) && (
              <p className="text-xs text-[#718589] dark:text-[#91AAA7] text-center py-12">No payouts recorded.</p>
            )}
          </div>
        </div>

        {/* Upcoming Membership Expirations */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5 shrink-0">
            <AlertTriangle className="w-4 h-4 text-[#B77932] dark:text-[#E5B16A]" />
            Upcoming Expirations (7 days)
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar">
            {stats.expiryWarnings.map((warning) => (
              <div key={warning.id} className="p-3 rounded-xl bg-[#EDF4F2]/50 dark:bg-[#203A41]/50 border border-[#DCE8E5] dark:border-[#315057] flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{warning.name}</h4>
                  <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">Seat: {warning.seat}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border uppercase shrink-0 ${
                  warning.status === 'critical'
                    ? 'bg-red-500/10 border-red-500/20 text-[#C65353] dark:text-[#F08080]'
                    : 'bg-amber-500/10 border-amber-500/20 text-[#B77932] dark:text-[#E5B16A]'
                }`}>
                  {warning.expiry}
                </span>
              </div>
            ))}
            {stats.expiryWarnings.length === 0 && (
              <p className="text-xs text-[#718589] dark:text-[#91AAA7] text-center py-12">No upcoming expiries.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable self-attendance card for staff and branch admin members
 */
function SelfAttendanceCard() {
  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState<any>(null);
  const [assignedShift, setAssignedShift] = useState<string>('day');
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchTodayAttendance = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get('/admin/payroll/self-attendance/today');
      if (res.data.success) {
        setAttendance(res.data.attendance);
        setAssignedShift(res.data.assignedShift || 'day');
      }
    } catch (err: any) {
      console.error('Error loading self attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayAttendance();
  }, []);

  const handleCheckIn = async () => {
    try {
      setActionLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const res = await apiClient.post('/admin/payroll/self-attendance/check-in');
      if (res.data.success) {
        setAttendance(res.data.attendance);
        setSuccessMsg('Check-In recorded successfully!');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to check-in.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    try {
      setActionLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const res = await apiClient.post('/admin/payroll/self-attendance/check-out');
      if (res.data.success) {
        setAttendance(res.data.attendance);
        setSuccessMsg('Check-Out recorded successfully!');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to check-out.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm h-full flex flex-col justify-between animate-pulse">
        <div className="h-6 w-1/2 bg-[#EDF4F2] dark:bg-[#203A41] rounded" />
        <div className="h-12 w-full bg-[#EDF4F2] dark:bg-[#203A41] rounded" />
        <div className="h-10 w-full bg-[#EDF4F2] dark:bg-[#203A41] rounded" />
      </div>
    );
  }

  const hasCheckIn = !!attendance?.check_in;
  const hasCheckOut = !!attendance?.check_out;

  return (
    <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm h-full flex flex-col justify-between space-y-4">
      <div className="space-y-1">
        <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
          My Work Attendance
        </h3>
        <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
          Mark your daily check-in and check-out to calculate salary payouts.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-[11px] font-semibold text-[#C65353] dark:text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-[#16866B] dark:text-[#50C7A1]">
          {successMsg}
        </div>
      )}

      <div className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] space-y-3">
        <div className="flex justify-between items-center text-xs">
          <span className="text-[#526A6D] dark:text-[#B4CAC7] font-semibold">Today's Date:</span>
          <span className="text-[#172C30] dark:text-[#EDF7F5] font-mono font-bold">
            {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-[#526A6D] dark:text-[#B4CAC7] font-semibold">Assigned Shift:</span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
            assignedShift === 'night'
              ? 'bg-[#187F83]/10 text-[#187F83] dark:text-[#53D6D0] border border-[#187F83]/20'
              : 'bg-amber-500/10 text-[#B77932] dark:text-[#E5B16A] border border-amber-500/20'
          }`}>
            {assignedShift === 'night' ? 'Night Shift' : 'Day Shift'}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-[#526A6D] dark:text-[#B4CAC7] font-semibold">Check-In:</span>
          <div className="flex items-center gap-1.5">
            {hasCheckIn && attendance.is_late_check_in && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-[#C65353] dark:text-[#F08080] border border-rose-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Late</span>
            )}
            <span className={`font-mono font-bold ${hasCheckIn ? 'text-[#16866B] dark:text-[#50C7A1]' : 'text-[#718589] dark:text-[#91AAA7] italic'}`}>
              {hasCheckIn ? attendance.check_in.substring(0, 5) : 'Not Checked In'}
            </span>
          </div>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-[#526A6D] dark:text-[#B4CAC7] font-semibold">Check-Out:</span>
          <div className="flex items-center gap-1.5">
            {hasCheckOut && attendance.is_early_check_out && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-[#B77932] dark:text-[#E5B16A] border border-amber-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Early</span>
            )}
            {hasCheckOut && attendance.is_late_check_out && (
              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-[#327CA6] dark:text-[#72BCE0] border border-blue-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Late</span>
            )}
            <span className={`font-mono font-bold ${hasCheckOut ? 'text-[#C65353] dark:text-[#F08080]' : 'text-[#718589] dark:text-[#91AAA7] italic'}`}>
              {hasCheckOut ? attendance.check_out.substring(0, 5) : 'Not Checked Out'}
            </span>
          </div>
        </div>
      </div>

      {!hasCheckIn ? (
        <button
          onClick={handleCheckIn}
          disabled={actionLoading}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#16866B] to-[#187F83] hover:opacity-90 disabled:opacity-50 text-xs font-bold text-white transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2"
        >
          <Clock className="w-4 h-4" />
          Mark Daily Check-In
        </button>
      ) : !hasCheckOut ? (
        <button
          onClick={handleCheckOut}
          disabled={actionLoading}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C65353] to-[#B77932] hover:opacity-90 disabled:opacity-50 text-xs font-bold text-white transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2"
        >
          <Clock className="w-4 h-4" />
          Mark Daily Check-Out
        </button>
      ) : (
        <div className="w-full py-2.5 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] text-xs font-bold text-[#718589] dark:text-[#91AAA7] text-center flex items-center justify-center gap-2">
          <Check className="w-4 h-4 text-[#16866B] dark:text-[#50C7A1]" />
          Attendance Completed Today
        </div>
      )}
    </div>
  );
}

/**
 * --------------------------------------------------
 * EMPLOYEE DASHBOARD
 * --------------------------------------------------
 */
function EmployeeDashboard({ 
  stats, 
  setShowScannerModal,
  aiSeats,
  aiRevenue,
  overallDemand
}: { 
  stats: DashboardStats; 
  setShowScannerModal: (open: boolean) => void;
  aiSeats: any[];
  aiRevenue: any[];
  overallDemand: string;
}) {
  const cards = [
    { title: 'Students Managed', value: stats.activeStudentsCount, icon: Users, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]' },
    { title: "Today's Attendance", value: stats.todayCheckInsCount || 0, icon: UserCheck, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#16866B] dark:text-[#50C7A1]' },
    { title: 'Fee Collections', value: `₹${stats.todayCollection.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#327CA6] dark:text-[#72BCE0]' },
    { title: 'Pending Renewals', value: stats.pendingRenewalsCount, icon: AlertTriangle, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#C65353] dark:text-[#F08080]' },
    { title: 'Available Seats', value: stats.availableSeats, icon: Armchair, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#187F83] dark:text-[#53D6D0]' },
    { title: 'Occupied Seats', value: stats.occupiedSeats, icon: Armchair, color: 'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#123D43] dark:text-[#53D6D0]' },
  ];

  // Real Student Growth Chart Data (Last 6 Months) from backend
  const growthData = stats.studentGrowthData || [
    { name: 'Jan', Students: Math.max(10, Math.round(stats.totalStudents * 0.65)) },
    { name: 'Feb', Students: Math.max(15, Math.round(stats.totalStudents * 0.72)) },
    { name: 'Mar', Students: Math.max(20, Math.round(stats.totalStudents * 0.80)) },
    { name: 'Apr', Students: Math.max(25, Math.round(stats.totalStudents * 0.88)) },
    { name: 'May', Students: Math.max(30, Math.round(stats.totalStudents * 0.95)) },
    { name: 'Jun', Students: stats.totalStudents }
  ];

  return (
    <div className="space-y-8">
      {/* Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className={`p-5 rounded-2xl border shadow-sm flex items-center justify-between transition-all duration-200 hover:scale-[1.01] ${card.color}`}>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider">{card.title}</p>
                <h3 className="text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight">{card.value}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057]">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Staff Actions & Self Attendance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mb-4">Desk Actions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-7 gap-4">
              <button
                onClick={() => setShowScannerModal(true)}
                className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group cursor-pointer"
              >
                <Clock className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Mark Attendance</h4>
              </button>

              <Link href="/admin/students" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <UserPlus className="w-5 h-5 text-[#16866B] dark:text-[#50C7A1] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Add Student</h4>
              </Link>

              <Link href="/admin/students" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <FileText className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Update Details</h4>
              </Link>

              <Link href="/admin/spaces" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <Armchair className="w-5 h-5 text-[#B77932] dark:text-[#E5B16A] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Assign Seat</h4>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <IndianRupee className="w-5 h-5 text-[#327CA6] dark:text-[#72BCE0] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Collect Fees</h4>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <Receipt className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">Generate Receipt</h4>
              </Link>

              <Link href="/admin/payroll" className="p-4 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] dark:hover:border-[#53D6D0] text-center transition-all group block">
                <Coins className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0] mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">My Payroll & Slip</h4>
              </Link>
            </div>
          </div>
        </div>
        <div>
          <SelfAttendanceCard />
        </div>
      </div>

      {/* Branch Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Revenue Chart */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm">
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mb-4">Branch Monthly Revenue Chart</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.financialData}>
                <defs>
                  <linearGradient id="colorRevEmp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#53D6D0" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#53D6D0" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E520" />
                <XAxis dataKey="name" stroke="#718589" fontSize={11} />
                <YAxis stroke="#718589" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14282E', border: '1px solid #315057', borderRadius: '16px', color: '#EDF7F5' }} />
                <Area type="monotone" dataKey="Revenue" stroke="#187F83" fillOpacity={1} fill="url(#colorRevEmp)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Student Growth Line Chart */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm">
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mb-4">Branch Student Growth Chart</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E520" />
                <XAxis dataKey="name" stroke="#718589" fontSize={11} />
                <YAxis stroke="#718589" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14282E', border: '1px solid #315057', borderRadius: '16px', color: '#EDF7F5' }} />
                <Line type="monotone" dataKey="Students" stroke="#187F83" strokeWidth={3} dot={{ fill: '#53D6D0', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Reports & Activity row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Occupancy Report Pie Chart */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between h-[320px]">
          <div>
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">Occupancy Report</h3>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">Total capacity allocation</p>
          </div>
          <div className="h-[150px] flex items-center justify-center relative my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.seatDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={60}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.seatDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-black text-[#172C30] dark:text-[#EDF7F5]">{stats.seatOccupancyPercent}%</span>
              <span className="text-[8px] text-[#718589] dark:text-[#91AAA7] uppercase tracking-widest font-bold">Occupied</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9px]">
            {stats.seatDistributionData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EDF4F2] dark:bg-[#203A41] border border-[#DCE8E5] dark:border-[#315057]">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="text-[#526A6D] dark:text-[#B4CAC7] truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Fee Collections */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col h-[320px]">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] mb-3 flex items-center gap-1.5 shrink-0">
            <IndianRupee className="w-4 h-4 text-[#16866B] dark:text-[#50C7A1]" />
            Recent Fee Collections
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar">
            {(stats.recentFeeCollections || []).map((fee) => (
              <div key={fee.id} className="p-3 rounded-xl bg-[#EDF4F2]/50 dark:bg-[#203A41]/50 border border-[#DCE8E5] dark:border-[#315057] flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-[#172C30] dark:text-[#EDF7F5]">{fee.studentName}</h4>
                  <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">{fee.planName} • {fee.paymentMode.toUpperCase()}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-[#16866B] dark:text-[#50C7A1]">₹{fee.amount}</span>
                  <p className="text-[9px] text-[#718589] dark:text-[#91AAA7] font-mono">
                    {new Date(fee.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentFeeCollections || stats.recentFeeCollections.length === 0) && (
              <p className="text-xs text-[#718589] dark:text-[#91AAA7] text-center py-12">No collections recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* Alerts and Activity Feed */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Immediate Expiry Alerts</h3>
          <div className="space-y-3">
            {stats.expiryWarnings.map((warning) => (
              <div key={warning.id} className="p-4 rounded-2xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex items-center justify-between shadow-sm hover:shadow-md transition-all duration-200">
                <div>
                  <h4 className="font-bold text-sm text-white">{warning.name}</h4>
                  <p className="text-xs text-slate-400">Seat: {warning.seat}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[9px] uppercase font-bold border border-amber-500/25">
                  {warning.expiry}
                </span>
              </div>
            ))}
            {stats.expiryWarnings.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-6">No subscription expiries ending soon.</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Recent Desk Activity</h3>
          <div className="space-y-3">
            {stats.recentLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-2xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex gap-3 shadow-sm hover:shadow-md transition-all duration-200">
                <div className="w-1.5 h-1.5 rounded bg-primary mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between">
                    <p className="text-xs font-bold text-white">{log.action}</p>
                    <span className="text-[10px] text-slate-500">{log.time}</span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{log.detail}</p>
                </div>
              </div>
            ))}
            {stats.recentLogs.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-6">No recent logs recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* AI Smart Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-4">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-primary" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">AI Occupancy predictions</h3>
          </div>
          <div className="space-y-3">
            {aiSeats.map((s) => (
              <div key={s.shiftName} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">{s.shiftName}</span>
                  <span className="text-emerald-400">{s.predictedOccupancyPercent}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${s.predictedOccupancyPercent}%` }} />
                </div>
              </div>
            ))}
            {aiSeats.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">No AI occupancy predictions generated.</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">AI Revenue Forecasts</h3>
          </div>
          <div className="space-y-2 text-xs">
            {aiRevenue.map((r) => (
              <div key={r.month} className="flex items-center justify-between p-2 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 shadow-sm hover:shadow-md transition-all duration-200">
                <span className="font-semibold text-slate-400">{r.month}</span>
                <span className="font-extrabold text-white">₹{r.projectedRevenue.toLocaleString()}</span>
              </div>
            ))}
            {aiRevenue.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">No AI revenue forecasts generated.</p>
            )}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">AI Operations Health</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Based on active registration profiles ({stats.activeStudentsCount} students) and {stats.seatOccupancyPercent}% desk capacity density:
            </p>
            <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/10 text-xs font-semibold text-primary">
              {overallDemand === 'critical_demand_surge' 
                ? 'CRITICAL DEMAND SURGE: High reservation rates expected for tomorrow morning.' 
                : 'STABLE CAPACITY: Optimal student retention forecasts. No immediate churn warning alerts triggered.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
