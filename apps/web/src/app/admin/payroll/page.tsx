'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Coins,
  Briefcase,
  Users,
  Calendar,
  TrendingUp,
  Sparkles,
  Plus,
  Trash2,
  Edit,
  CheckCircle2,
  AlertCircle,
  Printer,
  Download,
  UserCheck,
  Clock,
  ArrowRight,
  ShieldCheck,
  IndianRupee,
  CalendarRange,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export default function PayrollPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'Super Admin';
  const isBranchAdmin = user?.role === 'Branch Admin';
  const isEmployee = user?.role === 'Employee';

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'dashboard' | 'profiles' | 'attendance' | 'advances' | 'process' | 'ledger'>('dashboard');

  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Data state lists
  const [employees, setEmployees] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [advances, setAdvances] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Modals state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    employeeId: '',
    baseSalary: '',
    allowances: '',
    deductions: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    panNumber: ''
  });

  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState({
    employeeId: '',
    attendanceDate: new Date().toISOString().split('T')[0],
    status: 'present' as 'present' | 'absent' | 'half_day' | 'leave_paid' | 'leave_unpaid',
    checkIn: '09:00',
    checkOut: '17:00',
    remarks: ''
  });

  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({
    employeeId: '',
    amount: '',
    repaymentMonthly: '',
    remarks: ''
  });

  const [showProcessModal, setShowProcessModal] = useState(false);
  const [processForm, setProcessForm] = useState({
    employeeId: '',
    monthYear: new Date().toISOString().slice(0, 7),
    bonus: '',
    remarks: ''
  });

  // Calculate Preview State
  const [calculationPreview, setCalculationPreview] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // Disburse payment modal state
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedPayslipId, setSelectedPayslipId] = useState<string | null>(null);
  const [payForm, setPayForm] = useState({
    paymentMode: 'upi' as 'upi' | 'bank_transfer' | 'cash' | 'cheque',
    remarks: ''
  });

  // Override tabs for standard Employees
  useEffect(() => {
    if (isEmployee) {
      setActiveTab('ledger');
    }
  }, [isEmployee]);

  useEffect(() => {
    setSearchQuery('');
    setFilterStatus('');
  }, [activeTab]);

  useEffect(() => {
    fetchTabSpecificData();
  }, [activeTab, selectedMonth]);

  // Pre-calculate live preview when processor inputs change
  useEffect(() => {
    if (processForm.employeeId && processForm.monthYear) {
      fetchCalculationPreview(processForm.employeeId, processForm.monthYear);
    } else {
      setCalculationPreview(null);
    }
  }, [processForm.employeeId, processForm.monthYear]);

  const fetchBaselineEmployees = async () => {
    try {
      const res = await apiClient.get('/admin/employees');
      // Filter out Super Admin, and filter out Branch Admin if current user is a Branch Admin
      const activeEmps = (res.data.employees || []).filter((e: any) => {
        if (e.role_name === 'Super Admin') return false;
        if (isBranchAdmin && e.role_name === 'Branch Admin') return false;
        return true;
      });
      setEmployees(activeEmps);
    } catch (err) {
      console.error('Failed to load employee list:', err);
    }
  };

  const fetchTabSpecificData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      // Load employees list on demand for selectors
      if (!isEmployee && employees.length === 0) {
        await fetchBaselineEmployees();
      }

      if (activeTab === 'dashboard') {
        const res = await apiClient.get('/admin/payroll/analytics');
        setAnalytics(res.data.analytics);
      } else if (activeTab === 'profiles') {
        const res = await apiClient.get('/admin/payroll/profiles');
        setProfiles(res.data.salaryProfiles);
      } else if (activeTab === 'attendance') {
        const res = await apiClient.get(`/admin/payroll/attendance?monthYear=${selectedMonth}`);
        setAttendance(res.data.attendanceRecords);
      } else if (activeTab === 'advances') {
        const res = await apiClient.get('/admin/payroll/advances');
        setAdvances(res.data.advances);
      } else if (activeTab === 'ledger') {
        const res = await apiClient.get('/admin/payroll/payslips');
        setPayslips(res.data.payslips);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync payroll parameters.');
    } finally {
      setLoading(false);
    }
  };

  const fetchCalculationPreview = async (empId: string, month: string) => {
    try {
      setCalcLoading(true);
      const res = await apiClient.get(`/admin/payroll/process/calculate?employeeId=${empId}&monthYear=${month}`);
      setCalculationPreview(res.data.calculation);
    } catch (err: any) {
      console.error('Failed to preview calculation:', err);
      setErrorMsg(err.response?.data?.message || 'Calculation preview failed.');
      setCalculationPreview(null);
    } finally {
      setCalcLoading(false);
    }
  };

  // Salary Setup Profiles Handlers
  const openSaveProfile = (empId = '', base = '', allow = '', ded = '', bank = '', acc = '', ifsc = '', pan = '') => {
    setProfileForm({
      employeeId: empId,
      baseSalary: base,
      allowances: allow,
      deductions: ded,
      bankName: bank,
      accountNumber: acc,
      ifscCode: ifsc,
      panNumber: pan
    });
    setShowProfileModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!profileForm.employeeId) {
      setErrorMsg('Please select an employee.');
      return;
    }
    try {
      await apiClient.post('/admin/payroll/profiles', profileForm);
      setSuccessMsg('Employee Salary profile configuration saved.');
      setShowProfileModal(false);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save salary settings.');
    }
  };

  // Attendance Handlers
  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!attendanceForm.employeeId) {
      setErrorMsg('Please select an employee.');
      return;
    }
    try {
      await apiClient.post('/admin/payroll/attendance', attendanceForm);
      setSuccessMsg('Employee attendance status logged.');
      setShowAttendanceModal(false);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to log attendance status.');
    }
  };

  // Advances Handlers
  const handleRequestAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!advanceForm.employeeId) {
      setErrorMsg('Please select an employee.');
      return;
    }
    try {
      await apiClient.post('/admin/payroll/advances', advanceForm);
      setSuccessMsg('Advance salary request logged and awaiting approval.');
      setShowAdvanceModal(false);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to log advance request.');
    }
  };

  const handleApproveAdvance = async (id: string, action: 'approved' | 'rejected') => {
    if (!window.confirm(`Are you sure you want to set status of this request to ${action}?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/admin/payroll/advances/${id}/approve`, { action });
      setSuccessMsg(`Advance salary request successfully ${action}.`);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve advance request.');
    }
  };

  // Processing Handlers
  const handleProcessPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!processForm.employeeId) {
      setErrorMsg('Please select an employee.');
      return;
    }
    try {
      await apiClient.post('/admin/payroll/process', {
        employeeId: processForm.employeeId,
        monthYear: processForm.monthYear,
        bonus: processForm.bonus ? Number(processForm.bonus) : 0,
        remarks: processForm.remarks
      });
      setSuccessMsg(`Salary slip calculated and processed for ${processForm.monthYear}. Awaiting approval.`);
      setShowProcessModal(false);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to process monthly payroll.');
    }
  };

  const handleApprovePayslip = async (id: string, action: 'approved' | 'cancelled') => {
    if (!window.confirm(`Are you sure you want to mark this payslip as ${action}?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/admin/payroll/process/${id}/approve`, { action });
      setSuccessMsg(`Payslip successfully ${action}.`);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to alter payslip status.');
    }
  };

  const openPayModal = (id: string) => {
    setSelectedPayslipId(id);
    setPayForm({ paymentMode: 'upi', remarks: '' });
    setShowPayModal(true);
  };

  const handlePayPayslip = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedPayslipId) return;
    try {
      await apiClient.post(`/admin/payroll/process/${selectedPayslipId}/pay`, payForm);
      setSuccessMsg('Salary payment recorded, payslip marked as Paid, and branch expense logged.');
      setShowPayModal(false);
      fetchTabSpecificData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to disburse salary payment.');
    }
  };

  // CSV Export Utility
  const handleExportCSV = () => {
    try {
      if (payslips.length === 0) {
        alert('No records available to export.');
        return;
      }
      
      const headers = ['Employee', 'Branch', 'Month', 'Base Salary', 'Allowances', 'Deductions', 'Bonus', 'Advance Ded.', 'Leave Ded.', 'Net Paid', 'Status', 'Payment Mode', 'Date Paid'];
      const rows = payslips.map(p => [
        p.employee_name,
        p.branch_name || 'Global',
        p.month_year,
        p.base_salary,
        p.allowances,
        p.deductions,
        p.bonus,
        p.advance_deduction,
        p.leave_deduction,
        p.net_salary,
        p.status.toUpperCase(),
        p.payment_mode || '—',
        p.payment_date ? p.payment_date.split('T')[0] : '—'
      ]);

      const csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `payroll_ledger_${selectedMonth || 'all'}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    }
  };

  // Custom Colors for Charts
  const CHART_COLORS = ['hsl(262, 83%, 65%)', 'hsl(142, 69%, 45%)', 'hsl(346, 84%, 60%)', 'hsl(47, 95%, 55%)'];

  return (
    <div className="space-y-8">
      {/* Top Banner Contextual header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-3xl bg-slate-900/20 border border-white/5 backdrop-blur-md">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Coins className="w-6 h-6 text-primary" />
            Payroll & Employee HRMS
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEmployee 
              ? 'View personal salary earnings histories, verify payouts, and export payslips'
              : 'Setup payroll catalogs, log attendance, review salary advances, and process monthly disbursements'}
          </p>
        </div>

        {!isEmployee && (
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => {
                setProcessForm({ employeeId: '', monthYear: new Date().toISOString().slice(0, 7), bonus: '', remarks: '' });
                setCalculationPreview(null);
                setShowProcessModal(true);
              }}
              className="px-4 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.25)] flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              <span>Calculate Month Salary</span>
            </button>
            <button
              onClick={() => {
                setAdvanceForm({ employeeId: '', amount: '', repaymentMonthly: '', remarks: '' });
                setShowAdvanceModal(true);
              }}
              className="px-4 py-2 bg-white dark:bg-slate-800 border border-purple-200 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-slate-700 text-purple-700 dark:text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Request Advance</span>
            </button>
          </div>
        )}
      </div>

      {/* Success / Error Alerts */}
      {(errorMsg || successMsg) && (
        <div className="space-y-2">
          {errorMsg && (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/20 text-red-200 text-sm flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/20 text-emerald-200 text-sm flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Tab Selectors */}
      <div className="flex border-b border-white/5 gap-6 overflow-x-auto pb-1">
        {!isEmployee && (
          <>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'dashboard' ? 'border-primary text-white font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              HRMS Dashboard
            </button>
            <button
              onClick={() => setActiveTab('profiles')}
              className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'profiles' ? 'border-primary text-white font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Salary Profile Setups
            </button>
            <button
              onClick={() => setActiveTab('attendance')}
              className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'attendance' ? 'border-primary text-white font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Employee Attendance
            </button>
            <button
              onClick={() => setActiveTab('advances')}
              className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'advances' ? 'border-primary text-white font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Salary Advances
            </button>
          </>
        )}
        <button
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 text-sm font-semibold transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'ledger' ? 'border-primary text-white font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {isEmployee ? 'My Payout History & Slips' : 'Payroll Ledger Logs'}
        </button>
      </div>

      {/* Main Tabs Renderings */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 text-xs animate-pulse">Synchronizing payroll parameters...</div>
      ) : activeTab === 'dashboard' && analytics ? (
        <div className="space-y-8">
          {/* Dashboard statistics cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex items-center justify-between">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Month Salary Budget</span>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">₹{analytics.currentMonthExpense.toLocaleString('en-IN')}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-primary">
                <CalendarRange className="w-5 h-5" />
              </div>
            </div>
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex items-center justify-between">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">All-Time Salary Paid</span>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">₹{analytics.totalPaid.toLocaleString('en-IN')}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-emerald-400">
                <IndianRupee className="w-5 h-5" />
              </div>
            </div>
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex items-center justify-between">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Awaiting Payouts</span>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">₹{analytics.pendingPaid.toLocaleString('en-IN')}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-amber-400">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex items-center justify-between">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Employees</span>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">{employees.length}</h3>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-purple-400">
                <Users className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monthly Trend Chart */}
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Monthly Payroll Trends</h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} />
                    <Line type="monotone" dataKey="amount" stroke="hsl(262, 83%, 65%)" strokeWidth={3} dot={{ fill: 'hsl(262, 83%, 65%)', strokeWidth: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Employee Cost Analysis */}
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Top Cumulative Employee Payroll</h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.employeeCost}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', color: '#fff' }} formatter={(v) => `₹${v}`} />
                    <Bar dataKey="amount" fill="hsl(142, 69%, 45%)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Super Admin Cross-Branch comparison */}
          {isSuperAdmin && analytics.branchComparison && analytics.branchComparison.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Branch table comparison list */}
              <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Branch-wise Cost Comparison</h3>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-slate-400 font-semibold uppercase tracking-wider">
                      <th className="py-2.5 pb-4">Branch</th>
                      <th className="py-2.5 pb-4 text-center">Employees Count</th>
                      <th className="py-2.5 pb-4 text-right">Total Salary Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    {analytics.branchComparison.map((b: any) => (
                      <tr key={b.branch} className="hover:bg-white/2 transition-colors">
                        <td className="py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                          {b.branch}
                        </td>
                        <td className="py-3 text-center">{b.employees}</td>
                        <td className="py-3 text-right font-extrabold text-emerald-400">₹{b.amount.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Branch share breakdown chart */}
              <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Salary Cost Share</h3>
                  <p className="text-[11px] text-slate-400">Branch percentage allocation</p>
                </div>
                <div className="h-[160px] flex items-center justify-center relative my-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.branchComparison.filter((b: any) => b.amount > 0)}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={65}
                        paddingAngle={5}
                        dataKey="amount"
                        nameKey="branch"
                      >
                        {analytics.branchComparison.filter((b: any) => b.amount > 0).map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `₹${Number(v).toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">Share %</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[9px]">
                  {analytics.branchComparison.map((b: any, index: number) => (
                    <div key={b.branch} className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/3 border border-white/5">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                      <span className="text-slate-400 truncate">{b.branch}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'profiles' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Staff Salary Configuration Profiles</h3>
              <p className="text-xs text-slate-400">Set base package rates, allowances, deductions, and banking channels for registry staff</p>
            </div>
            <button
              onClick={() => openSaveProfile()}
              className="px-4 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.25)] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Configure Salary Profile</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="flex gap-4 p-4 rounded-2xl bg-slate-900/20 border border-white/5 backdrop-blur-md max-w-md">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search staff by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
              />
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Assigned Branch</th>
                  <th className="pb-4">Base Salary</th>
                  <th className="pb-4">Allowances</th>
                  <th className="pb-4">Deductions</th>
                  <th className="pb-4">Net Base Salary</th>
                  <th className="pb-4">Bank Accounts Info</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm text-slate-300">
                {profiles
                  .filter(prof => 
                    prof.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (prof.employee_email && prof.employee_email.toLowerCase().includes(searchQuery.toLowerCase()))
                  )
                  .map((prof) => {
                    const hasSetup = prof.base_salary !== null;
                    const net = hasSetup 
                      ? Number(prof.base_salary) + Number(prof.allowances) - Number(prof.deductions)
                      : 0;

                    return (
                      <tr key={prof.employee_id} className="hover:bg-white/2 transition-colors">
                        <td className="py-4">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block">{prof.employee_name}</span>
                            <span className="text-[11px] text-slate-500 font-mono">{prof.employee_email} ({prof.role_name})</span>
                          </div>
                        </td>
                        <td className="py-4 text-slate-300 font-semibold">{prof.branch_name || 'Global'}</td>
                        <td className="py-4 font-mono text-xs font-semibold">
                          {hasSetup ? `₹${Number(prof.base_salary).toLocaleString('en-IN')}` : <span className="text-slate-500 italic">Not Seeded</span>}
                        </td>
                        <td className="py-4 font-mono text-xs text-emerald-400">
                          {hasSetup ? `₹${Number(prof.allowances).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-4 font-mono text-xs text-red-400">
                          {hasSetup ? `₹${Number(prof.deductions).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-4 font-mono text-xs font-bold text-primary">
                          {hasSetup ? `₹${net.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-4 text-xs">
                          {hasSetup && prof.bank_name ? (
                            <div>
                              <span className="font-bold block text-slate-900 dark:text-white">{prof.bank_name}</span>
                              <span className="text-[10px] text-slate-400 block font-mono">A/C: {prof.account_number}</span>
                              <span className="text-[10px] text-slate-500 block font-mono">IFSC: {prof.ifsc_code} | PAN: {prof.pan_number || '—'}</span>
                            </div>
                          ) : (
                            <span className="text-slate-500 italic">No bank settings mapped</span>
                          )}
                        </td>
                        <td className="py-4 text-right">
                          <button
                            onClick={() => openSaveProfile(
                              prof.employee_id,
                              prof.base_salary || '',
                              prof.allowances || '',
                              prof.deductions || '',
                              prof.bank_name || '',
                              prof.account_number || '',
                              prof.ifsc_code || '',
                              prof.pan_number || ''
                            )}
                            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:border-primary transition-all cursor-pointer"
                            title="Configure Settings"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                {profiles.filter(prof => 
                  prof.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (prof.employee_email && prof.employee_email.toLowerCase().includes(searchQuery.toLowerCase()))
                ).length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      No salary configuration profiles match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'attendance' ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Staff Daily Attendance Sheets</h3>
              <p className="text-xs text-slate-400">Track and manage attendance records. Absent days calculate leaf adjustments during payroll runs</p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none cursor-pointer"
              />
              <button
                onClick={() => {
                  setAttendanceForm({
                    employeeId: '',
                    attendanceDate: new Date().toISOString().split('T')[0],
                    status: 'present',
                    checkIn: '09:00',
                    checkOut: '17:00',
                    remarks: ''
                  });
                  setShowAttendanceModal(true);
                }}
                className="px-4 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.25)] flex items-center gap-1.5 cursor-pointer"
              >
                <Clock className="w-4.5 h-4.5" />
                <span>Mark Attendance</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-900/20 border border-white/5 backdrop-blur-md max-w-xl">
            <div className="sm:col-span-2">
              <input
                type="text"
                placeholder="Search staff by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
              />
            </div>
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="half_day">Half Day</option>
                <option value="leave_paid">Paid Leave</option>
                <option value="leave_unpaid">Unpaid Leave</option>
              </select>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Branch</th>
                  <th className="pb-4">Attendance Date</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4 font-mono">Timing (In - Out)</th>
                  <th className="pb-4">Remarks Notes</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm text-slate-300">
                {attendance
                  .filter(att => {
                    const matchesSearch = att.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      (att.employee_email && att.employee_email.toLowerCase().includes(searchQuery.toLowerCase()));
                    const matchesStatus = filterStatus ? att.status === filterStatus : true;
                    return matchesSearch && matchesStatus;
                  })
                  .map((att) => (
                    <tr key={att.id} className="hover:bg-white/2 transition-colors">
                      <td className="py-4">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block">{att.employee_name}</span>
                          <span className="text-[11px] text-slate-500 font-mono">{att.employee_email}</span>
                        </div>
                      </td>
                      <td className="py-4 text-slate-300 font-semibold">{att.branch_name || 'Global'}</td>
                      <td className="py-4">
                        {new Date(att.attendance_date).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </td>
                      <td className="py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                          att.status === 'present'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : att.status === 'leave_paid'
                            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            : att.status === 'half_day'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {att.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-4 font-mono text-xs text-slate-400">
                        <div>
                          <span>
                            {att.check_in ? att.check_in.slice(0, 5) : '—'} - {att.check_out ? att.check_out.slice(0, 5) : '—'}
                          </span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {att.is_late_check_in && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[9px] font-sans font-semibold">
                                Late In
                              </span>
                            )}
                            {att.is_early_check_out && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[9px] font-sans font-semibold">
                                Early Out
                              </span>
                            )}
                            {att.is_late_check_out && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[9px] font-sans font-semibold">
                                Late Out
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-xs text-slate-400 max-w-xs truncate" title={att.remarks}>
                        {att.remarks || '—'}
                      </td>
                      <td className="py-4 text-right">
                        <button
                          onClick={() => {
                            setAttendanceForm({
                              employeeId: att.employee_id,
                              attendanceDate: att.attendance_date.split('T')[0],
                              status: att.status,
                              checkIn: att.check_in ? att.check_in.slice(0, 5) : '09:00',
                              checkOut: att.check_out ? att.check_out.slice(0, 5) : '17:00',
                              remarks: att.remarks || ''
                            });
                            setShowAttendanceModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
                          title="Update Record"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                {attendance.filter(att => {
                  const matchesSearch = att.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (att.employee_email && att.employee_email.toLowerCase().includes(searchQuery.toLowerCase()));
                  const matchesStatus = filterStatus ? att.status === filterStatus : true;
                  return matchesSearch && matchesStatus;
                }).length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No attendance records match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'advances' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Salary Advances & Loan Records</h3>
              <p className="text-xs text-slate-400">Review advance salary request configurations, track remaining scopes, and verify approval transitions</p>
            </div>
            <button
              onClick={() => {
                setAdvanceForm({ employeeId: '', amount: '', repaymentMonthly: '', remarks: '' });
                setShowAdvanceModal(true);
              }}
              className="px-4 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.25)] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Record Advance request</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-900/20 border border-white/5 backdrop-blur-md max-w-xl">
            <div className="sm:col-span-2">
              <input
                type="text"
                placeholder="Search staff by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
              />
            </div>
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="fully_paid">Fully Paid</option>
              </select>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Branch</th>
                  <th className="pb-4">Requested Date</th>
                  <th className="pb-4">Total Amount</th>
                  <th className="pb-4">Monthly Repay</th>
                  <th className="pb-4">Remaining Balance</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm text-slate-300">
                {advances
                  .filter(adv => {
                    const matchesSearch = adv.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      (adv.employee_email && adv.employee_email.toLowerCase().includes(searchQuery.toLowerCase()));
                    const matchesStatus = filterStatus ? adv.status === filterStatus : true;
                    return matchesSearch && matchesStatus;
                  })
                  .map((adv) => (
                    <tr key={adv.id} className="hover:bg-white/2 transition-colors">
                      <td className="py-4">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block">{adv.employee_name}</span>
                          <span className="text-[11px] text-slate-500 font-mono">{adv.employee_email}</span>
                        </div>
                      </td>
                      <td className="py-4 text-slate-300 font-semibold">{adv.branch_name || 'Global'}</td>
                      <td className="py-4">
                        {new Date(adv.request_date).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </td>
                      <td className="py-4 font-mono text-xs font-bold text-slate-900 dark:text-white">₹{Number(adv.amount).toLocaleString('en-IN')}</td>
                      <td className="py-4 font-mono text-xs text-slate-400">₹{Number(adv.repayment_monthly).toLocaleString('en-IN')}</td>
                      <td className="py-4 font-mono text-xs font-bold text-primary">₹{Number(adv.remaining_balance).toLocaleString('en-IN')}</td>
                      <td className="py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                          adv.status === 'fully_paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : adv.status === 'approved'
                            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            : adv.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {adv.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        {adv.status === 'pending' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleApproveAdvance(adv.id, 'approved')}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer transition-all"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleApproveAdvance(adv.id, 'rejected')}
                              className="px-2 py-1 rounded bg-red-950/40 border border-red-500/25 hover:bg-red-900/40 text-red-300 text-[10px] font-bold cursor-pointer transition-all"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500 italic">Approved by {adv.approved_by_name || 'System'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                {advances.filter(adv => {
                  const matchesSearch = adv.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (adv.employee_email && adv.employee_email.toLowerCase().includes(searchQuery.toLowerCase()));
                  const matchesStatus = filterStatus ? adv.status === filterStatus : true;
                  return matchesSearch && matchesStatus;
                }).length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      No advance salary requests match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        // Ledger List tab (Default for Employees, selectable for Admins)
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Payroll ledger & salary logs</h3>
              <p className="text-xs text-slate-400">
                {isEmployee 
                  ? 'Your processed monthly payout history statements and downloaded payslip invoices'
                  : 'Ledger logbook containing complete monthly calculation archives, payouts, and remarks'}
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              {!isEmployee && (
                <>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none cursor-pointer"
                  />
                  <button
                    onClick={handleExportCSV}
                    className="px-4 py-2 bg-white dark:bg-slate-800 border border-purple-200 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-slate-700 text-purple-700 dark:text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Download className="w-4 h-4 text-primary" />
                    <span>Export CSV</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-900/20 border border-white/5 backdrop-blur-md max-w-xl">
            <div className="sm:col-span-2">
              {!isEmployee ? (
                <input
                  type="text"
                  placeholder="Search staff by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
                />
              ) : (
                <input
                  type="text"
                  placeholder="Search by month (e.g. 2026-06) or remarks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 placeholder:text-slate-600"
                />
              )}
            </div>
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-primary/50 cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Employee</th>
                  {!isEmployee && <th className="pb-4">Branch Scope</th>}
                  <th className="pb-4">Month</th>
                  <th className="pb-4">Base Salary</th>
                  <th className="pb-4">Allowances</th>
                  <th className="pb-4">Deductions</th>
                  <th className="pb-4">Adjustment (Leaves/Advances)</th>
                  <th className="pb-4">Net Payout</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm text-slate-300">
                {payslips
                  .filter(p => isEmployee || (p.month_year === selectedMonth))
                  .filter(p => {
                    const matchesSearch = isEmployee
                      ? (p.month_year.includes(searchQuery) || (p.remarks && p.remarks.toLowerCase().includes(searchQuery.toLowerCase())))
                      : (p.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) || (p.employee_email && p.employee_email.toLowerCase().includes(searchQuery.toLowerCase())));
                    const matchesStatus = filterStatus ? p.status === filterStatus : true;
                    return matchesSearch && matchesStatus;
                  })
                  .map((p) => {
                    const adjustment = Number(p.leave_deduction) + Number(p.advance_deduction);
                    return (
                      <tr key={p.id} className="hover:bg-white/2 transition-colors">
                        <td className="py-4">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block">{p.employee_name}</span>
                            <span className="text-[11px] text-slate-500 font-mono">{p.employee_email}</span>
                          </div>
                        </td>
                        {!isEmployee && <td className="py-4 text-slate-300 font-semibold">{p.branch_name || 'Global'}</td>}
                        <td className="py-4 text-slate-300 font-bold">{p.month_year}</td>
                        <td className="py-4 font-mono text-xs">₹{Number(p.base_salary).toLocaleString('en-IN')}</td>
                        <td className="py-4 font-mono text-xs text-emerald-400">+₹{Number(p.allowances).toLocaleString('en-IN')}</td>
                        <td className="py-4 font-mono text-xs text-red-400">-₹{Number(p.deductions).toLocaleString('en-IN')}</td>
                        <td className="py-4">
                          {adjustment > 0 ? (
                            <div>
                              <span className="font-mono text-xs text-red-400 block">-₹{adjustment.toLocaleString('en-IN')}</span>
                              <span className="text-[9px] text-slate-500 block">
                                (Leave: ₹{Number(p.leave_deduction).toLocaleString()} | Adv: ₹{Number(p.advance_deduction).toLocaleString()})
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-500 font-mono">—</span>
                          )}
                        </td>
                        <td className="py-4 font-mono text-xs font-bold text-slate-900 dark:text-white">
                          <div>
                            <span className="text-emerald-400 font-bold text-sm">₹{Number(p.net_salary).toLocaleString('en-IN')}</span>
                            {Number(p.bonus) > 0 && (
                              <span className="text-[9px] text-slate-500 block">(Inc. ₹{Number(p.bonus).toLocaleString()} Bonus)</span>
                            )}
                          </div>
                        </td>
                        <td className="py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                            p.status === 'paid'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : p.status === 'approved'
                              ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                              : p.status === 'pending'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Workflow triggers */}
                            {!isEmployee && p.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => handleApprovePayslip(p.id, 'approved')}
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded cursor-pointer transition-all"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleApprovePayslip(p.id, 'cancelled')}
                                  className="px-2 py-1 bg-red-950/40 border border-red-500/25 hover:bg-red-900/40 text-red-300 text-[10px] font-bold rounded cursor-pointer transition-all"
                                >
                                  Cancel
                                </button>
                              </>
                            )}

                            {!isEmployee && p.status === 'approved' && (
                              <button
                                onClick={() => openPayModal(p.id)}
                                className="px-2.5 py-1 bg-gradient-to-r from-primary to-accent-pink hover:opacity-95 text-white text-[10px] font-bold rounded cursor-pointer transition-all"
                              >
                                Disburse Pay
                              </button>
                            )}

                            {/* View payslip action */}
                            <a
                              href={`/admin/payroll/payslip/${p.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:border-primary transition-all flex items-center justify-center"
                              title="Print Payslip Invoice"
                            >
                              <Printer className="w-4 h-4" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                {payslips
                  .filter(p => isEmployee || (p.month_year === selectedMonth))
                  .filter(p => {
                    const matchesSearch = isEmployee
                      ? (p.month_year.includes(searchQuery) || (p.remarks && p.remarks.toLowerCase().includes(searchQuery.toLowerCase())))
                      : (p.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) || (p.employee_email && p.employee_email.toLowerCase().includes(searchQuery.toLowerCase())));
                    const matchesStatus = filterStatus ? p.status === filterStatus : true;
                    return matchesSearch && matchesStatus;
                  }).length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      No processed payroll records match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: Configure Salary Setup Profile */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowProfileModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-primary" /> Setup Salary Profile
              </h3>
              <p className="text-xs text-slate-400 mt-1">Setup employee base earnings packages, allowances, and bank accounts</p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs text-slate-300">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Employee</label>
                <SearchableSelect
                  value={profileForm.employeeId}
                  onChange={(val) => setProfileForm(prev => ({ ...prev, employeeId: val }))}
                  options={employees.map(e => ({ value: e.id, label: `${e.name} (${e.role_name} - ${e.branch_name || 'Global'})` }))}
                  placeholder="Select employee..."
                  disabled={!!profileForm.baseSalary} // Disable changing employee during edits
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Base Salary (₹)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={profileForm.baseSalary}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, baseSalary: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="e.g. 20000"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Allowances (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={profileForm.allowances}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, allowances: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="HRA, Travel"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Deductions (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={profileForm.deductions}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, deductions: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="PF, Tax"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/3 border border-white/5 space-y-3">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Banking Channels Setup</span>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Bank Name</label>
                    <input
                      type="text"
                      value={profileForm.bankName}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, bankName: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-2 py-1.5 text-white focus:outline-none"
                      placeholder="e.g. HDFC Bank"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Account Number</label>
                    <input
                      type="text"
                      value={profileForm.accountNumber}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, accountNumber: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-2 py-1.5 text-white focus:outline-none"
                      placeholder="9999912345"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">IFSC Code</label>
                    <input
                      type="text"
                      value={profileForm.ifscCode}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, ifscCode: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-2 py-1.5 text-white focus:outline-none"
                      placeholder="HDFC0001234"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">PAN Number</label>
                    <input
                      type="text"
                      value={profileForm.panNumber}
                      onChange={(e) => setProfileForm(prev => ({ ...prev, panNumber: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-2 py-1.5 text-white focus:outline-none"
                      placeholder="ABCDE1234F"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Save settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Log Attendance Status */}
      {showAttendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowAttendanceModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" /> Log Daily Attendance
              </h3>
              <p className="text-xs text-slate-400 mt-1">Log present or absent status for database staff members</p>
            </div>

            <form onSubmit={handleSaveAttendance} className="space-y-4 text-xs text-slate-300">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Employee</label>
                <SearchableSelect
                  value={attendanceForm.employeeId}
                  onChange={(val) => setAttendanceForm(prev => ({ ...prev, employeeId: val }))}
                  options={employees.map(e => ({ value: e.id, label: `${e.name} (${e.role_name})` }))}
                  placeholder="Select employee..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date</label>
                  <input
                    type="date"
                    required
                    value={attendanceForm.attendanceDate}
                    onChange={(e) => setAttendanceForm(prev => ({ ...prev, attendanceDate: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</label>
                  <select
                    value={attendanceForm.status}
                    onChange={(e) => setAttendanceForm(prev => ({ ...prev, status: e.target.value as any }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  >
                    <option value="present">Present (Full Day)</option>
                    <option value="half_day">Half Day (0.5 working)</option>
                    <option value="leave_paid">Paid Leave</option>
                    <option value="leave_unpaid">Unpaid Leave</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
              </div>

              {attendanceForm.status !== 'absent' && attendanceForm.status !== 'leave_unpaid' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Check In Time</label>
                    <input
                      type="time"
                      value={attendanceForm.checkIn || ''}
                      onChange={(e) => setAttendanceForm(prev => ({ ...prev, checkIn: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Check Out Time</label>
                    <input
                      type="time"
                      value={attendanceForm.checkOut || ''}
                      onChange={(e) => setAttendanceForm(prev => ({ ...prev, checkOut: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Remarks / Notes</label>
                <textarea
                  value={attendanceForm.remarks}
                  onChange={(e) => setAttendanceForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none min-h-[50px]"
                  placeholder="e.g. Late by 15 mins"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowAttendanceModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Log attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Record Salary Advance Request */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowAdvanceModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" /> Request Salary Advance
              </h3>
              <p className="text-xs text-slate-400 mt-1">Submit cash advance requests. repayment rates recover automatically during payroll runs</p>
            </div>

            <form onSubmit={handleRequestAdvance} className="space-y-4 text-xs text-slate-300">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Employee</label>
                <SearchableSelect
                  value={advanceForm.employeeId}
                  onChange={(val) => setAdvanceForm(prev => ({ ...prev, employeeId: val }))}
                  options={employees.map(e => ({ value: e.id, label: `${e.name} (${e.role_name})` }))}
                  placeholder="Select employee..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Advance Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={advanceForm.amount}
                    onChange={(e) => setAdvanceForm(prev => ({ ...prev, amount: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="e.g. 15000"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Repayment (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={advanceForm.repaymentMonthly}
                    onChange={(e) => setAdvanceForm(prev => ({ ...prev, repaymentMonthly: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="e.g. 3000"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Request Remarks</label>
                <textarea
                  value={advanceForm.remarks}
                  onChange={(e) => setAdvanceForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none min-h-[50px]"
                  placeholder="e.g. Medical emergency advance support request"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Calculate & Process Monthly Salary Sheet */}
      {showProcessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowProcessModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" /> Calculate Monthly Payroll
              </h3>
              <p className="text-xs text-slate-400 mt-1">Compute attendance-based deductions, recover advances, and generate draft payslip sheets</p>
            </div>

            <form onSubmit={handleProcessPayroll} className="space-y-4 text-xs text-slate-300">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Month</label>
                  <input
                    type="month"
                    required
                    value={processForm.monthYear}
                    onChange={(e) => setProcessForm(prev => ({ ...prev, monthYear: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Performance Bonus (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={processForm.bonus}
                    onChange={(e) => setProcessForm(prev => ({ ...prev, bonus: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    placeholder="Optional bonus"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Employee</label>
                <SearchableSelect
                  value={processForm.employeeId}
                  onChange={(val) => setProcessForm(prev => ({ ...prev, employeeId: val }))}
                  options={employees.map(e => ({ value: e.id, label: `${e.name} (${e.role_name})` }))}
                  placeholder="Select employee..."
                />
              </div>

              {/* LIVE CALCULATION PREVIEW CARD */}
              {calcLoading ? (
                <div className="py-6 text-center text-slate-500 animate-pulse">Running calculation simulations...</div>
              ) : calculationPreview ? (
                <div className="p-4 rounded-2xl bg-slate-950 border border-white/5 space-y-3">
                  <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Calculation Ledger Summary</span>
                  
                  <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-400 border-b border-white/5 pb-2">
                    <div>Expected Calendar Days: <span className="text-white font-bold">{calculationPreview.totalDays} days</span></div>
                    <div>Unpaid Leaves: <span className="text-red-400 font-bold">{calculationPreview.unpaidLeaves} days</span></div>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span>Base Salary Package:</span>
                      <span className="font-mono text-white">₹{calculationPreview.baseSalary.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-emerald-400">
                      <span>(+) Allowances:</span>
                      <span className="font-mono">+₹{calculationPreview.allowances.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-red-400">
                      <span>(-) Standard Deductions:</span>
                      <span className="font-mono">-₹{calculationPreview.deductions.toLocaleString()}</span>
                    </div>
                    {calculationPreview.leaveDeduction > 0 && (
                      <div className="flex justify-between text-red-400">
                        <span>(-) Leave Deductions:</span>
                        <span className="font-mono">-₹{calculationPreview.leaveDeduction.toLocaleString()}</span>
                      </div>
                    )}
                    {calculationPreview.advanceDeduction > 0 && (
                      <div className="flex justify-between text-red-400">
                        <span>(-) Advance Repayment recovered (Rem: ₹{calculationPreview.advanceRemaining}):</span>
                        <span className="font-mono">-₹{calculationPreview.advanceDeduction.toLocaleString()}</span>
                      </div>
                    )}
                    {processForm.bonus && (
                      <div className="flex justify-between text-emerald-400">
                        <span>(+) Performance Bonus Added:</span>
                        <span className="font-mono">+₹{Number(processForm.bonus).toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs font-bold text-slate-900 dark:text-white border-t border-white/5 pt-2 mt-1">
                      <span>Estimated Net Salary Payout:</span>
                      <span className="text-primary font-mono">
                        ₹{(calculationPreview.netSalary + Number(processForm.bonus || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-white/2 border border-white/5 text-center text-slate-500 italic text-xs">
                  Select employee to run live payroll calculation summary.
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payroll Remarks</label>
                <textarea
                  value={processForm.remarks}
                  onChange={(e) => setProcessForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none min-h-[50px]"
                  placeholder="e.g. June salary sheet generation"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowProcessModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!calculationPreview}
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  Generate Payslip
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Disburse Payout Cash Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowPayModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-sm bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6 animate-scaleIn">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-primary" /> Record Salary Disbursement
              </h3>
              <p className="text-xs text-slate-400 mt-1">Disburse payout amount. Logs payments and auto-records branch expenses.</p>
            </div>

            <form onSubmit={handlePayPayslip} className="space-y-4 text-xs text-slate-300">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payment Mode Channel</label>
                <select
                  value={payForm.paymentMode}
                  onChange={(e) => setPayForm(prev => ({ ...prev, paymentMode: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-white focus:outline-none cursor-pointer"
                >
                  <option value="upi">UPI / Instant Pay</option>
                  <option value="bank_transfer">Direct Bank Transfer</option>
                  <option value="cash">Hard Cash Payout</option>
                  <option value="cheque">Cheque Payout</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Disbursal Remarks Notes</label>
                <textarea
                  value={payForm.remarks}
                  onChange={(e) => setPayForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none min-h-[50px]"
                  placeholder="e.g. Disbursed via UPI transaction ref U12345"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
