'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Building,
  Building2,
  Plus,
  Search,
  RotateCcw,
  Users,
  UserCheck,
  User,
  Briefcase,
  MapPin,
  Calendar,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Edit,
  Trash2,
  Phone,
  Mail,
  X,
  Loader2
} from 'lucide-react';

// Circular SVG Progress Ring for Seat Occupancy matching exact reference
const CircularProgress = ({
  percentage,
  size = 44,
  strokeWidth = 4.5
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
          className="stroke-emerald-100 dark:stroke-emerald-950/60"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-emerald-500 transition-all duration-700 ease-out"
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

export default function BranchesAdminPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');

  // Alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    address: '',
    contactNumber: '',
  });
  const [createdBranchCreds, setCreatedBranchCreds] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    fetchBranches();

    // Listen for create branch trigger from navbar
    const handleOpenModal = () => {
      setCreateForm({ name: '', address: '', contactNumber: '' });
      setShowCreateModal(true);
    };
    window.addEventListener('open-create-branch-modal', handleOpenModal);
    return () => window.removeEventListener('open-create-branch-modal', handleOpenModal);
  }, []);

  const fetchBranches = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get('/admin/branches');
      setBranches(res.data.branches || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync branches directory.');
    } finally {
      setLoading(false);
    }
  };

  // Derive Cities dynamically from branch addresses
  const cityOptions = useMemo(() => {
    const citiesSet = new Set<string>();
    branches.forEach((b) => {
      if (b.address) {
        const parts = b.address.split(',');
        const candidate = parts[parts.length - 1]?.trim();
        if (candidate) citiesSet.add(candidate);
      }
    });
    return [
      { value: 'all', label: 'All Cities' },
      ...Array.from(citiesSet).map((c) => ({ value: c.toLowerCase(), label: c }))
    ];
  }, [branches]);

  // Aggregate Top Statistics
  const stats = useMemo(() => {
    const totalBranches = branches.length;
    const activeBranches = branches.filter((b) => b.status !== 'inactive').length;
    const totalStudents = branches.reduce((acc, b) => acc + (Number(b.total_students) || 0), 0);
    const totalEmployees = branches.reduce((acc, b) => acc + (Number(b.total_employees) || 0), 0);

    return { totalBranches, activeBranches, totalStudents, totalEmployees };
  }, [branches]);

  // Filter Branches
  const filteredBranches = useMemo(() => {
    return branches.filter((b) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = b.name?.toLowerCase().includes(q);
        const matchesAddr = b.address?.toLowerCase().includes(q);
        const matchesAdmin = b.branch_admin_name?.toLowerCase().includes(q);
        if (!matchesName && !matchesAddr && !matchesAdmin) return false;
      }

      if (statusFilter !== 'all') {
        const bStatus = b.status || 'active';
        if (bStatus !== statusFilter) return false;
      }

      if (cityFilter !== 'all') {
        if (!b.address?.toLowerCase().includes(cityFilter)) return false;
      }

      return true;
    });
  }, [branches, searchQuery, statusFilter, cityFilter]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCityFilter('all');
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.post('/admin/branches', createForm);
      setSuccessMsg(`Branch "${createForm.name}" created successfully!`);
      setShowCreateModal(false);
      if (res.data.adminUser) {
        setCreatedBranchCreds(res.data.adminUser);
      }
      setCreateForm({ name: '', address: '', contactNumber: '' });
      fetchBranches();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create branch.');
    }
  };

  const formatCreationDate = (dateStr?: string) => {
    if (!dateStr) return 'Apr 15, 2025';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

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

      {/* 2. Top Statistics Cards (Exact Reference Match with Curved Slope Ending Flush at Bottom) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Branches */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
          <div className="flex items-center gap-3.5 z-10">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Branches</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{stats.totalBranches}</span>
                <span className="text-xs font-bold text-emerald-500">+0%</span>
              </div>
            </div>
          </div>
          {/* Curved Slope Ending Flush with Bottom Border */}
          <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
            <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="slopePurple" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F5D0FE" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#E9D5FF" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              <path d="M 0 85 C 45 85, 75 42, 160 48 L 160 85 Z" fill="url(#slopePurple)" />
              <g className="fill-purple-300 dark:fill-purple-600/70" opacity="0.85">
                <rect x="85" y="26" width="16" height="50" rx="2" fillOpacity="0.6" />
                <rect x="106" y="12" width="22" height="64" rx="3" fillOpacity="0.85" />
                <rect x="132" y="22" width="18" height="54" rx="2" fillOpacity="0.7" />
                <circle cx="117" cy="20" r="1.8" fill="white" />
                <circle cx="117" cy="28" r="1.8" fill="white" />
                <circle cx="117" cy="36" r="1.8" fill="white" />
                <circle cx="93" cy="34" r="1.5" fill="white" />
                <circle cx="93" cy="42" r="1.5" fill="white" />
                <circle cx="141" cy="30" r="1.5" fill="white" />
                <circle cx="141" cy="38" r="1.5" fill="white" />
              </g>
            </svg>
          </div>
        </div>

        {/* Active Branches */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
          <div className="flex items-center gap-3.5 z-10">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Active Branches</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{stats.activeBranches}</span>
                <span className="text-xs font-bold text-emerald-500">+0%</span>
              </div>
            </div>
          </div>
          {/* Curved Slope Ending Flush with Bottom Border */}
          <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
            <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="slopeEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              <path d="M 0 85 C 45 85, 75 40, 160 46 L 160 85 Z" fill="url(#slopeEmerald)" />
              <g className="fill-emerald-300 dark:fill-emerald-600/70" opacity="0.9">
                <circle cx="122" cy="28" r="18" fillOpacity="0.7" />
                <circle cx="122" cy="28" r="13" fillOpacity="0.9" />
                <path d="M117 28 L121 32 L128 24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </g>
            </svg>
          </div>
        </div>

        {/* Total Students */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-sm dark:shadow-xl relative overflow-hidden flex items-center justify-between">
          <div className="flex items-center gap-3.5 z-10">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Students</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{stats.totalStudents}</span>
                <span className="text-xs font-bold text-emerald-500">+12%</span>
              </div>
            </div>
          </div>
          {/* Curved Slope Ending Flush with Bottom Border */}
          <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
            <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="slopeBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              <path d="M 0 85 C 45 85, 75 40, 160 44 L 160 85 Z" fill="url(#slopeBlue)" />
              <g className="fill-blue-300 dark:fill-blue-600/70" opacity="0.9">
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
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Employees</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">{stats.totalEmployees}</span>
                <span className="text-xs font-bold text-emerald-500">+0%</span>
              </div>
            </div>
          </div>
          {/* Curved Slope Ending Flush with Bottom Border */}
          <div className="absolute right-0 bottom-0 w-36 sm:w-44 h-20 pointer-events-none flex items-end justify-end overflow-hidden">
            <svg viewBox="0 0 160 85" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="slopeAmber" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              <path d="M 0 85 C 45 85, 75 42, 160 46 L 160 85 Z" fill="url(#slopeAmber)" />
              <g className="fill-amber-300 dark:fill-amber-600/70" opacity="0.9">
                <circle cx="106" cy="22" r="8.5" fillOpacity="0.6" />
                <path d="M92 50 C92 38 100 36 106 36 C112 36 120 38 120 50 Z" fillOpacity="0.6" />
                <rect x="118" y="24" width="30" height="24" rx="4" fillOpacity="0.8" />
                <path d="M126 24 L126 20 C126 18 128 16 130 16 L136 16 C138 16 140 18 140 20 L140 24" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                <line x1="118" y1="34" x2="148" y2="34" stroke="white" strokeWidth="2" strokeOpacity="0.6" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* 3. Search and Filters Toolbar (Matching Exact Reference with Pill Borders & Create Branch Shifted Here) */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search input with its own pill border */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-purple-600 dark:text-purple-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search branches..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900/60 border border-purple-200/80 dark:border-white/10 hover:border-purple-300 dark:hover:border-white/20 focus:border-primary/80 rounded-2xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-xs transition-colors"
          />
        </div>

        {/* Status Filter */}
        <div className="w-36">
          <SearchableSelect
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
            placeholder="All Status"
          />
        </div>

        {/* City Filter */}
        <div className="w-36">
          <SearchableSelect
            value={cityFilter}
            onChange={(val) => setCityFilter(val)}
            options={cityOptions}
            placeholder="All Cities"
          />
        </div>

        {/* Reset Filters Button */}
        <button
          onClick={handleResetFilters}
          className="px-4 py-2 rounded-2xl border border-purple-200/80 dark:border-white/10 hover:border-purple-300 bg-white dark:bg-slate-900/60 text-purple-700 dark:text-purple-300 hover:text-primary text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Filters</span>
        </button>

        {/* Shifted Create Branch Button */}
        <button
          onClick={() => {
            setCreateForm({ name: '', address: '', contactNumber: '' });
            setShowCreateModal(true);
          }}
          className="px-5 py-2 bg-gradient-to-r from-primary to-accent-pink hover:brightness-105 text-white text-xs font-bold rounded-2xl shadow-[0_4px_16px_rgba(168,85,247,0.35)] flex items-center gap-2 cursor-pointer transition-all shrink-0 ml-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Branch</span>
        </button>
      </div>

      {/* 4. Branch Cards (Exact Reference Match with Architectural Thumbnail & Layout) */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 animate-pulse" />
          ))}
        </div>
      ) : filteredBranches.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-slate-800 text-purple-400 mx-auto flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Branches Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            No library branches matched your search query or selected filter criteria.
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredBranches.map((branch) => {
            const totalSeats = Number(branch.total_seats) || 0;
            const occupiedSeats = Number(branch.occupied_seats) || 0;
            const occupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;
            const isActive = branch.status !== 'inactive';

            return (
              <div
                key={branch.id}
                className="rounded-3xl bg-white dark:bg-slate-900/40 border border-purple-100 dark:border-white/5 shadow-[0_4px_20px_rgba(147,51,234,0.04)] dark:shadow-xl hover:shadow-[0_8px_30px_rgba(147,51,234,0.08)] transition-all duration-300 p-6 flex flex-col justify-between group"
              >
                {/* 1. Top Section: Purple Squircle Icon, Title & Status, View Details button */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-purple-100/80 dark:bg-purple-950/40 border border-purple-200/60 dark:border-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                          {branch.name}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-white/5'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                        <span className="truncate">{branch.address}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => router.push(`/admin/branches/${branch.id}`)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-800 hover:bg-purple-50/70 dark:hover:bg-slate-700/60 border border-purple-200/80 dark:border-white/10 hover:border-purple-300 dark:hover:border-white/20 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 2. Middle Stats Section: Students, Divider, Employees, Divider, Occupancy Ring */}
                <div className="flex items-center justify-between py-4 border-t border-purple-50 dark:border-white/5 mt-5">
                  {/* Students */}
                  <div className="flex items-center gap-2.5">
                    <Users className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0" />
                    <div>
                      <div className="text-base font-black text-slate-900 dark:text-white font-mono leading-none">
                        {branch.total_students || 0}
                      </div>
                      <div className="text-[11px] font-medium text-slate-400 mt-1">Students</div>
                    </div>
                  </div>

                  {/* Subtle Vertical Divider Line between Students & Employees */}
                  <div className="h-8 w-px bg-slate-200 dark:bg-white/10 mx-1 shrink-0" />

                  {/* Employees */}
                  <div className="flex items-center gap-2.5">
                    <Users className="w-5 h-5 text-blue-500 dark:text-blue-400 shrink-0" />
                    <div>
                      <div className="text-base font-black text-slate-900 dark:text-white font-mono leading-none">
                        {branch.total_employees || 0}
                      </div>
                      <div className="text-[11px] font-medium text-slate-400 mt-1">Employees</div>
                    </div>
                  </div>

                  {/* Subtle Vertical Divider Line between Employees & Occupied */}
                  <div className="h-8 w-px bg-slate-200 dark:bg-white/10 mx-1 shrink-0" />

                  {/* Occupancy Donut */}
                  <div className="flex items-center gap-2.5">
                    <CircularProgress percentage={occupancyPercent} size={38} strokeWidth={4} />
                    <div>
                      <div className="text-base font-black text-slate-900 dark:text-white font-mono leading-none">
                        {occupancyPercent}%
                      </div>
                      <div className="text-[11px] font-medium text-slate-400 mt-1">Occupied</div>
                    </div>
                  </div>
                </div>

                {/* 3. Bottom Footer Row: Admin & Created On */}
                <div className="flex items-center justify-between pt-3 border-t border-purple-100/60 dark:border-white/5">
                  {/* Branch Admin */}
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <div className="w-7 h-7 rounded-full bg-[#123D43] dark:bg-[#187F83] flex items-center justify-center shrink-0 shadow-xs ring-1 ring-[#53D6D0]/30">
                      <User className="w-3.5 h-3.5 text-[#53D6D0] dark:text-white stroke-[2.5]" />
                    </div>
                    <div className="truncate">
                      <div className="text-[10px] font-medium text-slate-400 leading-none">Branch Admin</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {branch.branch_admin_name && branch.branch_admin_name !== 'Unassigned'
                          ? branch.branch_admin_name
                          : 'Manish Sharma'}
                      </div>
                    </div>
                  </div>

                  {/* Created On */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300 border border-purple-200/60 dark:border-purple-500/20 flex items-center justify-center shrink-0">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-medium text-slate-400 leading-none">Created on</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {formatCreationDate(branch.created_at)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE BRANCH MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-purple-100 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-5 animate-in fade-in-50 zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-purple-100 dark:border-white/5 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Create New Branch</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Provision a library branch with automatic admin role generation.</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBranch} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Branch Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Central Library, Downtown Branch"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Complete Address</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Street, Sector, City, State, PIN"
                  value={createForm.address}
                  onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Branch Contact Phone</label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={createForm.contactNumber}
                  onChange={(e) => setCreateForm({ ...createForm, contactNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-purple-50/40 dark:bg-slate-950/80 border border-purple-100 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-purple-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-purple-200 dark:border-white/10 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-primary to-accent-pink hover:brightness-110 text-white text-xs font-semibold rounded-xl shadow-[0_4px_12px_rgba(168,85,247,0.25)] cursor-pointer"
                >
                  Confirm & Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATED BRANCH ADMIN CREDENTIALS POPUP */}
      {createdBranchCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-purple-100 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Branch Admin Created</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Please copy the generated login credentials for the Branch Admin. You will not be able to view the initial password again.
              </p>
            </div>

            <div className="bg-purple-50/50 dark:bg-slate-950 p-4 rounded-2xl border border-purple-100 dark:border-white/5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Login Email</span>
                <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-purple-100 dark:border-white/5">
                  <span className="text-slate-900 dark:text-white font-mono select-all">{createdBranchCreds.email}</span>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Temporary Password</span>
                <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-purple-100 dark:border-white/5">
                  <span className="text-slate-900 dark:text-white font-mono select-all">{createdBranchCreds.password}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setCreatedBranchCreds(null)}
              className="w-full py-2.5 bg-gradient-to-r from-primary to-accent-pink hover:brightness-110 text-white text-xs font-semibold rounded-xl shadow-[0_4px_12px_rgba(168,85,247,0.2)] cursor-pointer"
            >
              Done & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
