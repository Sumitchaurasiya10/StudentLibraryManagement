'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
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
  Check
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

interface DashboardStats {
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

  useEffect(() => {
    if (user) {
      fetchDashboardData(selectedBranch);
    }
  }, [user, selectedBranch]);

  const fetchDashboardData = async (branchFilterId: string) => {
    try {
      setLoading(true);
      setErrorMsg(null);

      // Fetch dashboard statistics
      const statsQuery = branchFilterId ? `?branchId=${branchFilterId}` : '';
      const statsRes = await apiClient.get(`/admin/dashboard-stats${statsQuery}`);
      if (statsRes.data.success) {
        setStats(statsRes.data.stats);
      } else {
        throw new Error(statsRes.data.message || 'Failed to fetch dashboard stats.');
      }
      
      // Fetch live AI predictions
      const branchRes = await apiClient.get('/admin/branches');
      const firstBranchId = branchRes.data.branches[0]?.id;
      const targetBranchId = user?.branchId ? user.branchId : (branchFilterId || firstBranchId);
      
      if (targetBranchId) {
        const seatsRes = await apiClient.get(`/ai/seat-prediction?branchId=${targetBranchId}`);
        if (seatsRes.data.success) {
          setAiSeats(seatsRes.data.forecast);
          setOverallDemand(seatsRes.data.overallDemandStatus);
          setPredictedBranchName(seatsRes.data.branchName || '');
        }
      }
      
      const revRes = await apiClient.get(`/ai/revenue-forecast${statsQuery}`);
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
    <div className="space-y-8">
      {/* Dashboard Top Header */}
      {isSuperAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-4 p-6 rounded-3xl bg-slate-900/20 border border-white/5 backdrop-blur-md">
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-semibold text-slate-400">Filter Branch:</span>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="px-4 py-2.5 rounded-2xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 transition-all cursor-pointer"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {isSuperAdmin && <SuperAdminDashboard stats={stats!} selectedBranch={selectedBranch} aiSeats={aiSeats} aiRevenue={aiRevenue} overallDemand={overallDemand} predictedBranchName={predictedBranchName} />}
      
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

/**
 * --------------------------------------------------
 * SUPER ADMIN DASHBOARD
 * --------------------------------------------------
 */
function SuperAdminDashboard({ 
  stats, 
  selectedBranch,
  aiSeats,
  aiRevenue,
  overallDemand,
  predictedBranchName
}: { 
  stats: DashboardStats; 
  selectedBranch: string;
  aiSeats: any[];
  aiRevenue: any[];
  overallDemand: string;
  predictedBranchName: string;
}) {
  const cards = [
    { title: 'Total Branches', value: stats.totalBranches, icon: Building, color: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30 text-blue-400' },
    { title: 'Total Students', value: stats.totalStudents, icon: Users, color: 'from-purple-500/20 to-indigo-500/20 border-purple-500/30 text-purple-400' },
    { title: 'Active Students', value: stats.activeStudentsCount, icon: UserCheck, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400' },
    { title: 'Expired Students', value: stats.expiredStudentsCount, icon: AlertTriangle, color: 'from-red-500/20 to-pink-500/20 border-red-500/30 text-red-400' },
    { title: 'Total Employees', value: stats.totalEmployees, icon: Briefcase, color: 'from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-400', link: '/admin/employees' },
    { title: "Today's Collection", value: `₹${stats.todayCollection.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-blue-500/20 to-cyan-500/20 border-blue-500/30 text-blue-400' },
    { title: 'Total Revenue', value: `₹${stats.totalRevenue.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400' },
    { title: 'Total Expenses', value: `₹${stats.totalExpenses.toLocaleString('en-IN')}`, icon: TrendingDown, color: 'from-red-500/20 to-pink-500/20 border-red-500/30 text-red-400' },
    { title: 'Total Payroll', value: `₹${stats.totalPayroll.toLocaleString('en-IN')}`, icon: Coins, color: 'from-teal-500/20 to-emerald-500/20 border-teal-500/30 text-teal-400', link: '/admin/payroll' },
    { title: 'Net Profit', value: `₹${stats.netProfit.toLocaleString('en-IN')}`, icon: TrendingUp, color: 'from-blue-500/20 to-indigo-500/20 border-blue-500/30 text-indigo-400' },
    { title: 'Available Seats', value: stats.availableSeats, icon: Armchair, color: 'from-cyan-500/20 to-teal-500/20 border-cyan-500/30 text-cyan-400' },
    { title: 'Occupied Seats', value: stats.occupiedSeats, icon: Armchair, color: 'from-purple-500/20 to-pink-500/20 border-purple-500/30 text-pink-400' },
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
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          const cardContent = (
            <>
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{card.title}</p>
                <h3 className="text-xl font-extrabold text-white tracking-tight">{card.value}</h3>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <Icon className="w-5 h-5" />
              </div>
            </>
          );

          const className = `p-5 rounded-3xl bg-gradient-to-br border shadow-xl flex items-center justify-between transition-all duration-300 hover:scale-[1.02] ${card.color}`;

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

      {/* Cross-Branch Comparison (Super Admin Scope Only) */}
      {!selectedBranch && stats.branchComparisonData && stats.branchComparisonData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Branch Table */}
          <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
            <h3 className="text-base font-bold text-white mb-4">Branch Registry & Performance</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-2">Branch Name</th>
                    <th className="py-3 px-2 text-center">Active Students</th>
                    <th className="py-3 px-2">Seat Occupancy</th>
                    <th className="py-3 px-2 text-right">Monthly Revenue</th>
                    <th className="py-3 px-2 text-right">Pending Dues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {stats.branchComparisonData.map((branch) => (
                    <tr key={branch.id} className="hover:bg-white/2 transition-colors">
                      <td className="py-3 px-2 font-bold text-white flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        {branch.name}
                      </td>
                      <td className="py-3 px-2 text-center font-medium">{branch.activeStudentsCount}</td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white w-8">{branch.occupancyPercent}%</span>
                          <div className="h-1.5 w-16 bg-slate-950 rounded-full overflow-hidden">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${branch.occupancyPercent}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right font-extrabold text-emerald-400">₹{branch.monthlyRevenue.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right font-extrabold text-red-400">₹{branch.pendingCollections.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Revenue by Branch (Pie) */}
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Revenue by Branch</h3>
              <p className="text-xs text-slate-400">Share of monthly collections</p>
            </div>
            <div className="h-[180px] flex items-center justify-center relative my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.branchComparisonData.filter(b => b.monthlyRevenue > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={4}
                    dataKey="monthlyRevenue"
                    nameKey="name"
                  >
                    {stats.branchComparisonData.filter(b => b.monthlyRevenue > 0).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute flex flex-col items-center">
                <span className="text-sm font-black text-white">Share</span>
                <span className="text-[9px] text-slate-400 uppercase tracking-widest font-semibold">By Branch</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              {stats.branchComparisonData.map((branch, index) => (
                <div key={branch.id} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/3 border border-white/5">
                  <span className={`w-2 h-2 rounded-full shrink-0`} style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                  <span className="text-slate-400 truncate max-w-[70px]">{branch.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Monthly Revenue Chart</h3>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.financialData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(262, 83%, 65%)" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="hsl(262, 83%, 65%)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                <Area type="monotone" dataKey="Revenue" stroke="hsl(262, 83%, 65%)" fillOpacity={1} fill="url(#colorRev)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Seat Occupancy Distribution Chart */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Occupancy Chart</h3>
            <p className="text-xs text-slate-400">Capacity breakdown</p>
          </div>
          <div className="h-[200px] flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.seatDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={75}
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
              <span className="text-2xl font-black text-white">{stats.seatOccupancyPercent}%</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Occupancy</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {stats.seatDistributionData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/3 border border-white/5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="text-slate-400">{item.name}:</span>
                <span className="font-semibold text-white ml-auto">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row of Student Growth & Expense Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Student Growth Line Chart */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Student Growth Chart</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                <Line type="monotone" dataKey="Students" stroke="#a855f7" strokeWidth={3} dot={{ fill: '#a855f7', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Analysis Bar Chart */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Expense Analysis</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.financialData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                <Bar dataKey="Expenses" fill="hsl(346, 84%, 60%)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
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
    { title: 'Total Students', value: stats.totalStudents, icon: Users, color: 'from-purple-500/20 to-indigo-500/20 border-purple-500/30 text-purple-400' },
    { title: 'Active Students', value: stats.activeStudentsCount, icon: UserCheck, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400' },
    { title: 'Expired Students', value: stats.expiredStudentsCount, icon: AlertTriangle, color: 'from-red-500/20 to-pink-500/20 border-red-500/30 text-red-400' },
    { title: 'Total Employees', value: stats.totalEmployees, icon: Briefcase, color: 'from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-400', link: '/admin/employees' },
    { title: 'Available Seats', value: stats.availableSeats, icon: Armchair, color: 'from-cyan-500/20 to-teal-500/20 border-cyan-500/30 text-cyan-400' },
    { title: 'Occupied Seats', value: stats.occupiedSeats, icon: Armchair, color: 'from-purple-500/20 to-pink-500/20 border-purple-500/30 text-pink-400' },
    { title: "Today's Collection", value: `₹${stats.todayCollection.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400' },
    { title: 'Monthly Revenue', value: `₹${stats.monthlyRevenueVal.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-blue-500/20 to-indigo-500/20 border-blue-500/30 text-indigo-400' },
    { title: 'Total Payroll', value: `₹${stats.totalPayroll.toLocaleString('en-IN')}`, icon: Coins, color: 'from-teal-500/20 to-emerald-500/20 border-teal-500/30 text-teal-400', link: '/admin/payroll' },
    { title: 'Pending Collections', value: `₹${stats.pendingCollectionsVal.toLocaleString('en-IN')}`, icon: AlertTriangle, color: 'from-amber-500/20 to-orange-500/20 border-amber-500/30 text-amber-400' },
  ];

  return (
    <div className="space-y-8">
      {/* Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          const cardContent = (
            <>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{card.title}</p>
                <h3 className="text-2xl font-extrabold text-white tracking-tight">{card.value}</h3>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <Icon className="w-6 h-6" />
              </div>
            </>
          );

          const className = `p-6 rounded-3xl bg-gradient-to-br border shadow-xl flex items-center justify-between transition-all duration-300 hover:scale-[1.02] ${card.color}`;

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
        <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white mb-4">Quick Branch Actions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <button
                onClick={() => setShowScannerModal(true)}
                className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-primary/50 hover:bg-white/10 text-left transition-all group cursor-pointer"
              >
                <Clock className="w-5 h-5 text-primary group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-white">Log Attendance</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Check-in / check-out students</p>
              </button>

              <Link href="/admin/spaces" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-amber-500/50 hover:bg-white/10 text-left transition-all group block">
                <Armchair className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-white">Assign Seats</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Configure room layout</p>
              </Link>

              <Link href="/admin/students" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-emerald-500/50 hover:bg-white/10 text-left transition-all group block">
                <Users className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-white">Add Students</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Register new students</p>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/50 hover:bg-white/10 text-left transition-all group block">
                <IndianRupee className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-white">Collect Fees</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Log billing transactions</p>
              </Link>

              <Link href="/admin/payroll" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-teal-500/50 hover:bg-white/10 text-left transition-all group block">
                <Coins className="w-5 h-5 text-teal-400 group-hover:scale-110 transition-transform mb-2" />
                <h4 className="text-sm font-bold text-white">Manage Payroll</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Disburse salaries & HRMS</p>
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
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between h-[320px]">
          <div>
            <h3 className="text-base font-bold text-white">Occupancy Report</h3>
            <p className="text-xs text-slate-400">Total capacity allocation</p>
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
              <span className="text-xl font-black text-white">{stats.seatOccupancyPercent}%</span>
              <span className="text-[8px] text-slate-400 uppercase tracking-widest font-bold">Occupied</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9px]">
            {stats.seatDistributionData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/3 border border-white/5">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="text-slate-400 truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Desk Activity */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col h-[320px]">
          <h3 className="text-base font-bold text-white mb-3 shrink-0">Recent Desk Activity</h3>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
            {stats.recentLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex gap-3 text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between">
                    <p className="text-xs font-bold text-white">{log.action}</p>
                    <span className="text-[10px] text-slate-500">{log.time}</span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{log.detail}</p>
                </div>
              </div>
            ))}
            {stats.recentLogs.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-12">No recent logs recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* Financial Overview Section */}
      <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-6">
        <div>
          <h3 className="text-base font-bold text-white">Financial Overview</h3>
          <p className="text-xs text-slate-400">Monthly branch revenue, operational payroll expense, and net profits</p>
        </div>

        {/* Financial Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/20 shadow flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Revenue</span>
              <h3 className="text-xl font-extrabold text-white">₹{(stats.monthlyRevenueVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-indigo-400">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-500/10 to-emerald-500/10 border border-teal-500/20 shadow flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payroll Expense</span>
              <h3 className="text-xl font-extrabold text-white">₹{(stats.monthlyPayrollVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-teal-400">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-gradient-to-br from-red-500/10 to-pink-500/10 border border-red-500/20 shadow flex items-center justify-between">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Other Expenses</span>
              <h3 className="text-xl font-extrabold text-white">₹{(stats.monthlyExpensesVal || 0).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-red-400">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <div className={`p-5 rounded-2xl bg-gradient-to-br border shadow flex items-center justify-between ${
            (stats.monthlyNetProfit || 0) >= 0 
              ? 'from-emerald-500/10 to-teal-500/10 border-emerald-500/20'
              : 'from-red-500/10 to-pink-500/10 border-red-500/20'
          }`}>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Net Profit</span>
              <h3 className={`text-xl font-extrabold tracking-tight ${
                (stats.monthlyNetProfit || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}>
                ₹{(stats.monthlyNetProfit || 0).toLocaleString('en-IN')}
              </h3>
            </div>
            <div className={`p-2.5 rounded-xl bg-white/5 border border-white/10 ${
              (stats.monthlyNetProfit || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}>
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Financial Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue vs Expenses vs Payroll Chart */}
          <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-950 border border-white/5">
            <h4 className="text-xs font-bold text-white mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-primary" />
              Monthly Comparison (Revenue vs Expenses vs Payroll)
            </h4>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.financialData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                  <Bar dataKey="Revenue" fill="hsl(262, 83%, 65%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="hsl(346, 84%, 60%)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Payroll" fill="hsl(172, 66%, 50%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Expense Breakdown Pie Chart */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-white/5 flex flex-col justify-between">
            <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-red-400" />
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
                <div key={item.category} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/3 border border-white/5">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: EXPENSE_PIE_COLORS[index % EXPENSE_PIE_COLORS.length] }} />
                  <span className="text-slate-400 truncate">{item.category}: ₹{item.amount.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Profit Trend Chart Row */}
        <div className="grid grid-cols-1 gap-6">
          <div className="p-5 rounded-2xl bg-slate-950 border border-white/5">
            <h4 className="text-xs font-bold text-white mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Monthly Profit Growth Trend
            </h4>
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.financialData}>
                  <defs>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Area type="monotone" dataKey="Profit" stroke="#10b981" fillOpacity={1} fill="url(#colorProfit)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Feeds & Expirations Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Fee Collections */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5 shrink-0">
            <IndianRupee className="w-4 h-4 text-emerald-400" />
            Recent Fee Collections
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
            {(stats.recentFeeCollections || []).map((fee) => (
              <div key={fee.id} className="p-3 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-white">{fee.studentName}</h4>
                  <p className="text-[10px] text-slate-500">{fee.planName} • {fee.paymentMode.toUpperCase()}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-emerald-400">₹{fee.amount}</span>
                  <p className="text-[9px] text-slate-500 font-mono">
                    {new Date(fee.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentFeeCollections || stats.recentFeeCollections.length === 0) && (
              <p className="text-xs text-slate-500 text-center py-12">No collections recorded.</p>
            )}
          </div>
        </div>

        {/* Recent Salary Payments */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5 shrink-0">
            <Coins className="w-4 h-4 text-teal-400" />
            Recent Salary Disbursements
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
            {(stats.recentSalaryPayments || []).map((sal) => (
              <div key={sal.id} className="p-3 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-white">{sal.employeeName}</h4>
                  <p className="text-[10px] text-slate-500">Month: {sal.monthYear} • {sal.paymentMode?.toUpperCase() || 'BANK'}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-primary">₹{sal.netSalary}</span>
                  <p className="text-[9px] text-slate-500 font-mono">
                    {sal.paymentDate ? new Date(sal.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentSalaryPayments || stats.recentSalaryPayments.length === 0) && (
              <p className="text-xs text-slate-500 text-center py-12">No payouts recorded.</p>
            )}
          </div>
        </div>

        {/* Upcoming Membership Expirations */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5 shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Upcoming Expirations (7 days)
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
            {stats.expiryWarnings.map((warning) => (
              <div key={warning.id} className="p-3 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-white">{warning.name}</h4>
                  <p className="text-[10px] text-slate-500">Seat: {warning.seat}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border uppercase shrink-0 ${
                  warning.status === 'critical'
                    ? 'bg-red-500/10 border-red-500/20 text-red-400'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                }`}>
                  {warning.expiry}
                </span>
              </div>
            ))}
            {stats.expiryWarnings.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-12">No upcoming expiries.</p>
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
      <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md h-full flex flex-col justify-between animate-pulse">
        <div className="h-6 w-1/2 bg-white/5 rounded" />
        <div className="h-12 w-full bg-white/5 rounded" />
        <div className="h-10 w-full bg-white/5 rounded" />
      </div>
    );
  }

  const hasCheckIn = !!attendance?.check_in;
  const hasCheckOut = !!attendance?.check_out;

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md h-full flex flex-col justify-between space-y-4">
      <div className="space-y-1">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          My Work Attendance
        </h3>
        <p className="text-[11px] text-slate-400">
          Mark your daily check-in and check-out to calculate salary payouts.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-950/20 border border-red-500/20 text-[11px] font-semibold text-red-400">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-[11px] font-semibold text-emerald-400">
          {successMsg}
        </div>
      )}

      <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 space-y-3">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400 font-semibold">Today's Date:</span>
          <span className="text-white font-mono font-bold">
            {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400 font-semibold">Assigned Shift:</span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
            assignedShift === 'night'
              ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
          }`}>
            {assignedShift === 'night' ? 'Night Shift' : 'Day Shift'}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400 font-semibold">Check-In:</span>
          <div className="flex items-center gap-1.5">
            {hasCheckIn && attendance.is_late_check_in && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Late</span>
            )}
            <span className={`font-mono font-bold ${hasCheckIn ? 'text-emerald-400' : 'text-slate-500 italic'}`}>
              {hasCheckIn ? attendance.check_in.substring(0, 5) : 'Not Checked In'}
            </span>
          </div>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400 font-semibold">Check-Out:</span>
          <div className="flex items-center gap-1.5">
            {hasCheckOut && attendance.is_early_check_out && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Early</span>
            )}
            {hasCheckOut && attendance.is_late_check_out && (
              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[9px] font-sans font-bold uppercase tracking-wider">Late</span>
            )}
            <span className={`font-mono font-bold ${hasCheckOut ? 'text-rose-400' : 'text-slate-500 italic'}`}>
              {hasCheckOut ? attendance.check_out.substring(0, 5) : 'Not Checked Out'}
            </span>
          </div>
        </div>
      </div>

      {!hasCheckIn ? (
        <button
          onClick={handleCheckIn}
          disabled={actionLoading}
          className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:opacity-90 disabled:opacity-50 text-xs font-bold text-white transition-all shadow-[0_4px_20px_rgba(16,185,129,0.2)] cursor-pointer flex items-center justify-center gap-2"
        >
          <Clock className="w-4 h-4" />
          Mark Daily Check-In
        </button>
      ) : !hasCheckOut ? (
        <button
          onClick={handleCheckOut}
          disabled={actionLoading}
          className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-500 hover:opacity-90 disabled:opacity-50 text-xs font-bold text-white transition-all shadow-[0_4px_20px_rgba(244,63,94,0.2)] cursor-pointer flex items-center justify-center gap-2"
        >
          <Clock className="w-4 h-4" />
          Mark Daily Check-Out
        </button>
      ) : (
        <div className="w-full py-2.5 rounded-2xl bg-slate-800/40 border border-white/5 text-xs font-bold text-slate-500 text-center flex items-center justify-center gap-2">
          <Check className="w-4 h-4 text-slate-500" />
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
    { title: 'Students Managed', value: stats.activeStudentsCount, icon: Users, color: 'from-purple-500/20 to-indigo-500/20 border-purple-500/30 text-purple-400' },
    { title: "Today's Attendance", value: stats.todayCheckInsCount || 0, icon: UserCheck, color: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30 text-emerald-400' },
    { title: 'Fee Collections', value: `₹${stats.todayCollection.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-blue-500/20 to-indigo-500/20 border-blue-500/30 text-blue-400' },
    { title: 'Pending Renewals', value: stats.pendingRenewalsCount, icon: AlertTriangle, color: 'from-red-500/20 to-pink-500/20 border-red-500/30 text-red-400' },
    { title: 'Available Seats', value: stats.availableSeats, icon: Armchair, color: 'from-cyan-500/20 to-teal-500/20 border-cyan-500/30 text-cyan-400' },
    { title: 'Occupied Seats', value: stats.occupiedSeats, icon: Armchair, color: 'from-purple-500/20 to-pink-500/20 border-purple-500/30 text-pink-400' },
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
            <div key={i} className={`p-6 rounded-3xl bg-gradient-to-br border shadow-xl flex items-center justify-between transition-all duration-300 hover:scale-[1.02] ${card.color}`}>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{card.title}</p>
                <h3 className="text-2xl font-extrabold text-white tracking-tight">{card.value}</h3>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Staff Actions & Self Attendance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white mb-4">Desk Actions</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-7 gap-4">
              <button
                onClick={() => setShowScannerModal(true)}
                className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-primary/50 hover:bg-white/10 text-center transition-all group cursor-pointer"
              >
                <Clock className="w-5 h-5 text-primary mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Mark Attendance</h4>
              </button>

              <Link href="/admin/students" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-emerald-500/50 hover:bg-white/10 text-center transition-all group block">
                <UserPlus className="w-5 h-5 text-emerald-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Add Student</h4>
              </Link>

              <Link href="/admin/students" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-indigo-500/50 hover:bg-white/10 text-center transition-all group block">
                <FileText className="w-5 h-5 text-indigo-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Update Details</h4>
              </Link>

              <Link href="/admin/spaces" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-amber-500/50 hover:bg-white/10 text-center transition-all group block">
                <Armchair className="w-5 h-5 text-amber-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Assign Seat</h4>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/50 hover:bg-white/10 text-center transition-all group block">
                <IndianRupee className="w-5 h-5 text-blue-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Collect Fees</h4>
              </Link>

              <Link href="/admin/billing" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-pink-500/50 hover:bg-white/10 text-center transition-all group block">
                <Receipt className="w-5 h-5 text-pink-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">Generate Receipt</h4>
              </Link>

              <Link href="/admin/payroll" className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-teal-500/50 hover:bg-white/10 text-center transition-all group block">
                <Coins className="w-5 h-5 text-teal-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-white">My Payroll & Slip</h4>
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
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Branch Monthly Revenue Chart</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.financialData}>
                <defs>
                  <linearGradient id="colorRevEmp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(262, 83%, 65%)" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="hsl(262, 83%, 65%)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                <Area type="monotone" dataKey="Revenue" stroke="hsl(262, 83%, 65%)" fillOpacity={1} fill="url(#colorRevEmp)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Student Growth Line Chart */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
          <h3 className="text-base font-bold text-white mb-4">Branch Student Growth Chart</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                <Line type="monotone" dataKey="Students" stroke="#a855f7" strokeWidth={3} dot={{ fill: '#a855f7', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Reports & Activity row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Occupancy Report Pie Chart */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between h-[320px]">
          <div>
            <h3 className="text-base font-bold text-white">Occupancy Report</h3>
            <p className="text-xs text-slate-400">Total capacity allocation</p>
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
              <span className="text-xl font-black text-white">{stats.seatOccupancyPercent}%</span>
              <span className="text-[8px] text-slate-400 uppercase tracking-widest font-bold">Occupied</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9px]">
            {stats.seatDistributionData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/3 border border-white/5">
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                <span className="text-slate-400 truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Fee Collections */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col h-[320px]">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5 shrink-0">
            <IndianRupee className="w-4 h-4 text-emerald-400" />
            Recent Fee Collections
          </h3>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar">
            {(stats.recentFeeCollections || []).map((fee) => (
              <div key={fee.id} className="p-3 rounded-xl bg-white/60 dark:bg-white/2 border border-slate-200 dark:border-white/5 flex items-center justify-between text-xs shadow-sm hover:shadow-md transition-all duration-200">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-white">{fee.studentName}</h4>
                  <p className="text-[10px] text-slate-500">{fee.planName} • {fee.paymentMode.toUpperCase()}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="font-bold text-emerald-400">₹{fee.amount}</span>
                  <p className="text-[9px] text-slate-500 font-mono">
                    {new Date(fee.paymentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </p>
                </div>
              </div>
            ))}
            {(!stats.recentFeeCollections || stats.recentFeeCollections.length === 0) && (
              <p className="text-xs text-slate-500 text-center py-12">No collections recorded.</p>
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
