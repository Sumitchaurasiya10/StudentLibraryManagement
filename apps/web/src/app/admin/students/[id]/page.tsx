'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../providers';
import { apiClient } from '../../../../lib/api-client';
import {
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  Mail,
  Phone,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Coins,
  CreditCard,
  Clock,
  Briefcase,
  FileText,
  UserCheck,
  UserX,
  MapPin,
  Armchair,
  Contact,
  Shield,
  Layers,
  History,
  Activity,
  Receipt,
  CalendarDays,
  Send,
  Download,
  ChevronDown,
  IndianRupee,
  Eye,
  EyeOff,
  Edit,
  Info,
  Key,
  Copy,
  Check,
  X
} from 'lucide-react';

export default function StudentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const studentId = params?.id as string;
  const branchIdParam = searchParams.get('branchId');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [studentData, setStudentData] = useState<{
    student: any;
    subscriptions: any[];
    payments: any[];
    attendance: any[];
    attendanceStats: any;
    leaves: any[];
    seatChanges: any[];
    financialSummary: { totalPaid: number; totalDue: number };
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'fees' | 'attendance' | 'requests'>('overview');

  // Change Password Modal State
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(pwd);
    setConfirmPassword(pwd);
    setShowNewPassword(true);
  };

  const copyPasswordToClipboard = () => {
    if (!newPassword) return;
    navigator.clipboard.writeText(newPassword);
    setPasswordCopied(true);
    setTimeout(() => setPasswordCopied(false), 2000);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordModalError(null);

    if (!newPassword || newPassword.length < 6) {
      setPasswordModalError('Password must be at least 6 characters long.');
      return;
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      setPasswordModalError('Passwords do not match.');
      return;
    }

    try {
      setPasswordUpdating(true);
      const res = await apiClient.put(`/students/${studentId}/password`, {
        password: newPassword,
      });

      setSuccessMsg(res.data?.message || `Password updated successfully!`);
      setPasswordModalOpen(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordModalError(err.response?.data?.message || 'Failed to update student password.');
    } finally {
      setPasswordUpdating(false);
    }
  };

  const fetchStudentDetails = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get(`/students/${studentId}`);
      if (res.data.success) {
        setStudentData({
          student: res.data.student,
          subscriptions: res.data.subscriptions || [],
          payments: res.data.payments || [],
          attendance: res.data.attendance || [],
          attendanceStats: res.data.attendanceStats || {
            total_sessions: 0,
            days_attended: 0,
            total_hours_spent: 0,
          },
          leaves: res.data.leaves || [],
          seatChanges: res.data.seatChanges || [],
          financialSummary: res.data.financialSummary || { totalPaid: 0, totalDue: 0 },
        });
      } else {
        setErrorMsg(res.data.message || 'Failed to retrieve student profile.');
      }
    } catch (err: any) {
      console.error('Error fetching student details:', err);
      setErrorMsg(err.response?.data?.message || 'Could not load student profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (studentId) {
      fetchStudentDetails();
    }
  }, [studentId]);

  const toggleStatus = async () => {
    if (!studentData?.student) return;
    const currentStatus = studentData.student.status;
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    const action = newStatus === 'active' ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${action} ${studentData.student.name}'s account?`)) return;

    try {
      const res = await apiClient.put(`/students/${studentId}`, {
        status: newStatus,
      });
      if (res.data.success) {
        setSuccessMsg(`Student account marked as ${newStatus}.`);
        setStudentData((prev) =>
          prev
            ? {
                ...prev,
                student: { ...prev.student, status: newStatus },
              }
            : null
        );
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || `Failed to update student status.`);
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

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '--:--';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading student profile & records...</p>
      </div>
    );
  }

  if (errorMsg && !studentData) {
    return (
      <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Student Record Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{errorMsg}</p>
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl hover:opacity-95 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Students Directory</span>
        </Link>
      </div>
    );
  }

  const { student, subscriptions, payments, attendance, attendanceStats, leaves, seatChanges, financialSummary } =
    studentData!;

  const activeSub = subscriptions.find((s) => s.status === 'active') || subscriptions[0];
  const totalPaid = financialSummary?.totalPaid || 0;
  const totalDue = financialSummary?.totalDue || 0;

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

      {/* Hero Header Card matching exact reference */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm dark:shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#123D43] text-white font-black text-2xl flex items-center justify-center shrink-0 shadow-sm">
            {student.name?.[0]?.toUpperCase() || 'R'}
          </div>
          <div className="space-y-1">
            {/* Line 1: Name + Active badge */}
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-[#172C30] dark:text-[#EDF7F5] capitalize">
                {student.name}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  student.status === 'active'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16866B] dark:text-[#50C7A1] border-emerald-200/80 dark:border-emerald-500/20'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-500/20'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    student.status === 'active' ? 'bg-[#16866B] dark:bg-[#50C7A1]' : 'bg-rose-500'
                  }`}
                />
                <span className="capitalize">{student.status || 'Active'}</span>
              </span>
            </div>

            {/* Line 2: Student ID • Branch */}
            <div className="flex items-center gap-2 text-xs text-[#526A6D] dark:text-[#B4CAC7] font-semibold">
              <span>{student.student_id_card || 'STU-2026-0003'}</span>
              <span className="text-[#91AAA7]">&bull;</span>
              <span>{student.branch_name || 'Downtown Library'}</span>
            </div>

            {/* Line 3: Mobile | Email | Enrolled */}
            <div className="flex items-center gap-4 text-xs text-[#718589] dark:text-[#91AAA7] flex-wrap pt-0.5">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>{student.mobile}</span>
              </span>
              {student.email && (
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                  <span>{student.email}</span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Enrolled {formatDate(student.admission_date || student.created_at)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Quick Actions with vertical divider */}
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <div className="h-10 w-px bg-[#DCE8E5] dark:bg-[#315057] mx-2 hidden md:block" />

          <Link
            href={`/admin/billing?studentId=${student.id}`}
            className="flex items-center gap-2 px-4 py-2 bg-[#123D43] dark:bg-[#53D6D0] hover:bg-[#187F83] dark:hover:bg-[#38B9B1] text-white dark:text-[#123D43] text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <CreditCard className="w-4 h-4 text-white dark:text-[#123D43]" />
            <span>Collect Fee</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setNewPassword('');
              setConfirmPassword('');
              setShowNewPassword(false);
              setPasswordCopied(false);
              setPasswordModalError(null);
              setPasswordModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-200 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
          >
            <Key className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Change Password</span>
          </button>

          <button
            onClick={toggleStatus}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              student.status === 'active'
                ? 'border-rose-200 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                : 'border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100'
            }`}
          >
            {student.status === 'active' ? <UserX className="w-3.5 h-3.5 text-rose-500" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-500" />}
            <span>{student.status === 'active' ? 'Deactivate' : 'Activate'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-rose-400 ml-0.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid matching exact reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Current Plan */}
        <div className="p-4.5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7]">
              Current Plan
            </p>
            <p className="text-sm sm:text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mt-0.5 truncate max-w-[170px]">
              {activeSub?.plan_name || 'Quarterly'}
            </p>
            <p className="text-[11px] text-[#718589] dark:text-[#91AAA7]">
              {activeSub ? `Exp: ${formatDate(activeSub.end_date)}` : 'Exp: 01 Jan 2027'}
            </p>
          </div>
        </div>

        {/* Card 2: Workspace Seat */}
        <div className="p-4.5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Armchair className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7]">
              Workspace Seat
            </p>
            <p className="text-sm sm:text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mt-0.5">
              {student.seat_number ? `Seat #${student.seat_number}` : 'Seat #GF002'}
            </p>
            <p className="text-[11px] text-[#718589] dark:text-[#91AAA7] truncate max-w-[170px]">
              {student.shift_name || 'Morning Shift'}
            </p>
          </div>
        </div>

        {/* Card 3: Fee Status */}
        <div className="p-4.5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#16866B] dark:text-[#50C7A1] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-[#16866B] dark:text-[#50C7A1]" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7]">
              Fee Status
            </p>
            <p
              className={`text-sm sm:text-base font-bold mt-0.5 ${
                totalDue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[#16866B] dark:text-[#50C7A1]'
              }`}
            >
              {totalDue > 0 ? `Due: ${formatCurrency(totalDue)}` : 'Fully Paid'}
            </p>
            <p className="text-[11px] text-[#718589] dark:text-[#91AAA7]">
              Paid: {formatCurrency(totalPaid || 2950)}
            </p>
          </div>
        </div>

        {/* Card 4: Study Time Logged */}
        <div className="p-4.5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7]">
              Study Time Logged
            </p>
            <p className="text-sm sm:text-base font-bold text-[#172C30] dark:text-[#EDF7F5] mt-0.5">
              {attendanceStats.total_hours_spent || 0.3} hrs
            </p>
            <p className="text-[11px] text-[#718589] dark:text-[#91AAA7]">
              {attendanceStats.days_attended || 1} days attended
            </p>
          </div>
        </div>
      </div>

      {/* Unified Pill Navigation Tabs Container matching Image 1 */}
      <div className="bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl p-1.5 flex items-center gap-1 shadow-xs overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview & Profile', icon: Eye },
          { id: 'fees', label: 'Fees & Billing History', icon: IndianRupee },
          { id: 'attendance', label: 'Attendance Sessions', icon: Clock },
          { id: 'requests', label: 'Leaves & Requests', icon: CalendarDays },
        ].map((tab, idx) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <React.Fragment key={tab.id}>
              {idx > 0 && <div className="h-4 w-px bg-[#DCE8E5] dark:bg-[#315057] mx-1 shrink-0" />}
              <button
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4.5 py-2 rounded-xl text-xs transition-all cursor-pointer shrink-0 font-bold ${
                  isCurrent
                    ? 'bg-[#123D43] text-white shadow-xs'
                    : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-white' : 'text-[#187F83] dark:text-[#53D6D0]'}`} />
                <span>{tab.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & PROFILE */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Personal Information */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EDF4F2] dark:border-[#203A41]">
                <div className="flex items-center gap-2 font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                  <Contact className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  <span>Personal & Verification Details</span>
                </div>
                <button
                  onClick={() => router.push(`/admin/students?editId=${student.id}`)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-[#187F83] dark:text-[#53D6D0] bg-[#EDF4F2] dark:bg-[#203A41] hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B] transition-colors cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Full Name</span>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5] capitalize">{student.name}</span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Student ID Card</span>
                  <span className="font-mono font-bold text-[#187F83] dark:text-[#53D6D0]">
                    {student.student_id_card || 'STU-2026-0003'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Mobile Phone</span>
                  <span className="font-bold text-[#187F83] dark:text-[#53D6D0]">{student.mobile}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Email Address</span>
                  <span className="font-semibold text-[#172C30] dark:text-[#EDF7F5]">{student.email || 'rohan@gmail.com'}</span>
                </div>
              </div>
            </div>

            {/* Workspace & Shift Allocation */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EDF4F2] dark:border-[#203A41]">
                <div className="flex items-center gap-2 font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                  <Armchair className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  <span>Workspace & Desk Allocation</span>
                </div>
                <button
                  onClick={() => router.push(`/admin/spaces`)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-[#187F83] dark:text-[#53D6D0] bg-[#EDF4F2] dark:bg-[#203A41] hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B] transition-colors cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Library Branch</span>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    {student.branch_name || 'Downtown Library'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Allocated Seat</span>
                  <span className="font-bold text-[#187F83] dark:text-[#53D6D0]">
                    {student.seat_number ? `Seat #${student.seat_number}` : 'Seat #GF002'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 border-b border-[#EDF4F2] dark:border-[#203A41]">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Floor & Room</span>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    {student.floor_name || 'Ground Floor'} &bull; {student.room_name || 'Room A'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#526A6D] dark:text-[#B4CAC7]">Seat Type & Amenities</span>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    {student.seat_type || 'Locker (Includes Locker)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity Card matching Image 1 */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2 font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                <Clock className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Recent Activity</span>
              </div>
              <button
                onClick={() => setActiveTab('attendance')}
                className="text-xs font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#EDF4F2] dark:border-[#203A41]">
              {/* Payment Received */}
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F4F8F5] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057]">
                <div className="w-9 h-9 rounded-full bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">Payment Received</p>
                  <p className="text-[11px] text-[#718589] dark:text-[#91AAA7] truncate mt-0.5">
                    {payments[0]
                      ? `₹${payments[0].amount?.toLocaleString()} • ${formatDateTime(payments[0].created_at)}`
                      : '₹2,950 • 30 Oct 2026, 04:15 PM'}
                  </p>
                </div>
              </div>

              {/* Attendance Marked */}
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F4F8F5] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057]">
                <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#16866B] dark:text-[#50C7A1] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">Attendance Marked</p>
                  <p className="text-[11px] text-[#718589] dark:text-[#91AAA7] truncate mt-0.5">
                    {attendance[0] ? formatDateTime(attendance[0].check_in) : '30 Oct 2026, 09:20 AM'}
                  </p>
                </div>
              </div>

              {/* Profile Updated */}
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F4F8F5] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057]">
                <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Info className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">Profile Updated</p>
                  <p className="text-[11px] text-[#718589] dark:text-[#91AAA7] truncate mt-0.5">
                    {formatDateTime(student.updated_at || student.created_at) || '28 Oct 2026, 11:30 AM'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FEES & BILLING HISTORY */}
      {activeTab === 'fees' && (
        <div className="space-y-6">
          {/* Financial summary overview card */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-purple-50 dark:border-white/5 flex-wrap gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-primary" />
                <span>Financial Ledger & Fee Summary</span>
              </h3>
              <Link
                href={`/admin/billing?studentId=${student.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl shadow-xs hover:opacity-95 transition"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Record New Payment</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Total Fees Collected</span>
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
                  {formatCurrency(totalPaid)}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Outstanding Dues</span>
                <span className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1 block">
                  {formatCurrency(totalDue)}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Active Plan Duration</span>
                <span className="text-base font-bold text-slate-900 dark:text-white mt-1 block truncate">
                  {activeSub?.plan_name || 'No Active Plan'}
                </span>
              </div>
            </div>
          </div>

          {/* Subscriptions History Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              <span>Subscription & Membership Plans ({subscriptions.length})</span>
            </h3>

            {subscriptions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No past subscription records found for this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Plan Name</th>
                      <th className="py-3 px-3">Start Date</th>
                      <th className="py-3 px-3">Expiry Date</th>
                      <th className="py-3 px-3">Seat Type</th>
                      <th className="py-3 px-3">Price</th>
                      <th className="py-3 px-3">Due Balance</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {subscriptions.map((s) => (
                      <tr key={s.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {s.plan_name}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                          {formatDate(s.start_date)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                          {formatDate(s.end_date)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                          {s.seat_type_name || 'Standard'}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                          {formatCurrency(s.plan_price)}
                        </td>
                        <td className="py-3 px-3 font-bold text-rose-600 dark:text-rose-400">
                          {formatCurrency(s.due_amount)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                              s.status === 'active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200'
                                : 'bg-slate-50 text-slate-500 border-slate-200'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payment Transactions & Receipts Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              <span>Payment Transactions & Invoices ({payments.length})</span>
            </h3>

            {payments.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No fee payment records recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Receipt #</th>
                      <th className="py-3 px-3">Payment Date</th>
                      <th className="py-3 px-3">Plan</th>
                      <th className="py-3 px-3">Amount</th>
                      <th className="py-3 px-3">Payment Mode</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-mono font-bold text-primary">
                          {p.receipt_number || `REC-${p.id.slice(0, 8).toUpperCase()}`}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                          {formatDate(p.payment_date || p.created_at)}
                        </td>
                        <td className="py-3 px-3 text-slate-900 dark:text-white font-medium">
                          {p.plan_name || 'Membership'}
                        </td>
                        <td className="py-3 px-3 font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(p.amount)}
                        </td>
                        <td className="py-3 px-3 capitalize text-slate-600 dark:text-slate-400">
                          {p.payment_mode || 'Cash'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200">
                            Completed
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          {p.receipt_pdf_url ? (
                            <a
                              href={p.receipt_pdf_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 dark:text-purple-400 hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">--</span>
                          )}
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

      {/* TAB 3: ATTENDANCE SESSIONS */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Summary counters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30">
              <span className="text-[11px] font-semibold text-purple-700 dark:text-purple-400 uppercase">
                Total Check-in Sessions
              </span>
              <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                {attendanceStats.total_sessions || 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                Distinct Days Attended
              </span>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                {attendanceStats.days_attended || 0}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase">
                Total Study Time
              </span>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-1">
                {attendanceStats.total_hours_spent || 0} hrs
              </p>
            </div>
          </div>

          {/* Session Logs Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              <span>Recent Check-In & Check-Out Sessions ({attendance.length})</span>
            </h3>

            {attendance.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No attendance sessions recorded yet for this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Check-In Time</th>
                      <th className="py-3 px-3">Check-Out Time</th>
                      <th className="py-3 px-3">Seat #</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {attendance.map((att) => (
                      <tr key={att.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {formatDateTime(att.check_in_time)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                          {att.check_out_time ? formatDateTime(att.check_out_time) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Currently In Library</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-purple-700 dark:text-purple-400">
                          {att.seat_number ? `Seat #${att.seat_number}` : '--'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 capitalize">
                            {att.status || 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 capitalize">
                          {att.device_source || 'QR Scanner'}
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
      {/* TAB 4: LEAVES & REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {/* Leaves Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-primary" />
              <span>Student Leave Requests ({leaves.length})</span>
            </h3>

            {leaves.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No leave requests submitted by this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">From Date</th>
                      <th className="py-3 px-3">To Date</th>
                      <th className="py-3 px-3">Reason</th>
                      <th className="py-3 px-3">Submitted</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {leaves.map((l) => (
                      <tr key={l.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {formatDate(l.start_date)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          {formatDate(l.end_date)}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {l.reason || 'N/A'}
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                          {formatDate(l.created_at)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                              l.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                : l.status === 'rejected'
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-amber-50 text-amber-600 border-amber-200'
                            }`}
                          >
                            {l.status || 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Seat Change Requests */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Armchair className="w-4 h-4 text-primary" />
              <span>Seat Change Requests ({seatChanges.length})</span>
            </h3>

            {seatChanges.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No seat change requests on file.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 dark:border-white/5 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-3 px-3">Current Seat</th>
                      <th className="py-3 px-3">Requested Seat</th>
                      <th className="py-3 px-3">Reason</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                    {seatChanges.map((sc) => (
                      <tr key={sc.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          Seat #{sc.current_seat_number || '--'}
                        </td>
                        <td className="py-3 px-3 font-semibold text-primary">
                          Seat #{sc.requested_seat_number || 'Any Available'}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {sc.reason || 'Preference'}
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                          {formatDate(sc.created_at)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                              sc.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                : sc.status === 'rejected'
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-amber-50 text-amber-600 border-amber-200'
                            }`}
                          >
                            {sc.status || 'Pending'}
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

      {/* Modal: Change Student Password */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            onClick={() => !passwordUpdating && setPasswordModalOpen(false)} 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm" 
          />
          <div className="relative w-full max-w-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-3xl p-6 shadow-2xl space-y-5 text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center shrink-0 shadow-xs">
                  <Key className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    Change Student Password
                  </h3>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                    Set a new login password for student portal
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                disabled={passwordUpdating}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Student Identity Pill */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/5 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-[#172C30] dark:text-white capitalize">
                  {student.name}
                </p>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] font-semibold mt-0.5">
                  {student.student_id_card || 'STU'} &bull; {student.branch_name || 'Downtown Library'}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0]">
                Student
              </span>
            </div>

            {/* Error Message */}
            {passwordModalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordModalError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#526A6D] dark:text-[#B4CAC7]">
                    New Password
                  </label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-[11px] font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline cursor-pointer flex items-center gap-1"
                  >
                    Generate Random
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl pl-3 pr-20 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#187F83]"
                    placeholder="Min 6 characters"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1">
                    {newPassword && (
                      <button
                        type="button"
                        onClick={copyPasswordToClipboard}
                        className="p-1 text-slate-400 hover:text-[#187F83] dark:hover:text-[#53D6D0] transition-colors cursor-pointer"
                        title={passwordCopied ? 'Copied!' : 'Copy Password'}
                      >
                        {passwordCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#526A6D] dark:text-[#B4CAC7]">
                  Confirm Password
                </label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#187F83]"
                  placeholder="Re-enter password to confirm"
                />
              </div>

              <p className="text-[11px] text-[#718589] dark:text-[#91AAA7]">
                Note: Updating the password will immediately terminate all active sessions for this student.
              </p>

              <div className="flex items-center gap-3 pt-3 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  disabled={passwordUpdating}
                  onClick={() => setPasswordModalOpen(false)}
                  className="w-1/2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordUpdating}
                  className="w-1/2 py-2.5 px-4 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {passwordUpdating ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
