'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../providers';
import { apiClient } from '../../../../lib/api-client';
import {
  Users,
  ArrowLeft,
  Mail,
  Phone,
  Shield,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Coins,
  CreditCard,
  Clock,
  Briefcase,
  FileText,
  DollarSign,
  TrendingUp,
  UserCheck,
  UserX,
  Building,
  Landmark,
  Wallet,
  Activity,
  History
} from 'lucide-react';

export default function EmployeeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const employeeId = params?.id as string;
  const branchIdParam = searchParams.get('branchId');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [employeeData, setEmployeeData] = useState<{
    employee: any;
    salaryProfile: any;
    payslips: any[];
    directSalaryPayments: any[];
    attendance: any[];
    attendanceStats: any;
    advances: any[];
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'salary' | 'attendance'>('overview');

  const fetchEmployeeDetails = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get(`/admin/employees/${employeeId}`);
      if (res.data.success) {
        setEmployeeData({
          employee: res.data.employee,
          salaryProfile: res.data.salaryProfile,
          payslips: res.data.payslips || [],
          directSalaryPayments: res.data.directSalaryPayments || [],
          attendance: res.data.attendance || [],
          attendanceStats: res.data.attendanceStats || {
            total_records: 0,
            present_days: 0,
            absent_days: 0,
            half_days: 0,
            leave_days: 0,
            total_hours_worked: 0,
          },
          advances: res.data.advances || [],
        });
      } else {
        setErrorMsg(res.data.message || 'Failed to retrieve staff record.');
      }
    } catch (err: any) {
      console.error('Error fetching employee:', err);
      setErrorMsg(err.response?.data?.message || 'Could not load staff details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (employeeId) {
      fetchEmployeeDetails();
    }
  }, [employeeId]);

  const toggleStatus = async () => {
    if (!employeeData?.employee) return;
    const currentStatus = employeeData.employee.is_active;
    const action = currentStatus ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} ${employeeData.employee.name}'s account?`)) return;

    try {
      const res = await apiClient.patch(`/admin/employees/${employeeId}/status`, {
        isActive: !currentStatus,
      });
      if (res.data.success) {
        setSuccessMsg(`Employee account has been ${action}d successfully.`);
        setEmployeeData((prev) =>
          prev
            ? {
                ...prev,
                employee: { ...prev.employee, is_active: !currentStatus },
              }
            : null
        );
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || `Failed to ${action} account.`);
    }
  };

  const formatCurrency = (val: number | string | undefined | null) => {
    const num = parseFloat(String(val || 0));
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(isNaN(num) ? 0 : num);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading staff member details...</p>
      </div>
    );
  }

  if (errorMsg && !employeeData) {
    return (
      <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Staff Profile Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{errorMsg}</p>
        <Link
          href="/admin/employees"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl hover:opacity-95 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Staff Directory</span>
        </Link>
      </div>
    );
  }

  const { employee, salaryProfile, payslips, directSalaryPayments, attendance, attendanceStats, advances } =
    employeeData!;

  const baseSalary = parseFloat(salaryProfile?.base_salary || employee?.salary || 0);
  const totalDirectPaid = directSalaryPayments.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  const presentDays = parseInt(attendanceStats?.present_days || 0, 10);
  const totalRecords = parseInt(attendanceStats?.total_records || 0, 10);
  const attendanceRate = totalRecords > 0 ? Math.round((presentDays / totalRecords) * 100) : 100;
  const hoursWorked = parseFloat(attendanceStats?.total_hours_worked || 0).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {(errorMsg || successMsg) && (
        <div className="space-y-2">
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Scope Badge */}
      <div className="flex items-center justify-end">
        <span className="text-xs px-3 py-1 rounded-full font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
          Staff Profile Management
        </span>
      </div>

      {/* Hero Header Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center text-white font-extrabold text-2xl shadow-[0_0_20px_rgba(168,85,247,0.35)] shrink-0">
            {employee.name?.[0]?.toUpperCase() || 'S'}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {employee.name}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  employee.is_active
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    employee.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <span>{employee.is_active ? 'Active' : 'Disabled'}</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                {employee.role_name || 'Staff Member'}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-primary" />
                <span>{employee.email}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-primary" />
                <span>{employee.mobile || 'No phone'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary" />
                <span>{employee.branch_name || 'All Branches (HQ)'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>Joined {formatDate(employee.created_at)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleStatus}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              employee.is_active
                ? 'border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                : 'border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100'
            }`}
          >
            {employee.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
            <span>{employee.is_active ? 'Deactivate Account' : 'Activate Account'}</span>
          </button>
        </div>
      </div>

      {/* KPI Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Monthly Base Salary */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center text-primary shrink-0">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Base Monthly Salary
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(baseSalary)}
            </p>
          </div>
        </div>

        {/* Card 2: Total Disbursed */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Salary Paid
            </p>
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatCurrency(totalDirectPaid)}
            </p>
          </div>
        </div>

        {/* Card 3: Attendance Rate */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Attendance Ratio
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {attendanceRate}%
              <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                ({presentDays} days)
              </span>
            </p>
          </div>
        </div>

        {/* Card 4: Hours Worked */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Hours Logged
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {hoursWorked} hrs
            </p>
          </div>
        </div>
      </div>

      {/* Pill Tabs Navigation */}
      <div className="flex items-center gap-3 overflow-x-auto py-1 scrollbar-none">
        {[
          { id: 'overview', label: 'Overview & Profile', icon: Briefcase },
          { id: 'salary', label: 'Salary & Compensation', icon: Coins },
          { id: 'attendance', label: 'Attendance Records', icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={isCurrent ? { color: '#ffffff' } : undefined}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                isCurrent
                  ? 'bg-[#123D43] dark:bg-[#53D6D0] !text-white dark:!text-[#123D43] shadow-md ring-1 ring-[#187F83]/30'
                  : 'bg-white dark:bg-[#193138] text-[#526A6D] dark:text-[#B4CAC7] border border-[#DCE8E5] dark:border-[#315057] shadow-xs hover:border-[#187F83] dark:hover:border-[#53D6D0] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] hover:text-[#172C30] dark:hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isCurrent ? '!text-white' : 'text-purple-600 dark:text-purple-300'}`}
                style={isCurrent ? { color: '#ffffff', stroke: '#ffffff' } : undefined}
              />
              <span
                className={isCurrent ? '!text-white font-bold' : 'text-purple-700 dark:text-purple-200 font-bold'}
                style={isCurrent ? { color: '#ffffff' } : undefined}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & PROFILE */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Personal Information */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-purple-50 dark:border-white/5">
              <Users className="w-4 h-4 text-primary" />
              <span>Personal Information</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Full Name</span>
                <span className="font-semibold text-slate-900 dark:text-white">{employee.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Email Address</span>
                <span className="font-semibold text-slate-900 dark:text-white">{employee.email}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Mobile Number</span>
                <span className="font-semibold text-slate-900 dark:text-white">{employee.mobile || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Account Status</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {employee.is_active ? 'Active' : 'Disabled'}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 dark:text-slate-400">Member Since</span>
                <span className="font-semibold text-slate-900 dark:text-white">{formatDate(employee.created_at)}</span>
              </div>
            </div>
          </div>

          {/* Role & Library Branch Assignment */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-purple-50 dark:border-white/5">
              <Building2 className="w-4 h-4 text-primary" />
              <span>Branch & Role Assignment</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Assigned Role</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">{employee.role_name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Library Branch</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {employee.branch_name || 'Headquarters / All Branches'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-purple-50 dark:border-white/5">
                <span className="text-slate-500 dark:text-slate-400">Branch Address</span>
                <span className="font-semibold text-slate-900 dark:text-white max-w-[60%] text-right">
                  {employee.branch_address || 'Central Office'}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 dark:text-slate-400">Shift Schedule</span>
                <span className="font-semibold text-slate-900 dark:text-white capitalize">
                  {employee.shift_type || 'Full Time Standard'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALARY & COMPENSATION */}
      {activeTab === 'salary' && (
        <div className="space-y-6">
          {/* Salary Structure Card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-purple-50 dark:border-white/5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-primary" />
                <span>Salary Profile & Banking Details</span>
              </h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                Monthly Disbursed
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100/50 dark:border-purple-900/20">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Base Salary</span>
                <span className="text-base font-bold text-slate-900 dark:text-white mt-1 block">
                  {formatCurrency(baseSalary)}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100/50 dark:border-purple-900/20">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Allowances</span>
                <span className="text-base font-bold text-slate-900 dark:text-white mt-1 block">
                  {formatCurrency(salaryProfile?.allowances || 0)}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100/50 dark:border-purple-900/20">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Bank Account</span>
                <span className="text-base font-mono font-bold text-slate-900 dark:text-white mt-1 block">
                  {salaryProfile?.bank_account_number || 'Not Configured'}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100/50 dark:border-purple-900/20">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Bank Name & IFSC</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white mt-1 block">
                  {salaryProfile?.bank_name ? `${salaryProfile.bank_name} (${salaryProfile.bank_ifsc || ''})` : 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {/* Direct Salary Payments History */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              <span>Disbursed Salary Payments History ({directSalaryPayments.length})</span>
            </h3>

            {directSalaryPayments.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No salary disbursements logged yet for this employee.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Base Amount</th>
                      <th className="py-3 px-3">Bonus / Incentive</th>
                      <th className="py-3 px-3">Total Paid</th>
                      <th className="py-3 px-3">Method</th>
                      <th className="py-3 px-3">Disbursed By</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {directSalaryPayments.map((p) => {
                      const bonusTotal = (parseFloat(p.bonus) || 0) + (parseFloat(p.incentive) || 0);
                      const totalAmt = (parseFloat(p.amount) || 0) + bonusTotal;
                      return (
                        <tr key={p.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                            {formatDate(p.payment_date || p.created_at)}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">
                            {formatCurrency(p.amount)}
                          </td>
                          <td className="py-3 px-3 text-emerald-600 dark:text-emerald-400 font-medium">
                            +{formatCurrency(bonusTotal)}
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                            {formatCurrency(totalAmt)}
                          </td>
                          <td className="py-3 px-3 capitalize text-slate-600 dark:text-slate-400">
                            {p.payment_mode || 'Cash'}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                            {p.paid_by_name || 'Admin'}
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                              Paid
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payslips History */}
          {payslips.length > 0 && (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <span>Generated Payslips ({payslips.length})</span>
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Month / Year</th>
                      <th className="py-3 px-3">Gross Salary</th>
                      <th className="py-3 px-3">Deductions</th>
                      <th className="py-3 px-3">Net Salary</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Paid Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {payslips.map((ps) => (
                      <tr key={ps.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {ps.month_year}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {formatCurrency(ps.gross_salary)}
                        </td>
                        <td className="py-3 px-3 text-rose-500 font-medium">
                          -{formatCurrency(ps.total_deductions || 0)}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                          {formatCurrency(ps.net_salary)}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 capitalize">
                            {ps.status || 'Paid'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                          {formatDate(ps.paid_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Advance Salaries / Loans */}
          {advances.length > 0 && (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-500" />
                <span>Salary Advances & Loans</span>
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Advance Amount</th>
                      <th className="py-3 px-3">Monthly Deduction</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {advances.map((adv) => (
                      <tr key={adv.id}>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {formatDate(adv.created_at)}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                          {formatCurrency(adv.amount)}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {formatCurrency(adv.monthly_deduction)}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200 capitalize">
                            {adv.status || 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ATTENDANCE RECORDS */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Attendance Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                Present Days
              </span>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                {attendanceStats.present_days || 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase">
                Half Days
              </span>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-1">
                {attendanceStats.half_days || 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30">
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase">
                Absent Days
              </span>
              <p className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-1">
                {attendanceStats.absent_days || 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30">
              <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 uppercase">
                Leave Days
              </span>
              <p className="text-xl font-bold text-purple-700 dark:text-purple-300 mt-1">
                {attendanceStats.leave_days || 0}
              </p>
            </div>
          </div>

          {/* Logs Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              <span>Recent Attendance Logs (Past 30 Days)</span>
            </h3>

            {attendance.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No attendance punch logs found for this staff member.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Check-In</th>
                      <th className="py-3 px-3">Check-Out</th>
                      <th className="py-3 px-3">Total Hours</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {attendance.map((att) => (
                      <tr key={att.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {formatDate(att.attendance_date)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-mono">
                          {att.check_in_time || '--:--'}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-mono">
                          {att.check_out_time || '--:--'}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                          {att.total_hours ? `${parseFloat(att.total_hours).toFixed(1)} hrs` : '--'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                              att.status === 'present'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200'
                                : att.status === 'half_day'
                                ? 'bg-amber-50 text-amber-600 border-amber-200'
                                : 'bg-rose-50 text-rose-600 border-rose-200'
                            }`}
                          >
                            {att.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
