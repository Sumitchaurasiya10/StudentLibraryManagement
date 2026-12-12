'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import {
  Users,
  Search,
  UserPlus,
  Download,
  AlertCircle,
  CheckCircle,
  Eye,
  EyeOff,
  Trash2,
  QrCode,
  Building,
  CalendarDays,
  Smartphone,
  CheckCircle2,
  Clock,
  ArrowUpDown,
  Edit,
  Mail,
  MapPin,
  FileText,
  X,
  Megaphone,
  UserCheck,
  Key,
  Copy,
  Check
} from 'lucide-react';

export default function StudentsPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  // State variables
  const [students, setStudents] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [availableSeats, setAvailableSeats] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [editFloors, setEditFloors] = useState<any[]>([]);
  
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 25,
    pages: 1
  });
  const isSuperAdmin = !user?.branchId;

  // Debounce search input by 300ms to avoid firing requests on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page when filters or search change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, shiftFilter, branchFilter]);
  
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  
  // Success / Error alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Student Form data
  const [formData, setFormData] = useState({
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

  // Edit Student Form data
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [editRooms, setEditRooms] = useState<any[]>([]);
  const [editAvailableSeats, setEditAvailableSeats] = useState<any[]>([]);
  const [editFormData, setEditFormData] = useState({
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
    status: 'active',
    currentSeatId: '',
    currentSeatNumber: '',
    password: '',
  });

  // Details Modal State
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedStudentDetails, setSelectedStudentDetails] = useState<any | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);

  // Dedicated Change Password Modal State
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordTargetStudent, setPasswordTargetStudent] = useState<any | null>(null);
  const [newStudentPassword, setNewStudentPassword] = useState('');
  const [confirmStudentPassword, setConfirmStudentPassword] = useState('');
  const [showNewStudentPassword, setShowNewStudentPassword] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);

  // Simulator barcode scanner input
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);

  // Leaves, Seat changes, Waiting List & Broadcast review state
  const [activeTab, setActiveTab] = useState<'registry' | 'leaves' | 'seat-changes' | 'waiting-list' | 'broadcasting'>('registry');
  const [leaves, setLeaves] = useState<any[]>([]);
  const [seatChanges, setSeatChanges] = useState<any[]>([]);
  const [waitingList, setWaitingList] = useState<any[]>([]);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Broadcasting form
  const [broadcastForm, setBroadcastForm] = useState({
    studentId: '',
    branchId: '',
    title: '',
    body: '',
    channel: 'push' as 'push' | 'email' | 'sms'
  });

  // Allocation picker modal state
  const [allocationModalOpen, setAllocationModalOpen] = useState(false);
  const [selectedWaitingId, setSelectedWaitingId] = useState<string | null>(null);
  const [allocationFloorId, setAllocationFloorId] = useState('');
  const [allocationShiftId, setAllocationShiftId] = useState('');
  const [allocationRoomId, setAllocationRoomId] = useState('');
  const [allocationSeatId, setAllocationSeatId] = useState('');
  const [allocationRooms, setAllocationRooms] = useState<any[]>([]);
  const [allocationAvailableSeats, setAllocationAvailableSeats] = useState<any[]>([]);

  const fetchLeaves = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/admin/leaves');
      setLeaves(res.data.leaves || []);
    } catch (err) {
      console.error('Failed to load leaves', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSeatChanges = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/admin/seat-changes');
      setSeatChanges(res.data.seatChanges || []);
    } catch (err) {
      console.error('Failed to load seat changes', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewLeave = async (leaveId: string, status: 'approved' | 'rejected') => {
    try {
      setSuccessMsg(null);
      setErrorMsg(null);
      const res = await apiClient.put(`/admin/leaves/${leaveId}`, {
        status,
        remarks: adminRemarks
      });
      if (res.data.success) {
        setSuccessMsg(`Leave request has been ${status} successfully.`);
        setAdminRemarks('');
        setReviewingId(null);
        fetchLeaves();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to review leave request.');
    }
  };

  const handleReviewSeatChange = async (requestId: string, status: 'approved' | 'rejected', assignedSeatId: string | null = null) => {
    try {
      setSuccessMsg(null);
      setErrorMsg(null);
      const res = await apiClient.put(`/admin/seat-changes/${requestId}`, {
        status,
        remarks: adminRemarks,
        assignedSeatId
      });
      if (res.data.success) {
        setSuccessMsg(`Seat change request has been ${status} successfully.`);
        setAdminRemarks('');
        setReviewingId(null);
        fetchSeatChanges();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to review seat change request.');
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'leaves') {
      fetchLeaves();
    } else if (activeTab === 'seat-changes') {
      fetchSeatChanges();
    } else if (activeTab === 'waiting-list') {
      fetchWaitingList();
    } else if (activeTab === 'broadcasting') {
      setBroadcastForm(prev => ({
        ...prev,
        branchId: user?.branchId || branches[0]?.id || '',
      }));
    }
    // Registry tab has its own dedicated debounced fetch effect below
  }, [activeTab]);

  const fetchWaitingList = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/admin/waiting-list');
      setWaitingList(res.data.waitingList || []);
    } catch (err) {
      console.error('Failed to load waiting list', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const payload = {
        studentId: broadcastForm.studentId || null,
        branchId: broadcastForm.branchId || null,
        title: broadcastForm.title,
        body: broadcastForm.body,
        channel: broadcastForm.channel
      };
      await apiClient.post('/admin/notifications', payload);
      setSuccessMsg('Broadcast announcement dispatched successfully!');
      setBroadcastForm({
        studentId: '',
        branchId: user?.branchId || branches[0]?.id || '',
        title: '',
        body: '',
        channel: 'push',
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispatch broadcast notice.');
    }
  };

  const handleAllocateWaiting = async (waitingId: string, seatId: string) => {
    try {
      setSuccessMsg(null);
      setErrorMsg(null);
      const res = await apiClient.post(`/admin/waiting-list/${waitingId}/allocate`, { seatId });
      if (res.data.success) {
        setSuccessMsg(res.data.message || 'Seat allocated successfully!');
        setAllocationModalOpen(false);
        fetchWaitingList();
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to allocate seat from waiting list.');
    }
  };

  const fetchAllocationRooms = async (floorId: string) => {
    try {
      const res = await apiClient.get(`/admin/rooms?floorId=${floorId}`);
      setAllocationRooms(res.data.rooms);
      if (res.data.rooms.length > 0) {
        setAllocationRoomId(res.data.rooms[0].id);
      } else {
        setAllocationRoomId('');
      }
    } catch (err) {
      console.error('Failed to load allocation rooms');
    }
  };

  const fetchAllocationAvailableSeats = async (roomId: string) => {
    try {
      const url = allocationShiftId ? `/seats/room/${roomId}?shiftId=${allocationShiftId}` : `/seats/room/${roomId}`;
      const res = await apiClient.get(url);
      const vacant = res.data.seats.filter((s: any) => s.status === 'available');
      setAllocationAvailableSeats(vacant);
      if (vacant.length > 0) {
        setAllocationSeatId(vacant[0].id);
      } else {
        setAllocationSeatId('');
      }
    } catch (err) {
      console.error('Failed to load allocation seats');
    }
  };

  useEffect(() => {
    if (allocationFloorId) {
      fetchAllocationRooms(allocationFloorId);
    } else {
      setAllocationRooms([]);
      setAllocationRoomId('');
    }
  }, [allocationFloorId]);

  useEffect(() => {
    if (allocationRoomId) {
      fetchAllocationAvailableSeats(allocationRoomId);
    } else {
      setAllocationAvailableSeats([]);
      setAllocationSeatId('');
    }
  }, [allocationRoomId, allocationShiftId]);

  useEffect(() => {
    if (activeTab === 'registry') {
      let isCurrent = true;

      const runFetch = async () => {
        try {
          setLoading(true);
          const queryParams = new URLSearchParams();
          if (debouncedSearch) queryParams.append('search', debouncedSearch);
          if (statusFilter) queryParams.append('status', statusFilter);
          if (shiftFilter) queryParams.append('shiftId', shiftFilter);
          if (branchFilter) queryParams.append('branchId', branchFilter);
          queryParams.append('page', page.toString());
          queryParams.append('limit', '25');

          const res = await apiClient.get(`/students?${queryParams.toString()}`);
          if (isCurrent && res.data?.students) {
            setStudents(res.data.students);
            if (res.data.pagination) {
              setPagination(res.data.pagination);
            }
          }
        } catch (err: any) {
          if (isCurrent) {
            console.error('Failed to load students registry');
          }
        } finally {
          if (isCurrent) {
            setLoading(false);
          }
        }
      };

      runFetch();

      return () => {
        isCurrent = false;
      };
    }
  }, [debouncedSearch, statusFilter, shiftFilter, branchFilter, page, activeTab]);

  useEffect(() => {
    if (formData.floorId) {
      fetchRooms(formData.floorId);
    }
  }, [formData.floorId]);

  useEffect(() => {
    if (formData.roomId) {
      fetchAvailableSeats(formData.roomId, formData.assignedShiftId);
    }
  }, [formData.roomId, formData.assignedShiftId]);

  useEffect(() => {
    if (editFormData.floorId) {
      fetchEditRooms(editFormData.floorId);
    } else {
      setEditRooms([]);
    }
  }, [editFormData.floorId]);

  useEffect(() => {
    if (editFormData.roomId) {
      fetchEditAvailableSeats(editFormData.roomId, editFormData.currentSeatId, editFormData.assignedShiftId);
    } else {
      setEditAvailableSeats([]);
    }
  }, [editFormData.roomId, editFormData.currentSeatId, editFormData.assignedShiftId]);

  const filteredStudents = students.filter(student => {
    if (branchFilter && student.branch_id !== branchFilter) {
      return false;
    }
    return true;
  });

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      // Fetch branches, shifts, and plans
      const branchesRes = await apiClient.get('/admin/branches');
      setBranches(branchesRes.data.branches);
      const branchId = user?.branchId
        ? user.branchId
        : (branchesRes.data.branches[0]?.id || '');

      const shiftsRes = await apiClient.get('/admin/shifts');
      setShifts(shiftsRes.data.shifts);

      if (branchId) {
        const floorsRes = await apiClient.get(`/admin/floors?branchId=${branchId}`);
        setFloors(floorsRes.data.floors);

        setFormData(prev => ({
          ...prev,
          branchId,
          assignedShiftId: shiftsRes.data.shifts[0]?.id || '',
          floorId: floorsRes.data.floors[0]?.id || '',
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          assignedShiftId: shiftsRes.data.shifts[0]?.id || '',
        }));
      }
    } catch (err) {
      console.error('Failed to load initial data');
    } finally {
      setLoading(false);
    }
  };

  const handleBranchChange = async (branchId: string) => {
    setFormData(prev => ({
      ...prev,
      branchId,
      floorId: '',
      roomId: '',
      assignedSeatId: ''
    }));
    setFloors([]);
    setRooms([]);
    setAvailableSeats([]);
    
    if (branchId) {
      try {
        const res = await apiClient.get(`/admin/floors?branchId=${branchId}`);
        setFloors(res.data.floors);
        if (res.data.floors.length > 0) {
          setFormData(prev => ({ ...prev, floorId: res.data.floors[0].id }));
        }
      } catch (err) {
        console.error('Failed to load floors for selected branch');
      }
    }
  };

  const handleEditBranchChange = async (branchId: string) => {
    setEditFormData(prev => ({
      ...prev,
      branchId,
      floorId: '',
      roomId: '',
      assignedSeatId: ''
    }));
    setEditFloors([]);
    setEditRooms([]);
    setEditAvailableSeats([]);
    
    if (branchId) {
      try {
        const res = await apiClient.get(`/admin/floors?branchId=${branchId}`);
        setEditFloors(res.data.floors);
        if (res.data.floors.length > 0) {
          setEditFormData(prev => ({ ...prev, floorId: res.data.floors[0].id }));
        }
      } catch (err) {
        console.error('Failed to load floors for edit branch');
      }
    }
  };

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (debouncedSearch) queryParams.append('search', debouncedSearch);
      if (statusFilter) queryParams.append('status', statusFilter);
      if (shiftFilter) queryParams.append('shiftId', shiftFilter);
      if (branchFilter) queryParams.append('branchId', branchFilter);
      queryParams.append('page', page.toString());
      queryParams.append('limit', '25');
      
      const res = await apiClient.get(`/students?${queryParams.toString()}`);
      if (res.data?.students) {
        setStudents(res.data.students);
        if (res.data.pagination) {
          setPagination(res.data.pagination);
        }
      }
    } catch (err: any) {
      console.error('Failed to load students registry');
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async (floorId: string) => {
    try {
      const res = await apiClient.get(`/admin/rooms?floorId=${floorId}`);
      setRooms(res.data.rooms);
      if (res.data.rooms.length > 0) {
        setFormData(prev => ({ ...prev, roomId: res.data.rooms[0].id }));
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
        setFormData(prev => ({ ...prev, assignedSeatId: vacant[0].id }));
      } else {
        setFormData(prev => ({ ...prev, assignedSeatId: '' }));
      }
    } catch (err) {
      console.error('Failed to load seats');
    }
  };

  const fetchEditRooms = async (floorId: string) => {
    try {
      const res = await apiClient.get(`/admin/rooms?floorId=${floorId}`);
      setEditRooms(res.data.rooms);
    } catch (err) {
      console.error('Failed to load rooms');
    }
  };

  const fetchEditAvailableSeats = async (roomId: string, currentSeatId?: string, shiftId?: string) => {
    try {
      const url = shiftId ? `/seats/room/${roomId}?shiftId=${shiftId}` : `/seats/room/${roomId}`;
      const res = await apiClient.get(url);
      let vacant = res.data.seats.filter((s: any) => s.status === 'available');
      const targetCurrentSeatId = currentSeatId || editFormData.currentSeatId;
      if (targetCurrentSeatId && res.data.seats.some((s: any) => s.id === targetCurrentSeatId)) {
        const hasCurrentSeat = vacant.some((s: any) => s.id === targetCurrentSeatId);
        if (!hasCurrentSeat) {
          const originalSeat = res.data.seats.find((s: any) => s.id === targetCurrentSeatId);
          if (originalSeat) {
            vacant = [originalSeat, ...vacant];
          }
        }
      }
      setEditAvailableSeats(vacant);
    } catch (err) {
      console.error('Failed to load seats');
    }
  };

  const openEditModal = async (student: any) => {
    setSelectedStudentId(student.id);
    const studentBranchId = student.branch_id;
    
    try {
      const floorsRes = await apiClient.get(`/admin/floors?branchId=${studentBranchId}`);
      setEditFloors(floorsRes.data.floors);
      
      const studentFloorId = student.assigned_floor_id || floorsRes.data.floors[0]?.id || '';
      const studentRoomId = student.assigned_room_id || '';
      
      setEditFormData({
        name: student.name,
        mobile: student.mobile,
        email: student.email || '',
        address: student.address || '',
        aadhaarNumber: student.aadhaar_number || '',
        emergencyContact: student.emergency_contact,
        branchId: studentBranchId,
        floorId: studentFloorId,
        roomId: studentRoomId,
        assignedSeatId: student.assigned_seat_id || '',
        assignedShiftId: student.assigned_shift_id || '',
        status: student.status,
        currentSeatId: student.assigned_seat_id || '',
        currentSeatNumber: student.seat_number || '',
        password: '',
      });
      setShowEditPassword(false);
      setEditModalOpen(true);
    } catch (err) {
      console.error('Failed to initialize edit form', err);
    }
  };

  const handleEditStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectedStudentId) return;
    try {
      const payload: any = {
        branchId: editFormData.branchId,
        name: editFormData.name,
        mobile: editFormData.mobile,
        email: editFormData.email || null,
        address: editFormData.address || null,
        aadhaarNumber: editFormData.aadhaarNumber || null,
        emergencyContact: editFormData.emergencyContact,
        assignedSeatId: editFormData.assignedSeatId || null,
        assignedShiftId: editFormData.assignedShiftId || null,
        status: editFormData.status,
      };
      if (editFormData.password && editFormData.password.trim() !== '') {
        payload.password = editFormData.password;
      }

      await apiClient.put(`/students/${selectedStudentId}`, payload);
      setSuccessMsg(`Student '${editFormData.name}' updated successfully!`);
      setEditModalOpen(false);
      setShowEditPassword(false);
      fetchStudents();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update student record.');
    }
  };

  const openPasswordModal = (student: any) => {
    setPasswordTargetStudent(student);
    setNewStudentPassword('');
    setConfirmStudentPassword('');
    setShowNewStudentPassword(false);
    setPasswordCopied(false);
    setPasswordModalError(null);
    setPasswordModalOpen(true);
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewStudentPassword(pwd);
    setConfirmStudentPassword(pwd);
    setShowNewStudentPassword(true);
  };

  const copyPasswordToClipboard = () => {
    if (!newStudentPassword) return;
    navigator.clipboard.writeText(newStudentPassword);
    setPasswordCopied(true);
    setTimeout(() => setPasswordCopied(false), 2000);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordModalError(null);

    if (!newStudentPassword || newStudentPassword.length < 6) {
      setPasswordModalError('Password must be at least 6 characters long.');
      return;
    }
    if (confirmStudentPassword && newStudentPassword !== confirmStudentPassword) {
      setPasswordModalError('Passwords do not match.');
      return;
    }

    try {
      setPasswordUpdating(true);
      const res = await apiClient.put(`/students/${passwordTargetStudent.id}/password`, {
        password: newStudentPassword,
      });

      setSuccessMsg(res.data?.message || `Password for ${passwordTargetStudent.name} updated successfully!`);
      setPasswordModalOpen(false);
      setPasswordTargetStudent(null);
      setNewStudentPassword('');
      setConfirmStudentPassword('');
    } catch (err: any) {
      setPasswordModalError(err.response?.data?.message || 'Failed to update student password.');
    } finally {
      setPasswordUpdating(false);
    }
  };

  const handleAddStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload: any = {
        branchId: formData.branchId,
        name: formData.name,
        mobile: formData.mobile,
        email: formData.email || null,
        address: formData.address || null,
        aadhaarNumber: formData.aadhaarNumber || null,
        emergencyContact: formData.emergencyContact,
        assignedSeatId: formData.assignedSeatId || null,
        assignedShiftId: formData.assignedShiftId || null,
      };
      if (formData.password && formData.password.trim() !== '') {
        payload.password = formData.password;
      }

      await apiClient.post('/students', payload);
      setSuccessMsg(`Student '${formData.name}' registered successfully!`);
      setModalOpen(false);
      
      // Reset text inputs
      setFormData(prev => ({
        ...prev,
        name: '',
        mobile: '',
        email: '',
        address: '',
        aadhaarNumber: '',
        emergencyContact: '',
        password: '',
      }));
      setShowPassword(false);
      fetchStudents();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to register student record.');
    }
  };

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete ${name}?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.delete(`/students/${id}`);
      setSuccessMsg(`Deleted student record: '${name}'`);
      fetchStudents();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to delete student.');
    }
  };

  const handleScanSimulator = async (action: 'check_in' | 'check_out') => {
    setScanResult(null);
    if (!scanInput) return;
    try {
      const res = await apiClient.post('/attendance/scan', {
        studentIdCard: scanInput.trim(),
        deviceSource: 'qr_code',
        action
      });
      setScanResult({ success: true, message: res.data.message });
      setScanInput('');
    } catch (err: any) {
      setScanResult({ 
        success: false, 
        message: err.response?.data?.message || 'Failed to scan barcode. Verify Card ID.' 
      });
    }
  };

  const openDetailsModal = (student: any) => {
    setSelectedStudentDetails(student);
    setShowDetailsModal(true);
  };

  const handleExportCSV = async () => {
    try {
      const response = await apiClient.get('/students/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'students-export.csv');
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (err) {
      console.error('Failed to export students registry');
    }
  };

  return (
    <div className="space-y-8">
      {/* Tab Selector */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl w-fit bg-[#EDF4F2] dark:bg-[#14282E] border border-[#DCE8E5] dark:border-[#315057] shadow-xs">
        {[
          { id: 'registry', label: 'Student Registry' },
          { id: 'leaves', label: 'Leave Requests' },
          { id: 'seat-changes', label: 'Seat Change Requests' },
          { id: 'waiting-list', label: 'Waiting Queue' },
          { id: 'broadcasting', label: 'Broadcast Announcements' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#123D43] text-white dark:bg-[#53D6D0] dark:text-[#123D43] shadow-sm'
                : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-[#EDF7F5] hover:bg-[#D8F0EC]/50 dark:hover:bg-[#203A41]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 2. Global Feedback banners */}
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
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {activeTab === 'registry' && (
        <>
          {/* 1. Header controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 max-w-3xl">
              <div className="relative w-64">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search students..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="block w-full pl-9 pr-3 py-1.5 bg-slate-900/40 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                />
              </div>

              <div className="w-36">
                <SearchableSelect
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val)}
                  options={[
                    { value: '', label: 'All Statuses' },
                    { value: 'active', label: 'Active Only' },
                    { value: 'expired', label: 'Expired Only' }
                  ]}
                  placeholder="Filter Status"
                />
              </div>

              <div className="w-40">
                <SearchableSelect
                  value={shiftFilter}
                  onChange={(val) => setShiftFilter(val)}
                  options={[
                    { value: '', label: 'All Shifts' },
                    ...shifts.map(s => ({ value: s.id, label: s.name }))
                  ]}
                  placeholder="Filter Shift"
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
              {/* Barcode scanner simulator check-in */}
              <button 
                onClick={() => setScannerOpen(true)}
                className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5 hover:bg-white/5 text-slate-400 hover:text-white transition-all cursor-pointer flex items-center gap-2 text-xs font-semibold"
              >
                <QrCode className="w-4 h-4 text-primary" />
                <span>Simulator Scan</span>
              </button>
              
              <button 
                onClick={handleExportCSV}
                className="p-2.5 rounded-xl bg-slate-900/40 border border-white/5 hover:bg-white/5 text-slate-400 hover:text-white transition-all cursor-pointer"
                title="Export Directory to CSV"
              >
                <Download className="w-4 h-4" />
              </button>
              
              <button 
                onClick={() => setModalOpen(true)}
                className="px-4 py-2.5 bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Student</span>
              </button>
            </div>
          </div>

          {/* 3. Students Registry Table */}
          <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
              <thead>
                <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Student Card</th>
                  <th className="py-4 px-4 whitespace-nowrap">Name</th>
                  <th className="py-4 px-4 whitespace-nowrap">Branch</th>
                  <th className="py-4 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-4 px-4 whitespace-nowrap">Seat</th>
                  <th className="py-4 px-4 whitespace-nowrap">Shift</th>
                  <th className="py-4 px-4 whitespace-nowrap">Status</th>
                  <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="group hover:bg-white/2 transition-colors whitespace-nowrap">
                    <td className="py-4 px-4 pl-6 font-mono text-xs text-primary font-bold whitespace-nowrap">{student.student_id_card}</td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <Link
                        href={`/admin/students/${student.id}`}
                        className="font-bold text-[#187F83] dark:text-[#53D6D0] hover:text-[#123D43] dark:hover:text-[#38B9B1] hover:underline transition-colors cursor-pointer text-left focus:outline-none truncate max-w-[160px] inline-block"
                      >
                        {student.name}
                      </Link>
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-600 dark:text-slate-300 text-xs truncate max-w-[150px] whitespace-nowrap" title={student.branch_name || 'N/A'}>
                      {student.branch_name || 'N/A'}
                    </td>
                    <td className="py-4 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">{student.mobile}</td>
                    <td className="py-4 px-4 font-mono text-xs text-amber-500 dark:text-amber-400 font-bold whitespace-nowrap">{student.seat_number || 'N/A'}</td>
                    <td className="py-4 px-4 text-slate-600 dark:text-slate-300 truncate max-w-[120px] whitespace-nowrap" title={student.shift_name || 'N/A'}>
                      {student.shift_name || 'N/A'}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase whitespace-nowrap ${
                        student.status === 'active' 
                          ? 'bg-status-available/10 text-status-available border border-status-available/25' 
                          : 'bg-status-occupied/10 text-status-occupied border border-status-occupied/25'
                      }`}>
                        {student.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                        <Link 
                          href={`/admin/students/${student.id}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-purple-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer inline-block"
                          title="View Student details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button 
                          onClick={() => openEditModal(student)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer"
                          title="Edit Student details"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => openPasswordModal(student)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-amber-400 dark:hover:bg-amber-500/10 transition-all cursor-pointer"
                          title="Change Password"
                        >
                          <Key className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteStudent(student.id, student.name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:text-rose-400 dark:hover:bg-rose-500/20 transition-all cursor-pointer"
                          title="Delete Student"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      No registered student matches this criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 4. Pagination Controls */}
          {pagination.total > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 px-2 text-xs text-slate-400">
              <div>
                Showing {students.length > 0 ? (page - 1) * pagination.limit + 1 : 0} to{' '}
                {Math.min(page * pagination.limit, pagination.total)} of {pagination.total} students
              </div>
              {pagination.pages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="px-3 py-1.5 rounded-xl bg-slate-900/40 border border-white/5 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="px-2 text-slate-300 font-medium">
                    Page {page} of {pagination.pages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                    disabled={page >= pagination.pages}
                    className="px-3 py-1.5 rounded-xl bg-slate-900/40 border border-white/5 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {activeTab === 'leaves' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Student</th>
                <th className="py-4 px-4 whitespace-nowrap">Reason</th>
                <th className="py-4 px-4 whitespace-nowrap">Start Date</th>
                <th className="py-4 px-4 whitespace-nowrap">End Date</th>
                <th className="py-4 px-4 whitespace-nowrap">Status</th>
                <th className="py-4 px-4 whitespace-nowrap">Remarks</th>
                <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {leaves.map((leave) => (
                <tr key={leave.id} className="group hover:bg-white/2 transition-colors whitespace-nowrap">
                  <td className="py-4 px-4 pl-6 whitespace-nowrap">
                    <div className="font-bold text-slate-800 dark:text-white">{leave.student_name}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{leave.student_id_card}</div>
                  </td>
                  <td className="py-4 px-4 text-slate-300 max-w-[200px] truncate" title={leave.reason}>{leave.reason}</td>
                  <td className="py-4 px-4 text-slate-400 text-xs whitespace-nowrap">{new Date(leave.start_date).toLocaleDateString()}</td>
                  <td className="py-4 px-4 text-slate-400 text-xs whitespace-nowrap">{new Date(leave.end_date).toLocaleDateString()}</td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
                      leave.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      leave.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      'bg-red-500/10 text-red-400 border border-red-500/20'
                    }`}>
                      {leave.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-slate-400 text-xs italic">{leave.remarks || 'None'}</td>
                  <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                    {leave.status === 'pending' ? (
                      <div className="flex items-center justify-end gap-2">
                        {reviewingId === leave.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Remarks..."
                              value={adminRemarks}
                              onChange={(e) => setAdminRemarks(e.target.value)}
                              className="px-2 py-1 bg-slate-950 border border-white/10 rounded-lg text-xs text-white placeholder-slate-600 focus:outline-none w-32"
                            />
                            <button
                              onClick={() => handleReviewLeave(leave.id, 'approved')}
                              className="p-1 px-2 rounded-lg bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition-all cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReviewLeave(leave.id, 'rejected')}
                              className="p-1 px-2 rounded-lg bg-red-500 text-white text-xs font-bold hover:bg-red-600 transition-all cursor-pointer"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => { setReviewingId(null); setAdminRemarks(''); }}
                              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs transition-all cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setReviewingId(leave.id); setAdminRemarks(''); }}
                            className="px-3 py-1.5 rounded-xl bg-primary/20 border border-primary/20 text-primary text-xs font-bold hover:bg-primary/30 transition-all cursor-pointer"
                          >
                            Review
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">Processed</span>
                    )}
                  </td>
                </tr>
              ))}
              {leaves.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No leave requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'seat-changes' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Student</th>
                <th className="py-4 px-4 whitespace-nowrap">Current Seat</th>
                <th className="py-4 px-4 whitespace-nowrap">Requested Seat</th>
                <th className="py-4 px-4 whitespace-nowrap">Reason</th>
                <th className="py-4 px-4 whitespace-nowrap">Status</th>
                <th className="py-4 px-4 whitespace-nowrap">Remarks</th>
                <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {seatChanges.map((req) => (
                <tr key={req.id} className="group hover:bg-white/2 transition-colors whitespace-nowrap">
                  <td className="py-4 px-4 pl-6 whitespace-nowrap">
                    <div className="font-bold text-slate-800 dark:text-white">{req.student_name}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{req.student_id_card}</div>
                  </td>
                  <td className="py-4 px-4 font-mono text-xs text-slate-400 font-bold whitespace-nowrap">{req.current_seat_number}</td>
                  <td className="py-4 px-4 font-mono text-xs text-primary font-bold whitespace-nowrap">{req.requested_seat_number || 'General Re-allocation'}</td>
                  <td className="py-4 px-4 text-slate-300 max-w-[200px] truncate" title={req.reason}>{req.reason}</td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
                      req.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      req.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      'bg-red-500/10 text-red-400 border border-red-500/20'
                    }`}>
                      {req.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-slate-400 text-xs italic">{req.remarks || 'None'}</td>
                  <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                    {req.status === 'pending' ? (
                      <div className="flex items-center justify-end gap-2">
                        {reviewingId === req.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Remarks..."
                              value={adminRemarks}
                              onChange={(e) => setAdminRemarks(e.target.value)}
                              className="px-2 py-1 bg-slate-950 border border-white/10 rounded-lg text-xs text-white placeholder-slate-600 focus:outline-none w-32"
                            />
                            <button
                              onClick={() => handleReviewSeatChange(req.id, 'approved')}
                              className="p-1 px-2 rounded-lg bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition-all cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReviewSeatChange(req.id, 'rejected')}
                              className="p-1 px-2 rounded-lg bg-red-500 text-white text-xs font-bold hover:bg-red-600 transition-all cursor-pointer"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => { setReviewingId(null); setAdminRemarks(''); }}
                              className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-xs transition-all cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setReviewingId(req.id); setAdminRemarks(''); }}
                            className="px-3 py-1.5 rounded-xl bg-primary/20 border border-primary/20 text-primary text-xs font-bold hover:bg-primary/30 transition-all cursor-pointer"
                          >
                            Review
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">Processed</span>
                    )}
                  </td>
                </tr>
              ))}
              {seatChanges.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No seat change requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'waiting-list' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md overflow-x-auto space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Student Waiting Queue (FIFO)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Students waiting for seat allocations. Sort order is FIFO (first joined first served).</p>
          </div>

          <table className="w-full text-left border-separate border-spacing-0 min-w-[1000px]">
            <thead>
              <tr className="text-[11px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-4 px-4 pl-6 rounded-l-2xl whitespace-nowrap">Student</th>
                <th className="py-4 px-4 whitespace-nowrap">Preferred Floor</th>
                <th className="py-4 px-4 whitespace-nowrap">Preferred Seat Class</th>
                <th className="py-4 px-4 whitespace-nowrap">Joined Queue Date</th>
                <th className="py-4 px-4 whitespace-nowrap">Status</th>
                <th className="py-4 px-4 whitespace-nowrap">Remarks / Notes</th>
                <th className="py-4 px-4 pr-6 text-right rounded-r-2xl whitespace-nowrap">Allocation Wizard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {waitingList.map((item, index) => (
                <tr key={item.id} className="group hover:bg-white/2 transition-colors whitespace-nowrap">
                  <td className="py-4 px-4 pl-6 whitespace-nowrap">
                    <div className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 font-mono">#{index + 1}</span>
                      <span>{item.student_name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">{item.student_id_card} | {item.student_mobile}</div>
                  </td>
                  <td className="py-4 px-4 text-slate-300 whitespace-nowrap">{item.floor_name || 'No preference'}</td>
                  <td className="py-4 px-4 text-primary font-bold whitespace-nowrap">{item.seat_type_name || 'No preference'}</td>
                  <td className="py-4 px-4 text-slate-400 text-xs font-mono whitespace-nowrap">{new Date(item.created_at).toLocaleString()}</td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase whitespace-nowrap ${
                      item.status === 'waiting' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      item.status === 'allocated' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      'bg-red-500/10 text-red-400 border border-red-500/20'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-slate-400 text-xs italic">{item.remarks || 'None'}</td>
                  <td className="py-4 px-4 pr-6 text-right whitespace-nowrap">
                    {item.status === 'waiting' ? (
                      <button
                        onClick={() => {
                          setSelectedWaitingId(item.id);
                          setAllocationFloorId(item.requested_floor_id || floors[0]?.id || '');
                          setAllocationShiftId(item.requested_shift_id || '');
                          setAllocationRoomId('');
                          setAllocationSeatId('');
                          setAllocationModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 ml-auto cursor-pointer transition-colors"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Allocate Seat</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Allocated</span>
                    )}
                  </td>
                </tr>
              ))}
              {waitingList.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No students currently waiting in queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'broadcasting' && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl backdrop-blur-md max-w-xl mx-auto space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-accent-pink" /> Dispatch Broadcast Notification
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Send alerts instantly to student dashboards, emails, or SMS channels.</p>
          </div>

          <form onSubmit={handleSendBroadcast} className="space-y-4 text-slate-300 text-xs">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Recipient Scope</label>
              <select
                value={broadcastForm.studentId ? 'student' : 'branch'}
                onChange={(e) => {
                  if (e.target.value === 'student') {
                    setBroadcastForm(prev => ({ ...prev, studentId: '' }));
                  } else {
                    setBroadcastForm(prev => ({ ...prev, studentId: '' }));
                  }
                }}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none"
              >
                <option value="branch">Branch Announcements (Current Branch)</option>
                <option value="student">Student-Specific Target Alert</option>
              </select>
            </div>

            {broadcastForm.studentId !== undefined && !broadcastForm.branchId && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Student UUID</label>
                <input
                  type="text"
                  placeholder="Enter student UUID (from Student details)"
                  value={broadcastForm.studentId}
                  onChange={(e) => setBroadcastForm(prev => ({ ...prev, studentId: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none"
                  required
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Notification Title</label>
                <input
                  type="text"
                  placeholder="e.g. Library Maintenance Closed Tomorrow"
                  value={broadcastForm.title}
                  onChange={(e) => setBroadcastForm(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Channel</label>
                <select
                  value={broadcastForm.channel}
                  onChange={(e) => setBroadcastForm(prev => ({ ...prev, channel: e.target.value as any }))}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none"
                >
                  <option value="push">In-App Alert Notification</option>
                  <option value="email">Direct Email Broadcast</option>
                  <option value="sms">SMS text warning (Future support)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Body Message Content</label>
              <textarea
                placeholder="Write message announcements description..."
                value={broadcastForm.body}
                onChange={(e) => setBroadcastForm(prev => ({ ...prev, body: e.target.value }))}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none h-24 resize-none"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#123D43] hover:bg-[#187F83] text-white font-bold rounded-xl cursor-pointer shadow-sm hover:opacity-95 flex items-center justify-center gap-2 transition-colors"
            >
              <Megaphone className="w-4 h-4" />
              <span>Broadcast Announcement</span>
            </button>
          </form>
        </div>
      )}

      {/* 4. Modal: Add Student Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setModalOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-2xl bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-primary" /> Register Student Profile
              </h3>
              <p className="text-xs text-slate-400 mt-1">Populate student records and assign shifts & desks</p>
            </div>

            <form onSubmit={handleAddStudentSubmit} className="space-y-4 text-slate-300">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="e.g. Rohan Verma"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={formData.mobile}
                    onChange={(e) => setFormData(prev => ({ ...prev, mobile: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="e.g. +919876543210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="e.g. rohan@gmail.com"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Emergency Contact</label>
                  <input
                    type="text"
                    required
                    value={formData.emergencyContact}
                    onChange={(e) => setFormData(prev => ({ ...prev, emergencyContact: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="Parent / Guardian mobile"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aadhaar (ID) Number</label>
                  <input
                    type="text"
                    value={formData.aadhaarNumber}
                    onChange={(e) => setFormData(prev => ({ ...prev, aadhaarNumber: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                    placeholder="12-digit Aadhaar Card"
                  />
                </div>
                {user?.role === 'Super Admin' ? (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Branch</label>
                    <SearchableSelect
                      value={formData.branchId}
                      onChange={(val) => handleBranchChange(val)}
                      options={branches.map(b => ({ value: b.id, label: b.name }))}
                      placeholder="Select Branch"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Branch</label>
                    <input
                      type="text"
                      disabled
                      value={branches.find(b => b.id === formData.branchId)?.name || 'Loading branch...'}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-slate-400"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Shift</label>
                  <SearchableSelect
                    value={formData.assignedShiftId}
                    onChange={(val) => setFormData(prev => ({ ...prev, assignedShiftId: val }))}
                    disabled={shifts.length === 0}
                    options={shifts.map(s => ({ value: s.id, label: s.name }))}
                    placeholder={shifts.length > 0 ? "Select Shift" : "No Shifts Configured"}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Login Password (Optional)</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3 pr-10 py-2 text-xs text-white"
                      placeholder="Defaults to password123"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Seat Allocation Grid Selection */}
              <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-3">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5" /> Workspace Seat Allocation Wizard
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Floor</label>
                    <SearchableSelect
                      value={formData.floorId}
                      onChange={(val) => setFormData(prev => ({ ...prev, floorId: val }))}
                      disabled={floors.length === 0}
                      options={floors.map(f => ({ value: f.id, label: f.name }))}
                      placeholder={floors.length > 0 ? "Select Floor" : "No Floors Configured"}
                      direction="up"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Room</label>
                    <SearchableSelect
                      value={formData.roomId}
                      onChange={(val) => setFormData(prev => ({ ...prev, roomId: val }))}
                      disabled={!formData.floorId || rooms.length === 0}
                      options={rooms.map(r => ({ value: r.id, label: r.name }))}
                      placeholder={rooms.length > 0 ? "Select Room" : "No Rooms Configured"}
                      direction="up"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Seat (Vacant only)</label>
                    <SearchableSelect
                      value={formData.assignedSeatId}
                      onChange={(val) => setFormData(prev => ({ ...prev, assignedSeatId: val }))}
                      disabled={!formData.roomId || availableSeats.length === 0}
                      options={availableSeats.map(s => ({ value: s.id, label: `${s.seat_number} (${s.type_name || 'Standard'})` }))}
                      placeholder={availableSeats.length > 0 ? "Select Seat" : "No Vacant Seats"}
                      direction="up"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-1/2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 px-4 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
                >
                  Admit Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Scanner / Manual Check-In Check-Out Simulator */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setScannerOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-primary" /> Scan Logs Simulator
              </h3>
              <p className="text-xs text-slate-400 mt-1">Input Barcode Card IDs to log check-ins and check-outs</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student Card ID</label>
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="e.g. STU-2026-0001"
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-4 py-3 text-sm font-mono text-white text-center focus:ring-primary focus:outline-none"
                />
              </div>

              {scanResult && (
                <div className={`p-4 rounded-xl border text-xs flex items-center gap-3 ${
                  scanResult.success 
                    ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300' 
                    : 'bg-red-950/20 border-red-500/20 text-red-300'
                }`}>
                  {scanResult.success ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <AlertCircle className="w-5 h-5 text-red-400" />}
                  <span>{scanResult.message}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/5">
                <button
                  onClick={() => handleScanSimulator('check_in')}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-4 h-4" />
                  <span>Check In</span>
                </button>
                <button
                  onClick={() => handleScanSimulator('check_out')}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowUpDown className="w-4 h-4" />
                  <span>Check Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* 6. Modal: Edit Student Form */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setEditModalOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-2xl bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit className="w-5 h-5 text-primary" /> Edit Student Profile
              </h3>
              <p className="text-xs text-slate-400 mt-1">Modify student details, update subscription status, or reallocate seat</p>
            </div>

            <form onSubmit={handleEditStudentSubmit} className="space-y-4 text-slate-300">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editFormData.name}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                  <input
                    type="text"
                    required
                    value={editFormData.mobile}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, mobile: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    value={editFormData.email}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Emergency Contact</label>
                  <input
                    type="text"
                    required
                    value={editFormData.emergencyContact}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, emergencyContact: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aadhaar ID Number</label>
                  <input
                    type="text"
                    value={editFormData.aadhaarNumber}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, aadhaarNumber: e.target.value }))}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Membership Status</label>
                  <SearchableSelect
                    value={editFormData.status}
                    onChange={(val) => setEditFormData(prev => ({ ...prev, status: val }))}
                    options={[
                      { value: 'active', label: 'Active' },
                      { value: 'inactive', label: 'Inactive' },
                      { value: 'expired', label: 'Expired' }
                    ]}
                    placeholder="Select Status"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {user?.role === 'Super Admin' ? (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Branch</label>
                    <SearchableSelect
                      value={editFormData.branchId}
                      onChange={(val) => handleEditBranchChange(val)}
                      options={branches.map(b => ({ value: b.id, label: b.name }))}
                      placeholder="Select Branch"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Branch</label>
                    <input
                      type="text"
                      disabled
                      value={branches.find(b => b.id === editFormData.branchId)?.name || 'Loading branch...'}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2.5 text-xs text-slate-400"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assign Shift</label>
                  <SearchableSelect
                    value={editFormData.assignedShiftId}
                    onChange={(val) => setEditFormData(prev => ({ ...prev, assignedShiftId: val }))}
                    options={[
                      { value: '', label: 'No Shift' },
                      ...shifts.map(s => ({ value: s.id, label: s.name }))
                    ]}
                    placeholder="Select Shift"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Reset Login Password</label>
                  <div className="relative">
                    <input
                      type={showEditPassword ? "text" : "password"}
                      value={editFormData.password}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-3 pr-10 py-2 text-xs text-white"
                      placeholder="Leave blank to keep unchanged"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showEditPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Seat Reallocation Grid Selection */}
              <div className="p-4 rounded-2xl bg-white/2 border border-white/5 space-y-3">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5" /> Workspace Seat Reallocation Wizard
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Floor</label>
                    <SearchableSelect
                      value={editFormData.floorId}
                      onChange={(val) => setEditFormData(prev => ({ ...prev, floorId: val }))}
                      options={[
                        { value: '', label: 'No Floor' },
                        ...editFloors.map(f => ({ value: f.id, label: f.name }))
                      ]}
                      placeholder="Select Floor"
                      direction="up"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Room</label>
                    <SearchableSelect
                      value={editFormData.roomId}
                      onChange={(val) => setEditFormData(prev => ({ ...prev, roomId: val }))}
                      disabled={!editFormData.floorId}
                      options={[
                        { value: '', label: 'No Room' },
                        ...editRooms.map(r => ({ value: r.id, label: r.name }))
                      ]}
                      placeholder="Select Room"
                      direction="up"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Seat Selection</label>
                    <SearchableSelect
                      value={editFormData.assignedSeatId}
                      onChange={(val) => setEditFormData(prev => ({ ...prev, assignedSeatId: val }))}
                      disabled={!editFormData.roomId}
                      options={[
                        { value: '', label: 'No Seat' },
                        ...editAvailableSeats.map(s => ({
                          value: s.id,
                          label: `${s.seat_number} (${s.type_name || 'Standard'})${s.id === editFormData.currentSeatId ? ' (Current)' : ''}`
                        }))
                      ]}
                      placeholder="Select Seat"
                      direction="up"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="w-1/2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 px-4 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold cursor-pointer transition-colors shadow-sm"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Change Student Password */}
      {passwordModalOpen && passwordTargetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            onClick={() => !passwordUpdating && setPasswordModalOpen(false)} 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm" 
          />
          <div className="relative w-full max-w-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-3xl p-6 shadow-2xl space-y-5 text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center shrink-0 shadow-xs">
                  <Key className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    Change Student Password
                  </h3>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                    Set a new login password for student portal
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                disabled={passwordUpdating}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Student Identity Pill */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/5 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-[#172C30] dark:text-white capitalize">
                  {passwordTargetStudent.name}
                </p>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] font-semibold mt-0.5">
                  {passwordTargetStudent.student_id_card || 'ID: STU'} &bull; {passwordTargetStudent.branch_name || 'Downtown Library'}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0]">
                Student
              </span>
            </div>

            {/* Error Message */}
            {passwordModalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordModalError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#526A6D] dark:text-[#B4CAC7]">
                    New Password
                  </label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-[11px] font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline cursor-pointer flex items-center gap-1"
                  >
                    Generate Random
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showNewStudentPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newStudentPassword}
                    onChange={(e) => setNewStudentPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl pl-3 pr-20 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#187F83]"
                    placeholder="Min 6 characters"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1">
                    {newStudentPassword && (
                      <button
                        type="button"
                        onClick={copyPasswordToClipboard}
                        className="p-1 text-slate-400 hover:text-[#187F83] dark:hover:text-[#53D6D0] transition-colors cursor-pointer"
                        title={passwordCopied ? 'Copied!' : 'Copy Password'}
                      >
                        {passwordCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNewStudentPassword(!showNewStudentPassword)}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {showNewStudentPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#526A6D] dark:text-[#B4CAC7]">
                  Confirm Password
                </label>
                <input
                  type={showNewStudentPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmStudentPassword}
                  onChange={(e) => setConfirmStudentPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#187F83]"
                  placeholder="Re-enter password to confirm"
                />
              </div>

              <p className="text-[11px] text-[#718589] dark:text-[#91AAA7]">
                Note: Updating the password will immediately terminate all active sessions for this student.
              </p>

              <div className="flex items-center gap-3 pt-3 border-t border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  disabled={passwordUpdating}
                  onClick={() => setPasswordModalOpen(false)}
                  className="w-1/2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordUpdating}
                  className="w-1/2 py-2.5 px-4 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {passwordUpdating ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Modal: Student Detail Lookup */}
      {showDetailsModal && selectedStudentDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowDetailsModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> Student Profile Details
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
                    <h4 className="font-bold text-slate-900 dark:text-white text-base">{selectedStudentDetails.name}</h4>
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
                onClick={() => setShowDetailsModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-white font-semibold cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal: Seat Allocation Wizard */}
      {allocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setAllocationModalOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <button
              onClick={() => setAllocationModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-primary" /> Seat Allocation Wizard
              </h3>
              <p className="text-xs text-slate-400 mt-1">Directly allocate an available seat to the student from the waiting queue.</p>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Floor</label>
                <SearchableSelect
                  value={allocationFloorId}
                  onChange={(val) => setAllocationFloorId(val)}
                  options={[
                    { value: '', label: 'Select Floor' },
                    ...floors.map(f => ({ value: f.id, label: f.name }))
                  ]}
                  placeholder="Select Floor"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Room</label>
                <SearchableSelect
                  value={allocationRoomId}
                  onChange={(val) => setAllocationRoomId(val)}
                  options={[
                    { value: '', label: 'Select Room' },
                    ...allocationRooms.map(r => ({ value: r.id, label: r.name }))
                  ]}
                  placeholder="Select Room"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Available Seat</label>
                <SearchableSelect
                  value={allocationSeatId}
                  onChange={(val) => setAllocationSeatId(val)}
                  options={[
                    { value: '', label: 'Select Seat' },
                    ...allocationAvailableSeats.map(s => ({ value: s.id, label: `Seat ${s.seat_number} - ${s.seat_type_name}` }))
                  ]}
                  placeholder="Select Seat"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-slate-200 dark:border-white/5">
              <button
                type="button"
                onClick={() => setAllocationModalOpen(false)}
                className="w-1/2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!allocationSeatId || !selectedWaitingId}
                onClick={() => {
                  if (selectedWaitingId && allocationSeatId) {
                    handleAllocateWaiting(selectedWaitingId, allocationSeatId);
                  }
                }}
                className="w-1/2 py-2 px-4 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                Assign & Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
