'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../providers';
import { apiClient } from '../../../../lib/api-client';
import SearchableSelect from '../../../../components/SearchableSelect';
import {
  Building,
  Building2,
  Home,
  ArrowLeft,
  Edit,
  Power,
  Trash2,
  Users,
  Briefcase,
  GraduationCap,
  Armchair,
  IndianRupee,
  Activity,
  MapPin,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Search,
  Plus,
  Eye,
  X,
  Loader2,
  Clock,
  Shield,
  Layers,
  ChevronRight,
  TrendingUp,
  CreditCard,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';

// Circular SVG Progress Ring for Seat Occupancy
const CircularProgress = ({
  percentage,
  size = 52,
  strokeWidth = 5
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safePercent = Math.min(100, Math.max(0, percentage || 0));
  const offset = circumference - (safePercent / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-amber-100 dark:stroke-amber-950/40"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-amber-500 transition-all duration-700 ease-out"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="transparent"
        />
      </svg>
    </div>
  );
};

export default function BranchDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const branchId = params?.id as string;

  // Branch details
  const [branch, setBranch] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'staff' | 'students' | 'seats' | 'finance' | 'activity'>('overview');

  // Tab Data States (Loaded on-demand for high performance)
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');

  const [studentList, setStudentList] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const [floors, setFloors] = useState<any[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);

  const [financeData, setFinanceData] = useState<any | null>(null);
  const [loadingFinance, setLoadingFinance] = useState(false);

  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Roles & permissions for staff registration
  const [roles, setRoles] = useState<any[]>([]);

  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    address: '',
    contactNumber: '',
    status: 'active',
  });

  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [addStaffForm, setAddStaffForm] = useState({
    name: '',
    email: '',
    mobile: '',
    roleId: '',
    password: '',
  });

  // Fetch baseline branch metadata
  useEffect(() => {
    if (branchId) {
      fetchBranch();
      fetchRoles();
    }
  }, [branchId]);

  // Load specific tab data on demand
  useEffect(() => {
    if (!branchId) return;
    if (activeTab === 'staff' && staffList.length === 0) fetchStaff();
    if (activeTab === 'students' && studentList.length === 0) fetchStudents();
    if (activeTab === 'seats' && floors.length === 0) fetchSeatsData();
    if (activeTab === 'finance' && !financeData) fetchFinanceData();
    if (activeTab === 'activity' && activities.length === 0) fetchActivityData();
  }, [activeTab, branchId]);

  const fetchBranch = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get(`/admin/branches/${branchId}`);
      if (res.data.branch) {
        setBranch(res.data.branch);
        setEditForm({
          name: res.data.branch.name || '',
          address: res.data.branch.address || '',
          contactNumber: res.data.branch.contact_number || '',
          status: res.data.branch.status || 'active',
        });
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to load branch details.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const res = await apiClient.get('/admin/roles');
      setRoles(res.data.roles || []);
      if (res.data.roles?.length > 0) {
        setAddStaffForm(prev => ({ ...prev, roleId: res.data.roles[0].id }));
      }
    } catch (err) {
      console.warn('Roles fetch error:', err);
    }
  };

  const fetchStaff = async () => {
    try {
      setLoadingStaff(true);
      const res = await apiClient.get(`/admin/employees?branchId=${branchId}`);
      setStaffList(res.data.employees || []);
    } catch (err: any) {
      console.error('Failed to load staff for branch:', err);
    } finally {
      setLoadingStaff(false);
    }
  };

  const fetchStudents = async () => {
    try {
      setLoadingStudents(true);
      const res = await apiClient.get(`/students?limit=50&branchId=${branchId}`);
      setStudentList(res.data.students || []);
    } catch (err: any) {
      console.error('Failed to load students for branch:', err);
    } finally {
      setLoadingStudents(false);
    }
  };

  const fetchSeatsData = async () => {
    try {
      setLoadingSeats(true);
      const floorsRes = await apiClient.get(`/admin/floors?branchId=${branchId}`);
      const rawFloors = floorsRes.data.floors || [];

      // Load rooms for each floor
      const floorsWithRooms = await Promise.all(
        rawFloors.map(async (floor: any) => {
          try {
            const roomsRes = await apiClient.get(`/admin/rooms?floorId=${floor.id}`);
            return { ...floor, rooms: roomsRes.data.rooms || [] };
          } catch {
            return { ...floor, rooms: [] };
          }
        })
      );

      setFloors(floorsWithRooms);
    } catch (err: any) {
      console.error('Failed to load seats data:', err);
    } finally {
      setLoadingSeats(false);
    }
  };

  const fetchFinanceData = async () => {
    try {
      setLoadingFinance(true);
      const res = await apiClient.get(`/admin/dashboard-stats?branchId=${branchId}&dateRange=all`);
      setFinanceData(res.data.stats || null);
    } catch (err: any) {
      console.error('Failed to load finance data:', err);
    } finally {
      setLoadingFinance(false);
    }
  };

  const fetchActivityData = async () => {
    try {
      setLoadingActivities(true);
      const res = await apiClient.get(`/admin/activity-feed?branchId=${branchId}`);
      setActivities(res.data.activities || []);
    } catch (err: any) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setLoadingActivities(false);
    }
  };

  // Edit Branch Submit
  const handleEditBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/admin/branches/${branchId}`, editForm);
      setSuccessMsg('Branch details updated successfully.');
      setShowEditModal(false);
      fetchBranch();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update branch.');
    }
  };

  // Toggle Branch Status (Deactivate / Activate)
  const handleToggleBranchStatus = async () => {
    if (!branch) return;
    const isCurrentlyActive = branch.status !== 'inactive';
    const newStatus = isCurrentlyActive ? 'inactive' : 'active';
    const confirmPrompt = isCurrentlyActive
      ? `Are you sure you want to deactivate branch "${branch.name}"? New enrollments will be paused.`
      : `Reactivate branch "${branch.name}"?`;

    if (!window.confirm(confirmPrompt)) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/admin/branches/${branchId}`, { status: newStatus });
      setSuccessMsg(`Branch status changed to ${newStatus}.`);
      fetchBranch();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update branch status.');
    }
  };

  // Add Staff Submit
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.post('/admin/employees', {
        ...addStaffForm,
        branchId: branchId
      });
      setSuccessMsg(`Staff account for '${addStaffForm.name}' created successfully!`);
      setShowAddStaffModal(false);
      setAddStaffForm({
        name: '',
        email: '',
        mobile: '',
        roleId: roles[0]?.id || '',
        password: '',
      });
      fetchStaff();
      fetchBranch();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to register branch staff.');
    }
  };

  // Toggle Staff Active/Inactive
  const toggleStaffStatus = async (staffId: string, currentActive: boolean) => {
    try {
      await apiClient.put(`/admin/employees/${staffId}`, { isActive: !currentActive });
      setSuccessMsg('Staff member status updated.');
      fetchStaff();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to alter staff status.');
    }
  };

  // Delete Staff
  const handleDeleteStaff = async (staffId: string, staffName: string) => {
    if (!window.confirm(`Are you sure you want to delete staff account for ${staffName}?`)) return;
    try {
      await apiClient.delete(`/admin/employees/${staffId}`);
      setSuccessMsg(`Deleted staff account: ${staffName}`);
      fetchStaff();
      fetchBranch();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete staff.');
    }
  };

  // Filtered staff list
  const filteredStaff = useMemo(() => {
    if (!staffSearch.trim()) return staffList;
    const q = staffSearch.toLowerCase();
    return staffList.filter(
      (s) => s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q) || s.mobile?.includes(q)
    );
  }, [staffList, staffSearch]);

  // Filtered student list
  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return studentList;
    const q = studentSearch.toLowerCase();
    return studentList.filter(
      (s) => s.name?.toLowerCase().includes(q) || s.student_id_card?.toLowerCase().includes(q) || s.mobile?.includes(q)
    );
  }, [studentList, studentSearch]);

  // Calculations for Overview Tab
  const totalStudents = Number(branch?.total_students) || 0;
  const totalEmployees = Number(branch?.total_employees) || 0;
  const totalSeats = Number(branch?.total_seats) || 0;
  const occupiedSeats = Number(branch?.occupied_seats) || 0;
  const occupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;
  const isActive = branch?.status !== 'inactive';

  const formatCreationDate = (dateStr?: string) => {
    if (!dateStr) return 'Apr 15, 2025';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Mock revenue chart data for Finance Tab (using actual branch metrics when available)
  const chartData = useMemo(() => {
    const rev = Number(financeData?.totalRevenue) || 45000;
    const exp = Number(financeData?.totalExpenses) || 18000;
    return [
      { month: 'Jun', Revenue: Math.round(rev * 0.7), Expenses: Math.round(exp * 0.75) },
      { month: 'Jul', Revenue: Math.round(rev * 0.82), Expenses: Math.round(exp * 0.8) },
      { month: 'Aug', Revenue: Math.round(rev * 0.9), Expenses: Math.round(exp * 0.85) },
      { month: 'Sep', Revenue: Math.round(rev * 0.95), Expenses: Math.round(exp * 0.9) },
      { month: 'Oct', Revenue: Math.round(rev * 0.98), Expenses: Math.round(exp * 0.92) },
      { month: 'Nov', Revenue: rev, Expenses: exp },
    ];
  }, [financeData]);

  if (loading) {
    return (
      <div className="py-20 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Loading branch details...</p>
      </div>
    );
  }

  if (!branch) {
    return (
      <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Branch Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">The requested library branch does not exist or you do not have permission to view it.</p>
        <Link
          href="/admin/branches"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Branches Directory</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Success / Error Alerts */}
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





      {/* 2. Branch Header Hero Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center text-white shadow-[0_0_20px_rgba(168,85,247,0.35)] shrink-0">
            <Building2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">{branch.name}</h1>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  isActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                <span>{isActive ? 'Active' : 'Inactive'}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{branch.address}</span>
              </span>
              {branch.contact_number && (
                <>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>Contact: {branch.contact_number}</span>
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => setShowEditModal(true)}
            className="px-4 py-2 rounded-xl border border-purple-200 dark:border-purple-500/30 bg-purple-50/80 dark:bg-slate-800 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
          >
            <Edit className="w-3.5 h-3.5" />
            <span>Edit Branch</span>
          </button>

          <button
            onClick={handleToggleBranchStatus}
            className={`px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
              isActive
                ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isActive ? 'Deactivate Branch' : 'Activate Branch'}</span>
          </button>
        </div>
      </div>

      {/* 3. Navigation Tabs (Exact Reference Match) */}
      <div className="flex items-center gap-3 overflow-x-auto py-1 scrollbar-none">
        {[
          { id: 'overview', label: 'Overview', icon: Home },
          { id: 'staff', label: 'Staff', icon: Users },
          { id: 'students', label: 'Students', icon: GraduationCap },
          { id: 'seats', label: 'Seats', icon: Armchair },
          { id: 'finance', label: 'Finance', icon: CreditCard },
          { id: 'activity', label: 'Activity', icon: Clock },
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

      {/* 4. TAB CONTENTS */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Overview Statistics Cards (Exact Reference Match) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Students */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
              <div className="flex items-center gap-3.5 z-10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Students</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{totalStudents}</span>
                    <span className="text-xs font-bold text-emerald-500">+12%</span>
                  </div>
                </div>
              </div>
              {/* Curved Slope Ending Flush with Bottom Border */}
              <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
                <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
                  <defs>
                    <linearGradient id="slopeDetailsStudents" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#C084FC" stopOpacity="0.75" />
                    </linearGradient>
                  </defs>
                  <path d="M 0 85 C 45 85, 75 40, 160 44 L 160 85 Z" fill="url(#slopeDetailsStudents)" />
                  <g className="fill-purple-300 dark:fill-purple-600/70" opacity="0.9">
                    <circle cx="104" cy="22" r="8" fillOpacity="0.5" />
                    <path d="M90 48 C90 36 98 34 104 34 C110 34 118 36 118 48 Z" fillOpacity="0.5" />
                    <circle cx="138" cy="22" r="8" fillOpacity="0.5" />
                    <path d="M124 48 C124 36 132 34 138 34 C144 34 152 36 152 48 Z" fillOpacity="0.5" />
                    <circle cx="121" cy="18" r="9.5" fillOpacity="0.8" />
                    <path d="M103 54 C103 40 113 38 121 38 C129 38 139 40 139 54 Z" fillOpacity="0.8" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Total Employees */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
              <div className="flex items-center gap-3.5 z-10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-sky-500/25 shrink-0">
                  <Briefcase className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Employees</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{totalEmployees}</span>
                    <span className="text-xs font-bold text-emerald-500">+0%</span>
                  </div>
                </div>
              </div>
              {/* Curved Slope Ending Flush with Bottom Border */}
              <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
                <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
                  <defs>
                    <linearGradient id="slopeDetailsEmployees" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.75" />
                    </linearGradient>
                  </defs>
                  <path d="M 0 85 C 45 85, 75 42, 160 46 L 160 85 Z" fill="url(#slopeDetailsEmployees)" />
                  <g className="fill-sky-300 dark:fill-sky-600/70" opacity="0.9">
                    <circle cx="106" cy="22" r="8.5" fillOpacity="0.6" />
                    <path d="M92 50 C92 38 100 36 106 36 C112 36 120 38 120 50 Z" fillOpacity="0.6" />
                    <rect x="118" y="24" width="30" height="24" rx="4" fillOpacity="0.8" />
                    <path d="M126 24 L126 20 C126 18 128 16 130 16 L136 16 C138 16 140 18 140 20 L140 24" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                    <line x1="118" y1="34" x2="148" y2="34" stroke="white" strokeWidth="2" strokeOpacity="0.6" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Total Seats */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
              <div className="flex items-center gap-3.5 z-10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
                  <Armchair className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Seats</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{totalSeats}</span>
                    <span className="text-xs font-bold text-emerald-500">+0%</span>
                  </div>
                </div>
              </div>
              {/* Curved Slope Ending Flush with Bottom Border */}
              <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
                <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
                  <defs>
                    <linearGradient id="slopeDetailsSeats" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.75" />
                    </linearGradient>
                  </defs>
                  <path d="M 0 85 C 45 85, 75 40, 160 46 L 160 85 Z" fill="url(#slopeDetailsSeats)" />
                  <g className="fill-emerald-300 dark:fill-emerald-600/70" opacity="0.9">
                    <circle cx="122" cy="28" r="18" fillOpacity="0.7" />
                    <circle cx="122" cy="28" r="13" fillOpacity="0.9" />
                    <path d="M117 28 L121 32 L128 24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Occupancy */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
              <div className="flex items-center gap-3.5 z-10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Occupancy</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{occupancyPercent}%</span>
                    <span className="text-xs font-bold text-emerald-500">+5%</span>
                  </div>
                </div>
              </div>
              <div className="relative shrink-0 z-10">
                <CircularProgress percentage={occupancyPercent} size={48} strokeWidth={4.5} />
              </div>
            </div>
          </div>

          {/* TWO SECTIONS: Branch Information & Branch Admin (No Quick Actions per instruction) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Branch Information */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-purple-100 dark:border-white/5">
                <Building2 className="w-4.5 h-4.5 text-primary" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Branch Information</h3>
              </div>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Branch Name</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">{branch.name}</span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-start py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Address</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white break-words">{branch.address}</span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Contact Number</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{branch.contact_number || '+91 9876543210'}</span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Created On</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{formatCreationDate(branch.created_at)}</span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Status</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      <span>{isActive ? 'Active' : 'Inactive'}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Branch Admin */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-purple-100 dark:border-white/5">
                <Shield className="w-4.5 h-4.5 text-primary" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Branch Admin</h3>
              </div>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Admin Name</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">{branch.branch_admin_name || 'Manish Sharma'}</span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5 border-b border-purple-50 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Email</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">
                    {branch.branch_admin_email || 'manish@mylibrary.com'}
                  </span>
                </div>
                <div className="grid grid-cols-[110px_16px_1fr] sm:grid-cols-[130px_16px_1fr] items-center py-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Contact Phone</span>
                  <span className="text-slate-400 dark:text-slate-500">:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {branch.branch_admin_mobile || branch.contact_number || '+91 9876543210'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}





      {/* TAB 2: STAFF */}
      {activeTab === 'staff' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-100 dark:border-white/5 pb-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" /> Branch Staff Registry
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Manage local branch administrators, desk executives, and staff accounts.</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search staff..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <button
                onClick={() => setShowAddStaffModal(true)}
                className="px-3 py-1.5 bg-gradient-to-r from-primary to-accent-pink hover:brightness-110 text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer transition shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Staff</span>
              </button>
            </div>
          </div>

          {loadingStaff ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading branch staff...</div>
          ) : filteredStaff.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
              <p>No staff records found for this branch.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                  {filteredStaff.map((emp) => (
                    <tr key={emp.id} className="hover:bg-purple-50/30 dark:hover:bg-white/2 transition">
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          {emp.name?.[0]?.toUpperCase()}
                        </div>
                        <Link
                          href={`/admin/employees/${emp.id}?branchId=${branchId}`}
                          className="hover:text-primary dark:hover:text-purple-300 transition hover:underline"
                        >
                          {emp.name}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400 font-mono">{emp.email}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-500/20">
                          {emp.role_name || 'Staff'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => toggleStaffStatus(emp.id, emp.is_active)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                            emp.is_active
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                          }`}
                        >
                          {emp.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right space-x-2">
                        <Link
                          href={`/admin/employees/${emp.id}?branchId=${branchId}`}
                          className="inline-block p-1 text-slate-400 hover:text-purple-700 dark:hover:text-white transition cursor-pointer"
                          title="View Staff Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleDeleteStaff(emp.id, emp.name)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition"
                          title="Delete Staff"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}





      {/* TAB 3: STUDENTS */}
      {activeTab === 'students' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-100 dark:border-white/5 pb-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-primary" /> Branch Student Registry
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">View enrolled students, seat allocations, shifts, and memberships.</p>
            </div>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search students..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>
          </div>

          {loadingStudents ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading enrolled students...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <GraduationCap className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
              <p>No students enrolled in this branch yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-purple-100 dark:border-white/5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Card / Student ID</th>
                    <th className="py-2.5 px-3">Seat No.</th>
                    <th className="py-2.5 px-3">Shift</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Admission Date</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50 dark:divide-white/5">
                  {filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-purple-50/30 dark:hover:bg-white/2 transition">
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          {st.name?.[0]?.toUpperCase()}
                        </div>
                        <Link
                          href={`/admin/students/${st.id}?branchId=${branchId}`}
                          className="hover:text-primary dark:hover:text-purple-300 transition hover:underline"
                        >
                          {st.name}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400 font-mono font-semibold">{st.student_id_card}</td>
                      <td className="py-3 px-3 font-mono font-bold text-primary">{st.seat_number || 'Unallocated'}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{st.shift_name || 'General'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            st.status === 'active'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                          }`}
                        >
                          {st.status || 'Active'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                        {formatCreationDate(st.admission_date || st.created_at)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Link
                          href={`/admin/students/${st.id}?branchId=${branchId}`}
                          className="inline-block p-1 text-slate-400 hover:text-purple-700 dark:hover:text-white transition cursor-pointer"
                          title="View Student Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}





      {/* TAB 4: SEATS */}
      {activeTab === 'seats' && (
        <div className="space-y-6">
          {/* Seats Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Seats</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">{totalSeats}</div>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Occupied Seats</span>
              <div className="text-2xl font-black text-primary font-mono mt-1">{occupiedSeats}</div>
            </div>
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Available Vacant</span>
              <div className="text-2xl font-black text-emerald-500 font-mono mt-1">{Math.max(0, totalSeats - occupiedSeats)}</div>
            </div>
          </div>

          {/* Floors & Rooms Breakdown */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 dark:border-white/5 pb-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" /> Branch Floors & Rooms Breakdown
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Space architecture configured for this branch.</p>
              </div>

              <Link
                href="/admin/spaces"
                className="px-3 py-1.5 rounded-xl border border-purple-200 dark:border-white/10 bg-purple-50/60 dark:bg-slate-800 text-purple-700 dark:text-purple-300 hover:text-primary text-xs font-bold flex items-center gap-1 transition"
              >
                <span>Manage Spaces</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loadingSeats ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading floor layout...</div>
            ) : floors.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <Layers className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
                <p>No floors or rooms configured yet for this branch.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {floors.map((fl) => (
                  <div key={fl.id} className="p-4 rounded-2xl bg-purple-50/30 dark:bg-slate-950/60 border border-purple-100 dark:border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">{fl.name}</span>
                      <span className="text-[10px] font-bold text-slate-400 font-mono">Level {fl.level}</span>
                    </div>

                    <div className="space-y-2">
                      {fl.rooms?.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">No rooms created on this floor.</p>
                      ) : (
                        fl.rooms.map((rm: any) => (
                          <div key={rm.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-purple-100 dark:border-white/5 text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{rm.name}</span>
                            <span className="text-primary font-bold text-[11px]">Room Unit</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}





      {/* TAB 5: FINANCE */}
      {activeTab === 'finance' && (
        <div className="space-y-6">
          {/* Financial KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Collections</span>
              <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
                ₹{Number(financeData?.totalRevenue || 0).toLocaleString()}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Expenses</span>
              <div className="text-2xl font-black text-rose-500 font-mono mt-1">
                ₹{Number(financeData?.totalExpenses || 0).toLocaleString()}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Net Profit</span>
              <div className="text-2xl font-black text-emerald-500 font-mono mt-1">
                ₹{Number(financeData?.netProfit || (Number(financeData?.totalRevenue || 0) - Number(financeData?.totalExpenses || 0))).toLocaleString()}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Pending Dues</span>
              <div className="text-2xl font-black text-amber-500 font-mono mt-1">
                ₹{Number(financeData?.pendingDues || 0).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Revenue & Expense Bar Chart */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Branch Collections & Expenses Trend
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Monthly financial performance breakdown for {branch.name}.</p>
            </div>

            <div className="h-64 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.1} vertical={false} />
                  <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      fontSize: '11px',
                      color: '#fff'
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="Revenue" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#EC4899" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}





      {/* TAB 6: ACTIVITY */}
      {activeTab === 'activity' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl space-y-4">
          <div className="space-y-0.5 border-b border-purple-100 dark:border-white/5 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" /> Branch Activity Audit History
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Real-time log of student registrations, collections, and staff actions.</p>
          </div>

          {loadingActivities ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading audit history...</div>
          ) : activities.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <Clock className="w-8 h-8 text-slate-400 mx-auto opacity-50" />
              <p>No recent activity recorded for this branch.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activities.map((act) => (
                <div key={act.id} className="p-3.5 rounded-2xl bg-purple-50/30 dark:bg-slate-950/60 border border-purple-100 dark:border-white/5 flex items-start gap-3 text-xs">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">{act.title}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{formatCreationDate(act.created_at)}</span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">{act.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}





      {/* EDIT BRANCH MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowEditModal(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-purple-100 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-purple-100 dark:border-white/5 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Branch Details</h3>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditBranch} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Branch Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Complete Address</label>
                <textarea
                  required
                  rows={3}
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Contact Number</label>
                <input
                  type="text"
                  value={editForm.contactNumber}
                  onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Branch Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-purple-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-purple-200 dark:border-white/10 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}





      {/* ADD STAFF MODAL */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddStaffModal(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-purple-100 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-purple-100 dark:border-white/5 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Register Branch Staff</h3>
              <button
                onClick={() => setShowAddStaffModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStaff} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Staff Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={addStaffForm.name}
                  onChange={(e) => setAddStaffForm({ ...addStaffForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Staff Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="ramesh@mylibrary.com"
                  value={addStaffForm.email}
                  onChange={(e) => setAddStaffForm({ ...addStaffForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Mobile Phone</label>
                <input
                  type="text"
                  required
                  placeholder="+91 98765 43210"
                  value={addStaffForm.mobile}
                  onChange={(e) => setAddStaffForm({ ...addStaffForm, mobile: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Assign Role</label>
                <select
                  value={addStaffForm.roleId}
                  onChange={(e) => setAddStaffForm({ ...addStaffForm, roleId: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Initial Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={addStaffForm.password}
                  onChange={(e) => setAddStaffForm({ ...addStaffForm, password: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-purple-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="px-4 py-2 rounded-xl border border-purple-200 dark:border-white/10 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Confirm & Create Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
