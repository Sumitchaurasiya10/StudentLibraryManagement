'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  MoreVertical,
  X,
  UserCheck,
  Globe,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import apiClient from '../../../lib/api-client';

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    subdomain: '',
    contact_email: '',
    contact_phone: '',
    plan_tier: 'standard',
    max_branches: 5,
    max_students: 500,
    admin_name: '',
    admin_email: '',
    admin_password: '',
  });

  useEffect(() => {
    fetchOrgs();
  }, [search, statusFilter]);

  const fetchOrgs = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/platform/organizations', {
        params: { search, status: statusFilter }
      });
      if (res.data.success) {
        setOrgs(res.data.data.organizations || []);
      }
    } catch (err) {
      console.error('Failed to fetch organizations:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await apiClient.post('/platform/organizations', formData);
      if (res.data.success) {
        setIsModalOpen(false);
        setFormData({
          name: '',
          subdomain: '',
          contact_email: '',
          contact_phone: '',
          plan_tier: 'standard',
          max_branches: 5,
          max_students: 500,
          admin_name: '',
          admin_email: '',
          admin_password: '',
        });
        fetchOrgs();
      }
    } catch (err: any) {
      console.error('Failed to create organization:', err);
      setError(err.response?.data?.message || 'Failed to create organization. Check fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      await apiClient.patch(`/platform/organizations/${id}/status`, { status: nextStatus });
      fetchOrgs();
    } catch (err) {
      console.error('Status toggle error:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Client Organizations</h1>
          <p className="text-sm text-slate-400 mt-1">Manage tenant accounts, limits, and Client Admins</p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Organization</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, subdomain, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Organizations Data Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Loading organizations...</div>
        ) : orgs.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">No organization records match your filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3.5">Organization</th>
                  <th className="px-5 py-3.5">Subdomain</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Branches</th>
                  <th className="px-5 py-3.5">Students</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {orgs.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-800/40 transition-all">
                    <td className="px-5 py-4">
                      <Link href={`/platform/organizations/${org.id}`} className="group block">
                        <p className="font-semibold text-white group-hover:text-indigo-400 transition-colors">{org.name}</p>
                        <span className="text-[10px] text-slate-500 capitalize">{org.plan_tier || 'standard'} plan</span>
                      </Link>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-indigo-400">
                      {org.subdomain}.mylibrary.com
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400">
                      <div>{org.contact_email || '—'}</div>
                      <div className="text-[10px] text-slate-500">{org.contact_phone}</div>
                    </td>
                    <td className="px-5 py-4 font-semibold text-white">
                      {org.branch_count} <span className="text-xs text-slate-500 font-normal">/ {org.max_branches || 5}</span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-white">
                      {org.student_count} <span className="text-xs text-slate-500 font-normal">/ {org.max_students || 500}</span>
                    </td>
                    <td className="px-5 py-4">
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
                    <td className="px-5 py-4 text-right flex items-center justify-end gap-2">
                      <Link
                        href={`/platform/organizations/${org.id}`}
                        className="text-xs font-semibold px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition-all"
                      >
                        Details
                      </Link>
                      <button
                        onClick={() => toggleStatus(org.id, org.status || 'active')}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                          org.status === 'active' || !org.status
                            ? 'bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20'
                            : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                        }`}
                      >
                        {org.status === 'active' || !org.status ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Create Organization */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-400" />
                <span>Register New Organization & Client Admin</span>
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateOrg} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Organization Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Apex Study Library"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Subdomain Slug</label>
                  <input
                    type="text"
                    required
                    placeholder="apex-library"
                    value={formData.subdomain}
                    onChange={(e) => {
                      const cleanSlug = e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                      setFormData({ ...formData, subdomain: cleanSlug });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-mono focus:border-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">Only lowercase letters, numbers, and hyphens</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    required
                    placeholder="info@apexlibrary.com"
                    value={formData.contact_email}
                    onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    placeholder="+919876543210"
                    value={formData.contact_phone}
                    onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Plan Tier</label>
                  <select
                    value={formData.plan_tier}
                    onChange={(e) => setFormData({ ...formData, plan_tier: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  >
                    <option value="basic">Basic</option>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Max Branches</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.max_branches}
                    onChange={(e) => setFormData({ ...formData, max_branches: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Max Students</label>
                  <input
                    type="number"
                    min="10"
                    value={formData.max_students}
                    onChange={(e) => setFormData({ ...formData, max_students: parseInt(e.target.value) || 10 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="border-t border-slate-800 pt-4 mt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400 mb-3">Initial Client Admin Account</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Admin Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Vikram Singh"
                      value={formData.admin_name}
                      onChange={(e) => setFormData({ ...formData, admin_name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Admin Email</label>
                    <input
                      type="email"
                      required
                      placeholder="admin@apexlibrary.com"
                      value={formData.admin_email}
                      onChange={(e) => setFormData({ ...formData, admin_email: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Admin Password</label>
                    <div className="relative">
                      <input
                        type={showAdminPassword ? 'text' : 'password'}
                        required
                        placeholder="••••••••"
                        value={formData.admin_password}
                        onChange={(e) => setFormData({ ...formData, admin_password: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 pr-9 text-white focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword(!showAdminPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-slate-400 hover:text-white font-medium text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-xs shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
