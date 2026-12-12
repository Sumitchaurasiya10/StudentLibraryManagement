'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuth, useTheme } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import { motion, AnimatePresence } from 'framer-motion';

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
    seatTypeIds: [] as string[],
    prefix: 'GF',
    startNumber: 1,
    endNumber: 20,
    rows: 4,
    cols: 5,
  });

  const [showBulkUpdateType, setShowBulkUpdateType] = useState(false);
  const [bulkTypeData, setBulkTypeData] = useState({
    seatTypeIds: [] as string[],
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

  // Selected Seat Types mapping per seat (Multi-select with localStorage persistence)
  const [seatSelectedTypeIdsMap, setSeatSelectedTypeIdsMap] = useState<{ [seatId: string]: string[] }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('seat_selected_type_ids_map');
        return saved ? JSON.parse(saved) : {};
      } catch (e) {
        return {};
      }
    }
    return {};
  });

  const getSeatCategoriesForSeat = useCallback((seat: any) => {
    if (!seat) return [];
    const selectedIds = seatSelectedTypeIdsMap[seat.id];
    if (selectedIds && Array.isArray(selectedIds) && selectedIds.length > 0) {
      const list = seatTypes.filter(st => selectedIds.includes(st.id));
      if (list.length > 0) return list;
    }
    if (seat.seat_type_id) {
      const matched = seatTypes.find(st => st.id === seat.seat_type_id);
      if (matched) return [matched];
    }
    if (seat.type_name) {
      return [{ id: seat.seat_type_id || 'default', name: seat.type_name.replace('Category ', ''), base_price: seat.base_price || 0 }];
    }
    return [];
  }, [seatSelectedTypeIdsMap, seatTypes]);

  const activeSeatTypeIds = useMemo(() => {
    if (!selectedSeatDetails) return [];
    if (seatSelectedTypeIdsMap[selectedSeatDetails.id]) {
      return seatSelectedTypeIdsMap[selectedSeatDetails.id];
    }
    if (selectedSeatDetails.seat_type_id) {
      return [selectedSeatDetails.seat_type_id];
    }
    return seatTypes.length > 0 ? [seatTypes[0].id] : [];
  }, [selectedSeatDetails, seatSelectedTypeIdsMap, seatTypes]);

  const selectedSeatTypesList = useMemo(() => {
    return seatTypes.filter(t => activeSeatTypeIds.includes(t.id));
  }, [seatTypes, activeSeatTypeIds]);

  const totalSelectedBaseRate = useMemo(() => {
    return selectedSeatTypesList.reduce((sum, st) => sum + (Number(st.base_price) || 0), 0);
  }, [selectedSeatTypesList]);

  const handleToggleSeatTypeOption = async (typeId: string) => {
    if (!selectedSeatDetails) return;
    const currentIds = activeSeatTypeIds;
    let newIds: string[];
    if (currentIds.includes(typeId)) {
      newIds = currentIds.filter(id => id !== typeId);
    } else {
      newIds = [...currentIds, typeId];
    }

    setSeatSelectedTypeIdsMap(prev => {
      const updated = {
        ...prev,
        [selectedSeatDetails.id]: newIds
      };
      try {
        localStorage.setItem('seat_selected_type_ids_map', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    if (newIds.length > 0) {
      const primaryTypeId = newIds[0];
      try {
        await apiClient.put('/seats/bulk-type', {
          roomId: selectedRoom,
          seatTypeId: primaryTypeId,
          specificSeats: selectedSeatDetails.seat_number
        });
        setUiSuccess('Seat type options updated successfully.');
      } catch (err: any) {
        console.error('Failed to sync seat type', err);
      }
    }
  };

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
      if (res.data.activeShiftId !== undefined) {
        setActiveShiftId(res.data.activeShiftId || '');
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
        const defaultTypeId = res.data.seatTypes[0].id;
        setBulkData(prev => ({ ...prev, seatTypeIds: prev.seatTypeIds.length > 0 ? prev.seatTypeIds : [defaultTypeId] }));
        setBulkTypeData(prev => ({ ...prev, seatTypeIds: prev.seatTypeIds.length > 0 ? prev.seatTypeIds : [defaultTypeId] }));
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
      
      const typeIds = bulkData.seatTypeIds && bulkData.seatTypeIds.length > 0
        ? bulkData.seatTypeIds
        : (seatTypes.length > 0 ? [seatTypes[0].id] : []);
      const primaryTypeId = typeIds[0];

      const payload = {
        roomId: selectedRoom,
        seatTypeId: primaryTypeId,
        prefix: bulkData.prefix,
        startNumber: Number(bulkData.startNumber),
        endNumber: endNumberCalculated,
      };

      const res = await apiClient.post('/seats/bulk', payload);
      setUiSuccess(`Generated ${res.data.count} seats successfully in a ${bulkData.rows}x${bulkData.cols} grid.`);
      
      // Save the columns count layout locally
      localStorage.setItem(`room_cols_${selectedRoom}`, String(bulkData.cols));
      setLayoutCols(bulkData.cols);

      // Fetch fresh seats list
      const fetchRes = await apiClient.get(`/seats/room/${selectedRoom}`);
      const freshSeats = fetchRes.data.seats || [];
      setSeats(freshSeats);

      // Save multi-selected type IDs into seatSelectedTypeIdsMap & localStorage
      setSeatSelectedTypeIdsMap(prev => {
        const updated = { ...prev };
        for (let i = Number(bulkData.startNumber); i <= endNumberCalculated; i++) {
          const numStr = i.toString().padStart(3, '0');
          const seatNum = `${bulkData.prefix}${numStr}`;
          const matchingSeat = freshSeats.find((s: any) => s.seat_number === seatNum);
          if (matchingSeat) {
            updated[matchingSeat.id] = typeIds;
          }
        }
        try {
          localStorage.setItem('seat_selected_type_ids_map', JSON.stringify(updated));
        } catch (err) {}
        return updated;
      });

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
      const typeIds = bulkTypeData.seatTypeIds && bulkTypeData.seatTypeIds.length > 0
        ? bulkTypeData.seatTypeIds
        : (seatTypes.length > 0 ? [seatTypes[0].id] : []);
      const primaryTypeId = typeIds[0];

      const payload: any = {
        roomId: selectedRoom,
        seatTypeId: primaryTypeId,
      };

      let targetSeatNumbers: string[] = [];

      if (bulkTypeData.mode === 'range') {
        payload.prefix = bulkTypeData.prefix;
        payload.startNumber = Number(bulkTypeData.startNumber);
        payload.endNumber = Number(bulkTypeData.endNumber);
        for (let i = Number(bulkTypeData.startNumber); i <= Number(bulkTypeData.endNumber); i++) {
          const numStr = i.toString().padStart(3, '0');
          targetSeatNumbers.push(`${bulkTypeData.prefix}${numStr}`);
        }
      } else {
        payload.specificSeats = bulkTypeData.specificSeats;
        targetSeatNumbers = bulkTypeData.specificSeats
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      }

      const res = await apiClient.put('/seats/bulk-type', payload);
      setUiSuccess(res.data.message || 'Seat types updated successfully.');

      // Save multi-selected type IDs into seatSelectedTypeIdsMap & localStorage
      setSeatSelectedTypeIdsMap(prev => {
        const updated = { ...prev };
        seats.forEach((s: any) => {
          if (targetSeatNumbers.includes(s.seat_number)) {
            updated[s.id] = typeIds;
          }
        });
        try {
          localStorage.setItem('seat_selected_type_ids_map', JSON.stringify(updated));
        } catch (err) {}
        return updated;
      });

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
      const categories = getSeatCategoriesForSeat(s);
      const catIds = categories.map((c: any) => c.id);

      // Seat Type Filter
      if (selectedSeatTypeFilter !== 'all') {
        if (!catIds.includes(selectedSeatTypeFilter) && s.seat_type_id !== selectedSeatTypeFilter) {
          return false;
        }
      }

      // Search Query
      if (searchSeat) {
        const q = searchSeat.toLowerCase();
        const numMatch = s.seat_number?.toString().toLowerCase().includes(q);
        const typeMatch = categories.some((c: any) => c.name?.toLowerCase().includes(q)) || s.type_name?.toLowerCase().includes(q);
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
        const allTypeNames = categories.map((c: any) => c.name?.toLowerCase() || '').join(' ') + ' ' + (s.type_name || '').toLowerCase();
        for (const filter of quickFilters) {
          if (filter === 'available' && s.status !== 'available') return false;
          if (filter === 'occupied' && s.status !== 'occupied') return false;
          if (filter === 'reserved' && s.status !== 'reserved') return false;
          if (filter === 'maintenance' && s.status !== 'maintenance') return false;
          if (filter === 'premium' && !s.is_premium) return false;
          if (filter === 'ac' && !allTypeNames.includes('ac')) return false;
          if (filter === 'window' && !allTypeNames.includes('window')) return false;
          if (filter === 'silent' && !allTypeNames.includes('silent') && !roomName.toLowerCase().includes('silent')) return false;
        }
      }

      return true;
    });
  }, [seats, selectedSeatTypeFilter, searchSeat, quickFilters, rooms, selectedRoom, getSeatCategoriesForSeat]);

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
    const csvHeaders = ['Seat Number', 'Seat Type / Categories', 'Status', 'Occupant Name', 'Occupant ID Card', 'Amenities', 'Base Price'];
    const csvRows = filteredSeats.map(s => {
      const cats = getSeatCategoriesForSeat(s);
      const catNames = cats.map((c: any) => c.name.replace('Category ', '')).join(' + ') || 'Standard';
      return [
        s.seat_number,
        catNames,
        s.status,
        s.occupant_name || 'N/A',
        s.occupant_student_id || 'N/A',
        s.has_locker ? 'Locker' : 'None',
        s.base_price || '0'
      ];
    });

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
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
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





      {/* 4. Controls, Filters, Search Section */}
      <div className="p-4 sm:p-6 rounded-3xl border space-y-4 bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl relative z-20">
        {/* Navigation & Creation Selection Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 flex-1">
            {!user?.branchId && (
              <div className="space-y-1 min-w-0">
                <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                  <Building className="w-3.5 h-3.5 text-primary shrink-0" /> Active Branch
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

            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Layers className="w-3.5 h-3.5 text-primary shrink-0" /> Floor level
              </label>
              <SearchableSelect
                value={selectedFloor}
                onChange={(val) => setSelectedFloor(val)}
                disabled={!selectedBranch || floors.length === 0}
                options={floors.map(f => ({ value: f.id, label: f.name }))}
                placeholder={floors.length > 0 ? "Select Floor" : "No Floors"}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <DoorOpen className="w-3.5 h-3.5 text-primary shrink-0" /> Room Name
              </label>
              <SearchableSelect
                value={selectedRoom}
                onChange={(val) => setSelectedRoom(val)}
                disabled={!selectedFloor || rooms.length === 0}
                options={rooms.map(r => ({ value: r.id, label: r.name }))}
                placeholder={rooms.length > 0 ? "Select Room" : "No Rooms"}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                <Grid className="w-3.5 h-3.5 text-primary shrink-0" /> Seat Type Category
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
          </div>

          {/* Quick Config Buttons */}
          <div className="flex items-center gap-2 shrink-0 pt-1 lg:pt-0">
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
        </div>
      </div>

      {/* 5. Interactive Seat Layout Grid Map */}
      <div className="p-4 sm:p-6 rounded-3xl border print:p-0 print:border-none print:shadow-none bg-white dark:bg-slate-900/60 border-neutral-200 dark:border-white/5 text-neutral-800 dark:text-white backdrop-blur-md shadow-sm dark:shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 print:hidden">
          <div>
            <h3 className="text-base font-black text-neutral-900 dark:text-white">Structured Seat Grid Layout</h3>
            <p className="text-xs text-neutral-500 dark:text-slate-400">Classroom style layout configuration with real-time occupancy updates.</p>
          </div>
          <div className="flex items-center gap-2 max-w-full overflow-hidden shrink-0">
            <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-1.5 text-xs max-w-full overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-neutral-400 shrink-0">Layout Shift:</span>
              <select
                value={selectedShiftFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedShiftFilter(val);
                  if (selectedRoom) {
                    fetchSeats(selectedRoom, val);
                  }
                }}
                className="bg-transparent border-none text-xs font-bold text-neutral-900 dark:text-white focus:outline-none cursor-pointer max-w-[200px] sm:max-w-none truncate"
              >
                <option value="all" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold py-1">
                  Currently Active Shift{!activeShiftId ? ' (Off-Hours / No Active Shift)' : ''}
                </option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold py-1">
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
                        <span className={`w-2 h-2 rounded-full ${statusIndicator}`} />
                      </div>
                    </div>

                    {/* Bottom Row: Seat Type & Student Initials */}
                    <div className="w-full flex items-center justify-between gap-1 mt-2">
                      {(() => {
                        const categories = getSeatCategoriesForSeat(seat);
                        const categoryNames = categories.map((c: any) => c.name.replace('Category ', ''));
                        let displayText = 'Standard';
                        if (categoryNames.length === 1) {
                          displayText = categoryNames[0];
                        } else if (categoryNames.length === 2) {
                          displayText = categoryNames.join(', ');
                        } else if (categoryNames.length > 2) {
                          displayText = `${categoryNames.slice(0, 2).join(', ')} (+${categoryNames.length - 2})`;
                        }
                        return (
                          <span 
                            className="text-[9px] font-bold opacity-60 tracking-wider truncate uppercase max-w-[60%]"
                            title={categoryNames.join(', ') || 'Standard'}
                          >
                            {displayText}
                          </span>
                        );
                      })()}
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
                    <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-white/5 space-y-4">
                      {/* Dynamic Selected Categories & Options */}
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">Selected Seat Categories & Options</span>
                        {selectedSeatTypesList.length > 0 ? (
                          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                            {selectedSeatTypesList.map(st => (
                              <div key={st.id} className="p-3 bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl text-xs flex items-center justify-between shadow-sm">
                                <span className="font-extrabold text-neutral-900 dark:text-white block">{st.name}</span>
                                <span className="font-extrabold text-neutral-900 dark:text-white">₹{Number(st.base_price).toFixed(2)}/mo</span>
                              </div>
                            ))}
                            <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl text-xs flex justify-between items-center font-bold mt-3">
                              <span className="text-neutral-400 uppercase tracking-wider text-[10px]">Total Base Rate</span>
                              <span className="text-primary font-extrabold text-sm">₹{totalSelectedBaseRate.toFixed(2)}/month</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-400 italic p-3 bg-white dark:bg-slate-900 rounded-xl border border-neutral-200 dark:border-white/5">
                            No seat category selected. Select in ACTION tab.
                          </p>
                        )}
                      </div>

                      <div className="flex justify-between text-xs items-center pt-3 border-t border-neutral-200 dark:border-white/5">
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
                            className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white font-bold"
                          >
                            <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold">-- Choose Student --</option>
                            {unassignedStudentsList.map(s => (
                              <option key={s.id} value={s.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold">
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
                            className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-900 dark:text-white font-bold"
                          >
                            <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold">-- Choose Shift --</option>
                            {shifts.map(s => (
                              <option key={s.id} value={s.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white font-bold">
                                {s.name} ({s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)})
                              </option>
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
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-extrabold text-neutral-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <Sliders className="w-4 h-4 text-accent-pink" /> Change Seat Type & Amenities
                        </span>
                        <span className="text-[10px] text-primary font-extrabold bg-primary/10 px-2 py-0.5 rounded-md">Multi-select enabled</span>
                      </div>

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {seatTypes.map(t => {
                          const isSelected = activeSeatTypeIds.includes(t.id);
                          return (
                            <div
                              key={t.id}
                              onClick={() => handleToggleSeatTypeOption(t.id)}
                              className={`w-full p-2.5 border rounded-xl text-left text-xs transition flex justify-between items-center cursor-pointer select-none ${
                                isSelected
                                  ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                                  : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/5 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-800 dark:text-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  className="accent-primary w-4 h-4 rounded cursor-pointer pointer-events-none"
                                />
                                <span>{t.name}</span>
                              </div>
                              <span className="font-extrabold">₹{Number(t.base_price).toFixed(2)}/mo</span>
                            </div>
                          );
                        })}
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
                    className="bg-transparent text-white text-xs font-bold focus:outline-none max-w-[120px]"
                  >
                    <option value="" className="bg-slate-900 text-white font-bold">-- Set Category --</option>
                    {seatTypes.map(t => (
                      <option key={t.id} value={t.id} className="bg-slate-900 text-white font-bold">{t.name}</option>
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
                    className="bg-transparent text-white text-xs font-bold focus:outline-none max-w-[120px]"
                  >
                    <option value="" className="bg-slate-900 text-white font-bold">-- Set Shift --</option>
                    {shifts.map(s => (
                      <option key={s.id} value={s.id} className="bg-slate-900 text-white font-bold">{s.name}</option>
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
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Default Seat Types / Features</label>
                  <span className="text-[9px] text-primary font-extrabold bg-primary/10 px-2 py-0.5 rounded-md">Multi-select enabled</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 bg-neutral-50 dark:bg-slate-950 p-2 border border-neutral-200 dark:border-white/5 rounded-2xl">
                  {seatTypes.map(t => {
                    const isSelected = bulkData.seatTypeIds.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setBulkData(prev => ({
                            ...prev,
                            seatTypeIds: isSelected
                              ? (prev.seatTypeIds.length > 1 ? prev.seatTypeIds.filter(id => id !== t.id) : prev.seatTypeIds)
                              : [...prev.seatTypeIds, t.id]
                          }));
                        }}
                        className={`w-full p-2 border rounded-xl text-xs transition flex justify-between items-center cursor-pointer select-none ${
                          isSelected
                            ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/5 hover:bg-neutral-100 dark:hover:bg-slate-800 text-neutral-800 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="accent-primary w-3.5 h-3.5 rounded cursor-pointer pointer-events-none"
                          />
                          <span>{t.name}</span>
                        </div>
                        <span className="font-extrabold text-[11px]">₹{Number(t.base_price).toFixed(2)}/mo</span>
                      </div>
                    );
                  })}
                  {seatTypes.length === 0 && (
                    <p className="text-xs text-neutral-400 text-center py-2">No seat types available</p>
                  )}
                </div>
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
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-neutral-400 dark:text-slate-400 uppercase tracking-wider">Target Seat Types & Features</label>
                  <span className="text-[9px] text-primary font-extrabold bg-primary/10 px-2 py-0.5 rounded-md">Multi-select enabled</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 bg-neutral-50 dark:bg-slate-950 p-2 border border-neutral-200 dark:border-white/5 rounded-2xl">
                  {seatTypes.map(t => {
                    const isSelected = bulkTypeData.seatTypeIds.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setBulkTypeData(prev => ({
                            ...prev,
                            seatTypeIds: isSelected
                              ? (prev.seatTypeIds.length > 1 ? prev.seatTypeIds.filter(id => id !== t.id) : prev.seatTypeIds)
                              : [...prev.seatTypeIds, t.id]
                          }));
                        }}
                        className={`w-full p-2 border rounded-xl text-xs transition flex justify-between items-center cursor-pointer select-none ${
                          isSelected
                            ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/5 hover:bg-neutral-100 dark:hover:bg-slate-800 text-neutral-800 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="accent-primary w-3.5 h-3.5 rounded cursor-pointer pointer-events-none"
                          />
                          <span>{t.name}</span>
                        </div>
                        <span className="font-extrabold text-[11px]">₹{Number(t.base_price).toFixed(2)}/mo</span>
                      </div>
                    );
                  })}
                  {seatTypes.length === 0 && (
                    <p className="text-xs text-neutral-400 text-center py-2">No seat types available</p>
                  )}
                </div>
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
          className="fixed z-50 w-60 p-3.5 bg-white/95 dark:bg-[#193138]/95 border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-2xl backdrop-blur-md text-[#172C30] dark:text-[#EDF7F5] text-[11px] space-y-2.5 pointer-events-none -translate-x-1/2 -translate-y-full"
          style={{ 
            left: `${tooltipPos.x}px`, 
            top: `${tooltipPos.y - 8}px` 
          }}
        >
          <div className="flex justify-between items-center border-b border-purple-50 dark:border-white/10 pb-2">
            <span className="font-black text-xs text-slate-900 dark:text-white">Seat {hoveredSeat.seat_number}</span>
            <span className={`uppercase text-[9px] font-black px-2 py-0.5 rounded-full border ${
              hoveredSeat.status === 'occupied'
                ? 'bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 border-pink-200/60 dark:border-pink-500/30'
                : hoveredSeat.status === 'available'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-500/30'
                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-500/30'
            }`}>
              {hoveredSeat.status}
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between items-start gap-2">
              <span className="text-slate-500 dark:text-slate-400 shrink-0 text-[11px]">Categories:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate max-w-[130px] text-[11px]">
                {getSeatCategoriesForSeat(hoveredSeat).map((c: any) => c.name.replace('Category ', '')).join(', ') || 'Standard'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 dark:text-slate-400 text-[11px]">Price:</span>
              <span className="font-bold text-slate-900 dark:text-white text-[11px]">₹{hoveredSeat.base_price}/mo</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 dark:text-slate-400 text-[11px]">Locker:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">{hoveredSeat.has_locker ? 'Yes' : 'No'}</span>
            </div>
            {hoveredSeat.occupant_name && (
              <div className="pt-2 border-t border-purple-50 dark:border-white/10 space-y-1">
                <div className="flex justify-between items-center text-purple-700 dark:text-purple-300 font-bold text-[11px]">
                  <span>Occupant:</span>
                  <span className="truncate max-w-[120px]">{hoveredSeat.occupant_name}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400">
                  <span>ID:</span>
                  <span className="font-mono">{hoveredSeat.occupant_student_id}</span>
                </div>
                {hoveredSeat.attendance_logs && hoveredSeat.attendance_logs.length > 0 && (
                  <div className="flex justify-between items-center text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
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
