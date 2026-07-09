'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  Legend,
  AreaChart,
  Area
} from 'recharts';
import {
  Building,
  Layers,
  DoorOpen,
  CalendarRange,
  Grid,
  Plus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ArrowRight,
  ShieldAlert,
  Settings,
  Trash2,
  Search,
  Users,
  Download,
  Printer,
  Clock,
  Lock,
  Unlock,
  Sliders,
  X,
  ChevronRight,
  Info,
  VolumeX,
  Bookmark,
  Edit2,
  Check,
  UserPlus,
  UserMinus,
  Maximize2
} from 'lucide-react';

// Count-up Animation Component
function AnimatedCounter({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(0);
  useEffect(() => {
    let start = 0;
    const end = value;
    if (start === end) {
      setDisplayValue(end);
      return;
    }
    const duration = 500;
    const diff = end - start;
    const stepTime = Math.max(Math.floor(duration / Math.abs(diff || 1)), 16);
    const step = diff > 0 ? Math.ceil(diff / (duration / stepTime)) : Math.floor(diff / (duration / stepTime));
    
    const timer = setInterval(() => {
      start += step;
      if ((step > 0 && start >= end) || (step < 0 && start <= end)) {
        setDisplayValue(end);
        clearInterval(timer);
      } else {
        setDisplayValue(start);
      }
    }, stepTime);
    return () => clearInterval(timer);
  }, [value]);
  
  return <span>{displayValue}</span>;
}

export default function SpacesPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Selection States
  const [branches, setBranches] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [seatTypes, setSeatTypes] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [waitingList, setWaitingList] = useState<any[]>([]);
  
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');
  
  const [seats, setSeats] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedShiftFilter, setSelectedShiftFilter] = useState('all');
  const [activeShiftId, setActiveShiftId] = useState('');
  
  // Creation Form Modals
  const [showBulkGen, setShowBulkGen] = useState(false);
  const [bulkData, setBulkData] = useState({
    seatTypeId: '',
    prefix: 'GF',
    startNumber: 1,
    endNumber: 20,
    rows: 4,
    cols: 5,
  });

  const [showBulkUpdateType, setShowBulkUpdateType] = useState(false);
  const [bulkTypeData, setBulkTypeData] = useState({
    seatTypeId: '',
    prefix: 'GF',
    startNumber: 1,
    endNumber: 20,
    specificSeats: '',
    mode: 'range',
  });

  const [selectedSeatTypeFilter, setSelectedSeatTypeFilter] = useState('all');
  const [searchSeat, setSearchSeat] = useState('');
  const [selectedSeatDetails, setSelectedSeatDetails] = useState<any | null>(null);

  const [uiError, setUiError] = useState<string | null>(null);
  const [uiSuccess, setUiSuccess] = useState<string | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

  // Multi-Select Mode States
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [bulkTypeAssignId, setBulkTypeAssignId] = useState('');
  const [bulkShiftAssignId, setBulkShiftAssignId] = useState('');

  // Drawer Tabs State
  const [drawerTab, setDrawerTab] = useState<'details' | 'occupant' | 'action'>('details');

  // Search & Quick Filter Chips
  const [quickFilters, setQuickFilters] = useState<string[]>([]);

  // Local Storage Layout Columns State
  const [layoutCols, setLayoutCols] = useState(8);

  // Side Drawer Assign Student Form States
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignShiftId, setAssignShiftId] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  // Shift Editing States
  const [isEditingShiftId, setIsEditingShiftId] = useState<string | null>(null);
  const [editShiftData, setEditShiftData] = useState({
    name: '',
    startTime: '',
    endTime: '',
  });

  // Mock Locked Seats local registry (saved state in session/local state)
  const [lockedSeatIds, setLockedSeatIds] = useState<string[]>([]);

  // Tooltip tracking states
  const [hoveredSeat, setHoveredSeat] = useState<any | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Clear hovered tooltip on window scroll
  useEffect(() => {
    const handleScroll = () => {
      setHoveredSeat(null);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch Baseline Setup Data
  useEffect(() => {
    if (user) {
      fetchBranches();
      fetchSeatTypes();
      fetchWaitingList();
    }
  }, [user]);

  useEffect(() => {
    if (selectedBranch) {
      fetchFloors(selectedBranch);
      fetchShifts(selectedBranch);
      fetchStudents(selectedBranch);
      setSelectedFloor('');
      setSelectedRoom('');
      setSeats([]);
    }
  }, [selectedBranch]);

  useEffect(() => {
    if (selectedFloor) {
      fetchRooms(selectedFloor);
      setSelectedRoom('');
      setSeats([]);
    }
  }, [selectedFloor]);

  useEffect(() => {
    if (selectedRoom) {
      fetchSeats(selectedRoom);
      
      // Load saved layout columns count
      const savedCols = localStorage.getItem(`room_cols_${selectedRoom}`);
      if (savedCols) {
        setLayoutCols(Number(savedCols));
      } else {
        setLayoutCols(8);
      }
    }
  }, [selectedRoom]);

  // Reset deletion states on seat change
  useEffect(() => {
    setShowDeleteConfirm(false);
    setDrawerTab('details');
    setAssignStudentId('');
    setAssignShiftId('');
    setStudentSearchQuery('');
  }, [selectedSeatDetails]);

  // Fetch APIs
  const fetchBranches = async () => {
    try {
      const res = await apiClient.get('/admin/branches');
      setBranches(res.data.branches || []);
      if (res.data.branches?.length > 0) {
        const targetBranchId = user?.branchId ? user.branchId : res.data.branches[0].id;
        setSelectedBranch(targetBranchId);
      }
    } catch (err) {
      console.error('Failed to load branches');
    }
  };

  const fetchFloors = async (branchId: string) => {
    try {
      const res = await apiClient.get(`/admin/floors?branchId=${branchId}`);
      setFloors(res.data.floors || []);
      if (res.data.floors?.length > 0) {
        setSelectedFloor(res.data.floors[0].id);
      }
    } catch (err) {
      console.error('Failed to load floors');
    }
  };

  const fetchRooms = async (floorId: string) => {
    try {
      const res = await apiClient.get(`/admin/rooms?floorId=${floorId}`);
      setRooms(res.data.rooms || []);
      if (res.data.rooms?.length > 0) {
        setSelectedRoom(res.data.rooms[0].id);
      }
    } catch (err) {
      console.error('Failed to load rooms');
    }
  };

  const fetchShifts = async (branchId: string) => {
    try {
      const res = await apiClient.get(`/admin/shifts?branchId=${branchId}`);
      setShifts(res.data.shifts || []);
    } catch (err) {
      console.error('Failed to load shifts');
    }
  };

  const fetchStudents = async (branchId: string) => {
    try {
      const res = await apiClient.get(`/students?limit=1000&branchId=${branchId}`);
      setStudents(res.data.students || []);
    } catch (err) {
      console.error('Failed to load students');
    }
  };

  const fetchWaitingList = async () => {
    try {
      const res = await apiClient.get('/admin/waiting-list?status=waiting');
      setWaitingList(res.data.waitingList || []);
    } catch (err) {
      console.error('Failed to load waiting list');
    }
  };

  const fetchSeats = async (roomId: string, shiftId?: string) => {
    try {
      const activeShiftIdParam = shiftId !== undefined ? shiftId : selectedShiftFilter;
      const url = activeShiftIdParam && activeShiftIdParam !== 'all' 
        ? `/seats/room/${roomId}?shiftId=${activeShiftIdParam}` 
        : `/seats/room/${roomId}`;
      const res = await apiClient.get(url);
      setSeats(res.data.seats || []);
      if (res.data.activeShiftId) {
        setActiveShiftId(res.data.activeShiftId);
      }
      
      // Update selectedSeatDetails occupant if drawer is open
      setSelectedSeatDetails((prev: any) => {
        if (!prev) return null;
        const freshSeat = res.data.seats.find((s: any) => s.id === prev.id);
        return freshSeat || prev;
      });
    } catch (err) {
      console.error('Failed to load seats');
    }
  };

  const fetchSeatTypes = async () => {
    try {
      const res = await apiClient.get('/admin/seat-types');
      setSeatTypes(res.data.seatTypes || []);
      if (res.data.seatTypes?.length > 0) {
        setBulkData(prev => ({ ...prev, seatTypeId: res.data.seatTypes[0].id }));
        setBulkTypeData(prev => ({ ...prev, seatTypeId: res.data.seatTypes[0].id }));
      }
    } catch (err) {
      console.error('Failed to load seat types');
    }
  };

  // Format times
  const formatTime12h = (timeStr: string) => {
    if (!timeStr) return '';
    const parts = timeStr.split(':');
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1] || '00';
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${minutes} ${ampm}`;
  };

  // Handlers for Single Seats
  const handleDeleteSeat = async (seatId: string) => {
    setUiError(null);
    setUiSuccess(null);
    try {
      const res = await apiClient.delete(`/seats/${seatId}`);
      setUiSuccess(res.data.message || 'Seat deleted successfully.');
      setSelectedSeatDetails(null);
      fetchSeats(selectedRoom);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to delete seat.');
    }
  };

  const handleToggleMaintenance = async (seat: any) => {
    const nextStatus = seat.status === 'available' ? 'maintenance' : 'available';
    setUiError(null);
    setUiSuccess(null);
    try {
      await apiClient.put(`/seats/${seat.id}/status`, { status: nextStatus });
      setUiSuccess(`Seat status updated to ${nextStatus}.`);
      fetchSeats(selectedRoom);
      setSelectedSeatDetails((prev: any) => prev ? { ...prev, status: nextStatus } : null);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to update seat status.');
    }
  };

  const handleToggleLock = (seatId: string) => {
    setLockedSeatIds(prev => 
      prev.includes(seatId) ? prev.filter(id => id !== seatId) : [...prev, seatId]
    );
    setUiSuccess(`Seat lock state toggled.`);
  };

  // Bulk Generation with columns
  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setUiError(null);
    setUiSuccess(null);
    try {
      const totalCount = bulkData.rows * bulkData.cols;
      const endNumberCalculated = bulkData.startNumber + totalCount - 1;
      
      const payload = {
        roomId: selectedRoom,
        seatTypeId: bulkData.seatTypeId,
        prefix: bulkData.prefix,
        startNumber: Number(bulkData.startNumber),
        endNumber: endNumberCalculated,
      };

      const res = await apiClient.post('/seats/bulk', payload);
      setUiSuccess(`Generated ${res.data.count} seats successfully in a ${bulkData.rows}x${bulkData.cols} grid.`);
      
      // Save the columns count layout locally
      localStorage.setItem(`room_cols_${selectedRoom}`, String(bulkData.cols));
      setLayoutCols(bulkData.cols);

      fetchSeats(selectedRoom);
      setShowBulkGen(false);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to generate seats.');
    }
  };

  // Single / Bulk Seat Type Update
  const handleBulkUpdateType = async (e: React.FormEvent) => {
    e.preventDefault();
    setUiError(null);
    setUiSuccess(null);
    try {
      const payload: any = {
        roomId: selectedRoom,
        seatTypeId: bulkTypeData.seatTypeId,
      };

      if (bulkTypeData.mode === 'range') {
        payload.prefix = bulkTypeData.prefix;
        payload.startNumber = Number(bulkTypeData.startNumber);
        payload.endNumber = Number(bulkTypeData.endNumber);
      } else {
        payload.specificSeats = bulkTypeData.specificSeats;
      }

      const res = await apiClient.put('/seats/bulk-type', payload);
      setUiSuccess(res.data.message || 'Seat types updated successfully.');
      fetchSeats(selectedRoom);
      setShowBulkUpdateType(false);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to update seat types.');
    }
  };

  // Assign Student to Seat
  const handleAssignStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStudentId || !selectedSeatDetails) return;
    setUiError(null);
    setUiSuccess(null);
    try {
      // 1. Update student with assignedSeatId and optional assignedShiftId
      const payload: any = {
        assignedSeatId: selectedSeatDetails.id,
      };
      if (assignShiftId) {
        payload.assignedShiftId = assignShiftId;
      }
      
      await apiClient.put(`/students/${assignStudentId}`, payload);
      setUiSuccess('Student assigned to seat successfully.');
      fetchSeats(selectedRoom);
      fetchStudents(selectedBranch);
      setSelectedSeatDetails(null);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to assign student.');
    }
  };

  // Release Student from Seat
  const handleReleaseSeat = async () => {
    if (!selectedSeatDetails || !selectedSeatDetails.occupant_id) return;
    setUiError(null);
    setUiSuccess(null);
    try {
      await apiClient.put(`/students/${selectedSeatDetails.occupant_id}`, {
        assignedSeatId: null
      });
      setUiSuccess('Seat released. Student unallocated successfully.');
      fetchSeats(selectedRoom);
      fetchStudents(selectedBranch);
      setSelectedSeatDetails(null);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to release seat.');
    }
  };

  // Single Seat Change Type
  const handleChangeSeatType = async (typeId: string) => {
    if (!selectedSeatDetails) return;
    setUiError(null);
    setUiSuccess(null);
    try {
      await apiClient.put('/seats/bulk-type', {
        roomId: selectedRoom,
        seatTypeId: typeId,
        specificSeats: selectedSeatDetails.seat_number
      });
      setUiSuccess('Seat type updated successfully.');
      fetchSeats(selectedRoom);
      setSelectedSeatDetails(null);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to update seat type.');
    }
  };

  // Bulk Actions
  const handleBulkToggleStatus = async (status: 'available' | 'maintenance') => {
    setUiError(null);
    setUiSuccess(null);
    try {
      const selectedSeatsList = seats.filter(s => selectedSeatIds.includes(s.id));
      await Promise.all(selectedSeatsList.map(s => apiClient.put(`/seats/${s.id}/status`, { status })));
      setUiSuccess(`Updated status to ${status} for ${selectedSeatsList.length} seats.`);
      setSelectedSeatIds([]);
      fetchSeats(selectedRoom);
    } catch (err: any) {
      setUiError('Failed to update status for some seats.');
    }
  };

  const handleBulkChangeType = async () => {
    if (!bulkTypeAssignId) return;
    setUiError(null);
    setUiSuccess(null);
    try {
      const selectedSeatsList = seats.filter(s => selectedSeatIds.includes(s.id));
      const seatNumbers = selectedSeatsList.map(s => s.seat_number).join(',');
      const res = await apiClient.put('/seats/bulk-type', {
        roomId: selectedRoom,
        seatTypeId: bulkTypeAssignId,
        specificSeats: seatNumbers
      });
      setUiSuccess(res.data.message || 'Seat types updated.');
      setSelectedSeatIds([]);
      setBulkTypeAssignId('');
      fetchSeats(selectedRoom);
    } catch (err: any) {
      setUiError('Failed to update seat types in bulk.');
    }
  };

  const handleBulkDelete = async () => {
    setUiError(null);
    setUiSuccess(null);
    try {
      const selectedSeatsList = seats.filter(s => selectedSeatIds.includes(s.id));
      const deletable = selectedSeatsList.filter(s => s.status !== 'occupied');
      if (deletable.length === 0) {
        setUiError('Cannot delete occupied seats. Please release them first.');
        setShowBulkDeleteConfirm(false);
        return;
      }
      await Promise.all(deletable.map(s => apiClient.delete(`/seats/${s.id}`)));
      setUiSuccess(`Successfully deleted ${deletable.length} seats.`);
      setSelectedSeatIds([]);
      fetchSeats(selectedRoom);
      setShowBulkDeleteConfirm(false);
    } catch (err: any) {
      setUiError('Failed to delete some seats.');
      setShowBulkDeleteConfirm(false);
    }
  };

  const handleBulkAssignShift = async () => {
    if (!bulkShiftAssignId) return;
    setUiError(null);
    setUiSuccess(null);
    try {
      const selectedSeatsList = seats.filter(s => selectedSeatIds.includes(s.id));
      const studentIds = selectedSeatsList.map(s => s.occupant_id).filter(id => id);
      if (studentIds.length === 0) {
        setUiError('None of the selected seats are occupied by students.');
        return;
      }
      await Promise.all(studentIds.map(id => apiClient.put(`/students/${id}`, { assignedShiftId: bulkShiftAssignId })));
      setUiSuccess(`Successfully assigned shift to ${studentIds.length} students.`);
      setSelectedSeatIds([]);
      setBulkShiftAssignId('');
      fetchSeats(selectedRoom);
    } catch (err) {
      setUiError('Failed to assign shift in bulk.');
    }
  };

  // Shift Editing Trigger
  const handleStartEditShift = (shift: any) => {
    setIsEditingShiftId(shift.id);
    setEditShiftData({
      name: shift.name,
      startTime: shift.start_time.substring(0, 5),
      endTime: shift.end_time.substring(0, 5),
    });
  };

  const handleSaveShift = async (shiftId: string) => {
    setUiError(null);
    setUiSuccess(null);
    try {
      await apiClient.put(`/admin/shifts/${shiftId}`, {
        name: editShiftData.name,
        startTime: editShiftData.startTime,
        endTime: editShiftData.endTime,
      });
      setUiSuccess('Shift timings updated successfully.');
      setIsEditingShiftId(null);
      fetchShifts(selectedBranch);
    } catch (err: any) {
      setUiError(err.response?.data?.message || 'Failed to update shift timings.');
    }
  };

  // Stats Calculations
  const totalSeatsCount = seats.length;
  const availableCount = seats.filter(s => s.status === 'available').length;
  const occupiedCount = seats.filter(s => s.status === 'occupied').length;
  const reservedCount = seats.filter(s => s.status === 'reserved').length;
  const maintenanceCount = seats.filter(s => s.status === 'maintenance').length;
  
  // Analytics Calculations
  const occupancyRate = totalSeatsCount ? Math.round((occupiedCount / totalSeatsCount) * 100) : 0;
  
  const occupancyChartData = [
    { name: 'Occupied', value: occupiedCount, color: '#ef4444' },
    { name: 'Available', value: availableCount, color: '#10b981' },
    { name: 'Reserved', value: reservedCount, color: '#3b82f6' },
    { name: 'Maintenance', value: maintenanceCount, color: '#f59e0b' }
  ].filter(d => d.value > 0);

  const shiftChartData = useMemo(() => {
    return shifts.map(s => {
      const activeInShift = students.filter(stu => stu.assigned_shift_id === s.id && stu.status === 'active').length;
      return {
        name: s.name,
        Students: activeInShift
      };
    });
  }, [shifts, students]);

  const floorChartData = useMemo(() => {
    return floors.map(f => {
      const activeOnFloor = students.filter(stu => stu.assigned_floor_id === f.id && stu.status === 'active').length;
      return {
        name: f.name,
        Students: activeOnFloor
      };
    });
  }, [floors, students]);

  const seatTypeChartData = useMemo(() => {
    return seatTypes.map(st => {
      const count = seats.filter(s => s.seat_type_id === st.id && s.status === 'occupied').length;
      return {
        name: st.name.replace('Category ', ''),
        value: count
      };
    }).filter(d => d.value > 0);
  }, [seatTypes, seats]);

  // Collapsible Notification Warnings Alert list
  const alertNotifications = useMemo(() => {
    const list: { id: string; type: 'warning' | 'info' | 'danger'; text: string; actionSeat?: any }[] = [];
    
    // 1. Maintenance alert
    seats.forEach(s => {
      if (s.status === 'maintenance') {
        list.push({
          id: `maint-${s.id}`,
          type: 'warning',
          text: `Seat ${s.seat_number} is under maintenance.`,
          actionSeat: s
        });
      }
    });

    // 2. Reserved seats not checked in (if no check-in today)
    const todayStr = new Date().toDateString();
    seats.forEach(s => {
      if (s.status === 'reserved') {
        const hasTodayLog = s.attendance_logs?.some((log: any) => new Date(log.check_in).toDateString() === todayStr);
        if (!hasTodayLog) {
          list.push({
            id: `res-${s.id}`,
            type: 'info',
            text: `Reserved seat ${s.seat_number} has not logged check-in today.`,
            actionSeat: s
          });
        }
      }
    });

    // 3. Vacant premium seats
    seats.forEach(s => {
      if (s.is_premium && s.status === 'available') {
        list.push({
          id: `prem-${s.id}`,
          type: 'info',
          text: `Premium seat ${s.seat_number} is vacant.`,
          actionSeat: s
        });
      }
    });

    // 4. Waiting List count
    if (waitingList.length > 0) {
      list.push({
        id: 'waiting-queue',
        type: 'warning',
        text: `${waitingList.length} student(s) waiting in queue for allocation.`
      });
    }

    return list;
  }, [seats, waitingList]);

  // Filtering Logic
  const filteredSeats = useMemo(() => {
    const selectedRoomObj = rooms.find(r => r.id === selectedRoom);
    const roomName = selectedRoomObj ? selectedRoomObj.name : '';

    return seats.filter(s => {
      // Seat Type Filter
      if (selectedSeatTypeFilter !== 'all' && s.seat_type_id !== selectedSeatTypeFilter) {
        return false;
      }

      // Search Query
      if (searchSeat) {
        const q = searchSeat.toLowerCase();
        const numMatch = s.seat_number?.toString().toLowerCase().includes(q);
        const typeMatch = s.type_name?.toLowerCase().includes(q);
        const nameMatch = s.occupant_name?.toLowerCase().includes(q);
        const idMatch = s.occupant_student_id?.toLowerCase().includes(q);
        const mobMatch = s.occupant_mobile?.toLowerCase().includes(q);
        const statusMatch = s.status?.toLowerCase().includes(q);
        if (!numMatch && !typeMatch && !nameMatch && !idMatch && !mobMatch && !statusMatch) {
          return false;
        }
      }

      // Quick Chips Filters
      if (quickFilters.length > 0) {
        for (const filter of quickFilters) {
          if (filter === 'available' && s.status !== 'available') return false;
          if (filter === 'occupied' && s.status !== 'occupied') return false;
          if (filter === 'reserved' && s.status !== 'reserved') return false;
          if (filter === 'maintenance' && s.status !== 'maintenance') return false;
          if (filter === 'premium' && !s.is_premium) return false;
          if (filter === 'ac' && !s.type_name?.toLowerCase().includes('ac')) return false;
          if (filter === 'window' && !s.type_name?.toLowerCase().includes('window')) return false;
          if (filter === 'silent' && !s.type_name?.toLowerCase().includes('silent') && !roomName.toLowerCase().includes('silent')) return false;
        }
      }

      return true;
    });
  }, [seats, selectedSeatTypeFilter, searchSeat, quickFilters, rooms, selectedRoom]);

  // Filter students for side drawer assignment
  const unassignedStudentsList = useMemo(() => {
    const list = students.filter(s => !s.assigned_seat_id && s.status === 'active');
    if (!studentSearchQuery) return list;
    const q = studentSearchQuery.toLowerCase();
    return list.filter(s => 
      s.name?.toLowerCase().includes(q) || 
      s.student_id_card?.toLowerCase().includes(q) || 
      s.mobile?.toLowerCase().includes(q)
    );
  }, [students, studentSearchQuery]);

  // Export functions
  const handleDownloadCSV = () => {
    const csvHeaders = ['Seat Number', 'Seat Type', 'Status', 'Occupant Name', 'Occupant ID Card', 'Amenities', 'Base Price'];
    const csvRows = filteredSeats.map(s => [
      s.seat_number,
      s.type_name || 'Standard',
      s.status,
      s.occupant_name || 'N/A',
      s.occupant_student_id || 'N/A',
      s.has_locker ? 'Locker' : 'None',
      s.base_price || '0'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [csvHeaders.join(','), ...csvRows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `seat_layout_${selectedRoom}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintLayout = () => {
    window.print();
  };

  const toggleQuickFilter = (filter: string) => {
    setQuickFilters(prev => 
      prev.includes(filter) ? prev.filter(f => f !== filter) : [...prev, filter]
    );
  };

  const toggleSelectSeat = (seatId: string) => {
    setSelectedSeatIds(prev => 
      prev.includes(seatId) ? prev.filter(id => id !== seatId) : [...prev, seatId]
    );
  };

  const toggleSelectAllSeats = () => {
    if (selectedSeatIds.length === filteredSeats.length) {
      setSelectedSeatIds([]);
    } else {
      setSelectedSeatIds(filteredSeats.map(s => s.id));
    }
  };

  const getInitials = (name: string) => {
    if (!name) return '';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6 pb-24">
      {/* 1. Statistics Cards Section */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {/* Card 1: Total */}
        <div className="p-5 rounded-2xl border transition-all hover:-translate-y-0.5 bg-gradient-to-br from-purple-200/60 to-purple-100/40 dark:bg-none dark:bg-purple-950/20 border-purple-200/60 dark:border-purple-500/20 text-purple-900 dark:text-white shadow-sm dark:shadow-[0_4px_20px_rgba(168,85,247,0.08)]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800/80 dark:text-purple-300">Total Seats</span>
            <div className="p-1.5 rounded-lg bg-purple-200/50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-400">
              <Grid className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-neutral-900 dark:text-white">
              <AnimatedCounter value={totalSeatsCount} />
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full overflow-hidden bg-purple-200/60 dark:bg-purple-950/40">
            <div className="h-full bg-purple-500 rounded-full" style={{ width: '100%' }} />
          </div>
        </div>

        {/* Card 2: Free */}
        <div className="p-5 rounded-2xl border transition-all hover:-translate-y-0.5 bg-gradient-to-br from-emerald-200/60 to-emerald-100/40 dark:bg-none dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-500/20 text-emerald-900 dark:text-white shadow-sm dark:shadow-[0_4px_20px_rgba(16,185,129,0.08)]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800/80 dark:text-emerald-300">Free Seats</span>
            <div className="p-1.5 rounded-lg bg-emerald-200/50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-800 dark:text-emerald-400">
              <AnimatedCounter value={availableCount} />
            </span>
            <span className="text-xs text-emerald-600/80 dark:text-emerald-300/80">
              {totalSeatsCount ? Math.round((availableCount / totalSeatsCount) * 100) : 0}%
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full overflow-hidden bg-emerald-200/60 dark:bg-emerald-950/40">
            <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${totalSeatsCount ? (availableCount / totalSeatsCount) * 100 : 0}%` }} />
          </div>
        </div>

        {/* Card 3: Occupied */}
        <div className="p-5 rounded-2xl border transition-all hover:-translate-y-0.5 bg-gradient-to-br from-rose-200/60 to-rose-100/40 dark:bg-none dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-500/20 text-rose-900 dark:text-white shadow-sm dark:shadow-[0_4px_20px_rgba(239,68,68,0.08)]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800/80 dark:text-rose-300">Occupied</span>
            <div className="p-1.5 rounded-lg bg-rose-200/50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-red-800 dark:text-rose-400">
              <AnimatedCounter value={occupiedCount} />
            </span>
            <span className="text-xs text-rose-600/80 dark:text-rose-300/80">
              {totalSeatsCount ? Math.round((occupiedCount / totalSeatsCount) * 100) : 0}%
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full overflow-hidden bg-rose-200/60 dark:bg-rose-950/40">
            <div className="h-full bg-red-500 rounded-full transition-all duration-500" style={{ width: `${totalSeatsCount ? (occupiedCount / totalSeatsCount) * 100 : 0}%` }} />
          </div>
        </div>

        {/* Card 4: Reserved */}
        <div className="p-5 rounded-2xl border transition-all hover:-translate-y-0.5 bg-gradient-to-br from-blue-200/60 to-blue-100/40 dark:bg-none dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-500/20 text-blue-900 dark:text-white shadow-sm dark:shadow-[0_4px_20px_rgba(59,130,246,0.08)]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800/80 dark:text-blue-300">Reserved</span>
            <div className="p-1.5 rounded-lg bg-blue-200/50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-800 dark:text-blue-400">
              <AnimatedCounter value={reservedCount} />
            </span>
            <span className="text-xs text-blue-600/80 dark:text-blue-300/80">
              {totalSeatsCount ? Math.round((reservedCount / totalSeatsCount) * 100) : 0}%
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full overflow-hidden bg-blue-200/60 dark:bg-blue-950/40">
            <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width: `${totalSeatsCount ? (reservedCount / totalSeatsCount) * 100 : 0}%` }} />
          </div>
        </div>

        {/* Card 5: Maintenance */}
        <div className="p-5 rounded-2xl border transition-all hover:-translate-y-0.5 bg-gradient-to-br from-amber-200/60 to-amber-100/40 dark:bg-none dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-500/20 text-amber-900 dark:text-white shadow-sm dark:shadow-[0_4px_20px_rgba(245,158,11,0.08)]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800/80 dark:text-amber-300">Maintenance</span>
            <div className="p-1.5 rounded-lg bg-amber-200/50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-800 dark:text-amber-400">
              <AnimatedCounter value={maintenanceCount} />
            </span>
            <span className="text-xs text-amber-600/80 dark:text-amber-300/80">
              {totalSeatsCount ? Math.round((maintenanceCount / totalSeatsCount) * 100) : 0}%
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full overflow-hidden bg-amber-200/60 dark:bg-amber-950/40">
            <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${totalSeatsCount ? (maintenanceCount / totalSeatsCount) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      {/* 2. Visual Analytics Section */}
      {mounted && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="md:col-span-3 p-6 rounded-3xl border flex flex-col md:flex-row gap-6 bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
            {/* Occupancy Semi-donut */}
            <div className="md:w-1/3 flex flex-col items-center justify-center border-r border-neutral-200 dark:border-white/5 pr-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Occupancy Rate</h4>
              <div className="relative w-40 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={occupancyChartData.length > 0 ? occupancyChartData : [{ name: 'Empty', value: 1, color: '#e5e7eb' }]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={75}
                      startAngle={180}
                      endAngle={0}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {occupancyChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                      {occupancyChartData.length === 0 && <Cell fill={isDark ? '#374151' : '#e5e7eb'} />}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-8">
                  <span className="text-3xl font-black text-neutral-900 dark:text-white">{occupancyRate}%</span>
                  <span className="text-[10px] text-neutral-400 uppercase font-bold tracking-wider">Occupied</span>
                </div>
              </div>
            </div>

            {/* Shift occupancy bar chart */}
            <div className="md:w-2/3 flex flex-col justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-4">Active Shift Distribution</h4>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={shiftChartData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <defs>
                      <linearGradient id="purpleGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.2}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" stroke={isDark ? '#9ca3af' : '#64748b'} fontSize={10} tickLine={false} />
                    <YAxis stroke={isDark ? '#9ca3af' : '#64748b'} fontSize={10} tickLine={false} />
                    <ChartTooltip 
                      contentStyle={{ 
                        backgroundColor: isDark ? '#0f172a' : '#ffffff', 
                        borderColor: isDark ? '#1e293b' : '#e2e8f0', 
                        color: isDark ? '#ffffff' : '#0f172a',
                        borderRadius: '12px' 
                      }} 
                    />
                    <Bar dataKey="Students" fill="url(#purpleGrad)" radius={[8, 8, 0, 0]} barSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Floor utilization donut */}
          <div className="p-6 rounded-3xl border flex flex-col justify-between bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-4">Floor Utilization</h4>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={floorChartData} layout="vertical" margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <XAxis type="number" stroke={isDark ? '#9ca3af' : '#64748b'} fontSize={10} tickLine={false} />
                  <YAxis type="category" dataKey="name" stroke={isDark ? '#9ca3af' : '#64748b'} fontSize={10} tickLine={false} />
                  <ChartTooltip 
                    contentStyle={{ 
                      backgroundColor: isDark ? '#0f172a' : '#ffffff', 
                      borderColor: isDark ? '#1e293b' : '#e2e8f0', 
                      color: isDark ? '#ffffff' : '#0f172a',
                      borderRadius: '12px' 
                    }} 
                  />
                  <Bar dataKey="Students" fill="#ec4899" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}



      {/* 4. Controls, Filters, Search Section */}
      <div className="p-6 rounded-3xl border space-y-4 bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
        {/* Navigation & Creation Selection Header */}
        <div className="flex flex-wrap items-center gap-4">
          {!user?.branchId && (
            <div className="space-y-1 min-w-[180px]">
              <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-primary" /> Active Branch
              </label>
              <SearchableSelect
                value={selectedBranch}
                onChange={(val) => setSelectedBranch(val)}
                options={
                  branches.length > 0
                    ? branches.map(b => ({ value: b.id, label: b.name }))
                    : [{ value: 'demo', label: 'Demo Library Hub' }]
                }
                placeholder="Select Branch"
              />
            </div>
          )}

          <div className="space-y-1 min-w-[150px]">
            <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-primary" /> Floor level
            </label>
            <SearchableSelect
              value={selectedFloor}
              onChange={(val) => setSelectedFloor(val)}
              disabled={!selectedBranch || floors.length === 0}
              options={floors.map(f => ({ value: f.id, label: f.name }))}
              placeholder={floors.length > 0 ? "Select Floor" : "No Floors"}
            />
          </div>

          <div className="space-y-1 min-w-[150px]">
            <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <DoorOpen className="w-3.5 h-3.5 text-primary" /> Room Name
            </label>
            <SearchableSelect
              value={selectedRoom}
              onChange={(val) => setSelectedRoom(val)}
              disabled={!selectedFloor || rooms.length === 0}
              options={rooms.map(r => ({ value: r.id, label: r.name }))}
              placeholder={rooms.length > 0 ? "Select Room" : "No Rooms"}
            />
          </div>

          <div className="space-y-1 min-w-[150px]">
            <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Grid className="w-3.5 h-3.5 text-primary" /> Seat Type Category
            </label>
            <SearchableSelect
              value={selectedSeatTypeFilter}
              onChange={(val) => setSelectedSeatTypeFilter(val)}
              options={[
                { value: 'all', label: 'All Seat Types' },
                ...seatTypes.map(t => ({ value: t.id, label: t.name }))
              ]}
              placeholder="Filter Type"
            />
          </div>

          {/* Quick Config Buttons */}
          <div className="ml-auto flex items-center gap-2 pt-4">
            <button 
              onClick={() => setShowBulkUpdateType(true)}
              disabled={seats.length === 0}
              className="px-3 py-2 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-white text-xs font-semibold rounded-xl hover:bg-neutral-50 dark:hover:bg-white/5 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Settings className="w-3.5 h-3.5 text-accent-pink" />
              <span>Bulk Seat Types</span>
            </button>
            <button 
              onClick={() => setShowBulkGen(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Seats</span>
            </button>
          </div>
        </div>

        {/* Success / Error Messages */}
        {(uiError || uiSuccess) && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2 pt-2">
            {uiError && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-300 text-xs flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-red-500 shrink-0" />
                <span>{uiError}</span>
              </div>
            )}
            {uiSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-300 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{uiSuccess}</span>
              </div>
            )}
          </motion.div>
        )}

        <hr className="border-neutral-200 dark:border-white/5" />

        {/* Searching & Filter Chips & Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-64">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search seat, student, ID, status..."
                value={searchSeat}
                onChange={(e) => setSearchSeat(e.target.value)}
                className="block w-full pl-9 pr-3 py-2 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/50 text-xs"
              />
            </div>

            {/* Multi-Select Toggle */}
            <button
              onClick={() => {
                setMultiSelectMode(!multiSelectMode);
                setSelectedSeatIds([]);
              }}
              className={`px-3 py-2 border text-xs font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer ${
                multiSelectMode
                  ? 'bg-purple-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400'
                  : 'border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-white/5'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{multiSelectMode ? 'Cancel Bulk Selection' : 'Multi-select Mode'}</span>
            </button>

            {/* Layout width slider */}
            <div className="flex items-center gap-2 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs">
              <Sliders className="w-3.5 h-3.5 text-neutral-400" />
              <span className="text-[10px] uppercase font-bold text-neutral-400">Columns: {layoutCols}</span>
              <input 
                type="range" 
                min={4} 
                max={16} 
                value={layoutCols}
                onChange={(e) => {
                  const cols = Number(e.target.value);
                  setLayoutCols(cols);
                  localStorage.setItem(`room_cols_${selectedRoom}`, String(cols));
                }}
                className="w-16 accent-primary cursor-pointer"
              />
            </div>
          </div>

          {/* Export Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadCSV}
              disabled={seats.length === 0}
              className="p-2 border border-neutral-200 dark:border-white/10 rounded-xl hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-500 dark:text-slate-300 transition cursor-pointer disabled:opacity-50"
              title="Download CSV layout"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={handlePrintLayout}
              disabled={seats.length === 0}
              className="p-2 border border-neutral-200 dark:border-white/10 rounded-xl hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-500 dark:text-slate-300 transition cursor-pointer disabled:opacity-50"
              title="Print layout PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Filter Chips list */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] font-black uppercase text-neutral-400 tracking-wider mr-1">Quick Filters:</span>
          {[
            { id: 'premium', label: 'Premium', color: 'bg-purple-500' },
            { id: 'ac', label: 'AC Cabin', color: 'bg-sky-500' },
            { id: 'window', label: 'Window Side', color: 'bg-indigo-500' },
            { id: 'silent', label: 'Silent Zone', color: 'bg-teal-500' }
          ].map(chip => {
            const active = quickFilters.includes(chip.id);
            return (
              <button
                key={chip.id}
                onClick={() => toggleQuickFilter(chip.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border transition-all flex items-center gap-1.5 cursor-pointer ${
                  active 
                    ? 'bg-primary border-primary text-white' 
                    : 'bg-neutral-50 border-neutral-200 text-neutral-500 hover:bg-neutral-100 dark:bg-white/3 dark:border-white/5 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : chip.color}`} />
                <span>{chip.label}</span>
              </button>
            );
          })}
          {quickFilters.length > 0 && (
            <button
              onClick={() => setQuickFilters([])}
              className="text-[9px] font-bold text-neutral-400 hover:text-neutral-600 dark:hover:text-white underline cursor-pointer ml-1"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* 5. Interactive Seat Layout Grid Map */}
      <div className="p-6 rounded-3xl border print:p-0 print:border-none print:shadow-none bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
        <div className="flex items-center justify-between gap-4 mb-6 print:hidden">
          <div>
            <h3 className="text-base font-black text-neutral-900 dark:text-white">Structured Seat Grid Layout</h3>
            <p className="text-xs text-neutral-500 dark:text-slate-400">Classroom style layout configuration with real-time occupancy updates.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-[10px] uppercase font-bold text-neutral-400">Layout Shift:</span>
              <select
                value={selectedShiftFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedShiftFilter(val);
                  if (selectedRoom) {
                    fetchSeats(selectedRoom, val);
                  }
                }}
                className="bg-transparent border-none text-xs font-bold text-neutral-700 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="all">Currently Active Shift</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)})
                  </option>
                ))}
              </select>
            </div>
            {multiSelectMode && (
              <button
                onClick={toggleSelectAllSeats}
                className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[10px] font-bold uppercase rounded-xl text-neutral-600 dark:text-slate-300 cursor-pointer"
              >
                {selectedSeatIds.length === filteredSeats.length ? 'Deselect All' : 'Select All'}
              </button>
            )}
          </div>
        </div>

        {seats.length === 0 ? (
          <div className="h-64 border border-dashed border-neutral-200 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 gap-2">
            <Grid className="w-10 h-10 animate-pulse text-neutral-300 dark:text-slate-700" />
            <p className="text-sm font-semibold">No seats configured in this room context yet.</p>
            <button 
              onClick={() => setShowBulkGen(true)}
              className="text-xs text-primary hover:underline font-bold"
            >
              Generate your first seats grid layout
            </button>
          </div>
        ) : filteredSeats.length === 0 ? (
          <div className="h-64 border border-dashed border-neutral-200 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 gap-2">
            <Search className="w-10 h-10 text-neutral-300 dark:text-slate-700" />
            <p className="text-sm font-semibold">No seats match the search or filter criteria.</p>
            <button 
              onClick={() => { setQuickFilters([]); setSearchSeat(''); setSelectedSeatTypeFilter('all'); }}
              className="text-xs text-primary hover:underline font-bold"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div 
            className="grid gap-4 p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 overflow-x-auto min-w-full"
            style={{ 
              gridTemplateColumns: `repeat(${layoutCols}, minmax(100px, 1fr))` 
            }}
          >
            {filteredSeats.map((seat) => {
              const isSelected = selectedSeatIds.includes(seat.id);
              const isLocked = lockedSeatIds.includes(seat.id);
              
              // Status Styling
              let statusBorder = 'border-neutral-200 dark:border-white/5 bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300 hover:shadow-md';
              let statusIndicator = 'bg-neutral-300';
              
              if (seat.status === 'occupied') {
                statusBorder = 'border-red-500/20 bg-red-500/5 text-neutral-800 dark:text-red-100 hover:shadow-red-500/10 hover:shadow-md';
                statusIndicator = 'bg-red-500';
              } else if (seat.status === 'reserved') {
                statusBorder = 'border-blue-500/20 bg-blue-500/5 text-neutral-800 dark:text-blue-100 hover:shadow-blue-500/10 hover:shadow-md';
                statusIndicator = 'bg-blue-500';
              } else if (seat.status === 'maintenance') {
                statusBorder = 'border-amber-500/20 bg-amber-500/5 text-neutral-800 dark:text-amber-200 hover:shadow-amber-500/10 hover:shadow-md';
                statusIndicator = 'bg-amber-500';
              } else if (seat.status === 'available') {
                statusBorder = 'border-emerald-500/20 bg-emerald-500/5 text-neutral-800 dark:text-emerald-100 hover:shadow-emerald-500/10 hover:shadow-md';
                statusIndicator = 'bg-emerald-500';
              }

              if (isLocked) {
                statusBorder = 'border-neutral-400 bg-neutral-100 dark:bg-slate-800 text-neutral-400 opacity-60';
              }

              return (
                <div 
                  key={seat.id} 
                  className="relative"
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredSeat(seat);
                    setTooltipPos({
                      x: rect.left + rect.width / 2,
                      y: rect.top - 8
                    });
                  }}
                  onMouseLeave={() => setHoveredSeat(null)}
                >
                  <button
                    onClick={() => {
                      if (multiSelectMode) {
                        toggleSelectSeat(seat.id);
                      } else {
                        setSelectedSeatDetails(seat);
                      }
                    }}
                    className={`w-full h-20 border rounded-2xl flex flex-col items-center justify-between p-3.5 transition-all duration-200 cursor-pointer ${statusBorder} ${
                      isSelected ? 'ring-2 ring-primary ring-offset-2 dark:ring-offset-slate-950 scale-[0.98]' : ''
                    }`}
                  >
                    {/* Top Row: Seat Number & Lock/Select State */}
                    <div className="w-full flex items-center justify-between">
                      <span className="font-extrabold text-sm tracking-tight">{seat.seat_number}</span>
                      <div className="flex items-center gap-1">
                        {isLocked && <Lock className="w-3 h-3 text-neutral-400 shrink-0" />}
                        {seat.has_locker && <Bookmark className="w-3 h-3 text-purple-400 shrink-0" />}
                        <span className={`w-2 h-2 rounded-full ${statusIndicator}`} />
                      </div>
                    </div>

                    {/* Bottom Row: Seat Type & Student Initials */}
                    <div className="w-full flex items-center justify-between gap-1 mt-2">
                      <span className="text-[9px] font-bold opacity-60 tracking-wider truncate uppercase max-w-[40%]">
                        {seat.type_name?.replace('Category ', '') || 'Standard'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Tiny Shift Indicators */}
                        <div className="flex items-center gap-0.5" title="Allocations per Shift">
                          {shifts.map((s: any) => {
                            const hasAllocation = seat.allocations?.some((a: any) => a.shift_id === s.id);
                            const isActive = s.id === activeShiftId;
                            return (
                              <span 
                                key={s.id} 
                                className={`w-1.5 h-1.5 rounded-full ${
                                  hasAllocation 
                                    ? (isActive ? 'bg-primary scale-110 ring-1 ring-primary/45' : 'bg-neutral-400 dark:bg-slate-500')
                                    : 'border border-neutral-300 dark:border-slate-700 bg-transparent'
                                }`}
                                title={`${s.name}: ${hasAllocation ? 'Assigned' : 'Available'}`}
                              />
                            );
                          })}
                        </div>
                        {seat.status === 'occupied' && seat.occupant_name && (
                          <div className="w-5 h-5 rounded-full bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center text-[9px] font-black shrink-0" title={seat.occupant_name}>
                            {getInitials(seat.occupant_name)}
                          </div>
                        )}
                        {seat.status === 'reserved' && seat.occupant_name && (
                          <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-[9px] font-black shrink-0" title={seat.occupant_name}>
                            {getInitials(seat.occupant_name)}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Multi-select check icon */}
                  {multiSelectMode && (
                    <div className="absolute top-2 left-2 z-10">
                      <input 
                        type="checkbox" 
                        checked={isSelected}
                        onChange={() => toggleSelectSeat(seat.id)}
                        className="accent-primary w-4 h-4 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. Shift Schedules Interactive Editable Cards */}
      <div className="p-6 rounded-3xl border space-y-4 bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
        <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
          <CalendarRange className="w-5 h-5 text-primary" /> Shift Schedule Configuration
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {shifts.map((s) => {
            const isEditing = isEditingShiftId === s.id;
            const activeInShift = seats.filter(seat => seat.allocations?.some((a: any) => a.shift_id === s.id)).length;
            const occupancyPct = seats.length ? Math.round((activeInShift / seats.length) * 100) : 0;

            return (
              <div key={s.id} className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-3 flex flex-col justify-between">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold uppercase text-neutral-400">Shift Name</label>
                      <input 
                        type="text"
                        value={editShiftData.name}
                        onChange={(e) => setEditShiftData(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold uppercase text-neutral-400">Start Time</label>
                        <input 
                          type="time"
                          value={editShiftData.startTime}
                          onChange={(e) => setEditShiftData(prev => ({ ...prev, startTime: e.target.value }))}
                          className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-900 dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold uppercase text-neutral-400">End Time</label>
                        <input 
                          type="time"
                          value={editShiftData.endTime}
                          onChange={(e) => setEditShiftData(prev => ({ ...prev, endTime: e.target.value }))}
                          className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-xs text-neutral-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleSaveShift(s.id)}
                        className="w-1/2 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        onClick={() => setIsEditingShiftId(null)}
                        className="w-1/2 py-1.5 border border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-slate-300 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <div className="flex justify-between items-start">
                        <span className="font-extrabold text-sm text-neutral-800 dark:text-white">{s.name}</span>
                        <button
                          onClick={() => handleStartEditShift(s)}
                          className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-white/5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition cursor-pointer"
                          title="Edit shift timing"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[10px] text-neutral-400 dark:text-slate-400 uppercase font-black tracking-widest">
                        {formatTime12h(s.start_time)} - {formatTime12h(s.end_time)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-neutral-200 dark:border-white/5 text-center">
                      <div className="flex flex-col">
                        <span className="text-[10px] text-neutral-400 uppercase font-bold">Occupancy</span>
                        <span className="text-sm font-black text-neutral-800 dark:text-white">{occupancyPct}%</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-neutral-400 uppercase font-bold">Active</span>
                        <span className="text-sm font-black text-neutral-800 dark:text-white">{activeInShift}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-neutral-400 uppercase font-bold">Total Seats</span>
                        <span className="text-sm font-black text-neutral-800 dark:text-white">{seats.length}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
          {shifts.length === 0 && (
            <div className="md:col-span-3 text-center py-8 text-xs text-neutral-400">
              No shifts configured for this branch.
            </div>
          )}
        </div>
      </div>

      {/* 7. Slide-In Side Action Drawer */}
      <AnimatePresence>
        {selectedSeatDetails && (
          <>
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSeatDetails(null)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm print:hidden"
            />
            {/* Slide drawer panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 z-50 h-full w-full sm:w-[480px] border-l shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between print:hidden bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white"
            >
              <div className="space-y-6">
                {/* Header */}
                <div className="flex justify-between items-start border-b border-neutral-200 dark:border-white/5 pb-4">
                  <div>
                    <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
                      <Grid className="w-5 h-5 text-primary" /> Seat {selectedSeatDetails.seat_number} Configuration
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-slate-400">Manage allocations, status, and categories.</p>
                  </div>
                  <button 
                    onClick={() => setSelectedSeatDetails(null)}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-400 hover:text-neutral-800 dark:hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-neutral-200 dark:border-white/5 p-0.5 bg-neutral-50 dark:bg-slate-950 rounded-xl">
                  {(['details', 'occupant', 'action'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setDrawerTab(tab)}
                      className={`w-1/3 py-2 text-xs font-bold rounded-lg uppercase tracking-wider transition cursor-pointer ${
                        drawerTab === tab
                          ? 'bg-gradient-to-r from-primary to-accent-pink text-white shadow-sm'
                          : 'text-neutral-500 hover:text-neutral-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Tab content 1: Details */}
                {drawerTab === 'details' && (
                  <div className="space-y-4">
                    <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-3.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400 font-bold uppercase tracking-wider">Seat Category</span>
                        <span className="text-neutral-900 dark:text-white font-extrabold">{selectedSeatDetails.type_name || 'Standard'}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400 font-bold uppercase tracking-wider">Locker Amenities</span>
                        <span className="text-neutral-900 dark:text-white font-extrabold">
                          {selectedSeatDetails.has_locker ? '🔒 Locker Included' : 'No Locker'}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400 font-bold uppercase tracking-wider">Zone Placement</span>
                        <span className="text-neutral-900 dark:text-white font-extrabold">
                          {selectedSeatDetails.is_premium ? '⭐ Premium Zone' : 'Standard Zone'}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400 font-bold uppercase tracking-wider">Base Rate</span>
                        <span className="text-neutral-900 dark:text-white font-extrabold">₹{selectedSeatDetails.base_price || 0}/month</span>
                      </div>
                      <div className="flex justify-between text-xs items-center">
                        <span className="text-neutral-400 font-bold uppercase tracking-wider">Current Status</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          selectedSeatDetails.status === 'available' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' :
                          selectedSeatDetails.status === 'occupied' ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20' :
                          selectedSeatDetails.status === 'reserved' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20' :
                          'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                        }`}>
                          {selectedSeatDetails.status}
                        </span>
                      </div>
                    </div>

                    {/* Quick Toggles */}
                    <div className="space-y-2">
                      <button
                        onClick={() => handleToggleMaintenance(selectedSeatDetails)}
                        className="w-full py-2.5 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white bg-white dark:bg-slate-800 rounded-xl text-xs font-bold hover:bg-neutral-50 dark:hover:bg-slate-700 transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{selectedSeatDetails.status === 'maintenance' ? '🛠️ Mark as Available' : '🛠️ Mark as Maintenance'}</span>
                      </button>
                      <button
                        onClick={() => handleToggleLock(selectedSeatDetails.id)}
                        className="w-full py-2.5 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white bg-white dark:bg-slate-800 rounded-xl text-xs font-bold hover:bg-neutral-50 dark:hover:bg-slate-700 transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {lockedSeatIds.includes(selectedSeatDetails.id) ? (
                          <>
                            <Unlock className="w-4 h-4 text-emerald-500" />
                            <span>Unlock Seat</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 text-neutral-400" />
                            <span>Lock Seat</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Danger delete section */}
                    <div className="pt-4 border-t border-neutral-200 dark:border-white/5 space-y-2">
                      {showDeleteConfirm ? (
                        <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 space-y-3">
                          <span className="text-xs font-bold text-red-500 block">Verify Deletion</span>
                          <p className="text-[11px] text-neutral-500 dark:text-slate-400">This action will delete seat {selectedSeatDetails.seat_number} permanently.</p>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDeleteSeat(selectedSeatDetails.id)}
                              className="w-1/2 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setShowDeleteConfirm(false)}
                              className="w-1/2 py-2 border border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowDeleteConfirm(true)}
                          disabled={selectedSeatDetails.status === 'occupied'}
                          className="w-full py-2.5 bg-red-500/5 hover:bg-red-500/10 border border-red-500/25 text-red-500 text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete Seat</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab content 2: Occupant info */}
                {drawerTab === 'occupant' && (
                  <div className="space-y-6">
                    {/* List of All Shift Allocations */}
                    <div className="space-y-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">All Shift Allocations</span>
                      {selectedSeatDetails.allocations && selectedSeatDetails.allocations.length > 0 ? (
                        <div className="space-y-2">
                          {selectedSeatDetails.allocations.map((alloc: any) => (
                            <div key={alloc.allocation_id} className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl text-xs flex items-center justify-between gap-4 animate-fadeIn">
                              <div>
                                <p className="font-extrabold text-neutral-900 dark:text-white">{alloc.student_name} ({alloc.student_id_card})</p>
                                <p className="text-[10px] text-neutral-400 font-bold mt-0.5 uppercase">{alloc.shift_name} ({alloc.start_time.substring(0, 5)} - {alloc.end_time.substring(0, 5)})</p>
                              </div>
                              <button
                                onClick={async () => {
                                  if (confirm(`Are you sure you want to release ${alloc.student_name} from the ${alloc.shift_name} on seat ${selectedSeatDetails.seat_number}?`)) {
                                    setUiError(null);
                                    setUiSuccess(null);
                                    try {
                                      await apiClient.put(`/students/${alloc.student_id}`, { assignedSeatId: null });
                                      setUiSuccess(`Successfully released student from seat.`);
                                      fetchSeats(selectedRoom);
                                    } catch (err: any) {
                                      setUiError(err.response?.data?.message || 'Failed to release student.');
                                    }
                                  }
                                }}
                                className="p-1.5 rounded-lg border border-rose-500/20 hover:bg-rose-500/10 text-rose-500 transition cursor-pointer shrink-0"
                                title="Release student"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-400 italic">No students assigned to any shifts on this seat.</p>
                      )}
                    </div>

                    {/* Current Shift Occupant Details */}
                    {selectedSeatDetails.occupant_id ? (
                      <div className="space-y-4 pt-4 border-t border-neutral-200 dark:border-white/5">
                        <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">Current Shift Occupant Details ({selectedSeatDetails.occupant_shift_name})</span>
                        <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-3">
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-400 font-bold uppercase tracking-wider">Occupant Name</span>
                            <span className="text-neutral-900 dark:text-white font-extrabold">{selectedSeatDetails.occupant_name}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-400 font-bold uppercase tracking-wider">ID Card</span>
                            <span className="text-neutral-900 dark:text-white font-extrabold">{selectedSeatDetails.occupant_student_id}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-400 font-bold uppercase tracking-wider">Mobile Number</span>
                            <span className="text-neutral-900 dark:text-white font-extrabold">{selectedSeatDetails.occupant_mobile}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-400 font-bold uppercase tracking-wider">Email</span>
                            <span className="text-neutral-900 dark:text-white font-extrabold">{selectedSeatDetails.occupant_email || 'N/A'}</span>
                          </div>
                        </div>

                        {/* Recent check-ins logs */}
                        <div className="space-y-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">Recent Check-In History</span>
                          {selectedSeatDetails.attendance_logs && selectedSeatDetails.attendance_logs.length > 0 ? (
                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                              {selectedSeatDetails.attendance_logs.map((log: any) => (
                                <div key={log.id} className="p-3 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl text-xs space-y-1">
                                  <div className="flex justify-between font-bold text-neutral-800 dark:text-white">
                                    <span>{new Date(log.check_in).toLocaleDateString()}</span>
                                    <span className="uppercase text-primary">{log.status}</span>
                                  </div>
                                  <div className="flex justify-between text-neutral-500 text-[10px]">
                                    <span>Check-in: {new Date(log.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    <span>Check-out: {log.check_out ? new Date(log.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Still In'}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-neutral-400 italic">No attendance records logged for today.</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-8 border border-dashed border-neutral-200 dark:border-white/10 rounded-2xl text-center text-xs text-neutral-500 space-y-2">
                        <Users className="w-8 h-8 mx-auto opacity-40 text-neutral-400" />
                        <p>No student assigned to this seat during the currently viewed shift.</p>
                        <button
                          onClick={() => setDrawerTab('action')}
                          className="text-primary font-bold hover:underline cursor-pointer"
                        >
                          Assign Student Now
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab content 3: Action Forms */}
                {drawerTab === 'action' && (
                  <div className="space-y-4">
                    {/* Assign Student Form */}
                    {selectedSeatDetails.status !== 'maintenance' ? (
                      <form onSubmit={handleAssignStudent} className="p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-4">
                        <span className="text-xs font-extrabold text-neutral-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <UserPlus className="w-4 h-4 text-primary" /> Assign Student to Seat
                        </span>
                        
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-neutral-400 uppercase">Search Student</label>
                          <input 
                            type="text"
                            placeholder="Type student name or ID..."
                            value={studentSearchQuery}
                            onChange={(e) => setStudentSearchQuery(e.target.value)}
                            className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-neutral-400 uppercase">Select Student</label>
                          <select 
                            value={assignStudentId}
                            onChange={(e) => setAssignStudentId(e.target.value)}
                            required
                            className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                          >
                            <option value="">-- Choose Student --</option>
                            {unassignedStudentsList.map(s => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.student_id_card || s.mobile})
                              </option>
                            ))}
                          </select>
                          <span className="text-[9px] text-neutral-400 mt-1 block">Only showing active students without a current seat.</span>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-neutral-400 uppercase">Select Shift</label>
                          <select 
                            value={assignShiftId}
                            onChange={(e) => setAssignShiftId(e.target.value)}
                            required
                            className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                          >
                            <option value="">-- Choose Shift --</option>
                            {shifts.map(s => (
                              <option key={s.id} value={s.id}>{s.name} ({s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)})</option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2 bg-gradient-to-r from-primary to-accent-pink text-white rounded-xl text-xs font-bold cursor-pointer"
                        >
                          Confirm Seat Allocation
                        </button>
                      </form>
                    ) : (
                      <div className="p-4 rounded-xl bg-amber-500/10 text-amber-600 text-xs border border-amber-500/20">
                        Seat must not be under maintenance to allocate students.
                      </div>
                    )}

                    {/* Change Seat Type Form */}
                    <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-3">
                      <span className="text-xs font-extrabold text-neutral-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                        <Sliders className="w-4 h-4 text-accent-pink" /> Change Seat Type
                      </span>
                      <div className="space-y-2">
                        {seatTypes.map(t => (
                          <button
                            key={t.id}
                            onClick={() => handleChangeSeatType(t.id)}
                            className={`w-full p-2.5 border rounded-xl text-left text-xs transition flex justify-between items-center cursor-pointer ${
                              selectedSeatDetails.seat_type_id === t.id
                                ? 'bg-primary/5 border-primary text-primary font-bold'
                                : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/5 hover:bg-neutral-50 dark:hover:bg-white/5'
                            }`}
                          >
                            <span>{t.name}</span>
                            <span className="font-bold">₹{t.base_price}/mo</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex gap-2 border-t border-neutral-200 dark:border-white/5 pt-4">
                <button 
                  onClick={() => setSelectedSeatDetails(null)}
                  className="w-full py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Close Panel
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* 8. Floating Multi-Select Bulk Actions Bar */}
      <AnimatePresence>
        {multiSelectMode && selectedSeatIds.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-4xl px-4 print:hidden"
          >
            <div className="p-4 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl flex flex-wrap items-center justify-between gap-4 text-white">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-[10px] font-black">{selectedSeatIds.length}</span>
                <span className="text-xs font-bold">Seats Selected</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Toggles status */}
                <button
                  onClick={() => handleBulkToggleStatus('available')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Available
                </button>
                <button
                  onClick={() => handleBulkToggleStatus('maintenance')}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Maintenance
                </button>

                {/* Change Type select */}
                <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs">
                  <select 
                    value={bulkTypeAssignId}
                    onChange={(e) => setBulkTypeAssignId(e.target.value)}
                    className="bg-transparent text-white text-xs focus:outline-none max-w-[120px]"
                  >
                    <option value="" className="bg-slate-900">-- Set Category --</option>
                    {seatTypes.map(t => (
                      <option key={t.id} value={t.id} className="bg-slate-900">{t.name}</option>
                    ))}
                  </select>
                  {bulkTypeAssignId && (
                    <button onClick={handleBulkChangeType} className="p-1 text-emerald-400 font-bold hover:text-emerald-300">
                      Apply
                    </button>
                  )}
                </div>

                {/* Assign Shift select */}
                <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs">
                  <select 
                    value={bulkShiftAssignId}
                    onChange={(e) => setBulkShiftAssignId(e.target.value)}
                    className="bg-transparent text-white text-xs focus:outline-none max-w-[120px]"
                  >
                    <option value="" className="bg-slate-900">-- Set Shift --</option>
                    {shifts.map(s => (
                      <option key={s.id} value={s.id} className="bg-slate-900">{s.name}</option>
                    ))}
                  </select>
                  {bulkShiftAssignId && (
                    <button onClick={handleBulkAssignShift} className="p-1 text-emerald-400 font-bold hover:text-emerald-300">
                      Apply
                    </button>
                  )}
                </div>

                {/* Delete button */}
                {showBulkDeleteConfirm ? (
                  <div className="flex items-center gap-1 bg-red-950/40 border border-red-500/20 rounded-lg p-0.5">
                    <button onClick={handleBulkDelete} className="px-2 py-1 bg-red-600 rounded text-xs font-bold">Yes</button>
                    <button onClick={() => setShowBulkDeleteConfirm(false)} className="px-2 py-1 text-xs">No</button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowBulkDeleteConfirm(true)}
                    className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 9. Bulk Seat Generation Modal Overlay */}
      {showBulkGen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            onClick={() => setShowBulkGen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" /> Premium Bulk Seat Generator
              </h3>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-1">Specify layout dimensions to populate the room grid layout automatically.</p>
            </div>

            <form onSubmit={handleBulkGenerate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Default Seat Type</label>
                  <SearchableSelect
                    value={bulkData.seatTypeId}
                    onChange={(val) => setBulkData(prev => ({ ...prev, seatTypeId: val }))}
                    options={
                      seatTypes.length > 0
                        ? seatTypes.map(t => ({ value: t.id, label: t.name }))
                        : [
                            { value: '1', label: 'AC Premium with Locker' },
                            { value: '2', label: 'AC Standard' }
                          ]
                    }
                    placeholder="Select Type"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Seat Prefix</label>
                  <input 
                    type="text" 
                    required 
                    value={bulkData.prefix}
                    onChange={(e) => setBulkData(prev => ({ ...prev, prefix: e.target.value }))}
                    className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white" 
                    placeholder="e.g. GF"
                  />
                </div>
              </div>

              {/* Rows and columns dimension setup */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Number of Rows</label>
                  <input 
                    type="number" 
                    required 
                    min={1}
                    max={12}
                    value={bulkData.rows}
                    onChange={(e) => setBulkData(prev => ({ ...prev, rows: Number(e.target.value) }))}
                    className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Number of Columns</label>
                  <input 
                    type="number" 
                    required 
                    min={1}
                    max={16}
                    value={bulkData.cols}
                    onChange={(e) => setBulkData(prev => ({ ...prev, cols: Number(e.target.value) }))}
                    className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Starting Number</label>
                <input 
                  type="number" 
                  required 
                  min={1}
                  value={bulkData.startNumber}
                  onChange={(e) => setBulkData(prev => ({ ...prev, startNumber: Number(e.target.value) }))}
                  className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-neutral-200 dark:border-white/5">
                <button 
                  type="button" 
                  onClick={() => setShowBulkGen(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-neutral-200 dark:border-white/5 text-xs text-neutral-500 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm & Generate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10. Bulk Seat Type Assigner Modal Overlay */}
      {showBulkUpdateType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            onClick={() => setShowBulkUpdateType(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div>
              <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-accent-pink" /> Bulk Seat Type Assigner
              </h3>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-1">Assign seat types to multiple seats in this room.</p>
            </div>

            <form onSubmit={handleBulkUpdateType} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Target Seat Type</label>
                <SearchableSelect
                  value={bulkTypeData.seatTypeId}
                  onChange={(val) => setBulkTypeData(prev => ({ ...prev, seatTypeId: val }))}
                  options={
                    seatTypes.length > 0
                      ? seatTypes.map(t => ({ value: t.id, label: `${t.name} (₹${t.base_price}/mo)` }))
                      : [{ value: '', label: 'No seat types available' }]
                  }
                  placeholder="Select Target Seat Type"
                />
              </div>

              {/* Assignment Mode Tabs */}
              <div className="grid grid-cols-2 p-1 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBulkTypeData(prev => ({ ...prev, mode: 'range' }))}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    bulkTypeData.mode === 'range' 
                      ? 'bg-gradient-to-r from-primary to-accent-pink text-white shadow' 
                      : 'text-neutral-500 dark:text-slate-400'
                  }`}
                >
                  Range Allocation
                </button>
                <button
                  type="button"
                  onClick={() => setBulkTypeData(prev => ({ ...prev, mode: 'specific' }))}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    bulkTypeData.mode === 'specific' 
                      ? 'bg-gradient-to-r from-primary to-accent-pink text-white shadow' 
                      : 'text-neutral-500 dark:text-slate-400'
                  }`}
                >
                  Specific Seats
                </button>
              </div>

              {bulkTypeData.mode === 'range' ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Seat Prefix</label>
                      <input 
                        type="text" 
                        required={bulkTypeData.mode === 'range'}
                        value={bulkTypeData.prefix}
                        onChange={(e) => setBulkTypeData(prev => ({ ...prev, prefix: e.target.value }))}
                        className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white" 
                        placeholder="e.g. GF"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Start Number</label>
                      <input 
                        type="number" 
                        required={bulkTypeData.mode === 'range'}
                        min={1}
                        value={bulkTypeData.startNumber}
                        onChange={(e) => setBulkTypeData(prev => ({ ...prev, startNumber: Number(e.target.value) }))}
                        className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">End Number</label>
                    <input 
                      type="number" 
                      required={bulkTypeData.mode === 'range'}
                      min={1}
                      value={bulkTypeData.endNumber}
                      onChange={(e) => setBulkTypeData(prev => ({ ...prev, endNumber: Number(e.target.value) }))}
                      className="w-full bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Comma Separated Seats</label>
                  <textarea 
                    required={bulkTypeData.mode === 'specific'}
                    value={bulkTypeData.specificSeats}
                    onChange={(e) => setBulkTypeData(prev => ({ ...prev, specificSeats: e.target.value }))}
                    className="w-full h-24 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl p-3 text-xs text-neutral-900 dark:text-white resize-none focus:outline-none focus:ring-1 focus:ring-primary/50" 
                    placeholder="e.g. GF001, GF005, GF012"
                  />
                  <p className="text-[10px] text-neutral-400">Provide exact, case-sensitive seat numbers separated by commas.</p>
                </div>
              )}

              <div className="flex items-center gap-3 pt-4 border-t border-neutral-200 dark:border-white/5">
                <button 
                  type="button" 
                  onClick={() => setShowBulkUpdateType(false)}
                  className="w-1/2 py-2 px-4 rounded-xl border border-neutral-200 dark:border-white/5 text-xs text-neutral-500 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="w-1/2 py-2 px-4 rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold cursor-pointer"
                >
                  Apply Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive custom hover tooltip */}
      {hoveredSeat && (
        <div 
          className="fixed z-50 w-56 p-3 bg-slate-900 border border-white/10 rounded-xl shadow-xl text-white text-[11px] space-y-2 pointer-events-none -translate-x-1/2 -translate-y-full"
          style={{ 
            left: `${tooltipPos.x}px`, 
            top: `${tooltipPos.y}px` 
          }}
        >
          <div className="flex justify-between border-b border-white/5 pb-1">
            <span className="font-extrabold text-xs">Seat {hoveredSeat.seat_number}</span>
            <span className="uppercase text-[9px] font-black opacity-80">{hoveredSeat.status}</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="opacity-60">Category:</span>
              <span className="font-medium">{hoveredSeat.type_name || 'Standard'}</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-60">Price:</span>
              <span className="font-medium">₹{hoveredSeat.base_price}/mo</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-60">Locker:</span>
              <span className="font-medium">{hoveredSeat.has_locker ? 'Yes' : 'No'}</span>
            </div>
            {hoveredSeat.occupant_name && (
              <div className="pt-1.5 border-t border-white/5 space-y-1">
                <div className="flex justify-between text-primary font-bold">
                  <span>Occupant:</span>
                  <span className="truncate max-w-[120px]">{hoveredSeat.occupant_name}</span>
                </div>
                <div className="flex justify-between text-[10px] opacity-80">
                  <span>ID:</span>
                  <span>{hoveredSeat.occupant_student_id}</span>
                </div>
                {hoveredSeat.attendance_logs && hoveredSeat.attendance_logs.length > 0 && (
                  <div className="flex justify-between text-[9px] text-emerald-400">
                    <span>Last In:</span>
                    <span>{new Date(hoveredSeat.attendance_logs[0].check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
