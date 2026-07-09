'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Building,
  Plus,
  Trash2,
  Edit,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  UserX,
  UserCheck,
  Mail,
  Phone,
  CalendarDays,
  Lock,
  Users,
  MapPin,
  ChevronRight,
  Info,
  Search,
  Smartphone,
  FileText,
  Clock
} from 'lucide-react';

export default function BranchesAdminPage() {
  const { user } = useAuth();

  // Data lists
  const [branches, setBranches] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Selection state
  const [selectedBranch, setSelectedBranch] = useState<any | null>(null);

  // Search states
  const [searchBranch, setSearchBranch] = useState('');
  const [searchBranchStaff, setSearchBranchStaff] = useState('');
  const [searchBranchStudent, setSearchBranchStudent] = useState('');

  // Student details modal state
  const [showStudentDetailsModal, setShowStudentDetailsModal] = useState(false);
  const [selectedStudentDetails, setSelectedStudentDetails] = useState<any | null>(null);

  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Branch Modals
  const [showCreateBranchModal, setShowCreateBranchModal] = useState(false);
  const [createBranchForm, setCreateBranchForm] = useState({
    name: '',
    address: '',
    contactNumber: '',
  });
  const [createdBranchCreds, setCreatedBranchCreds] = useState<{ email: string; password: string } | null>(null);

  const [showEditBranchModal, setShowEditBranchModal] = useState(false);
  const [editBranchForm, setEditBranchForm] = useState({
    name: '',
    address: '',
    contactNumber: '',
  });

  // Employee Modals
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({
    name: '',
    email: '',
    mobile: '',
    roleId: '',
    password: '',
  });

  const [showEditEmployeeModal, setShowEditEmployeeModal] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [editEmployeeForm, setEditEmployeeForm] = useState({
    name: '',
    email: '',
    mobile: '',
    roleId: '',
  });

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

      // Fetch branches
      const branchRes = await apiClient.get('/admin/branches');
      const loadedBranches = branchRes.data.branches;
      setBranches(loadedBranches);

      // Fetch all employees
      const empRes = await apiClient.get('/admin/employees');
      setEmployees(empRes.data.employees);

      // Fetch all students
      const studentsRes = await apiClient.get('/students?limit=2000');
      setStudents(studentsRes.data.students || []);

      // Fetch roles
      const rolesRes = await apiClient.get('/admin/roles');
      setRoles(rolesRes.data.roles);

      // Fetch permissions
      const permRes = await apiClient.get('/admin/permissions');
      setPermissions(permRes.data.permissions);

      // Restore active selection if previously selected
      if (selectedBranch) {
        const updatedSelected = loadedBranches.find((b: any) => b.id === selectedBranch.id);
        setSelectedBranch(updatedSelected || loadedBranches[0] || null);
      } else if (loadedBranches.length > 0) {
        setSelectedBranch(loadedBranches[0]);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync multi-branch metadata from API.');
    } finally {
      setLoading(false);
    }
  };

  // Branch CRUD handlers
  const openCreateBranch = () => {
    setCreateBranchForm({
      name: '',
      address: '',
      contactNumber: '',
    });
    setCreatedBranchCreds(null);
    setShowCreateBranchModal(true);
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.post('/admin/branches', createBranchForm);
      setSuccessMsg(`Branch "${createBranchForm.name}" created successfully!`);
      setShowCreateBranchModal(false);
      if (res.data.adminUser) {
        setCreatedBranchCreds(res.data.adminUser);
      }
      
      // Auto-select the newly created branch
      if (res.data.branch) {
        setSelectedBranch(res.data.branch);
      }
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create branch.');
    }
  };

  const openEditBranch = () => {
    if (!selectedBranch) return;
    setEditBranchForm({
      name: selectedBranch.name,
      address: selectedBranch.address,
      contactNumber: selectedBranch.contact_number || '',
    });
    setShowEditBranchModal(true);
  };

  const handleEditBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedBranch) return;
    try {
      await apiClient.put(`/admin/branches/${selectedBranch.id}`, editBranchForm);
      setSuccessMsg('Branch details updated successfully.');
      setShowEditBranchModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update branch.');
    }
  };

  const handleDeleteBranch = async () => {
    if (!selectedBranch) return;
    const confirmText = `WARNING: Deleting branch "${selectedBranch.name}" will delete all associated floors, rooms, seats, shifts, students, staff, and transactional billings. This action is IRREVERSIBLE. Are you sure?`;
    if (!window.confirm(confirmText)) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/branches/${selectedBranch.id}`);
      setSuccessMsg(`Successfully deleted branch: ${selectedBranch.name}`);
      setSelectedBranch(null);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete branch.');
    }
  };

  // Branch-specific Employee CRUD handlers
  const openAddEmployee = () => {
    setEmployeeForm({
      name: '',
      email: '',
      mobile: '',
      roleId: roles[0]?.id || '',
      password: '',
    });
    setShowPassword(false);
    setShowAddEmployeeModal(true);
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedBranch) return;
    try {
      const payload = {
        ...employeeForm,
        branchId: selectedBranch.id
      };
      await apiClient.post('/admin/employees', payload);
      setSuccessMsg(`Employee account for '${employeeForm.name}' created successfully within "${selectedBranch.name}" branch!`);
      setShowAddEmployeeModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to register branch employee.');
    }
  };

  const openEditEmployeeModal = (emp: any) => {
    setSelectedEmployeeId(emp.id);
    setEditEmployeeForm({
      name: emp.name,
      email: emp.email,
      mobile: emp.mobile,
      roleId: emp.role_id,
    });
    setShowEditEmployeeModal(true);
  };

  const handleEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedEmployeeId || !selectedBranch) return;
    try {
      const payload = {
        ...editEmployeeForm,
        branchId: selectedBranch.id
      };
      await apiClient.put(`/admin/employees/${selectedEmployeeId}`, payload);
      setSuccessMsg(`Employee profile for '${editEmployeeForm.name}' updated successfully!`);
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
      setSuccessMsg(`Employee status changed successfully.`);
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

  const getBranchEmployeeCount = (branchId: string) => {
    return employees.filter(emp => emp.branch_id === branchId).length;
  };

  const getBranchStudentCount = (branchId: string) => {
    return students.filter(s => s.branch_id === branchId).length;
  };

  // Local filtered lists for branches directory
  const filteredBranches = branches.filter(b => {
    if (searchBranch) {
      const q = searchBranch.toLowerCase();
      return b.name?.toLowerCase().includes(q) || b.address?.toLowerCase().includes(q);
    }
    return true;
  });

  // Filter employees for the selected branch and search query
  const filteredScopedEmployees = selectedBranch 
    ? employees.filter(emp => {
        if (emp.branch_id !== selectedBranch.id) {
          return false;
        }
        if (searchBranchStaff) {
          const q = searchBranchStaff.toLowerCase();
          return emp.name?.toLowerCase().includes(q) || emp.email?.toLowerCase().includes(q);
        }
        return true;
      })
    : [];

  // Filter students for the selected branch and search query
  const filteredScopedStudents = selectedBranch
    ? students.filter(student => {
        if (student.branch_id !== selectedBranch.id) {
          return false;
        }
        if (searchBranchStudent) {
          const q = searchBranchStudent.toLowerCase();
          return student.name?.toLowerCase().includes(q) || 
                 student.student_id_card?.toLowerCase().includes(q) ||
                 student.mobile?.toLowerCase().includes(q);
        }
        return true;
      })
    : [];

  return (
    <div className="space-y-6">
      {/* Upper header controls */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-400">Configure administrative library branches, view metadata, and manage local staff logs</p>
        </div>
        <button
          onClick={openCreateBranch}
          className="px-4 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer animate-pulse-subtle"
        >
          <Plus className="w-4.5 h-4.5" />
          <span>Create Branch</span>
        </button>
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
        <div className="py-12 text-center text-slate-400 text-xs">Synchronizing multi-branch system logs...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT PANEL: Branches List */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-2">Branches Directory</h4>
              
              <div className="relative w-full">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  placeholder="Search branches..."
                  value={searchBranch}
                  onChange={(e) => setSearchBranch(e.target.value)}
                  className="block w-full pl-8 pr-2.5 py-1 bg-slate-900/40 border border-white/5 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/50 text-xs"
                />
              </div>
            </div>

            <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
              {filteredBranches.map((b) => {
                const isActiveBranch = selectedBranch?.id === b.id;
                const empCount = getBranchEmployeeCount(b.id);
                const studentCount = getBranchStudentCount(b.id);
                return (
                  <div
                    key={b.id}
                    onClick={() => {
                      setSelectedBranch(b);
                      setSuccessMsg(null);
                      setErrorMsg(null);
                    }}
                    className={`p-4 rounded-2xl border transition-all duration-300 cursor-pointer flex items-center justify-between group ${
                      isActiveBranch
                        ? 'bg-gradient-to-r from-primary/10 to-white/3 border-primary/45 shadow-[0_4px_20px_rgba(168,85,247,0.06)]'
                        : 'bg-slate-900/30 border-white/5 hover:border-white/10 hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="space-y-2 overflow-hidden flex-1 pr-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                          isActiveBranch ? 'bg-primary/25 border-primary/30 text-white' : 'bg-slate-800 border-white/5 text-slate-400 group-hover:text-white'
                        }`}>
                          <Building className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-bold text-white text-xs truncate group-hover:text-primary transition-colors duration-200">{b.name}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                        <span className="truncate">{b.address}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex flex-col gap-1 items-end">
                        <span className="px-2 py-0.5 rounded bg-primary/10 border border-primary/20 text-[9px] font-bold text-primary">
                          {empCount} {empCount === 1 ? 'Staff' : 'Staff'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[9px] font-bold text-amber-400">
                          {studentCount} {studentCount === 1 ? 'Student' : 'Students'}
                        </span>
                      </div>
                      <ChevronRight className={`w-4 h-4 text-slate-500 transition-transform duration-300 ${
                        isActiveBranch ? 'translate-x-1 text-primary' : 'group-hover:translate-x-0.5'
                      }`} />
                    </div>
                  </div>
                );
              })}
              {filteredBranches.length === 0 && (
                <div className="p-8 text-center text-slate-500 text-xs bg-slate-900/10 border border-white/5 rounded-2xl">
                  No active branch registers found matching this criteria.
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Scoped Details & Staff list */}
          <div className="lg:col-span-2">
            {selectedBranch ? (
              <div className="space-y-6">
                {/* Selected Branch Overview details */}
                <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                        <Building className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">{selectedBranch.name}</h3>
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3 text-slate-500" /> {selectedBranch.address}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                      <button
                        onClick={openEditBranch}
                        className="px-3.5 py-2 border border-white/5 bg-slate-900/60 hover:bg-white/5 hover:text-white text-slate-300 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5 text-primary" />
                        <span>Edit Info</span>
                      </button>
                      <button
                        onClick={handleDeleteBranch}
                        className="px-3.5 py-2 border border-red-500/10 bg-red-950/10 hover:bg-red-950/30 text-red-400 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Branch</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-white/5 text-xs text-slate-300">
                    <div className="p-3.5 rounded-2xl bg-white/2 border border-white/5 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Phone className="w-3 h-3 text-primary" /> Branch Hotline</span>
                      <p className="text-xs text-white font-semibold">{selectedBranch.contact_number || 'No contact hotline registered'}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/2 border border-white/5 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Info className="w-3.5 h-3.5 text-primary" /> Registration Scopes</span>
                      <p className="text-xs text-slate-300">Automatic scoping restricts details for active branch staff to this terminal node.</p>
                    </div>
                  </div>
                </div>

                {/* Scoped Employees Registry */}
                <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-white/5">
                    <div>
                      <h4 className="text-sm font-bold text-white uppercase tracking-wider">Branch Staff Registry</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">Manage local executives and branch desk admins</p>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative w-48">
                        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
                          <Search className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="text"
                          placeholder="Search staff..."
                          value={searchBranchStaff}
                          onChange={(e) => setSearchBranchStaff(e.target.value)}
                          className="block w-full pl-8 pr-2.5 py-1.5 bg-slate-950/60 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/50 text-xs"
                        />
                      </div>

                      <button
                        onClick={openAddEmployee}
                        className="px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/5 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5 text-primary" />
                        <span>Add Staff to Branch</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 text-[9px] uppercase font-bold tracking-widest text-slate-400">
                          <th className="pb-3">Name</th>
                          <th className="pb-3">Email</th>
                          <th className="pb-3">Role</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {filteredScopedEmployees.map((emp) => (
                          <tr key={emp.id} className="hover:bg-white/2 transition-colors">
                            <td className="py-3.5">
                              <button
                                onClick={() => openDetailsModal(emp)}
                                className="font-bold text-white hover:text-primary transition-colors cursor-pointer text-left focus:outline-none"
                              >
                                {emp.name}
                              </button>
                            </td>
                            <td className="py-3.5 text-slate-300">{emp.email}</td>
                            <td className="py-3.5 font-mono text-[10px] text-primary font-bold">{emp.role_name}</td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                emp.is_active 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                              }`}>
                                {emp.is_active ? 'Active' : 'Disabled'}
                              </span>
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openDetailsModal(emp)}
                                  className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white transition-all cursor-pointer"
                                  title="View Details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => openEditEmployeeModal(emp)}
                                  className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white transition-all cursor-pointer"
                                  title="Edit Staff"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => toggleEmployeeStatus(emp.id, emp.is_active)}
                                  className={`p-1 rounded border transition-all cursor-pointer ${
                                    emp.is_active
                                      ? 'bg-amber-950/20 border-amber-500/10 text-amber-400 hover:bg-amber-950/40'
                                      : 'bg-emerald-950/20 border-emerald-500/10 text-emerald-400 hover:bg-emerald-950/40'
                                  }`}
                                  title={emp.is_active ? 'Disable Account' : 'Enable Account'}
                                >
                                  {emp.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                                  className="p-1 rounded bg-red-950/20 border border-red-500/10 text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
                                  title="Delete Account"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredScopedEmployees.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-slate-500">
                              No staff members found matching this criteria.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Scoped Students Registry */}
                <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-white/5">
                    <div>
                      <h4 className="text-sm font-bold text-white uppercase tracking-wider">Branch Student Registry</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">Manage local students registered under this branch scope</p>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative w-48">
                        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
                          <Search className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="text"
                          placeholder="Search students..."
                          value={searchBranchStudent}
                          onChange={(e) => setSearchBranchStudent(e.target.value)}
                          className="block w-full pl-8 pr-2.5 py-1.5 bg-slate-950/60 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/50 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 text-[9px] uppercase font-bold tracking-widest text-slate-400">
                          <th className="px-3 pb-3 first:pl-0">Name</th>
                          <th className="px-3 pb-3">Card ID</th>
                          <th className="px-3 pb-3">Seat</th>
                          <th className="px-3 pb-3">Shift</th>
                          <th className="px-3 pb-3">Status</th>
                          <th className="px-3 pb-3 text-right last:pr-0">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {filteredScopedStudents.map((student) => (
                          <tr key={student.id} className="hover:bg-white/2 transition-colors">
                            <td className="px-3 py-3.5 first:pl-0">
                              <button
                                onClick={() => {
                                  setSelectedStudentDetails(student);
                                  setShowStudentDetailsModal(true);
                                }}
                                className="font-bold text-white hover:text-primary transition-colors cursor-pointer text-left focus:outline-none truncate max-w-[140px]"
                                title={student.name}
                              >
                                {student.name}
                              </button>
                            </td>
                            <td className="px-3 py-3.5 font-mono text-[10px] text-slate-400">{student.student_id_card}</td>
                            <td className="px-3 py-3.5 font-mono text-[10px] text-amber-400 font-bold">{student.seat_number || 'N/A'}</td>
                            <td className="px-3 py-3.5 text-slate-300">{student.shift_name || 'N/A'}</td>
                            <td className="px-3 py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                student.status === 'active' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                              }`}>
                                {student.status}
                              </span>
                            </td>
                            <td className="px-3 py-3.5 text-right last:pr-0">
                              <div className="flex items-center justify-end">
                                <button
                                  onClick={() => {
                                    setSelectedStudentDetails(student);
                                    setShowStudentDetailsModal(true);
                                  }}
                                  className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white transition-all cursor-pointer"
                                  title="View Student Details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredScopedStudents.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-slate-500">
                              No students registered under this branch scope.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-64 rounded-3xl border border-white/5 bg-slate-900/10 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <Building className="w-8 h-8 text-slate-600 animate-pulse" />
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-white">No active branch selected</h4>
                  <p className="text-xs text-slate-400 max-w-sm">Select a library branch from the sidebar directory to view operational logs, staff rosters, and scopes.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Create Branch */}
      {showCreateBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowCreateBranchModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> Create New Branch
              </h3>
              <p className="text-xs text-slate-400 mt-1">Add a new library branch and automatically generate a Branch Admin account</p>
            </div>

            <form onSubmit={handleCreateBranch} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Branch Name</label>
                <input
                  type="text"
                  required
                  value={createBranchForm.name}
                  onChange={(e) => setCreateBranchForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="e.g. Noida Sector 62"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Address Location</label>
                <textarea
                  required
                  value={createBranchForm.address}
                  onChange={(e) => setCreateBranchForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white h-20 focus:outline-none"
                  placeholder="e.g. C-Block, Phase 2, Near Metro Station"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Number</label>
                <input
                  type="text"
                  value={createBranchForm.contactNumber}
                  onChange={(e) => setCreateBranchForm(prev => ({ ...prev, contactNumber: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="+919898989898"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowCreateBranchModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Create Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Branch Admin Credentials Display */}
      {createdBranchCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white">Branch Admin Created</h3>
              <p className="text-xs text-slate-400 mt-1">Please copy the generated login credentials for the Branch Admin. You will not be able to see these again.</p>
            </div>

            <div className="bg-slate-950 p-4 rounded-2xl border border-white/5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Login Email</span>
                <div className="flex items-center justify-between bg-slate-900 px-3 py-2 rounded-lg border border-white/5">
                  <span className="text-white font-mono select-all">{createdBranchCreds.email}</span>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Temporary Password</span>
                <div className="flex items-center justify-between bg-slate-900 px-3 py-2 rounded-lg border border-white/5">
                  <span className="text-white font-mono select-all">{createdBranchCreds.password}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setCreatedBranchCreds(null)}
              className="w-full py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] cursor-pointer"
            >
              Done & Close
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Edit Branch Profile */}
      {showEditBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowEditBranchModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> Edit Branch Profile
              </h3>
              <p className="text-xs text-slate-400 mt-1">Modify branch identity details</p>
            </div>

            <form onSubmit={handleEditBranch} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Branch Name</label>
                <input
                  type="text"
                  required
                  value={editBranchForm.name}
                  onChange={(e) => setEditBranchForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Address Location</label>
                <textarea
                  required
                  value={editBranchForm.address}
                  onChange={(e) => setEditBranchForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white h-20 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Number</label>
                <input
                  type="text"
                  value={editBranchForm.contactNumber}
                  onChange={(e) => setEditBranchForm(prev => ({ ...prev, contactNumber: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="+919898989898"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowEditBranchModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Save Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Staff Member */}
      {showAddEmployeeModal && selectedBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowAddEmployeeModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Add Staff Member
              </h3>
              <p className="text-xs text-slate-400 mt-1">Register new employee accounts pre-scoped to <strong className="text-slate-200">{selectedBranch.name}</strong></p>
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
                  placeholder="e.g. Manish Sharma"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    required
                    value={employeeForm.email}
                    onChange={(e) => setEmployeeForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. manish@mylibrary.com"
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
                    placeholder="e.g. +919898989898"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Role</label>
                  <SearchableSelect
                    value={employeeForm.roleId}
                    onChange={(val) => setEmployeeForm(prev => ({ ...prev, roleId: val }))}
                    options={roles.map(r => ({ value: r.id, label: r.name }))}
                    placeholder="Select Role"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowAddEmployeeModal(false)}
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

      {/* MODAL: Edit Staff Details */}
      {showEditEmployeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowEditEmployeeModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit className="w-5 h-5 text-primary" /> Edit Staff details
              </h3>
              <p className="text-xs text-slate-400 mt-1">Update employee profile values and settings roles</p>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Role Scope</label>
                <SearchableSelect
                  value={editEmployeeForm.roleId}
                  onChange={(val) => setEditEmployeeForm(prev => ({ ...prev, roleId: val }))}
                  options={roles.map(r => ({ value: r.id, label: r.name }))}
                  placeholder="Select Role Scope"
                />
              </div>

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

      {/* MODAL: Employee Detail Lookup View */}
      {showDetailsModal && selectedEmployeeDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowDetailsModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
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
                    <h4 className="font-bold text-white text-base">{selectedEmployeeDetails.name}</h4>
                    <p className="text-xs text-primary font-mono font-bold uppercase tracking-wider">{selectedEmployeeDetails.role_name}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

      {/* MODAL: Student Detail Lookup View */}
      {showStudentDetailsModal && selectedStudentDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowStudentDetailsModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Student profile detail
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                selectedStudentDetails.status === 'active' 
                  ? 'bg-status-available/10 text-status-available border-status-available/20' 
                  : 'bg-status-occupied/10 text-status-occupied border-status-occupied/20'
              }`}>
                {selectedStudentDetails.status}
              </span>
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary font-bold flex items-center justify-center text-base border border-primary/20 font-mono">
                    {selectedStudentDetails.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-base">{selectedStudentDetails.name}</h4>
                    <p className="text-xs text-primary font-mono font-bold tracking-wider">{selectedStudentDetails.student_id_card}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Smartphone className="w-3 h-3 text-primary" /> Mobile Phone</span>
                  <p className="text-xs text-white font-medium">{selectedStudentDetails.mobile}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Mail className="w-3 h-3 text-primary" /> Email Address</span>
                  <p className="text-xs text-white font-medium truncate">{selectedStudentDetails.email || '—'}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><FileText className="w-3 h-3 text-primary" /> Aadhaar ID</span>
                  <p className="text-xs text-white font-mono font-medium">{selectedStudentDetails.aadhaar_number || '—'}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/2 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><AlertCircle className="w-3 h-3 text-primary" /> Emergency Contact</span>
                  <p className="text-xs text-white font-medium">{selectedStudentDetails.emergency_contact}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/2 border border-white/5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-primary" /> Permanent Address</span>
                <p className="text-xs text-white leading-relaxed">{selectedStudentDetails.address || '—'}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-amber-400 uppercase flex items-center gap-1"><Building className="w-3.5 h-3.5" /> Allocated Seat</span>
                  <p className="text-xs text-white font-bold font-mono">Seat {selectedStudentDetails.seat_number || 'None'}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-white/5 space-y-1">
                  <span className="text-[10px] font-bold text-primary uppercase flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Assigned Shift</span>
                  <p className="text-xs text-white font-semibold">{selectedStudentDetails.shift_name || 'None'}</p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/2 border border-white/5 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5 text-primary" /> Admission Date</span>
                <p className="text-xs text-white">
                  {new Date(selectedStudentDetails.created_at).toLocaleString('en-IN', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowStudentDetailsModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-semibold cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
