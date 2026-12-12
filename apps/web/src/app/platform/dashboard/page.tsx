'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  GitBranch,
  Users,
  GraduationCap,
  ArrowRight,
  Plus,
} from 'lucide-react';
import apiClient from '../../../lib/api-client';

export default function PlatformDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/platform/stats');
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch platform stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-slate-900 rounded-lg w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-900 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Title & Action Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Platform Overview</h1>
          <p className="text-sm text-slate-400 mt-1">Real-time multi-tenant health & client metrics</p>
        </div>

        <Link
          href="/platform/organizations"
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Organization</span>
        </Link>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total Clients</p>
            <h3 className="text-2xl font-extrabold text-white mt-0.5">{stats?.totalOrganizations || 0}</h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Active Tenants</p>
            <h3 className="text-2xl font-extrabold text-emerald-400 mt-0.5">{stats?.activeOrganizations || 0}</h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-xl flex items-center justify-center shrink-0">
            <GitBranch className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total Branches</p>
            <h3 className="text-2xl font-extrabold text-white mt-0.5">{stats?.totalBranches || 0}</h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Enrolled Students</p>
            <h3 className="text-2xl font-extrabold text-white mt-0.5">{stats?.totalStudents || 0}</h3>
          </div>
        </div>
      </div>

      {/* Recent Organizations Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">Recent Client Registrations</h2>
          <Link href="/platform/organizations" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats?.recentOrganizations?.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            No client organizations registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Subdomain</th>
                  <th className="px-4 py-3">Plan Tier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {stats?.recentOrganizations?.map((org: any) => (
                  <tr key={org.id} className="hover:bg-slate-800/40 transition-all">
                    <td className="px-4 py-3.5 font-medium text-white">{org.name}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-indigo-400">{org.subdomain}.mylibrary.com</td>
                    <td className="px-4 py-3.5">
                      <span className="capitalize px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-full text-xs font-medium text-slate-200">
                        {org.plan_tier}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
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
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-slate-400">
                      {new Date(org.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
