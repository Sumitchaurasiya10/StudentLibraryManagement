'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Settings,
  Plus,
  Trash2,
  ShieldCheck,
  AlertCircle,
  IndianRupee,
  CalendarRange,
  Send,
  Building,
  CheckCircle2,
  Lock,
  Edit,
  X,
  Search
} from 'lucide-react';

const getPermissionLabel = (name: string) => {
  const labels: { [key: string]: string } = {
    'student:create': 'Register Students',
    'student:read': 'View Students list',
    'student:write': 'Edit Student Profiles',
    'student:delete': 'Remove Student records',
    'seat:read': 'View Floor layouts',
    'seat:write': 'Configure Rooms & Seats',
    'billing:collect': 'Collect Fees',
    'billing:read': 'View Billing ledgers',
    'expense:write': 'Log Expenses',
    'employee:read': 'View Staff directory',
    'employee:write': 'Add/Edit Staff profiles',
    'employee:delete': 'Remove Staff members',
    'employee:shift_read': 'View Staff Shifts & Timezones',
    'employee:shift_write': 'Configure Staff Shift Timings',
    'admin:all': 'Full System Access',
  };
  return labels[name] || name;
};

const getPermissionModule = (name: string) => {
  if (name.startsWith('student:')) return 'Student Management';
  if (name.startsWith('seat:')) return 'Space & Floor Setup';
  if (name.startsWith('billing:')) return 'Billing & Payments';
  if (name.startsWith('expense:')) return 'Operating Expenses';
  if (name.startsWith('employee:')) return 'Staff Management';
  return 'System Access';
};

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  // Selection States
  const [activeTab, setActiveTab] = useState<'rbac' | 'expenses' | 'notifications' | 'spaces' | 'complaints' | 'employeeShifts'>('rbac');
  const [loading, setLoading] = useState(true);

  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Employee Shift Settings State
  const [shiftSettings, setShiftSettings] = useState({
    timezone: 'Asia/Kolkata',
    day_start_time: '09:00:00',
    day_end_time: '18:00:00',
    night_start_time: '21:00:00',
    night_end_time: '06:00:00',
  });
  const [savingShiftSettings, setSavingShiftSettings] = useState(false);

  // Data lists
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [complaintsFilter, setComplaintsFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved' | 'closed'>('all');

  // Search & Filter state variables
  const [searchPermission, setSearchPermission] = useState('');
  const [searchExpense, setSearchExpense] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchComplaint, setSearchComplaint] = useState('');

  // Complaints Desk Modal
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null);
  const [complaintForm, setComplaintForm] = useState({
    status: 'open' as 'open' | 'in_progress' | 'resolved' | 'closed',
    remarks: '',
  });

  const [realRevenue, setRealRevenue] = useState(0);

  // Floor Add/Edit Modals
  const [showFloorModal, setShowFloorModal] = useState(false);
  const [editFloorId, setEditFloorId] = useState<string | null>(null);
  const [floorForm, setFloorForm] = useState({
    level: 0,
    name: '',
    branchId: '',
  });

  // Room Add/Edit Modals
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editRoomId, setEditRoomId] = useState<string | null>(null);
  const [roomForm, setRoomForm] = useState({
    floorId: '',
    name: '',
  });

  // Shift Add/Edit Modals
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editShiftId, setEditShiftId] = useState<string | null>(null);
  const [shiftForm, setShiftForm] = useState({
    name: '',
    startTime: '09:00',
    endTime: '17:00',
    branchId: '',
  });

  // Custom Role Form
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editRoleId, setEditRoleId] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({
    name: '',
    permissions: [] as string[], // array of permission IDs
  });

  // Expense Form
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'Rent',
    amount: 0,
    expenseDate: new Date().toISOString().split('T')[0],
    remarks: '',
  });
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [writeCustomCategory, setWriteCustomCategory] = useState('');

  // Notifications Form
  const [notificationForm, setNotificationForm] = useState({
    title: '',
    body: '',
    channel: 'push' as 'email' | 'sms' | 'whatsapp' | 'push',
    target: 'all' as 'all' | 'branch' | 'floor' | 'room' | 'shift' | 'employees' | 'premium',
    branchId: '',
    floorId: '',
    roomId: '',
    shiftId: '',
    priority: 'medium' as 'high' | 'medium' | 'low',
  });

  const displayRoles = roles.filter(r => r.name !== 'Platform Admin' && r.name !== 'Student' && (user?.role === 'Branch Admin' ? (r.name !== 'Super Admin' && r.name !== 'Branch Admin') : r.name !== 'Super Admin'));

  const filteredPermissions = permissions.filter(p => {
    if (searchPermission) {
      const q = searchPermission.toLowerCase();
      const label = getPermissionLabel(p.name).toLowerCase();
      const mod = getPermissionModule(p.name).toLowerCase();
      const code = p.name?.toLowerCase() || '';
      return label.includes(q) || mod.includes(q) || code.includes(q);
    }
    return true;
  });

  const filteredExpenses = expenses.filter(exp => {
    if (searchExpense) {
      const q = searchExpense.toLowerCase();
      const categoryMatch = exp.category?.toLowerCase().includes(q);
      const remarksMatch = exp.remarks?.toLowerCase().includes(q);
      const loggedByMatch = exp.logged_by_name?.toLowerCase().includes(q);
      if (!categoryMatch && !remarksMatch && !loggedByMatch) {
        return false;
      }
    }
    if (categoryFilter && exp.category !== categoryFilter) {
      return false;
    }
    return true;
  });

  const filteredComplaints = complaints.filter(c => {
    if (complaintsFilter !== 'all' && c.status !== complaintsFilter) {
      return false;
    }
    if (searchComplaint) {
      const q = searchComplaint.toLowerCase();
      const studentNameMatch = c.student_name?.toLowerCase().includes(q);
      const cardMatch = c.student_id_card?.toLowerCase().includes(q);
      const titleMatch = c.title?.toLowerCase().includes(q);
      const descMatch = c.description?.toLowerCase().includes(q);
      return !!(studentNameMatch || cardMatch || titleMatch || descMatch);
    }
    return true;
  });

  useEffect(() => {
    fetchBaselineData();
  }, [activeTab]);

  useEffect(() => {
    if (expenses.length > 0) {
      const defaults = ['electricity bill', 'rent', 'furniture repair', 'maintenance', 'internet', 'employee salary', 'stationery', 'salary'];
      const uniqueCustoms: string[] = [];
      expenses.forEach(exp => {
        if (exp.category && typeof exp.category === 'string') {
          const normalized = exp.category.trim();
          const lower = normalized.toLowerCase();
          if (!defaults.includes(lower) && !uniqueCustoms.some(c => c.toLowerCase() === lower)) {
            uniqueCustoms.push(normalized);
          }
        }
      });
      setCustomCategories(uniqueCustoms);
    }
  }, [expenses]);

  const fetchBaselineData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      if (activeTab === 'rbac') {
        const rolesRes = await apiClient.get('/admin/roles');
        setRoles(rolesRes.data.roles);

        const permRes = await apiClient.get('/admin/permissions');
        setPermissions(permRes.data.permissions);
      } else if (activeTab === 'expenses') {
        const [expRes, statsRes] = await Promise.all([
          apiClient.get('/admin/expenses'),
          apiClient.get('/admin/dashboard-stats')
        ]);
        setExpenses(expRes.data.expenses);
        if (statsRes.data?.success && statsRes.data?.stats) {
          setRealRevenue(statsRes.data.stats.monthlyRevenueVal || 0);
        }
      } else if (activeTab === 'spaces') {
        const bRes = await apiClient.get('/admin/branches');
        setBranches(bRes.data.branches);
        
        const fRes = await apiClient.get('/admin/floors');
        setFloors(fRes.data.floors);
        
        const rRes = await apiClient.get('/admin/rooms');
        setRooms(rRes.data.rooms);
        
        const sRes = await apiClient.get('/admin/shifts');
        setShifts(sRes.data.shifts);
      } else if (activeTab === 'complaints') {
        const compRes = await apiClient.get('/complaints');
        setComplaints(compRes.data.complaints || []);
      } else if (activeTab === 'employeeShifts') {
        const res = await apiClient.get('/admin/payroll/shift-settings');
        if (res.data?.success && res.data?.settings) {
          const s = res.data.settings;
          setShiftSettings({
            timezone: s.timezone || 'Asia/Kolkata',
            day_start_time: s.day_start || '09:00:00',
            day_end_time: s.day_end || '18:00:00',
            night_start_time: s.night_start || '21:00:00',
            night_end_time: s.night_end || '06:00:00',
          });
        }
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to sync parameters from API.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveComplaintStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.put(`/complaints/${selectedComplaint.id}`, complaintForm);
      setSuccessMsg('Complaint ticket status updated successfully.');
      setShowComplaintModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update ticket status.');
    }
  };

  const handleSaveShiftSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSavingShiftSettings(true);
    try {
      await apiClient.post('/admin/payroll/shift-settings', shiftSettings);
      setSuccessMsg('Employee shift timings and timezone updated successfully.');
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update shift configurations.');
    } finally {
      setSavingShiftSettings(false);
    }
  };



  // Branch handlers removed (managed inside primary Branches section)

  // Floor Actions
  const openAddFloor = () => {
    setEditFloorId(null);
    setFloorForm({
      level: floors.length > 0 ? Math.max(...floors.map(f => f.level)) + 1 : 0,
      name: '',
      branchId: branches[0]?.id || '',
    });
    setShowFloorModal(true);
  };

  const openEditFloor = (floor: any) => {
    setEditFloorId(floor.id);
    setFloorForm({
      level: floor.level,
      name: floor.name,
      branchId: floor.branch_id,
    });
    setShowFloorModal(true);
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editFloorId) {
        await apiClient.put(`/admin/floors/${editFloorId}`, {
          level: Number(floorForm.level),
          name: floorForm.name
        });
        setSuccessMsg('Floor updated successfully.');
      } else {
        await apiClient.post('/admin/floors', {
          branchId: floorForm.branchId || branches[0]?.id,
          level: Number(floorForm.level),
          name: floorForm.name
        });
        setSuccessMsg('Floor created successfully.');
      }
      setShowFloorModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save floor.');
    }
  };

  const handleDeleteFloor = async (floorId: string, name: string) => {
    if (!window.confirm(`WARNING: Deleting floor "${name}" will delete all rooms and seats associated with it. Continue?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/floors/${floorId}`);
      setSuccessMsg(`Deleted floor: ${name}`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete floor.');
    }
  };

  // Room Actions
  const openAddRoom = () => {
    setEditRoomId(null);
    setRoomForm({
      floorId: floors[0]?.id || '',
      name: '',
    });
    setShowRoomModal(true);
  };

  const openEditRoom = (room: any) => {
    setEditRoomId(room.id);
    setRoomForm({
      floorId: room.floor_id,
      name: room.name,
    });
    setShowRoomModal(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editRoomId) {
        await apiClient.put(`/admin/rooms/${editRoomId}`, roomForm);
        setSuccessMsg('Room updated successfully.');
      } else {
        await apiClient.post('/admin/rooms', roomForm);
        setSuccessMsg('Room created successfully.');
      }
      setShowRoomModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save room.');
    }
  };

  const handleDeleteRoom = async (roomId: string, name: string) => {
    if (!window.confirm(`WARNING: Deleting room "${name}" will delete all seats inside it. Continue?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/rooms/${roomId}`);
      setSuccessMsg(`Deleted room: ${name}`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete room.');
    }
  };

  // Shift Actions
  const openAddShift = () => {
    setEditShiftId(null);
    setShiftForm({
      name: '',
      startTime: '09:00',
      endTime: '17:00',
      branchId: branches[0]?.id || '',
    });
    setShowShiftModal(true);
  };

  const openEditShift = (shift: any) => {
    setEditShiftId(shift.id);
    const formatTime = (t: string) => t.length > 5 ? t.slice(0, 5) : t;
    setShiftForm({
      name: shift.name,
      startTime: formatTime(shift.start_time),
      endTime: formatTime(shift.end_time),
      branchId: shift.branch_id,
    });
    setShowShiftModal(true);
  };

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editShiftId) {
        await apiClient.put(`/admin/shifts/${editShiftId}`, {
          name: shiftForm.name,
          startTime: shiftForm.startTime,
          endTime: shiftForm.endTime,
        });
        setSuccessMsg('Shift updated successfully.');
      } else {
        await apiClient.post('/admin/shifts', {
          branchId: shiftForm.branchId || branches[0]?.id,
          name: shiftForm.name,
          startTime: shiftForm.startTime,
          endTime: shiftForm.endTime,
        });
        setSuccessMsg('Shift created successfully.');
      }
      setShowShiftModal(false);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save shift.');
    }
  };

  const handleDeleteShift = async (shiftId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete shift "${name}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/shifts/${shiftId}`);
      setSuccessMsg(`Deleted shift: ${name}`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete shift.');
    }
  };



  // Custom RBAC dynamic roles
  const handlePermissionToggle = (id: string) => {
    setRoleForm(prev => {
      const isChecked = prev.permissions.includes(id);
      return {
        ...prev,
        permissions: isChecked 
          ? prev.permissions.filter(p => p !== id) 
          : [...prev.permissions, id]
      };
    });
  };

  const openAddRole = () => {
    setEditRoleId(null);
    setRoleForm({ name: '', permissions: [] });
    setShowRoleModal(true);
  };

  const openEditRole = (role: any) => {
    setEditRoleId(role.id);
    setRoleForm({
      name: role.name,
      permissions: role.permissions,
    });
    setShowRoleModal(true);
  };

  const closeRoleModal = () => {
    setShowRoleModal(false);
    setEditRoleId(null);
    setRoleForm({ name: '', permissions: [] });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (roleForm.permissions.length === 0) {
      setErrorMsg('Choose at least one permission module checkbox.');
      return;
    }
    try {
      if (editRoleId) {
        await apiClient.put(`/admin/roles/${editRoleId}`, roleForm);
        setSuccessMsg(`Dynamic Role '${roleForm.name}' updated successfully!`);
      } else {
        await apiClient.post('/admin/roles', roleForm);
        setSuccessMsg(`Dynamic Role '${roleForm.name}' generated successfully!`);
      }
      setShowRoleModal(false);
      setRoleForm({ name: '', permissions: [] });
      setEditRoleId(null);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save role.');
    }
  };

  const handleDeleteRole = async (roleId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the custom role "${name}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/roles/${roleId}`);
      setSuccessMsg(`Deleted custom role: ${name}`);
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete role.');
    }
  };

  // Expense trackers
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const categoryToSend = expenseForm.category === 'Other' ? writeCustomCategory.trim() : expenseForm.category;
      if (!categoryToSend) {
        throw new Error('Please enter a custom category name.');
      }
      await apiClient.post('/admin/expenses', {
        category: categoryToSend,
        amount: Number(expenseForm.amount),
        expenseDate: expenseForm.expenseDate,
        remarks: expenseForm.remarks || null
      });
      setSuccessMsg('Operating expense logged successfully.');
      setShowExpenseModal(false);
      
      // Add custom category to select list immediately
      if (expenseForm.category === 'Other' && !customCategories.some(c => c.toLowerCase() === categoryToSend.toLowerCase())) {
        setCustomCategories(prev => [...prev, categoryToSend]);
      }

      setExpenseForm({ category: 'Rent', amount: 0, expenseDate: new Date().toISOString().split('T')[0], remarks: '' });
      setWriteCustomCategory('');
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to log expense.');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/expenses/${id}`);
      setSuccessMsg('Expense removed.');
      fetchBaselineData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete expense.');
    }
  };

  // Announcements triggers
  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!notificationForm.title || !notificationForm.body) {
      setErrorMsg('Populate Title and Message body fields.');
      return;
    }
    try {
      const res = await apiClient.post('/admin/notifications', notificationForm);
      setSuccessMsg(res.data.message);
      setNotificationForm({ 
        title: '', 
        body: '', 
        channel: 'push', 
        target: 'all', 
        branchId: '', 
        floorId: '', 
        roomId: '', 
        shiftId: '', 
        priority: 'medium' 
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispatch reminders.');
    }
  };

  // Profit and Loss calculations
  const calculateOtherExpenses = () => {
    return expenses
      .filter(exp => exp.category !== 'salary' && exp.category !== 'Employee Salary')
      .reduce((acc, curr) => acc + Number(curr.amount), 0);
  };

  const calculatePayrollExpenses = () => {
    return expenses
      .filter(exp => exp.category === 'salary' || exp.category === 'Employee Salary')
      .reduce((acc, curr) => acc + Number(curr.amount), 0);
  };

  const calculateTotalExpenses = () => {
    return expenses.reduce((acc, curr) => acc + Number(curr.amount), 0);
  };

  return (
    <div className="space-y-8">
      {/* Tab Navigation links */}
      <div className={`flex border-b gap-4 ${isDark ? 'border-white/5' : 'border-neutral-200'}`}>
        <button
          onClick={() => setActiveTab('rbac')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'rbac'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Roles & RBAC Matrix</span>
        </button>
        <button
          onClick={() => setActiveTab('expenses')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'expenses'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <IndianRupee className="w-4 h-4" />
          <span>Expense Tracker</span>
        </button>
        <button
          onClick={() => setActiveTab('notifications')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'notifications'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Send Announcements</span>
        </button>
        <button
          onClick={() => setActiveTab('spaces')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'spaces'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Space & Shifts Layout</span>
        </button>
        <button
          onClick={() => setActiveTab('complaints')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'complaints'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Complaints Desk</span>
        </button>
        <button
          onClick={() => setActiveTab('employeeShifts')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'employeeShifts'
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          <CalendarRange className="w-4 h-4" />
          <span>Staff Shifts</span>
        </button>
      </div>

      {/* Dynamic Alerts Feedback */}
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



      {/* 2. Tab Panel: Dynamic Roles & Permissions */}
      {activeTab === 'rbac' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Dynamic Role-Based Access Control (RBAC)</h3>
              <p className="text-xs text-slate-400">Define employee roles and assign dynamic modular permission scopes</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search permissions..."
                  value={searchPermission}
                  onChange={(e) => setSearchPermission(e.target.value)}
                  className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                />
              </div>

              <button
                onClick={openAddRole}
                className="px-4 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Create Custom Role</span>
              </button>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Permission Privilege</th>
                  {user?.role !== 'Branch Admin' && (
                    <th className="pb-4 text-center w-32">Super Admin</th>
                  )}
                  {displayRoles.map((r) => (
                    <th key={r.id} className="pb-4 text-center w-32 truncate max-w-[120px]" title={r.name}>
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white">{r.name}</span>
                        {((user?.role === 'Branch Admin' && !r.is_system_role) ||
                          (user?.role !== 'Branch Admin' && r.name !== 'Super Admin')) && (
                          <div className="flex items-center justify-center gap-1.5 mt-1">
                            <button
                              onClick={() => openEditRole(r)}
                              className="p-1 rounded bg-white/5 border border-white/10 hover:bg-white/10 hover:text-primary transition-all cursor-pointer"
                              title="Edit Role"
                            >
                              <Edit className="w-3 h-3 text-slate-300" />
                            </button>
                            {!r.is_system_role && r.name !== 'Employee' && r.name !== 'Student' && (
                              <button
                                onClick={() => handleDeleteRole(r.id, r.name)}
                                className="p-1 rounded bg-white/5 border border-white/10 hover:bg-white/10 hover:text-red-400 transition-all cursor-pointer"
                                title="Delete Role"
                              >
                                <Trash2 className="w-3 h-3 text-slate-300" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filteredPermissions.map((p) => (
                  <tr key={p.id} className="hover:bg-white/2 transition-colors">
                     <td className="py-4">
                      <div className="font-bold text-slate-900 dark:text-white">{getPermissionLabel(p.name)}</div>
                      <div className="text-[10px] text-slate-500 font-semibold uppercase mt-0.5">{getPermissionModule(p.name)}</div>
                    </td>
                    {/* Super Admin (Always has all permissions) */}
                    {user?.role !== 'Branch Admin' && (
                      <td className="py-4 text-center">
                        <span className="inline-flex w-5 h-5 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                          ✓
                        </span>
                      </td>
                    )}
                    {/* Dynamic Roles */}
                    {displayRoles.map((r) => {
                      const hasPerm = r.permissions.includes(p.id) || r.name === 'Super Admin';
                      return (
                        <td key={r.id} className="py-4 text-center">
                          {hasPerm ? (
                            <span className="inline-flex w-5 h-5 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold" title="Allowed">
                              ✓
                            </span>
                          ) : (
                            <span className="text-slate-600 font-medium">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {filteredPermissions.length === 0 && (
                  <tr>
                    <td colSpan={1 + displayRoles.length + (user?.role !== 'Branch Admin' ? 1 : 0)} className="py-12 text-center text-slate-500">
                      No permissions match this search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Tab Panel: Expense Manager */}
      {activeTab === 'expenses' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
              <span className="text-xs font-semibold text-slate-400 uppercase">Other Expenses</span>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white pt-2">₹{calculateOtherExpenses().toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
              <span className="text-xs font-semibold text-slate-400 uppercase">Payroll Expenses</span>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white pt-2">₹{calculatePayrollExpenses().toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
              <span className="text-xs font-semibold text-slate-400 uppercase">Total Expenses</span>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white pt-2">₹{(calculateOtherExpenses() + calculatePayrollExpenses()).toLocaleString('en-IN')}</h3>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Monthly Profit / Loss</span>
                <p className="text-[9px] text-slate-500">Revenue (₹{realRevenue.toLocaleString('en-IN')}) minus expenses</p>
              </div>
              <h3 className={`text-2xl font-black pt-1 ${
                realRevenue - (calculateOtherExpenses() + calculatePayrollExpenses()) >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}>
                ₹{(realRevenue - (calculateOtherExpenses() + calculatePayrollExpenses())).toLocaleString('en-IN')}
              </h3>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 max-w-2xl">
              <div className="relative w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search expenses..."
                  value={searchExpense}
                  onChange={(e) => setSearchExpense(e.target.value)}
                  className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                />
              </div>

              <div className="w-40">
                <SearchableSelect
                  value={categoryFilter}
                  onChange={(val) => setCategoryFilter(val)}
                  options={[
                    { value: '', label: 'All Categories' },
                    { value: 'Rent', label: 'Rent' },
                    { value: 'Electricity', label: 'Electricity' },
                    { value: 'Internet', label: 'Internet' },
                    { value: 'Maintenance', label: 'Maintenance' },
                    { value: 'Stationery', label: 'Stationery' },
                    { value: 'Marketing', label: 'Marketing' },
                    { value: 'Salary', label: 'Salary/Payroll' },
                    { value: 'Miscellaneous', label: 'Miscellaneous' },
                    ...customCategories.map(c => ({ value: c, label: c }))
                  ]}
                  placeholder="Filter Category"
                />
              </div>
            </div>

            <button
              onClick={() => setShowExpenseModal(true)}
              className="px-6 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Log Operating Expense</span>
            </button>
          </div>

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="pb-4">Category</th>
                  <th className="pb-4">Amount</th>
                  <th className="pb-4">Expense Date</th>
                  <th className="pb-4">Remarks</th>
                  <th className="pb-4">Logged By</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-white/2 transition-colors">
                    <td className="py-4 font-bold text-slate-900 dark:text-white">{exp.category}</td>
                    <td className="py-4 font-bold text-red-400">₹{Number(exp.amount).toLocaleString()}</td>
                    <td className="py-4 text-slate-300">{exp.expense_date.split('T')[0]}</td>
                    <td className="py-4 text-slate-400 max-w-[250px] truncate" title={exp.remarks || ''}>{exp.remarks || '—'}</td>
                    <td className="py-4 text-xs text-slate-500 font-semibold">{exp.logged_by_name || 'Staff'}</td>
                    <td className="py-4 text-right">
                      <button
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 transition-all cursor-pointer"
                        title="Delete Log"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredExpenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      No operational expenses found matching this criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Tab Panel: Announcements trigger */}
      {activeTab === 'notifications' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md max-w-2xl">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
            <Send className="w-5 h-5 text-primary" /> Send Bulletins & Announcements
          </h3>
          <p className="text-xs text-slate-400 mb-6">Dispatch instant messages or fee payment reminders to targeted student scopes or staff</p>

          <form onSubmit={handleSendNotification} className="space-y-4 text-slate-300">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Campaign Title</label>
                <input
                  type="text"
                  required
                  value={notificationForm.title}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="e.g. Library closed on Independence Day"
                />
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dispatch Channel</label>
                <SearchableSelect
                  value={notificationForm.channel}
                  onChange={(val) => setNotificationForm(prev => ({ ...prev, channel: val as any }))}
                  options={[
                    { value: 'email', label: 'Email Bulletin' },
                    { value: 'whatsapp', label: 'WhatsApp Text Alerts' },
                    { value: 'sms', label: 'SMS Text Messaging' },
                    { value: 'push', label: 'In-App Notification' }
                  ]}
                  placeholder="Select Dispatch Channel"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Recipient Target</label>
                <select
                  value={notificationForm.target}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, target: e.target.value as any, branchId: '', floorId: '', roomId: '', shiftId: '' }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="all">All Students</option>
                  {user?.role !== 'Branch Admin' && <option value="branch">Specific Branch</option>}
                  <option value="floor">Specific Floor</option>
                  <option value="room">Specific Room</option>
                  <option value="shift">Specific Shift</option>
                  <option value="employees">Employees Only</option>
                  <option value="premium">Premium Members</option>
                </select>
              </div>

              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Priority Level</label>
                <select
                  value={notificationForm.priority}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, priority: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="low">Low (Info - Blue)</option>
                  <option value="medium">Medium (Announcement - Purple)</option>
                  <option value="high">High (Important - Red)</option>
                </select>
              </div>
            </div>

            {/* Conditional target selections */}
            {notificationForm.target === 'branch' && user?.role !== 'Branch Admin' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Branch</label>
                <select
                  required
                  value={notificationForm.branchId}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, branchId: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="">-- Choose Branch --</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}

            {notificationForm.target === 'floor' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Floor</label>
                <select
                  required
                  value={notificationForm.floorId}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, floorId: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="">-- Choose Floor --</option>
                  {floors
                    .filter(f => !user?.branchId || f.branch_id === user.branchId)
                    .map(f => (
                      <option key={f.id} value={f.id}>{f.name} ({branches.find(b => b.id === f.branch_id)?.name || 'Branch'})</option>
                    ))}
                </select>
              </div>
            )}

            {notificationForm.target === 'room' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Room</label>
                <select
                  required
                  value={notificationForm.roomId}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, roomId: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="">-- Choose Room --</option>
                  {rooms
                    .filter(r => {
                      const floor = floors.find(f => f.id === r.floor_id);
                      return !user?.branchId || (floor && floor.branch_id === user.branchId);
                    })
                    .map(r => {
                      const floor = floors.find(f => f.id === r.floor_id);
                      const branchName = floor ? (branches.find(b => b.id === floor.branch_id)?.name || 'Branch') : '';
                      return (
                        <option key={r.id} value={r.id}>{r.name} - {floor?.name || 'Floor'} ({branchName})</option>
                      );
                    })}
                </select>
              </div>
            )}

            {notificationForm.target === 'shift' && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Shift</label>
                <select
                  required
                  value={notificationForm.shiftId}
                  onChange={(e) => setNotificationForm(prev => ({ ...prev, shiftId: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="">-- Choose Shift --</option>
                  {shifts
                    .filter(s => !user?.branchId || s.branch_id === user.branchId)
                    .map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({branches.find(b => b.id === s.branch_id)?.name || 'Branch'})</option>
                    ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Announcement Message</label>
              <textarea
                required
                value={notificationForm.body}
                onChange={(e) => setNotificationForm(prev => ({ ...prev, body: e.target.value }))}
                className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white h-32 focus:outline-none"
                placeholder="Write message contents here..."
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Broadcast Bulletin</span>
            </button>
          </form>
        </div>
      )}



      {/* MODAL: Create Custom Dynamic Role */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={closeRoleModal} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-xl bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-primary" /> {editRoleId ? 'Edit Custom Role' : 'Create Custom Role'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {editRoleId 
                  ? 'Modify custom role name and privileges scope' 
                  : 'Provide a custom role name and check dynamic access matrices'}
              </p>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Role Title Name</label>
                <input
                  type="text"
                  required
                  disabled={roleForm.name === 'Branch Admin' || roleForm.name === 'Employee' || roleForm.name === 'Student'}
                  value={roleForm.name}
                  onChange={(e) => setRoleForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="e.g. Fees Desk Executive"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Assign Privileges Scope</label>
                <div className="h-64 overflow-y-auto p-4 bg-slate-950 rounded-2xl border border-white/5 space-y-4">
                  {Array.from(new Set(permissions.map(p => getPermissionModule(p.name)))).map((moduleName) => (
                    <div key={moduleName} className="space-y-2">
                      <h4 className="text-[10px] font-bold text-primary uppercase tracking-wider border-b border-white/5 pb-1">
                        {moduleName}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {permissions
                          .filter(p => getPermissionModule(p.name) === moduleName)
                          .map((p) => (
                            <div key={p.id} className="flex items-center gap-2 text-xs p-1">
                              <input
                                type="checkbox"
                                id={`modal-perm-${p.id}`}
                                checked={roleForm.permissions.includes(p.id)}
                                onChange={() => handlePermissionToggle(p.id)}
                                className="mt-0.5 accent-primary"
                              />
                              <label htmlFor={`modal-perm-${p.id}`} className="text-slate-300 cursor-pointer select-none">
                                {getPermissionLabel(p.name)}
                              </label>
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={closeRoleModal}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  {editRoleId ? 'Save Changes' : 'Confirm Creation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Log Operating Expense */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowExpenseModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-primary" /> Log Expense
              </h3>
              <p className="text-xs text-slate-400 mt-1">Record library maintenance, salary, or repair overheads</p>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expense Category</label>
                  <SearchableSelect
                    value={expenseForm.category}
                    onChange={(val) => setExpenseForm(prev => ({ ...prev, category: val }))}
                    options={[
                      { value: 'Electricity Bill', label: 'Electricity Bill' },
                      { value: 'Rent', label: 'Rent Overhead' },
                      { value: 'Furniture Repair', label: 'Furniture Repair' },
                      { value: 'Maintenance', label: 'Maintenance & Cleaning' },
                      { value: 'Internet', label: 'Internet/Wi-Fi subscription' },
                      { value: 'Employee Salary', label: 'Employee Salary' },
                      { value: 'Stationery', label: 'Stationery & Books' },
                      ...customCategories.map(cat => ({ value: cat, label: cat })),
                      { value: 'Other', label: 'Other (Write custom category...)' }
                    ]}
                    placeholder="Select Expense Category"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expense Date</label>
                  <input
                    type="date"
                    required
                    value={expenseForm.expenseDate}
                    onChange={(e) => setExpenseForm(prev => ({ ...prev, expenseDate: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {expenseForm.category === 'Other' && (
                <div className="space-y-1.5 animate-fadeIn">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Custom Category Name</label>
                  <input
                    type="text"
                    required
                    value={writeCustomCategory}
                    onChange={(e) => setWriteCustomCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                    placeholder="e.g. Marketing, Cleaning supplies"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Amount Paid (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, amount: Number(e.target.value) }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  placeholder="e.g. 5000"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Billing Remarks</label>
                <textarea
                  value={expenseForm.remarks}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white h-20 focus:outline-none"
                  placeholder="Details of transaction..."
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Record Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Tab Panel: Space & Shifts Layout */}
      {activeTab === 'spaces' && (
        <div className="space-y-6">
          {/* Active Branch Section Removed (Managed inside primary Branches menu) */}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Floor levels management */}
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between gap-6">
              <div>
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Floor Levels</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">Define physical levels</p>
                  </div>
                  <button
                    onClick={openAddFloor}
                    className="p-2 bg-white/5 border border-white/5 hover:bg-white/10 text-white rounded-xl transition-all cursor-pointer"
                    title="Add Floor Level"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {floors.map((f) => (
                    <div key={f.id} className="p-3 rounded-xl bg-white/3 border border-white/5 flex items-center justify-between hover:bg-white/5 transition-colors">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{f.name}</span>
                        <span className="text-[10px] text-slate-400 font-semibold">Level {f.level}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditFloor(f)}
                          className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white cursor-pointer"
                          title="Edit Floor"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteFloor(f.id, f.name)}
                          className="p-1 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer transition-all"
                          title="Delete Floor"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {floors.length === 0 && (
                    <div className="text-center text-slate-500 text-xs py-10">No floors added yet.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Room names management */}
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between gap-6">
              <div>
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Study Rooms</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">Configure study room zones</p>
                  </div>
                  <button
                    onClick={openAddRoom}
                    disabled={floors.length === 0}
                    className="p-2 bg-white/5 border border-white/5 hover:bg-white/10 text-white rounded-xl transition-all cursor-pointer disabled:opacity-50"
                    title="Add Room"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {rooms.map((r) => {
                    const floor = floors.find(f => f.id === r.floor_id);
                    return (
                      <div key={r.id} className="p-3 rounded-xl bg-white/3 border border-white/5 flex items-center justify-between hover:bg-white/5 transition-colors">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{r.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{floor ? floor.name : 'Unknown Floor'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openEditRoom(r)}
                            className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white cursor-pointer"
                            title="Edit Room"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteRoom(r.id, r.name)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer transition-all"
                            title="Delete Room"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {rooms.length === 0 && (
                    <div className="text-center text-slate-500 text-xs py-10">
                      {floors.length === 0 ? 'Create a floor level first.' : 'No study rooms configured.'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Shift timings management */}
            <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md flex flex-col justify-between gap-6">
              <div>
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Shift Schedules</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">Operate study shifts</p>
                  </div>
                  <button
                    onClick={openAddShift}
                    className="p-2 bg-white/5 border border-white/5 hover:bg-white/10 text-white rounded-xl transition-all cursor-pointer"
                    title="Add Shift"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {shifts.map((s) => {
                    const formatDisplayTime = (timeStr: string) => {
                      if (!timeStr) return '';
                      const parts = timeStr.split(':');
                      if (parts.length >= 2) {
                        const hr = parseInt(parts[0], 10);
                        const mins = parts[1];
                        const ampm = hr >= 12 ? 'PM' : 'AM';
                        const displayHr = hr % 12 === 0 ? 12 : hr % 12;
                        return `${displayHr}:${mins} ${ampm}`;
                      }
                      return timeStr;
                    };
                    return (
                      <div key={s.id} className="p-3 rounded-xl bg-white/3 border border-white/5 flex items-center justify-between hover:bg-white/5 transition-colors">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{s.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                            {formatDisplayTime(s.start_time)} - {formatDisplayTime(s.end_time)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openEditShift(s)}
                            className="p-1 rounded bg-white/5 border border-white/5 text-slate-300 hover:text-white cursor-pointer"
                            title="Edit Shift"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteShift(s.id, s.name)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer transition-all"
                            title="Delete Shift"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {shifts.length === 0 && (
                    <div className="text-center text-slate-500 text-xs py-10">No shift timings configured.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}



      {/* Branch Modals removed */}

      {/* MODAL: Floor Add/Edit */}
      {showFloorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowFloorModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> {editFloorId ? 'Edit Floor Level' : 'Add Floor Level'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Configure floor ordering and descriptive name</p>
            </div>

            <form onSubmit={handleSaveFloor} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Level Number</label>
                  <input
                    type="number"
                    required
                    value={floorForm.level}
                    onChange={(e) => setFloorForm(prev => ({ ...prev, level: parseInt(e.target.value, 10) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                    placeholder="e.g. 0 for Ground, 1 for First"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Floor Name</label>
                  <input
                    type="text"
                    required
                    value={floorForm.name}
                    onChange={(e) => setFloorForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                    placeholder="e.g. Ground Floor"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowFloorModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  {editFloorId ? 'Save Changes' : 'Create Floor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Room Add/Edit */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowRoomModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> {editRoomId ? 'Edit Study Room' : 'Add Study Room'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Configure study room name and physical floor layout</p>
            </div>

            <form onSubmit={handleSaveRoom} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Floor Level</label>
                <SearchableSelect
                  value={roomForm.floorId}
                  onChange={(val) => setRoomForm(prev => ({ ...prev, floorId: val }))}
                  options={floors.map(f => ({ value: f.id, label: `${f.name} (Level ${f.level})` }))}
                  placeholder="Select Floor Level"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Room Name</label>
                <input
                  type="text"
                  required
                  value={roomForm.name}
                  onChange={(e) => setRoomForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                  placeholder="e.g. Hall A, Quiet Study Area"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  {editRoomId ? 'Save Changes' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Shift Add/Edit */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowShiftModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarRange className="w-5 h-5 text-primary" /> {editShiftId ? 'Edit Shift Timings' : 'Add Shift Timings'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Set operational hours for student library access slots</p>
            </div>

            <form onSubmit={handleSaveShift} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Shift Name</label>
                <input
                  type="text"
                  required
                  value={shiftForm.name}
                  onChange={(e) => setShiftForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                  placeholder="e.g. Early Morning, Full Day, Night Shift"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Start Time</label>
                  <input
                    type="time"
                    required
                    value={shiftForm.startTime}
                    onChange={(e) => setShiftForm(prev => ({ ...prev, startTime: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">End Time</label>
                  <input
                    type="time"
                    required
                    value={shiftForm.endTime}
                    onChange={(e) => setShiftForm(prev => ({ ...prev, endTime: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  {editShiftId ? 'Save Changes' : 'Create Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complaints Desk Workspace Panel */}
      {activeTab === 'complaints' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Complaints Management Desk</h3>
              <p className="text-xs text-slate-400">Review student grievances and record resolution remarks</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-48">
                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-3.5 h-3.5" />
                </div>
                <input
                  type="text"
                  placeholder="Search tickets..."
                  value={searchComplaint}
                  onChange={(e) => setSearchComplaint(e.target.value)}
                  className="block w-full pl-8 pr-2.5 py-1.5 bg-slate-950/60 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/50 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Status:</span>
                <select
                  value={complaintsFilter}
                  onChange={(e) => setComplaintsFilter(e.target.value as any)}
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
                >
                  <option value="all">All Tickets</option>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-2">Student</th>
                  <th className="py-3 px-2">Title</th>
                  <th className="py-3 px-2">Description</th>
                  <th className="py-3 px-2">Remarks</th>
                  <th className="py-3 px-2">Date</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300">
                {filteredComplaints.map((c) => (
                  <tr key={c.id} className="hover:bg-white/2 transition-colors">
                    <td className="py-3 px-2">
                      <p className="font-bold text-slate-900 dark:text-white">{c.student_name}</p>
                      <p className="text-[10px] text-slate-500">{c.student_id_card}</p>
                    </td>
                    <td className="py-3 px-2 font-semibold">{c.title}</td>
                    <td className="py-3 px-2 max-w-xs truncate" title={c.description}>{c.description}</td>
                    <td className="py-3 px-2 italic text-slate-400 max-w-xs truncate" title={c.remarks || 'No remarks yet'}>
                      {c.remarks || '-'}
                    </td>
                    <td className="py-3 px-2 text-slate-400">{new Date(c.created_at).toLocaleDateString()}</td>
                    <td className="py-3 px-2">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                        c.status === 'open' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                        c.status === 'in_progress' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        c.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        'bg-slate-500/10 text-slate-400 border border-white/5'
                      }`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <button
                        onClick={() => {
                          setSelectedComplaint(c);
                          setComplaintForm({ status: c.status, remarks: c.remarks || '' });
                          setShowComplaintModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-[10px] font-bold text-white transition-all cursor-pointer"
                      >
                        Resolve
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredComplaints.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      No complaints matching filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Tab Panel: Staff Shift Timings */}
      {activeTab === 'employeeShifts' && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-primary" />
              Staff Shift Timings & Configurations
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Set standard working hours and timezone for employee payroll, attendance tracking, and late arrival calculations.
            </p>
          </div>

          <form onSubmit={handleSaveShiftSettings} className="max-w-2xl p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md space-y-6">
            <div className="space-y-4">
              {/* Timezone Config */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">Office Timezone</label>
                <input
                  type="text"
                  value={shiftSettings.timezone}
                  onChange={(e) => setShiftSettings(prev => ({ ...prev, timezone: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-primary/50"
                  placeholder="e.g. Asia/Kolkata"
                  required
                />
                <span className="text-[10px] text-slate-500 font-medium block">
                  Determines the local day boundaries for daily auto check-ins/outs. E.g., <code>Asia/Kolkata</code>, <code>UTC</code>.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {/* Day Shift Timing */}
                <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-4">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    Day Shift
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Start Time</label>
                      <input
                        type="time"
                        value={shiftSettings.day_start_time.slice(0, 5)}
                        onChange={(e) => setShiftSettings(prev => ({ ...prev, day_start_time: e.target.value + ':00' }))}
                        className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary/50"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">End Time</label>
                      <input
                        type="time"
                        value={shiftSettings.day_end_time.slice(0, 5)}
                        onChange={(e) => setShiftSettings(prev => ({ ...prev, day_end_time: e.target.value + ':00' }))}
                        className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary/50"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Night Shift Timing */}
                <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-4">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    Night Shift
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Start Time</label>
                      <input
                        type="time"
                        value={shiftSettings.night_start_time.slice(0, 5)}
                        onChange={(e) => setShiftSettings(prev => ({ ...prev, night_start_time: e.target.value + ':00' }))}
                        className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary/50"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">End Time</label>
                      <input
                        type="time"
                        value={shiftSettings.night_end_time.slice(0, 5)}
                        onChange={(e) => setShiftSettings(prev => ({ ...prev, night_end_time: e.target.value + ':00' }))}
                        className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary/50"
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-white/5">
              <button
                type="submit"
                disabled={savingShiftSettings}
                className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(168,85,247,0.3)]"
              >
                {savingShiftSettings ? 'Saving Settings...' : 'Save Shift Settings'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Update Complaint Status */}
      {showComplaintModal && selectedComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowComplaintModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <button
              onClick={() => setShowComplaintModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Resolve Grievance Ticket</h3>
              <p className="text-xs text-slate-400 mt-1">
                Student: {selectedComplaint.student_name} ({selectedComplaint.student_id_card})
              </p>
            </div>

            <form onSubmit={handleSaveComplaintStatus} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ticket Status</label>
                <select
                  value={complaintForm.status}
                  onChange={(e) => setComplaintForm(prev => ({ ...prev, status: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Resolution Remarks</label>
                <textarea
                  placeholder="Enter custom resolution remarks or next steps..."
                  value={complaintForm.remarks}
                  onChange={(e) => setComplaintForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary/50 h-24 resize-none"
                  required
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowComplaintModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Update Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Branch Admin overlays removed */}
    </div>
  );
}
