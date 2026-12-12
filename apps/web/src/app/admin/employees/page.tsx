'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Users,
  Plus,
  Trash2,
  Edit,
  AlertCircle,
  CheckCircle2,
  UserX,
  UserCheck,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
  Phone,
  CalendarDays,
  Lock,
  Building,
  Coins,
  CreditCard,
  Search,
  Clock
} from 'lucide-react';

export default function EmployeesPage() {
  const { user } = useAuth();
  const isSuperAdmin = (Array.isArray(user?.permissions) && user.permissions.includes('admin:all')) || user?.role === 'Super Admin';
  
  // Data lists
  const [employees, setEmployees] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state variables
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');

  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Employee Form State
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({
    name: '',
    email: '',
    mobile: '',
    roleId: '',
    password: '',
    branchId: '',
    salary: '',
    shiftType: 'day',
  });

  // Edit Employee Form State
  const [showEditEmployeeModal, setShowEditEmployeeModal] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [editEmployeeForm, setEditEmployeeForm] = useState({
    name: '',
    email: '',
    mobile: '',
    roleId: '',
    branchId: '',
    salary: '',
    shiftType: 'day',
  });

  // Details Modal State
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedEmployeeDetails, setSelectedEmployeeDetails] = useState<any | null>(null);

  useEffect(() => {
    fetchBaselineData();
  }, []);

  const fetchBaselineData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const empRes = await apiClient.get('/admin/employees');
      setEmployees(empRes.data.employees);

      const rolesRes = await apiClient.get('/admin/roles');
      setRoles(rolesRes.data.roles);

      const permRes = await apiClient.get('/admin/permissions');
      setPermissions(permRes.data.permissions);

      const branchRes = await apiClient.get('/admin/branches');
      setBranches(branchRes.data.branches);



      if (rolesRes.data.roles.length > 0) {
        const employeeRole = rolesRes.data.roles.find((r: any) => r.name === 'Employee');
        const defaultRoleId = isSuperAdmin ? rolesRes.data.roles[0].id : (employeeRole?.id || rolesRes.data.roles[0].id);
        setEmployeeForm(prev => ({ 
          ...prev, 
          roleId: defaultRoleId,
          branchId: user?.branchId || ''
        }));
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync employee catalogs from API.');
    } finally {
      setLoading(false);
    }
  };

  // Filter employee registry records so branch admins do not see Super Admin or Branch Admin listings
  const filteredEmployees = employees.filter(emp => {
    if (user?.role === 'Branch Admin') {
      if (emp.role_name === 'Branch Admin' || emp.role_name === 'Super Admin') {
        return false;
      }
    }
    if (search) {
      const q = search.toLowerCase();
      const nameMatch = emp.name?.toLowerCase().includes(q);
      const emailMatch = emp.email?.toLowerCase().includes(q);
      const mobileMatch = emp.mobile?.toLowerCase().includes(q);
      if (!nameMatch && !emailMatch && !mobileMatch) {
        return false;
      }
    }
    if (roleFilter && emp.role_id !== roleFilter) {
      return false;
    }
    if (statusFilter !== '') {
      const isFilterActive = statusFilter === 'active';
      if (emp.is_active !== isFilterActive) {
        return false;
      }
    }
    if (branchFilter && emp.branch_id !== branchFilter) {
      return false;
    }
    return true;
  });

  const openAddEmployee = () => {
    const employeeRole = roles.find((r: any) => r.name === 'Employee');
    const defaultRoleId = isSuperAdmin ? (roles[0]?.id || '') : (employeeRole?.id || '');
    setEmployeeForm({
      name: '',
      email: '',
      mobile: '',
      roleId: defaultRoleId,
      password: '',
      branchId: user?.branchId || '',
      salary: '',
      shiftType: 'day',
    });
    setShowPassword(false);
    setShowEmployeeModal(true);
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        ...employeeForm,
        branchId: employeeForm.branchId || null,
        salary: employeeForm.salary ? Number(employeeForm.salary) : 0
      };
      await apiClient.post('/admin/employees', payload);
      setSuccessMsg(`Employee account for '${employeeForm.name}' created successfully!`);
      setShowEmployeeModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to register employee.');
    }
  };

  const openEditEmployeeModal = (emp: any) => {
    setSelectedEmployeeId(emp.id);
    setEditEmployeeForm({
      name: emp.name,
      email: emp.email,
      mobile: emp.mobile,
      roleId: emp.role_id,
      branchId: emp.branch_id || '',
      salary: emp.salary !== undefined ? String(emp.salary) : '0',
      shiftType: emp.shift_type || 'day',
    });
    setShowEditEmployeeModal(true);
  };

  const handleEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedEmployeeId) return;
    try {
      const payload = {
        ...editEmployeeForm,
        branchId: editEmployeeForm.branchId || null,
        salary: editEmployeeForm.salary ? Number(editEmployeeForm.salary) : 0
      };
      await apiClient.put(`/admin/employees/${selectedEmployeeId}`, payload);
      setSuccessMsg(`Employee account for '${editEmployeeForm.name}' updated successfully!`);
      setShowEditEmployeeModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update employee details.');
    }
  };

  const toggleEmployeeStatus = async (id: string, currentStatus: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/admin/employees/${id}`, { isActive: !currentStatus });
      setSuccessMsg(`User access status changed successfully.`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to alter employee status.');
    }
  };

  const handleDeleteEmployee = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the account for ${name}?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/employees/${id}`);
      setSuccessMsg(`Deleted employee account: ${name}`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete employee account.');
    }
  };

  const openDetailsModal = (emp: any) => {
    setSelectedEmployeeDetails(emp);
    setShowDetailsModal(true);
  };



  const getRolePermissionsList = (roleId: string) => {
    const role = roles.find(r => r.id === roleId);
    if (!role) return [];
    if (role.name === 'Super Admin') return ['admin:all'];
    return role.permissions || [];
  };

  return (
    <div className="space-y-8">
      {/* Search, Filter & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 max-w-3xl">
          <div className="relative w-64">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="Search employees..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
            />
          </div>

          <div className="w-40">
            <SearchableSelect
              value={roleFilter}
              onChange={(val) => setRoleFilter(val)}
              options={[
                { value: '', label: 'All Roles' },
                ...roles.map(r => ({ value: r.id, label: r.name }))
              ]}
              placeholder="Filter Role"
            />
          </div>

          <div className="w-36">
            <SearchableSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'active', label: 'Active Only' },
                { value: 'inactive', label: 'Disabled Only' }
              ]}
              placeholder="Filter Status"
            />
          </div>

          {isSuperAdmin && (
            <div className="w-40">
              <SearchableSelect
                value={branchFilter}
                onChange={(val) => setBranchFilter(val)}
                options={[
                  { value: '', label: 'All Branches' },
                  ...branches.map(b => ({ value: b.id, label: b.name }))
                ]}
                placeholder="Filter Branch"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          <button
            onClick={openAddEmployee}
            className="px-4 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4.5 h-4.5" />
            <span>Add Employee</span>
          </button>
        </div>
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

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs">Synchronizing employee profiles...</div>
      ) : (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-0">
            <thead>
              <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Name</th>
                <th className="py-4 px-4 whitespace-nowrap">Contact</th>
                <th className="py-4 px-4 whitespace-nowrap">Branch</th>
                <th className="py-4 px-4 whitespace-nowrap">Role</th>
                <th className="py-4 px-4 whitespace-nowrap">Status</th>
                <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {filteredEmployees.map((emp) => {
                return (
                  <tr key={emp.id} className="hover:bg-white/2 transition-colors">
                    <td className="py-4 px-4 pl-6 whitespace-nowrap">
                      <Link
                        href={`/admin/employees/${emp.id}`}
                        className="font-bold text-slate-800 dark:text-white hover:text-primary dark:hover:text-primary transition-colors cursor-pointer text-left focus:outline-none truncate max-w-[180px] inline-block"
                        title={emp.name}
                      >
                        {emp.name}
                      </Link>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-slate-700 dark:text-slate-200 text-xs font-medium truncate max-w-[220px]" title={emp.email}>
                          {emp.email}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
                          {emp.mobile || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-slate-700 dark:text-slate-300 text-xs font-semibold truncate max-w-[180px]" title={emp.branch_name || 'Global (Super Admin)'}>
                      {emp.branch_name || 'Global (Super Admin)'}
                    </td>
                    <td className="py-4 px-4 font-mono text-xs text-primary font-bold whitespace-nowrap">
                      {emp.role_name}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                        emp.is_active 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : 'bg-red-500/10 text-red-400 border border-red-500/20'
                      }`}>
                        {emp.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/employees/${emp.id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-purple-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer"
                          title="View Employee Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => openEditEmployeeModal(emp)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer"
                          title="Edit Employee Details"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleEmployeeStatus(emp.id, emp.is_active)}
                          className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            emp.is_active
                              ? 'text-amber-500 hover:bg-amber-50 hover:text-amber-600 dark:text-amber-400 dark:hover:bg-amber-500/20'
                              : 'text-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 dark:text-emerald-400 dark:hover:bg-emerald-500/20'
                          }`}
                          title={emp.is_active ? 'Disable Employee Account' : 'Enable Employee Account'}
                        >
                          {emp.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 transition-all cursor-pointer"
                          title="Delete Employee Account"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No employee accounts found matching this criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: Employee Detail Lookup View */}
      {showDetailsModal && selectedEmployeeDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowDetailsModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Employee profile detail
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                selectedEmployeeDetails.is_active 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
              }`}>
                {selectedEmployeeDetails.is_active ? 'Active Account' : 'Disabled Account'}
              </span>
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary font-bold flex items-center justify-center text-base border border-primary/20">
                    {selectedEmployeeDetails.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-base">{selectedEmployeeDetails.name}</h4>
                    <p className="text-xs text-primary font-mono font-bold uppercase tracking-wider">{selectedEmployeeDetails.role_name}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Mail className="w-3 h-3 text-primary" /> Email address</span>
                  <p className="text-xs text-white truncate font-medium">{selectedEmployeeDetails.email}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Phone className="w-3 h-3 text-primary" /> Contact mobile</span>
                  <p className="text-xs text-white font-medium">{selectedEmployeeDetails.mobile}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Building className="w-3 h-3 text-primary" /> Assigned Branch</span>
                  <p className="text-xs text-white font-medium truncate">{selectedEmployeeDetails.branch_name || 'Global / Super Admin'}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Coins className="w-3 h-3 text-primary" /> Monthly Salary</span>
                  <p className="text-xs text-white font-medium font-mono">₹{Number(selectedEmployeeDetails.salary || 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1 md:col-span-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Clock className="w-3 h-3 text-primary" /> Shift Schedule</span>
                  <p className="text-xs text-white font-medium capitalize">{selectedEmployeeDetails.shift_type || 'day'} Shift</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white/2 border border-white/5 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5 text-primary" /> Registration date</span>
                <p className="text-xs text-white">
                  {new Date(selectedEmployeeDetails.created_at).toLocaleString('en-IN', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-white/5 space-y-2.5">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Resolved modules privileges
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {getRolePermissionsList(selectedEmployeeDetails.role_id).length === 0 ? (
                    <span className="text-xs text-slate-500 italic">No permissions mapped.</span>
                  ) : (
                    getRolePermissionsList(selectedEmployeeDetails.role_id).map((perm: string) => {
                      const fullPermObj = permissions.find(p => p.id === perm);
                      const permName = fullPermObj ? fullPermObj.name : perm;
                      return (
                        <span key={perm} className="px-2.5 py-0.5 rounded bg-white/5 border border-white/5 text-[9px] font-mono text-slate-300">
                          {permName}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-semibold cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add Employee Profile */}
      {showEmployeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowEmployeeModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Add Staff Member
              </h3>
              <p className="text-xs text-slate-400 mt-1">Register new employee accounts and assign custom roles</p>
            </div>

            <form onSubmit={handleAddEmployee} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
                <input
                  type="text"
                  required
                  value={employeeForm.name}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="e.g. Rajat Kumar"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    required
                    value={employeeForm.email}
                    onChange={(e) => setEmployeeForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. raj@mylibrary.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={employeeForm.mobile}
                    onChange={(e) => setEmployeeForm(prev => ({ ...prev, mobile: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. 9898989898"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Set Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={employeeForm.password}
                      onChange={(e) => setEmployeeForm(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3 pr-10 py-2.5 text-xs text-white focus:outline-none"
                      placeholder="Min 6 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={employeeForm.salary}
                    onChange={(e) => setEmployeeForm(prev => ({ ...prev, salary: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. 25000"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Shift Schedule</label>
                <select
                  value={employeeForm.shiftType}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, shiftType: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-all cursor-pointer"
                >
                  <option value="day">Day Shift</option>
                  <option value="night">Night Shift</option>
                </select>
              </div>

              {isSuperAdmin && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Role</label>
                  <SearchableSelect
                    value={employeeForm.roleId}
                    onChange={(val) => setEmployeeForm(prev => ({ ...prev, roleId: val }))}
                    options={roles.map(r => ({ value: r.id, label: r.name }))}
                    placeholder="Select Role"
                  />
                </div>
              )}

              {isSuperAdmin ? (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Branch</label>
                  <SearchableSelect
                    value={employeeForm.branchId}
                    onChange={(val) => setEmployeeForm(prev => ({ ...prev, branchId: val }))}
                    options={[
                      { value: '', label: 'Global / No Branch Scope' },
                      ...branches.map(b => ({ value: b.id, label: b.name }))
                    ]}
                    placeholder="Select Branch"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Branch</label>
                  <input
                    type="text"
                    disabled
                    value={branches.find(b => b.id === employeeForm.branchId)?.name || 'Loading branch...'}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-slate-400"
                  />
                </div>
              )}

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Register Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Employee Details */}
      {showEditEmployeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowEditEmployeeModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit className="w-5 h-5 text-primary" /> Edit Staff details
              </h3>
              <p className="text-xs text-slate-400 mt-1">Update employee profile values and dynamic settings roles</p>
            </div>

            <form onSubmit={handleEditEmployee} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
                <input
                  type="text"
                  required
                  value={editEmployeeForm.name}
                  onChange={(e) => setEditEmployeeForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    required
                    value={editEmployeeForm.email}
                    onChange={(e) => setEditEmployeeForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={editEmployeeForm.mobile}
                    onChange={(e) => setEditEmployeeForm(prev => ({ ...prev, mobile: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className={isSuperAdmin ? "grid grid-cols-2 gap-4" : "space-y-1.5"}>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editEmployeeForm.salary}
                    onChange={(e) => setEditEmployeeForm(prev => ({ ...prev, salary: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. 25000"
                  />
                </div>
                {isSuperAdmin && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Role Scope</label>
                    <SearchableSelect
                      value={editEmployeeForm.roleId}
                      onChange={(val) => setEditEmployeeForm(prev => ({ ...prev, roleId: val }))}
                      options={roles.map(r => ({ value: r.id, label: r.name }))}
                      placeholder="Select Role Scope"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Shift Schedule</label>
                <select
                  value={editEmployeeForm.shiftType}
                  onChange={(e) => setEditEmployeeForm(prev => ({ ...prev, shiftType: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 transition-all cursor-pointer"
                >
                  <option value="day">Day Shift</option>
                  <option value="night">Night Shift</option>
                </select>
              </div>

              {isSuperAdmin ? (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Branch</label>
                  <SearchableSelect
                    value={editEmployeeForm.branchId}
                    onChange={(val) => setEditEmployeeForm(prev => ({ ...prev, branchId: val }))}
                    options={[
                      { value: '', label: 'Global / No Branch Scope' },
                      ...branches.map(b => ({ value: b.id, label: b.name }))
                    ]}
                    placeholder="Select Branch"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Branch</label>
                  <input
                    type="text"
                    disabled
                    value={branches.find(b => b.id === editEmployeeForm.branchId)?.name || 'Loading branch...'}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-slate-400"
                  />
                </div>
              )}

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowEditEmployeeModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
