'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import {
  User,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Save,
  Info,
  Eye,
  EyeOff,
  Coins,
  Printer,
  Calendar,
  Shield,
  Lock,
  Edit,
  Globe,
  Fingerprint,
  X,
  Check
} from 'lucide-react';

export default function ProfilePage() {
  const { user, refreshUserSession } = useAuth();
  
  // Profile details state (fetched from backend)
  const [profile, setProfile] = useState<{
    id?: string;
    name: string;
    email: string;
    mobile: string;
    role_name?: string;
    roleName?: string;
    branch_name?: string | null;
    branchName?: string | null;
    is_active?: boolean;
    created_at?: string;
  } | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Active tab state (Overview, Security, Payslips)
  const [activeTab, setActiveTab] = useState<'overview' | 'security' | 'payslips'>('overview');

  // Edit profile modal state
  const [showEditModal, setShowEditModal] = useState(false);

  // UI States
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payslips, setPayslips] = useState<any[]>([]);

  useEffect(() => {
    fetchProfile();
    if (user && user.role !== 'Student') {
      fetchSelfPayslips();
    }
  }, [user]);

  const fetchSelfPayslips = async () => {
    try {
      const res = await apiClient.get('/admin/payroll/payslips');
      if (res.data.success) {
        setPayslips(res.data.payslips || []);
      }
    } catch (err) {
      console.error('Failed to fetch self payslips:', err);
    }
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get('/auth/profile');
      if (res.data.success) {
        const data = res.data.profile;
        setProfile({
          ...data,
          roleName: data.role_name || data.roleName || user?.role || 'Admin',
          branchName: data.branch_name || data.branchName || null,
        });
        setName(data.name || '');
        setMobile(data.mobile || '');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to fetch profile settings from API.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setUpdating(true);
      const payload: any = { name, mobile };

      const res = await apiClient.put('/auth/profile', payload);
      
      if (res.data.success) {
        setSuccessMsg('Your profile details have been updated successfully.');
        setShowEditModal(false);
        
        // Refresh local user context
        if (refreshUserSession) {
          await refreshUserSession();
        }
        
        // Refresh component state
        await fetchProfile();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile details.');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!password) {
      setErrorMsg('Please enter a new password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    try {
      setUpdatingPassword(true);
      const res = await apiClient.put('/auth/profile', { password });
      
      if (res.data.success) {
        setSuccessMsg('Your password has been changed successfully.');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const formatCreatedDate = (dateStr?: string) => {
    if (!dateStr) return 'June 16, 2026';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-[#526A6D] dark:text-[#91AAA7] text-xs flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-[#187F83] border-t-transparent rounded-full animate-spin"></div>
        <span className="font-medium">Retrieving profile credentials...</span>
      </div>
    );
  }

  const roleDisplay = profile?.role_name || profile?.roleName || user?.role || 'Super Admin';
  const branchDisplay = profile?.branch_name || profile?.branchName || (roleDisplay === 'Super Admin' ? 'Global (Super Admin)' : 'Downtown Library');
  const createdDateDisplay = formatCreatedDate(profile?.created_at);
  const isActive = profile?.is_active ?? true;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Success / Error Feedback Alerts */}
      {(errorMsg || successMsg) && (
        <div className="space-y-2">
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/20 text-[#C65353] dark:text-red-200 text-xs sm:text-sm flex items-center gap-3 animate-fadeIn">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/20 text-[#16866B] dark:text-emerald-200 text-xs sm:text-sm flex items-center gap-3 animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* 3. Hero Identity Card (Compact, Balanced Height) */}
      <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
          {/* Avatar with cyan ring */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#123D43] via-[#187F83] to-[#53D6D0] p-0.5 sm:p-1 shadow-md shrink-0">
            <div className="w-full h-full rounded-[14px] sm:rounded-[20px] bg-[#123D43] flex items-center justify-center text-white text-2xl sm:text-3xl font-black font-mono">
              {profile?.name ? profile.name.charAt(0).toUpperCase() : 'A'}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-[#172C30] dark:text-[#EDF7F5]">
                {profile?.name}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#D8F0EC] dark:bg-[#203A41] text-[#123D43] dark:text-[#53D6D0] border border-[#DCE8E5] dark:border-[#315057]">
                {roleDisplay}
              </span>
            </div>

            <p className="text-xs text-[#526A6D] dark:text-[#91AAA7] flex items-center gap-1.5 font-medium">
              <Mail className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span>{profile?.email}</span>
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[#718589] dark:text-[#91AAA7]">
              <span className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <strong className="text-[#172C30] dark:text-[#EDF7F5]">{branchDisplay}</strong>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Member since {createdDateDisplay}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
          <button
            onClick={() => setShowEditModal(true)}
            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <Edit className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* 4. Three Summary Metric Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-1">
          <p className="text-[10px] uppercase font-bold text-[#718589] dark:text-[#91AAA7] tracking-wider">Account Status</p>
          <p className="text-sm sm:text-base font-bold text-[#16866B] dark:text-[#50C7A1] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#16866B] dark:text-[#50C7A1]" />
            <span>{isActive ? 'Active Account' : 'Disabled'}</span>
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-1">
          <p className="text-[10px] uppercase font-bold text-[#718589] dark:text-[#91AAA7] tracking-wider">Assigned Scope</p>
          <p className="text-sm sm:text-base font-bold text-[#172C30] dark:text-[#EDF7F5] truncate" title={branchDisplay}>
            {branchDisplay}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-1">
          <p className="text-[10px] uppercase font-bold text-[#718589] dark:text-[#91AAA7] tracking-wider">Role Access Level</p>
          <p className="text-sm sm:text-base font-bold text-[#187F83] dark:text-[#53D6D0] font-mono truncate" title={roleDisplay}>
            {roleDisplay}
          </p>
        </div>
      </div>

      {/* 5. Section Tabs Navigation */}
      <div className="flex items-center gap-2 p-1.5 bg-[#EDF4F2] dark:bg-[#14282E] rounded-2xl border border-[#DCE8E5] dark:border-[#315057] overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
            activeTab === 'overview'
              ? 'bg-[#123D43] text-white shadow-xs'
              : 'text-[#526A6D] dark:text-[#91AAA7] hover:text-[#172C30] dark:hover:text-white'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Account Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
            activeTab === 'security'
              ? 'bg-[#123D43] text-white shadow-xs'
              : 'text-[#526A6D] dark:text-[#91AAA7] hover:text-[#172C30] dark:hover:text-white'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Security & Credentials</span>
        </button>

        {user && user.role !== 'Student' && (
          <button
            onClick={() => setActiveTab('payslips')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === 'payslips'
                ? 'bg-[#123D43] text-white shadow-xs'
                : 'text-[#526A6D] dark:text-[#91AAA7] hover:text-[#172C30] dark:hover:text-white'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Payouts & Payslips</span>
            {payslips.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#53D6D0] text-[#123D43] font-bold">
                {payslips.length}
              </span>
            )}
          </button>
        )}
      </div>

      {/* 6. Section Content Panels */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card A: Personal & Contact Details */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#DCE8E5] dark:border-[#315057]">
                <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  Personal & Contact Details
                </h3>
                <button
                  onClick={() => setShowEditModal(true)}
                  className="text-xs font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Edit className="w-3 h-3" /> Edit
                </button>
              </div>

              <div className="divide-y divide-[#DCE8E5]/50 dark:divide-[#315057]/50 text-xs">
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Full Name
                  </span>
                  <span className="font-bold text-[#172C30] dark:text-[#EDF7F5] text-right">{profile?.name}</span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Email Address
                  </span>
                  <span className="font-mono font-medium text-[#172C30] dark:text-[#EDF7F5] text-right truncate max-w-[200px]" title={profile?.email}>
                    {profile?.email}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Mobile Phone
                  </span>
                  <span className="font-mono font-bold text-[#172C30] dark:text-[#EDF7F5] text-right">
                    {profile?.mobile || 'No mobile added'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Fingerprint className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Account ID
                  </span>
                  <span className="font-mono text-[11px] text-[#526A6D] dark:text-[#91AAA7] text-right">
                    {profile?.id || 'USR-2026-0001'}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Registration Date
                  </span>
                  <span className="font-medium text-[#172C30] dark:text-[#EDF7F5] text-right">
                    {createdDateDisplay}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card B: Role, RBAC & Scoping Info */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#DCE8E5] dark:border-[#315057]">
                <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  Role, RBAC & Scoping Info
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D8F0EC] dark:bg-[#203A41] text-[#123D43] dark:text-[#53D6D0] border border-[#DCE8E5] dark:border-[#315057]">
                  Verified Scope
                </span>
              </div>

              <div className="divide-y divide-[#DCE8E5]/50 dark:divide-[#315057]/50 text-xs">
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Assigned Role
                  </span>
                  <span className="font-mono font-bold text-[#187F83] dark:text-[#53D6D0] text-right">{roleDisplay}</span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Assigned Scope
                  </span>
                  <span className="font-semibold text-[#172C30] dark:text-[#EDF7F5] text-right">{branchDisplay}</span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    Access Permissions
                  </span>
                  <span className="font-medium text-[#16866B] dark:text-[#50C7A1] text-right">
                    {roleDisplay === 'Super Admin' ? 'All Branches (Unrestricted)' : `Restricted to ${branchDisplay}`}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-[#718589] dark:text-[#91AAA7] font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16866B] dark:text-[#50C7A1]" />
                    Account State
                  </span>
                  <span className="font-bold text-[#16866B] dark:text-[#50C7A1] text-right">
                    Active
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] text-xs text-[#526A6D] dark:text-[#B4CAC7] space-y-1 mt-4">
              <p className="font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 text-[11px]">
                <Info className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" /> Permission Scoping Note
              </p>
              <p className="leading-relaxed text-[11px]">
                Authenticated under <strong className="text-[#172C30] dark:text-white">{roleDisplay}</strong>. 
                {roleDisplay === 'Super Admin' ? (
                  <span> Possesses unrestricted administrative privileges across all library branches, members, seats, billing, and system configurations.</span>
                ) : (
                  <span> Access is scoped strictly to operations under <strong className="text-[#172C30] dark:text-white">{branchDisplay}</strong>.</span>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Security & Credentials Tab */}
      {activeTab === 'security' && (
        <div className="max-w-2xl p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-6">
          <div className="pb-4 border-b border-[#DCE8E5] dark:border-[#315057]">
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
              Security & Credentials
            </h3>
            <p className="text-xs text-[#526A6D] dark:text-[#91AAA7] mt-1">
              Update your account password to ensure your administrative session remains secure
            </p>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#526A6D] dark:text-[#91AAA7] uppercase tracking-wider">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter at least 6 characters"
                  className="w-full bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl pl-4 pr-10 py-2.5 text-xs sm:text-sm text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0] transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718589] hover:text-[#172C30] dark:hover:text-white transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#526A6D] dark:text-[#91AAA7] uppercase tracking-wider">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl pl-4 pr-10 py-2.5 text-xs sm:text-sm text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0] transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718589] hover:text-[#172C30] dark:hover:text-white transition-colors cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#EDF4F2] dark:bg-[#203A41] text-xs text-[#526A6D] dark:text-[#B4CAC7] space-y-1">
              <p className="font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" /> Password Security Tips
              </p>
              <p className="text-[11px] leading-relaxed">
                Use at least 8 characters with a mix of uppercase letters, numbers, and symbols. Never share your administrative credentials with unauthorized personnel.
              </p>
            </div>

            <div className="pt-4 border-t border-[#DCE8E5] dark:border-[#315057] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => { setPassword(''); setConfirmPassword(''); }}
                className="px-4 py-2.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-[#526A6D] dark:text-[#91AAA7] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] text-xs font-bold transition-all cursor-pointer"
              >
                Clear
              </button>
              <button
                type="submit"
                disabled={updatingPassword || !password}
                className="px-5 py-2.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                <span>{updatingPassword ? 'Updating Password...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payouts & Payslips Tab */}
      {activeTab === 'payslips' && user && user.role !== 'Student' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs space-y-6">
          <div className="pb-4 border-b border-[#DCE8E5] dark:border-[#315057]">
            <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
              My Payouts & Payslips History
            </h3>
            <p className="text-xs text-[#526A6D] dark:text-[#91AAA7] mt-1">
              Monthly compensation receipts and disbursement records
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-0 min-w-[700px]">
              <thead>
                <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Month</th>
                  <th className="py-4 px-4 whitespace-nowrap">Base Salary</th>
                  <th className="py-4 px-4 whitespace-nowrap">Allowances & Bonus</th>
                  <th className="py-4 px-4 whitespace-nowrap">Deductions</th>
                  <th className="py-4 px-4 whitespace-nowrap">Net Take-Home</th>
                  <th className="py-4 px-4 whitespace-nowrap">Status</th>
                  <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8E5]/50 dark:divide-[#315057]/50 text-xs">
                {payslips.map((p) => {
                  const totalDeds = Number(p.deductions || 0) + Number(p.leave_deduction || 0) + Number(p.advance_deduction || 0);
                  return (
                    <tr key={p.id} className="hover:bg-[#EDF4F2]/50 dark:hover:bg-[#203A41]/50 transition-colors whitespace-nowrap">
                      <td className="py-4 px-4 pl-6 font-bold text-[#172C30] dark:text-[#EDF7F5] whitespace-nowrap">{p.month_year}</td>
                      <td className="py-4 px-4 font-mono whitespace-nowrap">₹{Number(p.base_salary).toLocaleString('en-IN')}</td>
                      <td className="py-4 px-4 font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">+₹{(Number(p.allowances || 0) + Number(p.bonus || 0)).toLocaleString('en-IN')}</td>
                      <td className="py-4 px-4 font-mono text-red-500 dark:text-red-400 whitespace-nowrap">-₹{totalDeds.toLocaleString('en-IN')}</td>
                      <td className="py-4 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm whitespace-nowrap">₹{Number(p.net_salary).toLocaleString('en-IN')}</td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${
                          p.status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : p.status === 'approved'
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                            : p.status === 'pending'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                            : 'bg-red-500/10 text-red-500 dark:text-red-400 border-red-500/20'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                        <a
                          href={`/admin/payroll/payslip/${p.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EDF4F2] dark:bg-[#203A41] text-[#123D43] dark:text-[#EDF7F5] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#D8F0EC] transition-all cursor-pointer text-xs font-bold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>View / Print</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}

                {payslips.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#718589] dark:text-[#91AAA7]">
                      No payslip records generated for this account yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Edit Profile Modal (Triggered by Edit Profile button) */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowEditModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE8E5] dark:border-[#315057]">
              <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
                <Edit className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                Edit Profile Details
              </h3>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-1 rounded-lg text-[#718589] hover:text-[#172C30] dark:hover:text-white hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#526A6D] dark:text-[#91AAA7] uppercase tracking-wider">
                  Full Display Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amit Sharma"
                  className="w-full bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0] transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#526A6D] dark:text-[#91AAA7] uppercase tracking-wider">
                  Mobile Number
                </label>
                <input
                  type="text"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+919999999999"
                  className="w-full bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83] dark:focus:border-[#53D6D0] transition-colors font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#526A6D] dark:text-[#91AAA7] uppercase tracking-wider">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={profile?.email || ''}
                  className="w-full bg-[#EDF4F2]/50 dark:bg-[#14282E]/50 border border-[#DCE8E5] dark:border-[#315057] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#718589] dark:text-[#91AAA7] cursor-not-allowed font-mono"
                />
                <p className="text-[10px] text-[#718589] dark:text-[#91AAA7]">
                  Email address is permanently bound to account authentication.
                </p>
              </div>

              <div className="pt-3 border-t border-[#DCE8E5] dark:border-[#315057] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-[#526A6D] dark:text-[#91AAA7] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 py-2 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{updating ? 'Saving...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
