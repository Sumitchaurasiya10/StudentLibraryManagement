'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import MultiSearchableSelect from '../../../components/MultiSearchableSelect';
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
  Info,
  X,
  Tag,
  Wallet,
  QrCode,
  Building2,
  Calendar,
  UserPlus,
  Users,
  MessageSquare,
  BookOpen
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
  const [showReceiptPreviewModal, setShowReceiptPreviewModal] = useState(false);

  // Form states
  const [formData, setFormData] = useState<{
    studentId: string;
    planId: string;
    seatTypeIds: string[];
    discount: number | string;
    amountPaid: number | string;
    paymentMode: string;
    remarks: string;
  }>({
    studentId: '',
    planId: '',
    seatTypeIds: [],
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
          setFormData(prev => ({ ...prev, seatTypeIds: [seat.seat_type_id] }));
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
      setFormData(prev => ({ ...prev, seatTypeIds: [seat.seat_type_id] }));
    }
  };

  // When student selection changes, pre-populate their pre-assigned seat type as the default selection
  useEffect(() => {
    if (selectedStudentDetails) {
      const studentSeatType = seatTypes.find(st => st.name === selectedStudentDetails.seat_type_name);
      if (studentSeatType) {
        setFormData(prev => ({ ...prev, seatTypeIds: [studentSeatType.id] }));
      } else {
        setFormData(prev => ({ ...prev, seatTypeIds: [] }));
      }
    } else {
      setFormData(prev => ({ ...prev, seatTypeIds: [] }));
    }
  }, [selectedStudentDetails, seatTypes]);

  const selectedSeatTypesList = useMemo(() => {
    return seatTypes.filter((st: any) => formData.seatTypeIds.includes(st.id));
  }, [seatTypes, formData.seatTypeIds]);

  const calculateSubtotal = (): number => {
    const planPrice = selectedPlanDetails ? Number(selectedPlanDetails.price) : 0;
    const duration = selectedPlanDetails ? Number(selectedPlanDetails.duration_months) : 1;
    const seatPriceSum = selectedSeatTypesList.reduce((sum: number, st: any) => sum + (Number(st.base_price) || 0), 0);
    return planPrice + (seatPriceSum * duration);
  };

  const calculateTotalBill = (): number => {
    const subtotal = calculateSubtotal();
    const discount = Number(formData.discount) || 0;
    const total = subtotal - discount;
    return total > 0 ? total : 0;
  };

  const calculateDues = (): number => {
    const total = calculateTotalBill();
    const paid = Number(formData.amountPaid) || 0;
    const due = total - paid;
    return due > 0 ? due : 0;
  };

  const handleBranchChange = async (branchId: string) => {
    setNewStudentData(prev => ({ ...prev, branchId, floorId: '', roomId: '', assignedSeatId: '' }));
    try {
      const floorsRes = await apiClient.get(`/admin/floors?branchId=${branchId}`);
      setFloors(floorsRes.data.floors);
      if (floorsRes.data.floors.length > 0) {
        setNewStudentData(prev => ({ ...prev, floorId: floorsRes.data.floors[0].id }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const total = calculateTotalBill();
    setFormData(prev => ({ ...prev, amountPaid: total }));
  }, [selectedPlanDetails, selectedSeatTypesList, formData.discount]);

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
              <h2>${invoice.branch_name ? String(invoice.branch_name).toUpperCase() : 'STUDYNEST STUDY CENTRE'}</h2>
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
              <p>Powered by StudyNest Operations Platform</p>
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
        seatTypeId: formData.seatTypeIds.length > 0 ? formData.seatTypeIds[0] : null,
        seatTypeIds: formData.seatTypeIds,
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

  return (
    <div className="space-y-8">
      {/* 1. Header Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setActiveTab('collect')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
            activeTab === 'collect'
              ? 'bg-[#D8F0EC] text-[#123D43] border border-[#DCE8E5] dark:bg-[#285A5B] dark:text-[#EDF7F5] dark:border-[#315057]'
              : 'bg-white dark:bg-[#193138] text-[#526A6D] dark:text-[#B4CAC7] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Collect Fee Desk</span>
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
            activeTab === 'logs'
              ? 'bg-[#D8F0EC] text-[#123D43] border border-[#DCE8E5] dark:bg-[#285A5B] dark:text-[#EDF7F5] dark:border-[#315057]'
              : 'bg-white dark:bg-[#193138] text-[#526A6D] dark:text-[#B4CAC7] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Transaction Logs</span>
        </button>
        <button
          onClick={() => setActiveTab('plans')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
            activeTab === 'plans'
              ? 'bg-[#D8F0EC] text-[#123D43] border border-[#DCE8E5] dark:bg-[#285A5B] dark:text-[#EDF7F5] dark:border-[#315057]'
              : 'bg-white dark:bg-[#193138] text-[#526A6D] dark:text-[#B4CAC7] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Pricing Plans Catalog</span>
        </button>
        <button
          onClick={() => setActiveTab('seat-types')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
            activeTab === 'seat-types'
              ? 'bg-[#D8F0EC] text-[#123D43] border border-[#DCE8E5] dark:bg-[#285A5B] dark:text-[#EDF7F5] dark:border-[#315057]'
              : 'bg-white dark:bg-[#193138] text-[#526A6D] dark:text-[#B4CAC7] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41]'
          }`}
        >
          <Armchair className="w-4 h-4" />
          <span>Seat Types Catalog</span>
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Collection Form card (Left Column: span 7) */}
          <div className="lg:col-span-7 p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-white/5 shadow-xl backdrop-blur-md">
            {/* Header */}
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-primary dark:text-purple-300 shrink-0 shadow-sm border border-purple-200/40 dark:border-purple-800">
                <Receipt className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  Log Desk Collection
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                  Record a new payment for a student.
                </p>
              </div>
            </div>

            <form onSubmit={handleCollectFee} className="space-y-5">
              {/* Segmented Mode Switcher */}
              <div className="grid grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setIsNewStudent(false)}
                  className={`p-3.5 rounded-2xl flex items-center justify-center sm:justify-start gap-3 transition-all cursor-pointer border-2 ${
                    !isNewStudent
                      ? 'bg-[#EDF4F2] dark:bg-[#203A41] border-[#187F83] dark:border-[#53D6D0] text-[#172C30] dark:text-[#EDF7F5] shadow-sm'
                      : 'bg-white dark:bg-[#14282E] border-[#DCE8E5] dark:border-[#315057] text-[#526A6D] dark:text-[#B4CAC7] hover:bg-[#EDF4F2]/50'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    !isNewStudent ? 'bg-[#187F83] text-white shadow-sm' : 'bg-[#EDF4F2] dark:bg-[#203A41] text-[#718589] dark:text-[#91AAA7]'
                  }`}>
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-xs sm:text-sm text-[#172C30] dark:text-[#EDF7F5]">Existing Student</div>
                    <div className="text-[11px] text-[#718589] dark:text-[#91AAA7]">(Select from list)</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsNewStudent(true)}
                  className={`p-3.5 rounded-2xl flex items-center justify-center sm:justify-start gap-3 transition-all cursor-pointer border-2 ${
                    isNewStudent
                      ? 'bg-[#EDF4F2] dark:bg-[#203A41] border-[#187F83] dark:border-[#53D6D0] text-[#172C30] dark:text-[#EDF7F5] shadow-sm'
                      : 'bg-white dark:bg-[#14282E] border-[#DCE8E5] dark:border-[#315057] text-[#526A6D] dark:text-[#B4CAC7] hover:bg-[#EDF4F2]/50'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isNewStudent ? 'bg-[#187F83] text-white shadow-sm' : 'bg-[#EDF4F2] dark:bg-[#203A41] text-[#718589] dark:text-[#91AAA7]'
                  }`}>
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">New Student</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">(Register & Pay)</div>
                  </div>
                </button>
              </div>

              {/* Mode A: Existing Student Row */}
              {!isNewStudent ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    Select Student <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    value={formData.studentId}
                    onChange={(val) => setFormData(prev => ({ ...prev, studentId: val }))}
                    disabled={students.length === 0}
                    options={students.map(s => ({
                      value: s.id,
                      label: `${s.name} (${s.student_id_card})${Number(s.current_due_amount) > 0 ? ` — ⚠️ Due: ₹${Number(s.current_due_amount).toLocaleString()}` : ''}`
                    }))}
                    placeholder={students.length > 0 ? "Search student by name or ID..." : "No Registered Students"}
                  />
                </div>
              ) : (
                /* Mode B: Inline Student Registration Form */
                <div className="p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-950/60 border border-purple-200/60 dark:border-purple-900/40 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/5">
                    <span className="text-xs font-bold text-primary dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-4 h-4" /> New Student Profile Info
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">All marked fields required</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={newStudentData.name}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="e.g. Rohan Verma"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={newStudentData.mobile}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, mobile: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={newStudentData.email}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="rohan@gmail.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Emergency Contact <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={newStudentData.emergencyContact}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, emergencyContact: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="Parent / Guardian Mobile"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Aadhaar (ID) Number
                      </label>
                      <input
                        type="text"
                        value={newStudentData.aadhaarNumber}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, aadhaarNumber: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        placeholder="12-digit Aadhaar Number"
                      />
                    </div>
                    {isSuperAdmin && branches.length > 1 ? (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                          Select Branch <span className="text-rose-500">*</span>
                        </label>
                        <SearchableSelect
                          value={newStudentData.branchId}
                          onChange={(val) => handleBranchChange(val)}
                          options={branches.map(b => ({ value: b.id, label: b.name }))}
                          placeholder="Select Branch"
                        />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                          Assign Shift
                        </label>
                        <SearchableSelect
                          value={newStudentData.assignedShiftId}
                          onChange={(val) => setNewStudentData(prev => ({ ...prev, assignedShiftId: val }))}
                          options={shifts.map(s => ({ value: s.id, label: s.name }))}
                          placeholder="Select Shift"
                        />
                      </div>
                    )}
                  </div>

                  {isSuperAdmin && branches.length > 1 && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Assign Shift
                      </label>
                      <SearchableSelect
                        value={newStudentData.assignedShiftId}
                        onChange={(val) => setNewStudentData(prev => ({ ...prev, assignedShiftId: val }))}
                        options={shifts.map(s => ({ value: s.id, label: s.name }))}
                        placeholder="Select Shift"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Permanent Address
                      </label>
                      <textarea
                        value={newStudentData.address}
                        onChange={(e) => setNewStudentData(prev => ({ ...prev, address: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary h-11 resize-none"
                        placeholder="Student full residential address"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                        Login Password (Optional)
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newStudentData.password}
                          onChange={(e) => setNewStudentData(prev => ({ ...prev, password: e.target.value }))}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl pl-3 pr-9 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary h-11"
                          placeholder="Defaults to password123"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Seat allocation wizard */}
                  <div className="p-3.5 bg-purple-50/50 dark:bg-slate-900/50 rounded-xl border border-purple-100 dark:border-white/5 space-y-2.5">
                    <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5" /> Workspace Seat Allocation Wizard
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Floor</label>
                        <SearchableSelect
                          value={newStudentData.floorId}
                          onChange={(val) => setNewStudentData(prev => ({ ...prev, floorId: val }))}
                          options={floors.map(f => ({ value: f.id, label: f.name }))}
                          placeholder="Floor"
                          direction="up"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Room</label>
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
                        <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Seat (Vacant only)</label>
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
              )}

              {/* Pricing Plan & Amenities Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Select Subscription Plan
                  </label>
                  <SearchableSelect
                    value={formData.planId}
                    onChange={(val) => setFormData(prev => ({ ...prev, planId: val }))}
                    disabled={plans.length === 0}
                    options={plans.map(p => ({ value: p.id, label: `${p.name} (₹${Number(p.price).toFixed(2)})` }))}
                    placeholder={plans.length > 0 ? "Select Subscription Plan" : "No Plans Configured"}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Select Seat Type Amenities (Add-on)
                  </label>
                  <MultiSearchableSelect
                    value={formData.seatTypeIds}
                    onChange={(vals: string[]) => setFormData(prev => ({ ...prev, seatTypeIds: vals }))}
                    options={seatTypes.map(st => ({
                      value: st.id,
                      label: st.name,
                      sublabel: `₹${Number(st.base_price).toFixed(2)}/mo`
                    }))}
                    placeholder="Select Seat Type Amenities"
                  />
                </div>
              </div>

              {/* Discount Amount & Amount Paid Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Discount Amount (₹)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Tag className="w-4 h-4" />
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={formData.discount}
                      onChange={(e) => setFormData(prev => ({ ...prev, discount: e.target.value === '' ? '' : Number(e.target.value) }))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    Amount Paid (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <IndianRupee className="w-4 h-4" />
                    </div>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formData.amountPaid}
                      onChange={(e) => setFormData(prev => ({ ...prev, amountPaid: e.target.value === '' ? '' : Number(e.target.value) }))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-bold font-mono"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Mode (Horizontal Segmented Selector) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Payment Mode
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'cash', label: 'Cash', icon: Wallet },
                    { id: 'upi', label: 'UPI', icon: QrCode },
                    { id: 'card', label: 'Card', icon: CreditCard },
                    { id: 'bank_transfer', label: 'Bank Transfer', icon: Building2 },
                  ].map((mode) => {
                    const IconComp = mode.icon;
                    const isSelected = formData.paymentMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, paymentMode: mode.id }))}
                        className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-purple-100 dark:bg-purple-950/60 border-primary dark:border-purple-500 text-primary dark:text-purple-300 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <IconComp className="w-4 h-4 shrink-0" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Remarks / Billing Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Remarks / Billing Notes <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute top-3 left-3 pointer-events-none text-slate-400">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <textarea
                    value={formData.remarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                    rows={2}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
                    placeholder="e.g. Paid cash to Raj, balance pending..."
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={!isNewStudent && !formData.studentId}
                className="w-full py-3.5 bg-gradient-to-r from-[#123D43] to-[#187F83] text-white text-xs sm:text-sm font-bold rounded-2xl hover:opacity-95 shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
              >
                <CreditCard className="w-4 h-4" />
                <span>Record Payment & Generate Receipt</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Right Column: Live Sticky Invoice Preview (span 5) */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-white/5 rounded-3xl p-6 sm:p-7 shadow-xl backdrop-blur-md sticky top-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center text-primary dark:text-purple-300">
                  <FileText className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  Invoice Preview
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptPreviewModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-primary dark:text-purple-300 text-xs font-semibold border border-purple-200/60 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/60 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Receipt</span>
              </button>
            </div>

            {/* Slip Container */}
            <div className="space-y-4">
              {/* Brand Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6] shadow-sm border border-[#DCEBE6] dark:border-[#315057]">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">StudyNest</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Fee Invoice</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Active
                </span>
              </div>

              {/* Metadata Definition List */}
              <div className="space-y-2 text-xs py-3 border-y border-slate-100 dark:border-white/5 font-medium">
                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" /> Student Name
                  </span>
                  <span className="col-span-8 text-slate-900 dark:text-white font-bold truncate">
                    : {isNewStudent ? (newStudentData.name || 'New Student') : (selectedStudentDetails?.name || '—')}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" /> Student ID
                  </span>
                  <span className="col-span-8 text-slate-900 dark:text-white font-bold font-mono">
                    : {isNewStudent ? 'STU-AutoGenerated' : (selectedStudentDetails?.student_id_card || '—')}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-slate-400" /> Branch
                  </span>
                  <span className="col-span-8 text-slate-900 dark:text-white font-bold truncate">
                    : {(user as any)?.branchName || (branches.find(b => b.id === (isNewStudent ? newStudentData.branchId : selectedStudentDetails?.branch_id))?.name) || 'Downtown Library'}
                  </span>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" /> Date
                  </span>
                  <span className="col-span-8 text-slate-900 dark:text-white font-bold">
                    : {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs font-bold text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-white/5">
                  <span>Description</span>
                  <span>Amount (₹)</span>
                </div>

                <div className="space-y-2 text-xs">
                  {/* Plan Line */}
                  <div className="flex justify-between items-center">
                    <span className="text-slate-800 dark:text-slate-200 font-medium">
                      {selectedPlanDetails ? `${selectedPlanDetails.name} Subscription` : 'Subscription Plan'}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white font-mono">
                      {selectedPlanDetails ? Number(selectedPlanDetails.price).toLocaleString() : '0'}
                    </span>
                  </div>

                  {/* Amenities Add-ons */}
                  {selectedSeatTypesList.map((st: any) => (
                    <div key={st.id} className="flex justify-between items-center">
                      <span className="text-slate-800 dark:text-slate-200 font-medium">{st.name}</span>
                      <span className="font-semibold text-slate-900 dark:text-white font-mono">
                        {(Number(st.base_price) * Number(selectedPlanDetails?.duration_months || 1)).toLocaleString()}
                      </span>
                    </div>
                  ))}

                  {/* Subtotal */}
                  <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-white/5">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">Subtotal</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                      ₹{calculateSubtotal().toLocaleString()}
                    </span>
                  </div>

                  {/* Discount */}
                  {Number(formData.discount) > 0 && (
                    <div className="flex justify-between items-center text-rose-500 font-medium">
                      <span>Discount</span>
                      <span className="font-bold font-mono">- ₹{Number(formData.discount).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* Total Payable Strip */}
                <div className="flex justify-between items-center px-4 py-3 rounded-2xl bg-[#EFEAFF] dark:bg-purple-950/60 border border-[#D8C7FF] dark:border-purple-800 text-primary dark:text-purple-300">
                  <span className="font-bold text-sm">Total Payable</span>
                  <span className="font-extrabold text-lg font-mono">₹{calculateTotalBill().toLocaleString()}</span>
                </div>

                {/* Bottom Split Container: Amount Paid | Payment Status */}
                <div className="grid grid-cols-2 gap-4 pt-2 items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block uppercase tracking-wider">Amount Paid</span>
                      <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 font-mono">
                        ₹{(Number(formData.amountPaid) || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="text-right border-l border-slate-200/80 dark:border-white/5 pl-4">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block uppercase tracking-wider mb-1">Payment Status</span>
                    {(() => {
                      const total = calculateTotalBill();
                      const paid = Number(formData.amountPaid) || 0;
                      if (paid >= total && total > 0) {
                        return (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            Fully Paid
                          </span>
                        );
                      } else if (paid > 0) {
                        return (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Partially Paid
                          </span>
                        );
                      } else {
                        return (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            Pending
                          </span>
                        );
                      }
                    })()}
                  </div>
                </div>
              </div>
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
            <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
              <thead>
                <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Transaction ID</th>
                  <th className="py-4 px-4 whitespace-nowrap">Student</th>
                  <th className="py-4 px-4 whitespace-nowrap">Plan Name</th>
                  <th className="py-4 px-4 whitespace-nowrap">Amount Paid</th>
                  <th className="py-4 px-4 whitespace-nowrap">Method</th>
                  <th className="py-4 px-4 whitespace-nowrap">Source</th>
                  <th className="py-4 px-4 whitespace-nowrap">Status</th>
                  <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Collected At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/2 transition-colors group whitespace-nowrap">
                    <td className="py-4 px-4 pl-6 font-mono text-xs text-primary font-bold whitespace-nowrap">
                      <button
                        onClick={() => openInvoiceDetailsModal(inv)}
                        className="hover:underline text-left cursor-pointer focus:outline-none"
                      >
                        {inv.transaction_id}
                      </button>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <button
                        onClick={() => openInvoiceDetailsModal(inv)}
                        className="font-bold text-white hover:text-primary transition-colors text-left cursor-pointer focus:outline-none"
                      >
                        {inv.student_name}
                      </button>
                      <p className="text-[10px] text-slate-500 font-mono">{inv.student_id_card}</p>
                    </td>
                    <td className="py-4 px-4 text-slate-300 whitespace-nowrap">{inv.plan_name}</td>
                    <td className="py-4 px-4 font-bold text-emerald-400 whitespace-nowrap">₹{Number(inv.amount).toLocaleString()}</td>
                    <td className="py-4 px-4 text-slate-400 uppercase text-xs whitespace-nowrap">{inv.payment_mode}</td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border whitespace-nowrap ${
                        inv.payment_source === 'self' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25' :
                        inv.payment_source === 'employee' ? 'bg-amber-500/10 text-amber-400 border-amber-500/25' :
                        'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                      }`}>
                        {inv.payment_source || 'self'}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 uppercase whitespace-nowrap">
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="py-4 px-4 pr-6 text-xs text-slate-500 whitespace-nowrap">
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

      {/* MODAL: Live Receipt Preview */}
      {showReceiptPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowReceiptPreviewModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/5 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center text-primary dark:text-purple-300">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">Receipt Preview</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Live Fee Receipt Slip</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptPreviewModal(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-slate-950 border border-purple-100 dark:border-white/5 space-y-2.5 text-center">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center mx-auto mb-1">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-base text-slate-900 dark:text-white">StudyNest</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {(user as any)?.branchName || (branches.find(b => b.id === (isNewStudent ? newStudentData.branchId : selectedStudentDetails?.branch_id))?.name) || 'StudyNest Study Centre'}
                </p>
                <div className="inline-block px-3 py-1 rounded-full text-[10px] font-bold bg-primary/10 text-primary uppercase tracking-wider">
                  Official Fee Receipt (Draft)
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-white/5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Student Name:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {isNewStudent ? (newStudentData.name || 'New Student') : (selectedStudentDetails?.name || '—')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Student Card ID:</span>
                  <span className="font-mono text-primary font-bold">
                    {isNewStudent ? 'STU-AutoGenerated' : (selectedStudentDetails?.student_id_card || '—')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Date:</span>
                  <span className="text-slate-900 dark:text-white font-medium">
                    {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Plan:</span>
                  <span className="text-slate-900 dark:text-white font-semibold">{selectedPlanDetails?.name || '—'}</span>
                </div>
                {selectedSeatTypesList.length > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-slate-400">Amenities:</span>
                    <span className="text-slate-900 dark:text-white">{selectedSeatTypesList.map((s: any) => s.name).join(', ')}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-white/5">
                  <span className="text-slate-500 dark:text-slate-400">Subtotal:</span>
                  <span className="font-mono text-slate-900 dark:text-white font-semibold">₹{calculateSubtotal().toLocaleString()}</span>
                </div>
                {Number(formData.discount) > 0 && (
                  <div className="flex justify-between items-center text-rose-500">
                    <span>Discount:</span>
                    <span className="font-mono font-bold">- ₹{Number(formData.discount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-white/5 text-sm font-bold">
                  <span className="text-slate-900 dark:text-white">Total Payable:</span>
                  <span className="text-primary font-mono">₹{calculateTotalBill().toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>Amount Paid:</span>
                  <span className="font-mono">₹{(Number(formData.amountPaid) || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                  <span>Remaining Balance:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ₹{calculateDues().toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                  <span>Payment Mode:</span>
                  <span className="uppercase font-bold text-slate-900 dark:text-white">{formData.paymentMode}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-white/5 shrink-0">
              <button
                type="button"
                onClick={() => setShowReceiptPreviewModal(false)}
                className="w-1/2 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-white font-semibold cursor-pointer transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReceiptPreviewModal(false);
                  handlePrintReceipt({
                    transaction_id: 'PREVIEW-' + Date.now().toString().slice(-6),
                    payment_date: new Date().toISOString(),
                    student_name: isNewStudent ? (newStudentData.name || 'New Student') : (selectedStudentDetails?.name || 'Student'),
                    student_id_card: isNewStudent ? 'STU-AutoGenerated' : (selectedStudentDetails?.student_id_card || 'STU-0000'),
                    plan_name: selectedPlanDetails?.name || 'Subscription',
                    plan_price: selectedPlanDetails?.price || 0,
                    seat_type_name: selectedSeatTypesList.map((s: any) => s.name).join(', ') || null,
                    seat_type_price: selectedSeatTypesList.reduce((sum: number, s: any) => sum + Number(s.base_price || 0), 0) || null,
                    discount_amount: Number(formData.discount) || 0,
                    amount: Number(formData.amountPaid) || 0,
                    payment_mode: formData.paymentMode,
                    payment_status: (Number(formData.amountPaid) || 0) >= calculateTotalBill() ? 'paid' : ((Number(formData.amountPaid) || 0) > 0 ? 'partially_paid' : 'pending'),
                    remarks: formData.remarks || null,
                  });
                }}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-primary to-accent-pink hover:opacity-90 text-xs text-white font-bold flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_12px_rgba(168,85,247,0.2)] transition-opacity"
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
