'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  IndianRupee,
  CreditCard,
  PlusCircle,
  Receipt,
  AlertCircle,
  CheckCircle,
  Building,
  User,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Search,
  Trash2,
  Edit,
  Plus,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  FileText,
  CheckCircle2,
  Printer,
  Smartphone,
  Download,
  Armchair,
  Info
} from 'lucide-react';

export default function BillingPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isSuperAdmin = user?.role === 'Super Admin' || user?.permissions?.includes('admin:all');
  
  // Data lists
  const [students, setStudents] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [seatTypes, setSeatTypes] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  
  const [activeTab, setActiveTab] = useState<'collect' | 'logs' | 'plans' | 'seat-types'>('collect');
  const [loading, setLoading] = useState(true);

  // Search & Filter states
  const [searchLogs, setSearchLogs] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  
  const [searchPlans, setSearchPlans] = useState('');
  
  const [searchSeatTypes, setSearchSeatTypes] = useState('');
  const [lockerFilter, setLockerFilter] = useState('');

  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modals and form states for Pricing Plans
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editPlanId, setEditPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    durationMonths: 1,
    price: 0,
  });

  // Modals and form states for Seat Types
  const [showSeatTypeModal, setShowSeatTypeModal] = useState(false);
  const [editSeatTypeId, setEditSeatTypeId] = useState<string | null>(null);
  const [seatTypeForm, setSeatTypeForm] = useState({
    name: '',
    hasLocker: false,
    isPremium: false,
    basePrice: 0,
  });

  // Register on-the-fly states
  const [isNewStudent, setIsNewStudent] = useState(false);
  const [newStudentData, setNewStudentData] = useState({
    name: '',
    mobile: '',
    email: '',
    address: '',
    aadhaarNumber: '',
    emergencyContact: '',
    branchId: '',
    floorId: '',
    roomId: '',
    assignedSeatId: '',
    assignedShiftId: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);

  const [floors, setFloors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [availableSeats, setAvailableSeats] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);

  // Invoice Lookup Detail States
  const [showInvoiceDetailsModal, setShowInvoiceDetailsModal] = useState(false);
  const [selectedInvoiceDetails, setSelectedInvoiceDetails] = useState<any | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    studentId: '',
    planId: '',
    seatTypeId: '',
    discount: 0,
    amountPaid: 0,
    paymentMode: 'cash',
    remarks: '',
  });

  const [selectedPlanDetails, setSelectedPlanDetails] = useState<any | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'logs') {
      fetchInvoices();
    }
  }, [activeTab]);

  const [selectedStudentDetails, setSelectedStudentDetails] = useState<any | null>(null);
  const [selectedSeatTypeDetails, setSelectedSeatTypeDetails] = useState<any | null>(null);

  useEffect(() => {
    if (formData.planId) {
      const plan = plans.find(p => p.id === formData.planId);
      if (plan) {
        setSelectedPlanDetails(plan);
      }
    }
  }, [formData.planId, plans]);

  useEffect(() => {
    if (formData.studentId) {
      const student = students.find(s => s.id === formData.studentId);
      setSelectedStudentDetails(student || null);
    }
  }, [formData.studentId, students]);

  useEffect(() => {
    if (newStudentData.floorId) {
      fetchRooms(newStudentData.floorId);
    }
  }, [newStudentData.floorId]);

  useEffect(() => {
    if (newStudentData.roomId) {
      fetchAvailableSeats(newStudentData.roomId, newStudentData.assignedShiftId);
    }
  }, [newStudentData.roomId, newStudentData.assignedShiftId]);

  const fetchRooms = async (floorId: string) => {
    try {
      const res = await apiClient.get(`/admin/rooms?floorId=${floorId}`);
      setRooms(res.data.rooms);
      if (res.data.rooms.length > 0) {
        setNewStudentData(prev => ({ ...prev, roomId: res.data.rooms[0].id }));
      } else {
        setNewStudentData(prev => ({ ...prev, roomId: '' }));
      }
    } catch (err) {
      console.error('Failed to load rooms');
    }
  };

  const fetchAvailableSeats = async (roomId: string, shiftId?: string) => {
    try {
      const url = shiftId ? `/seats/room/${roomId}?shiftId=${shiftId}` : `/seats/room/${roomId}`;
      const res = await apiClient.get(url);
      const vacant = res.data.seats.filter((s: any) => s.status === 'available');
      setAvailableSeats(vacant);
      if (vacant.length > 0) {
        setNewStudentData(prev => ({ ...prev, assignedSeatId: vacant[0].id }));
        const seat = vacant[0];
        if (seat.seat_type_id) {
          setFormData(prev => ({ ...prev, seatTypeId: seat.seat_type_id }));
        }
      } else {
        setNewStudentData(prev => ({ ...prev, assignedSeatId: '' }));
      }
    } catch (err) {
      console.error('Failed to load seats');
    }
  };

  const handleNewStudentSeatChange = (seatId: string) => {
    setNewStudentData(prev => ({ ...prev, assignedSeatId: seatId }));
    const seat = availableSeats.find(s => s.id === seatId);
    if (seat && seat.seat_type_id) {
      setFormData(prev => ({ ...prev, seatTypeId: seat.seat_type_id }));
    }
  };

  // When student selection changes, pre-populate their pre-assigned seat type as the default selection
  useEffect(() => {
    if (selectedStudentDetails) {
      const studentSeatType = seatTypes.find(st => st.name === selectedStudentDetails.seat_type_name);
      if (studentSeatType) {
        setFormData(prev => ({ ...prev, seatTypeId: studentSeatType.id }));
      } else {
        setFormData(prev => ({ ...prev, seatTypeId: '' }));
      }
    } else {
      setFormData(prev => ({ ...prev, seatTypeId: '' }));
    }
  }, [selectedStudentDetails, seatTypes]);

  // Track the currently selected seat type details in the dropdown selector
  useEffect(() => {
    if (formData.seatTypeId) {
      const st = seatTypes.find(s => s.id === formData.seatTypeId);
      setSelectedSeatTypeDetails(st || null);
    } else {
      setSelectedSeatTypeDetails(null);
    }
  }, [formData.seatTypeId, seatTypes]);

  const calculateTotalBill = (): number => {
    const planPrice = selectedPlanDetails ? Number(selectedPlanDetails.price) : 0;
    const duration = selectedPlanDetails ? Number(selectedPlanDetails.duration_months) : 1;
    const seatPrice = selectedSeatTypeDetails ? Number(selectedSeatTypeDetails.base_price) : 0;
    const discount = Number(formData.discount) || 0;
    const total = planPrice + (seatPrice * duration) - discount;
    return total > 0 ? total : 0;
  };

  useEffect(() => {
    const total = calculateTotalBill();
    setFormData(prev => ({ ...prev, amountPaid: total }));
  }, [selectedPlanDetails, selectedSeatTypeDetails, formData.discount]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      
      // Fetch active students, subscription plans, and seat types
      const studentsRes = await apiClient.get('/students?limit=100');
      setStudents(studentsRes.data.students);

      const plansRes = await apiClient.get('/admin/plans');
      setPlans(plansRes.data.plans);

      const seatTypesRes = await apiClient.get('/admin/seat-types');
      setSeatTypes(seatTypesRes.data.seatTypes);

      if (studentsRes.data.students.length > 0) {
        setFormData(prev => ({ ...prev, studentId: studentsRes.data.students[0].id }));
      }
      if (plansRes.data.plans.length > 0) {
        setFormData(prev => ({ ...prev, planId: plansRes.data.plans[0].id }));
      }

      // Fetch space details and shifts for inline registration
      const branchesRes = await apiClient.get('/admin/branches');
      setBranches(branchesRes.data.branches);
      const bId = branchesRes.data.branches[0]?.id || '';

      const shiftsRes = await apiClient.get('/admin/shifts');
      setShifts(shiftsRes.data.shifts);

      const floorsRes = await apiClient.get(`/admin/floors?branchId=${bId}`);
      setFloors(floorsRes.data.floors);

      setNewStudentData(prev => ({
        ...prev,
        branchId: bId,
        assignedShiftId: shiftsRes.data.shifts[0]?.id || '',
        floorId: floorsRes.data.floors[0]?.id || '',
      }));
    } catch (err: any) {
      console.error('Failed to load initial data', err);
      setErrorMsg('Failed to sync master catalogs from API.');
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      const res = await apiClient.get('/billing/history');
      setInvoices(res.data.invoices);
    } catch (err) {
      console.error('Failed to load invoice history');
    }
  };

  // Plan CRUD Helpers
  const openAddPlan = () => {
    setEditPlanId(null);
    setPlanForm({
      name: '',
      durationMonths: 1,
      price: 0,
    });
    setShowPlanModal(true);
  };

  const openEditPlan = (plan: any) => {
    setEditPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      durationMonths: Number(plan.duration_months),
      price: Number(plan.price),
    });
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        name: planForm.name,
        durationMonths: Number(planForm.durationMonths),
        price: Number(planForm.price),
      };

      if (editPlanId) {
        await apiClient.put(`/admin/plans/${editPlanId}`, payload);
        setSuccessMsg(`Plan '${planForm.name}' updated successfully.`);
      } else {
        await apiClient.post('/admin/plans', payload);
        setSuccessMsg(`Plan '${planForm.name}' created successfully.`);
      }
      setShowPlanModal(false);
      fetchInitialData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save subscription plan.');
    }
  };

  const handleDeletePlan = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the plan "${name}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/plans/${id}`);
      setSuccessMsg(`Deleted subscription plan: ${name}`);
      fetchInitialData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete plan.');
    }
  };

  // Seat Type CRUD Helpers
  const openAddSeatType = () => {
    setEditSeatTypeId(null);
    setSeatTypeForm({
      name: '',
      hasLocker: false,
      isPremium: false,
      basePrice: 0,
    });
    setShowSeatTypeModal(true);
  };

  const openEditSeatType = (st: any) => {
    setEditSeatTypeId(st.id);
    setSeatTypeForm({
      name: st.name,
      hasLocker: Boolean(st.has_locker),
      isPremium: Boolean(st.is_premium),
      basePrice: Number(st.base_price),
    });
    setShowSeatTypeModal(true);
  };

  const handleSaveSeatType = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        name: seatTypeForm.name,
        hasLocker: seatTypeForm.hasLocker,
        isPremium: seatTypeForm.isPremium,
        basePrice: Number(seatTypeForm.basePrice),
      };

      if (editSeatTypeId) {
        await apiClient.put(`/admin/seat-types/${editSeatTypeId}`, payload);
        setSuccessMsg(`Seat type '${seatTypeForm.name}' updated successfully.`);
      } else {
        await apiClient.post('/admin/seat-types', payload);
        setSuccessMsg(`Seat type '${seatTypeForm.name}' created successfully.`);
      }
      setShowSeatTypeModal(false);
      fetchInitialData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save seat type.');
    }
  };

  const handleDeleteSeatType = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the seat type "${name}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/admin/seat-types/${id}`);
      setSuccessMsg(`Deleted seat type: ${name}`);
      fetchInitialData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete seat type.');
    }
  };

  const openInvoiceDetailsModal = (inv: any) => {
    setSelectedInvoiceDetails(inv);
    setShowInvoiceDetailsModal(true);
  };

  const handlePrintReceipt = (invoice: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Receipt - ${invoice.transaction_id}</title>
          <style>
            body { font-family: monospace; padding: 20px; color: #333; }
            .receipt { max-width: 400px; margin: 0 auto; border: 1px dashed #ccc; padding: 20px; }
            .header { text-align: center; margin-bottom: 20px; }
            .header h2 { margin: 0; }
            .row { display: flex; justify-content: space-between; margin-bottom: 8px; }
            .total { border-top: 1px solid #000; padding-top: 8px; font-weight: bold; }
            .footer { text-align: center; margin-top: 30px; font-size: 11px; }
          </style>
        </head>
        <body>
          <div class="receipt">
            <div class="header">
              <h2>STUDENT LIBRARY</h2>
              <p>Tax Invoice / Payment Receipt</p>
            </div>
            <div class="row"><span>TXN ID:</span><span>${invoice.transaction_id}</span></div>
            <div class="row"><span>Date:</span><span>${new Date(invoice.payment_date).toLocaleDateString()}</span></div>
            <div class="row"><span>Student Name:</span><span>${invoice.student_name}</span></div>
            <div class="row"><span>Student ID:</span><span>${invoice.student_id_card}</span></div>
            <hr/>
            <div class="row"><span>Subscription Plan:</span><span>${invoice.plan_name}</span></div>
            <div class="row"><span>Plan Price:</span><span>₹${Number(invoice.plan_price).toLocaleString()}</span></div>
            ${invoice.seat_type_name ? `
              <div class="row"><span>Seat Amenities:</span><span>${invoice.seat_type_name}</span></div>
              <div class="row"><span>Seat Add-on Rate:</span><span>₹${Number(invoice.seat_type_price).toLocaleString()}/mo</span></div>
            ` : ''}
            ${Number(invoice.discount_amount) > 0 ? `
              <div class="row"><span>Discount Applied:</span><span>-₹${Number(invoice.discount_amount).toLocaleString()}</span></div>
            ` : ''}
            <div class="row total"><span>Total Amount:</span><span>₹${Number(invoice.amount).toLocaleString()}</span></div>
            <div class="row"><span>Payment Mode:</span><span style="text-transform: uppercase;">${invoice.payment_mode}</span></div>
            <div class="row"><span>Status:</span><span style="text-transform: uppercase;">${invoice.payment_status}</span></div>
            ${invoice.remarks ? `<div class="row"><span>Remarks:</span><span>${invoice.remarks}</span></div>` : ''}
            <div class="footer">
              <p>Thank you for your membership!</p>
              <p>Powered by Student Library Management System</p>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleCollectFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        studentId: isNewStudent ? null : formData.studentId,
        studentData: isNewStudent ? {
          branchId: newStudentData.branchId,
          name: newStudentData.name,
          mobile: newStudentData.mobile,
          email: newStudentData.email || null,
          address: newStudentData.address || null,
          aadhaarNumber: newStudentData.aadhaarNumber || null,
          emergencyContact: newStudentData.emergencyContact,
          assignedSeatId: newStudentData.assignedSeatId || null,
          assignedShiftId: newStudentData.assignedShiftId || null,
          password: newStudentData.password && newStudentData.password.trim() !== '' ? newStudentData.password : undefined,
        } : null,
        planId: formData.planId,
        seatTypeId: formData.seatTypeId || null,
        discount: Number(formData.discount) || 0,
        amountPaid: Number(formData.amountPaid),
        paymentMode: formData.paymentMode,
        remarks: formData.remarks || null,
      };

      const res = await apiClient.post('/billing/collect', payload);
      setSuccessMsg(`Payment recorded successfully! Receipt ID: ${res.data.payment.transaction_id}`);
      
      // Reset details
      setFormData(prev => ({ 
        ...prev, 
        remarks: '',
        discount: 0
      }));
      setNewStudentData(prev => ({
        ...prev,
        name: '',
        mobile: '',
        email: '',
        address: '',
        aadhaarNumber: '',
        emergencyContact: '',
        assignedSeatId: '',
        password: '',
      }));
      setShowPassword(false);
      setIsNewStudent(false);
      fetchInitialData();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to process payment collection. Check fields.');
    }
  };

  // Local filtered lists for different tabs
  const filteredInvoices = invoices.filter(inv => {
    if (searchLogs) {
      const q = searchLogs.toLowerCase();
      const studentNameMatch = inv.student_name?.toLowerCase().includes(q);
      const studentIdMatch = inv.student_id_card?.toLowerCase().includes(q);
      const transactionIdMatch = inv.transaction_id?.toLowerCase().includes(q);
      const planNameMatch = inv.plan_name?.toLowerCase().includes(q);
      if (!studentNameMatch && !studentIdMatch && !transactionIdMatch && !planNameMatch) {
        return false;
      }
    }
    if (modeFilter && inv.payment_mode !== modeFilter) {
      return false;
    }
    if (statusFilter && inv.payment_status !== statusFilter) {
      return false;
    }
    if (branchFilter && inv.branch_id !== branchFilter) {
      return false;
    }
    if (sourceFilter && (inv.payment_source || 'self') !== sourceFilter) {
      return false;
    }
    return true;
  });

  const filteredPlans = plans.filter(p => {
    if (searchPlans) {
      const q = searchPlans.toLowerCase();
      return p.name?.toLowerCase().includes(q);
    }
    return true;
  });

  const filteredSeatTypes = seatTypes.filter(st => {
    if (searchSeatTypes) {
      const q = searchSeatTypes.toLowerCase();
      return st.name?.toLowerCase().includes(q);
    }
    if (lockerFilter !== '') {
      const hasLocker = lockerFilter === 'yes';
      if (st.has_locker !== hasLocker) return false;
    }
    return true;
  });

  const calculateDues = (): number => {
    const total = calculateTotalBill();
    const due = total - formData.amountPaid;
    return due > 0 ? due : 0;
  };

  return (
    <div className="space-y-8">
      {/* 1. Header Navigation Tabs */}
      <div className={`flex border-b gap-4 ${isDark ? 'border-white/5' : 'border-neutral-200'}`}>
        <button
          onClick={() => setActiveTab('collect')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'collect' 
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          Collect Fee Desk
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'logs' 
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          Transaction Logs
        </button>
        <button
          onClick={() => setActiveTab('plans')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'plans' 
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          Pricing Plans Catalog
        </button>
        <button
          onClick={() => setActiveTab('seat-types')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'seat-types' 
              ? (isDark ? 'border-primary text-white' : 'border-primary text-neutral-900')
              : (isDark ? 'border-transparent text-slate-400 hover:text-white' : 'border-transparent text-neutral-500 hover:text-neutral-800')
          }`}
        >
          Seat Types Catalog
        </button>
      </div>

      {/* 2. Success / Error Alerts */}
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
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* 3. Dynamic Tab panels */}
      {activeTab === 'collect' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Collection Form card */}
          <div className="lg:col-span-2 p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md">
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" /> Log Desk Collection
            </h3>
            
            <form onSubmit={handleCollectFee} className="space-y-5 text-slate-300">
              <div className="flex items-center gap-2 mb-4 bg-white/2 p-3 rounded-xl border border-white/5">
                <input
                  type="checkbox"
                  id="isNewStudent"
                  checked={isNewStudent}
                  onChange={(e) => setIsNewStudent(e.target.checked)}
                  className="accent-primary w-4 h-4 cursor-pointer"
                />
                <label htmlFor="isNewStudent" className="text-xs text-slate-200 font-bold uppercase tracking-wider cursor-pointer">
                  Is New Student? (Register & Allocate Seat Inline)
                </label>
              </div>

              {isNewStudent ? (
                <div className="p-4 bg-slate-950 border border-white/5 rounded-2xl space-y-4">
                  <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> New Student Profile Info
                  </span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Full Name</label>
                      <input
                        type="text"
                        required
                        value={newStudentData.name}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-2 text-xs text-white"
                        placeholder="Rohan Verma"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Mobile Number</label>
                      <input
                        type="text"
                        required
                        value={newStudentData.mobile}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, mobile: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-2 text-xs text-white"
                        placeholder="+919876543210"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Email Address</label>
                      <input
                        type="email"
                        value={newStudentData.email}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-2 text-xs text-white"
                        placeholder="rohan@gmail.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Emergency Contact</label>
                      <input
                        type="text"
                        required
                        value={newStudentData.emergencyContact}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, emergencyContact: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-2 text-xs text-white"
                        placeholder="Guardian Contact"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Aadhaar (ID) Number</label>
                      <input
                        type="text"
                        value={newStudentData.aadhaarNumber}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, aadhaarNumber: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-2 text-xs text-white"
                        placeholder="12-digit Aadhaar Card"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Assign Shift</label>
                      <SearchableSelect
                        value={newStudentData.assignedShiftId}
                        onChange={(val) => setNewStudentData(prev => ({ ...prev, assignedShiftId: val }))}
                        options={shifts.map(s => ({ value: s.id, label: s.name }))}
                        placeholder="Select Shift"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Permanent Address</label>
                      <textarea
                        value={newStudentData.address}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, address: e.target.value }))}
                        className="w-full bg-slate-900 border border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-white h-12"
                        placeholder="Student full residential address details"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Login Password (Optional)</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newStudentData.password}
                          onChange={(e) => setNewStudentData(prev => ({ ...prev, password: e.target.value }))}
                          className="w-full bg-slate-900 border border-white/5 rounded-lg pl-2.5 pr-9 py-2 text-xs text-white h-12"
                          placeholder="Defaults to password123"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Seat allocation wizard */}
                  <div className="p-3 bg-white/2 rounded-xl border border-white/5 space-y-2">
                    <span className="text-[9px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                      <Building className="w-3 h-3" /> Space Desk Assignment
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[8px] font-bold text-slate-400 uppercase">Floor</label>
                        <SearchableSelect
                          value={newStudentData.floorId}
                          onChange={(val) => setNewStudentData(prev => ({ ...prev, floorId: val }))}
                          options={floors.map(f => ({ value: f.id, label: f.name }))}
                          placeholder="Floor"
                          direction="up"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-slate-400 uppercase">Room</label>
                        <SearchableSelect
                          value={newStudentData.roomId}
                          onChange={(val) => setNewStudentData(prev => ({ ...prev, roomId: val }))}
                          disabled={!newStudentData.floorId}
                          options={rooms.map(r => ({ value: r.id, label: r.name }))}
                          placeholder="Room"
                          direction="up"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-slate-400 uppercase">Seat</label>
                        <SearchableSelect
                          value={newStudentData.assignedSeatId}
                          onChange={(val) => handleNewStudentSeatChange(val)}
                          disabled={!newStudentData.roomId || availableSeats.length === 0}
                          options={availableSeats.map(s => ({ value: s.id, label: `${s.seat_number} (${s.type_name || 'Standard'})` }))}
                          placeholder={availableSeats.length > 0 ? "Seat" : "No Vacant Seats"}
                          direction="up"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Student</label>
                  <SearchableSelect
                    value={formData.studentId}
                    onChange={(val) => setFormData(prev => ({ ...prev, studentId: val }))}
                    disabled={students.length === 0}
                    options={students.map(s => ({ value: s.id, label: `${s.name} (${s.student_id_card})` }))}
                    placeholder={students.length > 0 ? "Select Student" : "No Registered Students"}
                  />
                </div>
              )}

              {/* Pricing Plan & Amenities Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Subscription Plan</label>
                  <SearchableSelect
                    value={formData.planId}
                    onChange={(val) => setFormData(prev => ({ ...prev, planId: val }))}
                    disabled={plans.length === 0}
                    options={plans.map(p => ({ value: p.id, label: `${p.name} (₹${p.price})` }))}
                    placeholder={plans.length > 0 ? "Select Subscription Plan" : "No Plans Configured"}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Seat Type Amenities (Add-On)</label>
                  <SearchableSelect
                    value={formData.seatTypeId}
                    onChange={(val) => setFormData(prev => ({ ...prev, seatTypeId: val }))}
                    options={[
                      { value: '', label: 'None / Base Seat Only' },
                      ...seatTypes.map(st => ({ value: st.id, label: `${st.name} (₹${st.base_price}/mo)` }))
                    ]}
                    placeholder="Select Seat Type Amenities"
                  />
                </div>
              </div>

              {/* Discount & Amount Paid Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Discount Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.discount}
                    onChange={(e) => setFormData(prev => ({ ...prev, discount: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                    placeholder="e.g. 150"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Amount Paid (₹)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.amountPaid}
                    onChange={(e) => setFormData(prev => ({ ...prev, amountPaid: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Payment Mode & Remarks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payment Mode</label>
                  <SearchableSelect
                    value={formData.paymentMode}
                    onChange={(val) => setFormData(prev => ({ ...prev, paymentMode: val }))}
                    options={[
                      { value: 'cash', label: 'Cash Ledger' },
                      { value: 'upi', label: 'UPI Auto-pay / QR Code' },
                      { value: 'card', label: 'Credit / Debit Card' },
                      { value: 'bank_transfer', label: 'Net Banking / NEFT' },
                      { value: 'cheque', label: 'Physical Cheque' }
                    ]}
                    placeholder="Select Payment Mode"
                    direction="up"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Remarks / Billing Notes</label>
                  <textarea
                    value={formData.remarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none h-10"
                    placeholder="e.g. Paid cash to Raj, balance pending..."
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isNewStudent && students.length === 0}
                className="w-full py-3 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] cursor-pointer disabled:opacity-50"
              >
                Submit Payment & Dispatch Email Receipt
              </button>
            </form>
          </div>

          {/* Checkout Invoice calculations box */}
          <div className="p-6 rounded-3xl bg-slate-900/50 border border-white/10 shadow-2xl backdrop-blur-md space-y-6 flex flex-col justify-between relative overflow-hidden">
            {/* Ambient Background Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-primary/10 blur-3xl pointer-events-none" />

            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Receipt className="w-4.5 h-4.5 text-primary" /> 
                  <span>Invoice Summary</span>
                </h4>
                <span className="px-2.5 py-0.5 text-[9px] font-extrabold tracking-wider bg-primary/10 border border-primary/20 text-primary rounded-full uppercase">
                  Estimate Slip
                </span>
              </div>

              {selectedPlanDetails ? (
                <div className="space-y-6">
                  {/* Billed To / Student Details Section */}
                  <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-3">
                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-500" /> Billed To Student
                    </h5>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-450">Name:</span>
                        <span className="font-semibold text-white">
                          {isNewStudent ? (newStudentData.name || 'New Student') : (selectedStudentDetails?.name || '—')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-450">Assigned Seat:</span>
                        <span className="font-semibold text-white flex items-center gap-1">
                          <Armchair className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          {isNewStudent ? (
                            availableSeats.find(s => s.id === newStudentData.assignedSeatId)?.seat_number ? (
                              `Seat ${availableSeats.find(s => s.id === newStudentData.assignedSeatId)?.seat_number}`
                            ) : 'No seat assigned'
                          ) : (
                            selectedStudentDetails?.seat_number ? (
                              `${selectedStudentDetails.seat_number} (${selectedStudentDetails.seat_type_name || 'Standard'})`
                            ) : (
                              'No seat assigned'
                            )
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Line Items Breakdown */}
                  <div className="space-y-3.5">
                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Line Items</h5>
                    
                    {/* Item 1: Plan */}
                    <div className="flex justify-between items-start text-xs">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-white block">{selectedPlanDetails.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium block">Subscription plan • {selectedPlanDetails.duration_months} Month(s)</span>
                      </div>
                      <span className="font-mono text-white font-semibold">₹{Number(selectedPlanDetails.price).toLocaleString()}</span>
                    </div>

                    {/* Item 2: Add-On (if selected) */}
                    {selectedSeatTypeDetails && (
                      <div className="flex justify-between items-start text-xs pt-1.5 border-t border-white/5">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-white block">{selectedSeatTypeDetails.name}</span>
                          <span className="text-[10px] text-slate-400 font-medium block">Seat amenity add-on • ₹{Number(selectedSeatTypeDetails.base_price).toLocaleString()}/mo</span>
                        </div>
                        <span className="font-mono text-white font-semibold">
                          ₹{(Number(selectedSeatTypeDetails.base_price) * Number(selectedPlanDetails.duration_months)).toLocaleString()}
                        </span>
                      </div>
                    )}

                    {/* Discount Line (if any) */}
                    {Number(formData.discount) > 0 && (
                      <div className="flex justify-between items-start text-xs pt-1.5 border-t border-white/5 text-rose-450">
                        <div className="space-y-0.5">
                          <span className="font-semibold block">Discount applied</span>
                          <span className="text-[10px] text-slate-400 block font-medium">Coupon/Custom adjustment</span>
                        </div>
                        <span className="font-mono font-bold">-₹{Number(formData.discount).toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Ledger Breakdown Calculations */}
                  <div className="pt-4 border-t border-white/5 space-y-3.5">
                    {/* Invoice Bill Total */}
                    <div className="flex justify-between items-center py-2.5 px-3 bg-gradient-to-r from-primary/10 to-accent-pink/5 border border-primary/20 rounded-xl">
                      <span className="text-xs font-bold text-slate-200">Total Invoice Bill:</span>
                      <span className="font-mono text-base font-extrabold text-white bg-gradient-to-r from-primary to-accent-pink bg-clip-text text-transparent">
                        ₹{calculateTotalBill().toLocaleString()}
                      </span>
                    </div>

                    {/* Amount Paid Now */}
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-450">Amount Paid Now:</span>
                      <span className="font-mono font-bold text-emerald-400">
                        ₹{(Number(formData.amountPaid) || 0).toLocaleString()}
                      </span>
                    </div>

                    {/* Remaining Balance / Status */}
                    <div className="flex justify-between items-center py-3 px-3 bg-slate-950 border border-white/5 rounded-xl">
                      <span className="text-xs font-bold text-slate-400">Remaining Balance:</span>
                      {calculateDues() === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full uppercase">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Fully Paid
                        </span>
                      ) : (
                        <div className="text-right">
                          <span className="font-mono text-sm font-extrabold text-rose-400 block">
                            ₹{calculateDues().toLocaleString()}
                          </span>
                          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide block">Balance Due</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center space-y-2">
                  <Info className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-400 max-w-[200px] mx-auto leading-relaxed">
                    Select a student and plan to calculate dynamic invoice breakdown.
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 text-[10px] text-slate-400 leading-relaxed space-y-1 mt-6">
              <strong className="text-slate-300 block">Email Automation Notice:</strong> 
              <span>Submitting collections automatically records payments, allocates seats, and dispatches a PDF invoice copy to the student's email.</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="space-y-4">
          {/* Logs Search & Filter Row */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-64">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search transactions..."
                value={searchLogs}
                onChange={(e) => setSearchLogs(e.target.value)}
                className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
              />
            </div>

            <div className="w-40">
              <SearchableSelect
                value={modeFilter}
                onChange={(val) => setModeFilter(val)}
                options={[
                  { value: '', label: 'All Methods' },
                  { value: 'cash', label: 'Cash' },
                  { value: 'upi', label: 'UPI' },
                  { value: 'card', label: 'Card' },
                  { value: 'bank_transfer', label: 'Bank Transfer' },
                  { value: 'cheque', label: 'Cheque' }
                ]}
                placeholder="Payment Mode"
              />
            </div>

            <div className="w-36">
              <SearchableSelect
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'due', label: 'Due' },
                  { value: 'unpaid', label: 'Unpaid' }
                ]}
                placeholder="Payment Status"
              />
            </div>

            <div className="w-36">
              <SearchableSelect
                value={sourceFilter}
                onChange={(val) => setSourceFilter(val)}
                options={[
                  { value: '', label: 'All Sources' },
                  { value: 'self', label: 'Self (Online)' },
                  { value: 'employee', label: 'Employee Staff' },
                  { value: 'branch admin', label: 'Branch Admin' }
                ]}
                placeholder="Payment Source"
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

          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase font-bold tracking-widest text-slate-400">
                  <th className="px-4 pb-4 first:pl-0">Transaction ID</th>
                  <th className="px-4 pb-4">Student</th>
                  <th className="px-4 pb-4">Plan Name</th>
                  <th className="px-4 pb-4">Amount Paid</th>
                  <th className="px-4 pb-4">Method</th>
                  <th className="px-4 pb-4">Source</th>
                  <th className="px-4 pb-4">Status</th>
                  <th className="px-4 pb-4 text-right last:pr-0">Collected At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/2 transition-colors group">
                    <td className="px-4 py-4 first:pl-0 font-mono text-xs text-primary font-bold">
                      <button
                        onClick={() => openInvoiceDetailsModal(inv)}
                        className="hover:underline text-left cursor-pointer focus:outline-none"
                      >
                        {inv.transaction_id}
                      </button>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        onClick={() => openInvoiceDetailsModal(inv)}
                        className="font-bold text-white hover:text-primary transition-colors text-left cursor-pointer focus:outline-none"
                      >
                        {inv.student_name}
                      </button>
                      <p className="text-[10px] text-slate-500 font-mono">{inv.student_id_card}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-300">{inv.plan_name}</td>
                    <td className="px-4 py-4 font-bold text-emerald-400">₹{Number(inv.amount).toLocaleString()}</td>
                    <td className="px-4 py-4 text-slate-400 uppercase text-xs">{inv.payment_mode}</td>
                    <td className="px-4 py-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        inv.payment_source === 'self' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25' :
                        inv.payment_source === 'employee' ? 'bg-amber-500/10 text-amber-400 border-amber-500/25' :
                        'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                      }`}>
                        {inv.payment_source || 'self'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 uppercase">
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500 last:pr-0">
                      <div className="flex items-center justify-between gap-2">
                        <span>{new Date(inv.payment_date).toLocaleString()}</span>
                        <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => openInvoiceDetailsModal(inv)}
                            className="p-1 rounded bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                            title="View Receipt Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handlePrintReceipt(inv)}
                            className="p-1 rounded bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                            title="Print Receipt Invoice"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredInvoices.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No transactions found matching this criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 max-w-3xl">
              <div className="relative w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search plans..."
                  value={searchPlans}
                  onChange={(e) => setSearchPlans(e.target.value)}
                  className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              <button
                onClick={openAddPlan}
                className="px-4 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Plus className="w-4.5 h-4.5" />
                <span>Add Plan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredPlans.map((p) => (
              <div key={p.id} className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex flex-col justify-between gap-6 relative group hover:border-white/10 transition-all">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-start">
                    <span className="px-2 py-0.5 rounded-md bg-primary/20 text-primary border border-primary/20 text-[9px] font-bold uppercase tracking-widest">
                      Active tier
                    </span>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditPlan(p)}
                        className="p-1 rounded bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
                        title="Edit Plan"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletePlan(p.id, p.name)}
                        className="p-1 rounded bg-red-950/20 border border-red-500/10 text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
                        title="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-lg font-bold text-white pt-2">{p.name}</h4>
                  <p className="text-xs text-slate-400">Validity: {p.duration_months} Month(s) duration</p>
                </div>

                <div className="space-y-3">
                  <p className="text-3xl font-black text-white">
                    ₹{Number(p.price).toLocaleString()}
                  </p>
                  <div className="pt-4 border-t border-white/5 text-[10px] text-slate-500 leading-relaxed">
                    Includes base permissions, locker accesses, and shift allocations configurations.
                  </div>
                </div>
              </div>
            ))}
            {filteredPlans.length === 0 && (
              <div className="md:col-span-3 py-12 text-center text-slate-500 bg-slate-900/10 border border-white/5 rounded-3xl">
                No custom pricing plans found matching this criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'seat-types' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 max-w-3xl">
              <div className="relative w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search seat types..."
                  value={searchSeatTypes}
                  onChange={(e) => setSearchSeatTypes(e.target.value)}
                  className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                />
              </div>

              <div className="w-40">
                <SearchableSelect
                  value={lockerFilter}
                  onChange={(val) => setLockerFilter(val)}
                  options={[
                    { value: '', label: 'All Lockers' },
                    { value: 'yes', label: 'With Locker Only' },
                    { value: 'no', label: 'Without Locker Only' }
                  ]}
                  placeholder="Filter Locker"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              <button
                onClick={openAddSeatType}
                className="px-4 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.2)] flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Plus className="w-4.5 h-4.5" />
                <span>Add Seat Type</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredSeatTypes.map((st) => (
              <div key={st.id} className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl flex flex-col justify-between gap-6 hover:border-white/10 transition-all">
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <div className="flex flex-wrap gap-1.5">
                      {st.is_premium && (
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[9px] font-bold uppercase tracking-wider">
                          Premium
                        </span>
                      )}
                      {st.has_locker && (
                        <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[9px] font-bold uppercase tracking-wider">
                          With Locker
                        </span>
                      )}
                      {!st.is_premium && !st.has_locker && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400 border border-slate-500/20 text-[9px] font-bold uppercase tracking-wider">
                          Standard Room
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditSeatType(st)}
                        className="p-1 rounded bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
                        title="Edit Seat Type"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSeatType(st.id, st.name)}
                        className="p-1 rounded bg-red-950/20 border border-red-500/10 text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
                        title="Delete Seat Type"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-lg font-bold text-white pt-2">{st.name}</h4>
                  <p className="text-xs text-slate-400">
                    Configuration options: {st.has_locker ? 'Personal Locker Key' : 'No Locker Assigned'} • {st.is_premium ? 'Elite Zone Row' : 'General Zone Row'}
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-3xl font-black text-white">
                    ₹{Number(st.base_price).toLocaleString()}
                    <span className="text-xs font-normal text-slate-500"> / month</span>
                  </p>
                  <div className="pt-4 border-t border-white/5 text-[10px] text-slate-500 leading-relaxed">
                    Applies base premium multiplier logic to calculated spaces and seat mapping charts.
                  </div>
                </div>
              </div>
            ))}
            {filteredSeatTypes.length === 0 && (
              <div className="md:col-span-3 py-12 text-center text-slate-500 bg-slate-900/10 border border-white/5 rounded-3xl">
                No custom seat categorizations found matching this criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Subscription Plan */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowPlanModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" /> {editPlanId ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Configure subscription template terms and standard fee structure</p>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Plan Name / Title</label>
                <input
                  type="text"
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary"
                  placeholder="e.g. Monthly Standard AC Room"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Validity (Months)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={planForm.durationMonths}
                    onChange={(e) => setPlanForm(prev => ({ ...prev, durationMonths: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Price Rate (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={planForm.price}
                    onChange={(e) => setPlanForm(prev => ({ ...prev, price: Number(e.target.value) }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Save Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Seat Type Category */}
      {showSeatTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowSeatTypeModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building className="w-5 h-5 text-primary" /> {editSeatTypeId ? 'Edit Seat Type Rate' : 'Create Seat Type Rate'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Specify zone amenities and base pricing levels</p>
            </div>

            <form onSubmit={handleSaveSeatType} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Seat Type Name</label>
                <input
                  type="text"
                  required
                  value={seatTypeForm.name}
                  onChange={(e) => setSeatTypeForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary"
                  placeholder="e.g. AC Premium with Personal Locker"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Base Rate Price (₹ / month)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={seatTypeForm.basePrice}
                  onChange={(e) => setSeatTypeForm(prev => ({ ...prev, basePrice: Number(e.target.value) }))}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex gap-6 py-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seatTypeForm.hasLocker}
                    onChange={(e) => setSeatTypeForm(prev => ({ ...prev, hasLocker: e.target.checked }))}
                    className="accent-primary"
                  />
                  <span>Includes Personal Locker Key</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seatTypeForm.isPremium}
                    onChange={(e) => setSeatTypeForm(prev => ({ ...prev, isPremium: e.target.checked }))}
                    className="accent-primary"
                  />
                  <span>Elite Premium Zone Level</span>
                </label>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowSeatTypeModal(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-white/5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Save Seat Type
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Invoice details lookup */}
      {showInvoiceDetailsModal && selectedInvoiceDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowInvoiceDetailsModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Receipt className="w-5 h-5 text-primary" /> Invoice Ledger details
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase">
                {selectedInvoiceDetails.payment_status}
              </span>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Transaction ID:</span>
                  <span className="font-bold text-primary font-mono">{selectedInvoiceDetails.transaction_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Transaction Date:</span>
                  <span className="text-white font-medium">
                    {new Date(selectedInvoiceDetails.payment_date).toLocaleString('en-IN', {
                      dateStyle: 'long',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment Source:</span>
                  <span className="text-white font-bold capitalize">{selectedInvoiceDetails.payment_source || 'self'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Collected By:</span>
                  <span className="text-white font-semibold font-mono">
                    {selectedInvoiceDetails.payment_source === 'self' 
                      ? 'Student (Self Checkout)' 
                      : `${selectedInvoiceDetails.payment_source === 'employee' ? 'Employee Staff' : 'Branch Admin'} (ID: ${selectedInvoiceDetails.collected_by || 'N/A'})`
                    }
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-white/5 space-y-2.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Student identity</span>
                <div className="flex justify-between">
                  <span className="text-slate-400">Name:</span>
                  <strong className="text-white">{selectedInvoiceDetails.student_name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Student Card ID:</span>
                  <span className="text-primary font-mono">{selectedInvoiceDetails.student_id_card}</span>
                </div>
                {selectedInvoiceDetails.seat_number && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Assigned Desk:</span>
                    <span className="text-amber-400 font-bold font-mono">Seat {selectedInvoiceDetails.seat_number}</span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-white/5 space-y-2.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Billing Ledger</span>
                <div className="flex justify-between">
                  <span className="text-slate-400">Subscription Package:</span>
                  <span className="text-white font-medium">{selectedInvoiceDetails.plan_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Base Plan Price:</span>
                  <span className="text-white">₹{Number(selectedInvoiceDetails.plan_price).toLocaleString()}</span>
                </div>
                {selectedInvoiceDetails.seat_type_name && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Seat Amenities Add-on:</span>
                      <span className="text-white">{selectedInvoiceDetails.seat_type_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Add-on Price Rate:</span>
                      <span className="text-white">₹{Number(selectedInvoiceDetails.seat_type_price).toLocaleString()}/month</span>
                    </div>
                  </>
                )}
                {Number(selectedInvoiceDetails.discount_amount) > 0 && (
                  <div className="flex justify-between text-red-400">
                    <span>Special Discount:</span>
                    <span>-₹{Number(selectedInvoiceDetails.discount_amount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-white/5 font-bold text-sm">
                  <span className="text-slate-300">Amount Collected:</span>
                  <span className="text-emerald-400">₹{Number(selectedInvoiceDetails.amount).toLocaleString()}</span>
                </div>
                {Number(selectedInvoiceDetails.due_amount) > 0 && (
                  <div className="flex justify-between text-red-400 font-semibold">
                    <span>Due Balance:</span>
                    <span>₹{Number(selectedInvoiceDetails.due_amount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-400">
                  <span>Payment Channel:</span>
                  <span className="uppercase text-white font-mono">{selectedInvoiceDetails.payment_mode}</span>
                </div>
              </div>

              {selectedInvoiceDetails.remarks && (
                <div className="p-3.5 rounded-xl bg-white/2 border border-white/5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Remarks / Internal Notes</span>
                  <p className="text-slate-300 italic">{selectedInvoiceDetails.remarks}</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowInvoiceDetailsModal(false)}
                className="w-1/2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-semibold cursor-pointer"
              >
                Close Details
              </button>
              <button
                type="button"
                onClick={() => handlePrintReceipt(selectedInvoiceDetails)}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-primary to-accent-pink hover:opacity-90 text-xs text-white font-bold flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_12px_rgba(168,85,247,0.2)]"
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
