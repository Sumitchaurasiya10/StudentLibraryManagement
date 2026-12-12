'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Building2,
  ArrowLeft,
  GitBranch,
  Users,
  GraduationCap,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
  XCircle,
  Shield,
  Layers,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from 'lucide-react';
import apiClient from '../../../../lib/api-client';

export default function OrganizationDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.id as string;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'branches' | 'users' | 'settings'>('branches');

  // Password Visibility & Reset States
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [resetModalUser, setResetModalUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const togglePasswordVisibility = (userId: string) => {
    setShowPasswordMap((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalUser || !newPassword) return;

    try {
      setResetLoading(true);
      setResetError('');
      setResetSuccess('');

      const res = await apiClient.patch(`/platform/organizations/${orgId}/users/${resetModalUser.id}/password`, {
        new_password: newPassword,
      });

      if (res.data.success) {
        setResetSuccess(res.data.message || 'Password reset successfully!');
        setNewPassword('');
        fetchDetails();
        setTimeout(() => {
          setResetModalUser(null);
          setResetSuccess('');
        }, 1500);
      } else {
        setResetError(res.data.message || 'Failed to reset password.');
      }
    } catch (err: any) {
      setResetError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setResetLoading(false);
    }
  };

  useEffect(() => {
    if (orgId) {
      fetchDetails();
    }
  }, [orgId]);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get(`/platform/organizations/${orgId}`);
      if (res.data.success) {
        setData(res.data.data);
      } else {
        setError(res.data.message || 'Failed to load organization details');
      }
    } catch (err: any) {
      console.error('Fetch org details error:', err);
      setError(err.response?.data?.message || 'Failed to load organization details');
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      await apiClient.patch(`/platform/organizations/${orgId}/status`, { status: nextStatus });
      fetchDetails();
    } catch (err) {
      console.error('Status toggle error:', err);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto animate-pulse">
        <div className="h-6 bg-slate-900 rounded-lg w-1/6" />
        <div className="h-24 bg-slate-900 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-slate-900 rounded-2xl" />
          <div className="h-32 bg-slate-900 rounded-2xl" />
          <div className="h-32 bg-slate-900 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-7xl mx-auto text-center py-16 space-y-4">
        <p className="text-rose-400 text-sm">{error || 'Organization not found.'}</p>
        <Link href="/platform/organizations" className="text-indigo-400 text-xs font-semibold hover:underline">
          ← Back to Organizations
        </Link>
      </div>
    );
  }

  const { organization: org, branches, users, metrics } = data;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top Navigation */}
      <div>
        <Link
          href="/platform/organizations"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Organizations</span>
        </Link>

        {/* Banner Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-indigo-600/20 border border-indigo-500/30 rounded-2xl flex items-center justify-center text-indigo-400 shrink-0">
              <Building2 className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-white">{org.name}</h1>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 capitalize ${
                  org.status === 'active' || !org.status
                    ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                    : org.status === 'suspended'
                    ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
                    : 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                }`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {org.status || 'active'}
                </span>
              </div>
              <p className="text-xs font-mono text-indigo-400 mt-1 flex items-center gap-2">
                <span>{org.subdomain}.mylibrary.com</span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400 font-sans capitalize">{org.plan_tier || 'standard'} Tier</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => toggleStatus(org.status || 'active')}
              className={`text-xs font-semibold px-4 py-2.5 rounded-xl border transition-all ${
                org.status === 'active' || !org.status
                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
              }`}
            >
              {org.status === 'active' || !org.status ? 'Deactivate Tenant' : 'Activate Tenant'}
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl flex items-center justify-center shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Branches</p>
            <h3 className="text-xl font-bold text-white mt-0.5">
              {metrics.totalBranches} <span className="text-xs text-slate-500 font-normal">/ {org.max_branches || 5}</span>
            </h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Students</p>
            <h3 className="text-xl font-bold text-white mt-0.5">
              {metrics.totalStudents} <span className="text-xs text-slate-500 font-normal">/ {org.max_students || 500}</span>
            </h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">System Users</p>
            <h3 className="text-xl font-bold text-white mt-0.5">{metrics.totalUsers}</h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-xl flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Registered</p>
            <h3 className="text-sm font-semibold text-white mt-0.5">
              {new Date(org.created_at).toLocaleDateString()}
            </h3>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-800 flex items-center gap-6">
        <button
          onClick={() => setActiveTab('branches')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'branches'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <GitBranch className="w-4 h-4" />
          <span>Branches ({branches.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'users'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Users & Admins ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'settings'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Organization Details</span>
        </button>
      </div>

      {/* Tab Content: Branches */}
      {activeTab === 'branches' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {branches.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">No branches configured for this organization.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">Branch Name</th>
                    <th className="px-5 py-3.5">Address</th>
                    <th className="px-5 py-3.5">Contact Number</th>
                    <th className="px-5 py-3.5 text-right">Created Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {branches.map((b: any) => (
                    <tr key={b.id} className="hover:bg-slate-800/40 transition-all">
                      <td className="px-5 py-4 font-semibold text-white">{b.name}</td>
                      <td className="px-5 py-4 text-xs text-slate-400">{b.address || '—'}</td>
                      <td className="px-5 py-4 text-xs font-mono text-slate-300">{b.contact_number || '—'}</td>
                      <td className="px-5 py-4 text-right text-xs text-slate-400">
                        {new Date(b.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Users */}
      {activeTab === 'users' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {users.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">No users registered for this organization.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">User Name</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Email Address</th>
                    <th className="px-5 py-3.5">Mobile</th>
                    <th className="px-5 py-3.5">Password</th>
                    <th className="px-5 py-3.5">Created Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {users.map((u: any) => {
                    const isPasswordVisible = !!showPasswordMap[u.id];
                    const displayedPassword = isPasswordVisible
                      ? (u.initial_password || 'Not Recorded')
                      : '••••••••';

                    return (
                      <tr key={u.id} className="hover:bg-slate-800/40 transition-all">
                        <td className="px-5 py-4 font-semibold text-white">{u.name}</td>
                        <td className="px-5 py-4">
                          <span className="px-2.5 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-xs font-medium">
                            {u.role_name}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-300">{u.email}</td>
                        <td className="px-5 py-4 text-xs font-mono text-slate-400">{u.mobile || '—'}</td>
                        <td className="px-5 py-4 text-xs">
                          <div className="inline-flex items-center gap-2 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                            <span
                              className={
                                isPasswordVisible
                                  ? u.initial_password
                                    ? 'text-indigo-400 font-bold font-mono'
                                    : 'text-amber-400 italic text-xs font-sans'
                                  : 'text-slate-400 font-mono'
                              }
                            >
                              {displayedPassword}
                            </span>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(u.id)}
                              className="text-slate-400 hover:text-white transition-colors p-0.5 rounded"
                              title={isPasswordVisible ? 'Hide Password' : 'Show Password'}
                            >
                              {isPasswordVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-400">
                          {new Date(u.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setResetModalUser(u);
                              setNewPassword('');
                              setResetError('');
                              setResetSuccess('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600/20 text-indigo-400 text-xs font-semibold rounded-lg transition-all"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset Password</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Settings & Specs */}
      {activeTab === 'settings' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
          <h3 className="text-base font-bold text-white">Organization Configuration & Contact</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <Mail className="w-4 h-4 text-indigo-400" />
                <span>Contact Email</span>
              </div>
              <p className="text-white font-medium">{org.contact_email || 'Not provided'}</p>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <Phone className="w-4 h-4 text-emerald-400" />
                <span>Contact Phone</span>
              </div>
              <p className="text-white font-medium">{org.contact_phone || 'Not provided'}</p>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <GitBranch className="w-4 h-4 text-sky-400" />
                <span>Branch Limit</span>
              </div>
              <p className="text-white font-medium">{org.max_branches || 5} Max Allowed Branches</p>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span>Student Capacity Limit</span>
              </div>
              <p className="text-white font-medium">{org.max_students || 500} Max Allowed Students</p>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-indigo-400" />
                  <span>Reset User Password</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Updating password for <strong className="text-white">{resetModalUser.name}</strong> ({resetModalUser.email})
                </p>
              </div>
              <button
                onClick={() => setResetModalUser(null)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            {resetError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl">
                {resetError}
              </div>
            )}

            {resetSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl">
                {resetSuccess}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showModalPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 6 chars)"
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-800 text-slate-400 text-xs font-semibold hover:bg-slate-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading || !newPassword}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all disabled:opacity-50"
                >
                  {resetLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
