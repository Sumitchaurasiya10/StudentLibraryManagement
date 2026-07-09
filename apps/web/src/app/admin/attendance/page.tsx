'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../providers';
import { apiClient } from '../../../lib/api-client';
import SearchableSelect from '../../../components/SearchableSelect';
import { io as socketIo } from 'socket.io-client';
import dynamic from 'next/dynamic';

const QRScanner = dynamic(() => import('../../../components/QRScanner'), { ssr: false });
import {
  Users,
  QrCode,
  Building,
  Clock,
  ArrowUpDown,
  Download,
  AlertCircle,
  CheckCircle2,
  BarChart4,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Sliders,
  Search,
  Award,
  Flame,
  UserCheck,
  LayoutGrid,
  Camera,
  Database,
  MapPin,
  UserX,
  Play,
  StopCircle,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';

export default function AdminAttendancePage() {
  const { user } = useAuth();
  const isSuperAdmin = !user?.branchId;

  // Metadata states
  const [branches, setBranches] = useState<any[]>([]);
  const [floors, setFloors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);

  // Filter States
  const [branchFilter, setBranchFilter] = useState('');
  const [floorFilter, setFloorFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  // Dashboard Data states
  const [occupancy, setOccupancy] = useState<any>({
    totalSeats: 0,
    occupiedSeats: 0,
    availableSeats: 0,
    occupancyPercent: 0,
    floors: [],
    rooms: [],
  });
  const [reports, setReports] = useState<any[]>([]);
  const [topHours, setTopHours] = useState<any[]>([]);
  const [topStreaks, setTopStreaks] = useState<any[]>([]);
  const [leaderboardTab, setLeaderboardTab] = useState<'hours' | 'streaks'>('hours');

  // Loading States
  const [loadingOccupancy, setLoadingOccupancy] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);

  // Scanner States
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanMethod, setScanMethod] = useState<'camera' | 'manual'>('camera');
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [liveScans, setLiveScans] = useState<any[]>([]); // holds last 5 check-ins/outs

  // Reports Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const reportsPerPage = 10;

  // Socket Connection
  const socketRef = useRef<any>(null);

  useEffect(() => {
    // Initial load
    fetchInitialMetadata();

    // Socket.io connection setup
    const token = localStorage.getItem('access_token');
    if (token) {
      initSocket(token);
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Sync sub-metadata (floors, rooms) when branch changes
  useEffect(() => {
    const activeBranchId = branchFilter || user?.branchId;
    if (activeBranchId) {
      fetchFloorsAndRooms(activeBranchId);
    } else {
      setFloors([]);
      setRooms([]);
      setFloorFilter('');
      setRoomFilter('');
    }
  }, [branchFilter, user]);

  // Sync data query whenever filters update
  useEffect(() => {
    fetchOccupancyStats();
    fetchReports();
    fetchLeaderboard();
  }, [branchFilter, floorFilter, roomFilter, shiftFilter, statusFilter, startDate, endDate, user]);

  // Initialize Socket Connection
  const initSocket = (token: string) => {
    try {
      const apiHost = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const socketUrl = new URL(apiHost).origin;
      const socket = socketIo(socketUrl, {
        auth: { token },
      });

      socket.on('connect', () => {
        console.log('[Socket.io] Admin connected to attendance hub');
      });

      socket.on('occupancy_update', (data: any) => {
        const activeBranchId = branchFilter || user?.branchId;
        // Re-fetch occupancy metrics if the update matches current scope
        if (!activeBranchId || data.branchId === activeBranchId) {
          console.log('[Socket.io] Live occupancy event, updating analytics...');
          fetchOccupancyStats();
        }
      });

      socket.on('notification', (payload: any) => {
        // Capture student check-in/out live broadcasts
        if (payload.title.includes('Checked') || payload.title.includes('Check')) {
          setLiveScans((prev) => [
            {
              id: `ws-${Date.now()}`,
              title: payload.title,
              body: payload.body,
              time: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 4), // keep last 5
          ]);
          // Refresh list
          fetchReports();
          fetchOccupancyStats();
        }
      });

      socketRef.current = socket;
    } catch (err) {
      console.error('[Socket.io] Error establishing socket channel', err);
    }
  };

  // Fetch Branches, Shifts
  const fetchInitialMetadata = async () => {
    try {
      const branchesRes = await apiClient.get('/admin/branches');
      setBranches(branchesRes.data.branches);
      if (branchesRes.data.branches.length > 0 && !user?.branchId) {
        setBranchFilter(branchesRes.data.branches[0].id);
      }

      const shiftsRes = await apiClient.get('/admin/shifts');
      setShifts(shiftsRes.data.shifts);
    } catch (err) {
      console.error('Failed to load metadata in dashboard', err);
    }
  };

  // Fetch Floors and Rooms for selected branch
  const fetchFloorsAndRooms = async (branchId: string) => {
    try {
      const floorsRes = await apiClient.get(`/admin/floors?branchId=${branchId}`);
      setFloors(floorsRes.data.floors);

      const roomsRes = await apiClient.get(`/admin/rooms?branchId=${branchId}`);
      setRooms(roomsRes.data.rooms);
    } catch (err) {
      console.error('Failed to load branch floors/rooms', err);
    }
  };

  // Fetch Occupancy
  const fetchOccupancyStats = async () => {
    const activeBranchId = branchFilter || user?.branchId;
    if (!activeBranchId) return;

    try {
      setLoadingOccupancy(true);
      const res = await apiClient.get(`/attendance/occupancy?branchId=${activeBranchId}`);
      if (res.data.success) {
        setOccupancy(res.data.occupancy);
      }
    } catch (err) {
      console.error('Failed to load occupancy', err);
    } finally {
      setLoadingOccupancy(false);
    }
  };

  // Fetch Reports
  const fetchReports = async () => {
    const activeBranchId = branchFilter || user?.branchId;
    try {
      setLoadingReports(true);
      const res = await apiClient.get('/attendance/reports', {
        params: {
          branchId: activeBranchId,
          floorId: floorFilter,
          roomId: roomFilter,
          shiftId: shiftFilter,
          status: statusFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      if (res.data.success) {
        setReports(res.data.reports);
      }
    } catch (err) {
      console.error('Failed to fetch reports', err);
    } finally {
      setLoadingReports(false);
    }
  };

  // Fetch Leaderboards
  const fetchLeaderboard = async () => {
    const activeBranchId = branchFilter || user?.branchId;
    try {
      setLoadingLeaderboard(true);
      const res = await apiClient.get('/attendance/top-students', {
        params: {
          branchId: activeBranchId,
          floorId: floorFilter || undefined,
          limit: 10,
        },
      });
      if (res.data.success) {
        setTopHours(res.data.topHours || []);
        setTopStreaks(res.data.topStreaks || []);
      }
    } catch (err) {
      console.error('Failed to load leaderboard lists', err);
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  // Handle Gate scan (POST /attendance/scan)
  const handleGateScan = async (payload: { qrToken?: string; studentIdCard?: string }) => {
    setScanning(true);
    setScanResult(null);
    try {
      const res = await apiClient.post('/attendance/scan', payload);
      if (res.data.success) {
        setScanResult({ success: true, message: res.data.message });
        setScanInput('');
        
        // Add to live log
        setLiveScans((prev) => [
          {
            id: `scan-${Date.now()}`,
            title: res.data.message.includes('Check-in') ? 'Check-In Success 🟢' : 'Check-Out Success 🔴',
            body: res.data.message,
            time: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 4),
        ]);

        // Refresh stats
        fetchOccupancyStats();
        fetchReports();
        fetchLeaderboard();
      } else {
        setScanResult({ success: false, message: res.data.message || 'Operation failed.' });
      }
    } catch (err: any) {
      setScanResult({
        success: false,
        message: err.response?.data?.message || 'Verification Error. Access Blocked.',
      });
    } finally {
      setScanning(false);
    }
  };

  // Camera QR Scanner Toggle
  const startCameraScanner = () => {
    setScannerOpen(true);
    setScanResult(null);
  };

  const stopCameraScanner = () => {
    setScannerOpen(false);
  };

  // Export CSV
  const handleExportCSV = async () => {
    const activeBranchId = branchFilter || user?.branchId;
    try {
      const res = await apiClient.get('/attendance/export', {
        params: {
          branchId: activeBranchId,
          floorId: floorFilter,
          roomId: roomFilter,
          shiftId: shiftFilter,
          status: statusFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance-report-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('CSV Export failure', err);
      alert('Failed to generate CSV export.');
    }
  };

  // Aggregated Peak Hour Analysis from filtered reports client-side
  const getPeakHoursData = () => {
    const hoursCount = Array(24).fill(0);
    reports.forEach((session) => {
      if (session.check_in_time) {
        const hour = new Date(session.check_in_time).getHours();
        hoursCount[hour]++;
      }
    });

    const hourLabels = [
      '12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM',
      '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM',
    ];

    return hoursCount
      .map((count, index) => ({
        hour: hourLabels[index],
        rawHour: index,
        count,
      }))
      .filter((h) => h.count > 0 || (h.rawHour >= 6 && h.rawHour <= 22)); // restrict bounds to reasonable library hours
  };

  // Aggregated Weekly Attendance distribution
  const getPeakDaysData = () => {
    const daysCount = Array(7).fill(0);
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    reports.forEach((session) => {
      if (session.check_in_time) {
        const day = new Date(session.check_in_time).getDay();
        daysCount[day]++;
      }
    });

    return dayLabels.map((day, idx) => ({
      day,
      count: daysCount[idx],
    }));
  };

  // Filter reports locally by search keyword
  const filteredReports = reports.filter((row) => {
    const searchVal = search.toLowerCase();
    if (!searchVal) return true;
    return (
      row.student_name?.toLowerCase().includes(searchVal) ||
      row.student_id_card?.toLowerCase().includes(searchVal) ||
      row.seat_number?.toLowerCase().includes(searchVal)
    );
  });

  // Pagination bounds
  const indexOfLastReport = currentPage * reportsPerPage;
  const indexOfFirstReport = indexOfLastReport - reportsPerPage;
  const currentReports = filteredReports.slice(indexOfFirstReport, indexOfLastReport);
  const totalPages = Math.ceil(filteredReports.length / reportsPerPage);

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'NORMAL':
        return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
      case 'LATE_ENTRY':
        return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
      case 'EARLY_EXIT':
        return 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
      case 'HALF_DAY':
        return 'bg-orange-500/10 text-orange-400 border border-orange-500/20';
      case 'EXTRA_STUDY':
        return 'bg-pink-500/10 text-pink-400 border border-pink-500/20';
      case 'AUTO_CHECKOUT':
        return 'bg-purple-500/10 text-purple-400 border border-purple-500/20';
      case 'INVALID_SESSION':
        return 'bg-red-500/10 text-red-400 border border-red-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
    }
  };

  return (
    <div className="space-y-6 text-slate-100 font-sans">
      {/* 1. Dynamic Controls Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <QrCode className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Attendance Gate & Analytics Control</h1>
              <p className="text-xs text-slate-400 font-medium">Verify scans, track occupancy, and generate reports in real time.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Branch Filter for Super Admin */}
          {isSuperAdmin && (
            <div className="w-48">
              <SearchableSelect
                value={branchFilter}
                onChange={(val) => setBranchFilter(val)}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
                placeholder="All Branches"
              />
            </div>
          )}

          <button
            onClick={() => {
              fetchOccupancyStats();
              fetchReports();
              fetchLeaderboard();
            }}
            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/5 transition cursor-pointer"
            title="Reload metrics manually"
          >
            <RefreshCw className="w-4 h-4 text-slate-400" />
            <span>Sync</span>
          </button>

          <button
            onClick={startCameraScanner}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-primary to-accent-pink text-white shadow-[0_4px_12px_rgba(168,85,247,0.3)] transition hover:brightness-110 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Open Gate Scanner</span>
          </button>
        </div>
      </div>

      {/* Live Scan Status Log Banner (Toast Feed) */}
      {liveScans.length > 0 && (
        <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 space-y-2">
          <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 animate-pulse">
            <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" /> Live Gate Scanning Event Loop
          </span>
          <div className="flex gap-4 overflow-x-auto pb-1 custom-scrollbar">
            {liveScans.map((log) => (
              <div
                key={log.id}
                className="flex-shrink-0 flex items-start gap-2 p-2.5 rounded-xl bg-slate-900 border border-white/5 text-[11px] max-w-[280px]"
              >
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0 font-mono">
                  {log.time}
                </span>
                <div>
                  <p className="font-bold text-white leading-tight">{log.title}</p>
                  <p className="text-slate-400 text-[10px] mt-0.5 truncate">{log.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Occupancy Overview widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Branch Occupancy Level */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-primary" /> Live Seat Occupancy
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-bold">
              {occupancy.occupancyPercent}%
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-400 font-semibold">
              <span>Occupied: {occupancy.occupiedSeats}</span>
              <span>Total: {occupancy.totalSeats}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-950 overflow-hidden border border-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-accent-pink transition-all duration-500"
                style={{ width: `${occupancy.occupancyPercent}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 font-bold">
              Available Vacant Seats: {occupancy.availableSeats}
            </p>
          </div>
        </div>

        {/* Floor-wise Gauge */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" /> Floor Occupancy Rates
          </h3>
          <div className="space-y-2 max-h-[120px] overflow-y-auto custom-scrollbar">
            {occupancy.floors && occupancy.floors.length > 0 ? (
              occupancy.floors.map((fl: any) => {
                const percent = fl.totalSeats > 0 ? Math.round((fl.occupiedSeats / fl.totalSeats) * 100) : 0;
                return (
                  <div key={fl.id} className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span className="font-semibold">{fl.name}</span>
                      <span className="font-bold text-slate-400">
                        {fl.occupiedSeats}/{fl.totalSeats} ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 font-medium">No floors configured.</p>
            )}
          </div>
        </div>

        {/* Room-wise Gauge */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building className="w-4 h-4 text-amber-400" /> Room Occupancy Details
          </h3>
          <div className="space-y-2 max-h-[120px] overflow-y-auto custom-scrollbar">
            {occupancy.rooms && occupancy.rooms.length > 0 ? (
              occupancy.rooms.map((rm: any) => {
                const percent = rm.totalSeats > 0 ? Math.round((rm.occupiedSeats / rm.totalSeats) * 100) : 0;
                return (
                  <div key={rm.id} className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-300">
                      <span className="font-semibold">{rm.name}</span>
                      <span className="font-bold text-slate-400">
                        {rm.occupiedSeats}/{rm.totalSeats} ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 font-medium">No rooms configured.</p>
            )}
          </div>
        </div>
      </div>

      {/* 3. Analytics Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Peak Hours distribution */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Library Busy Hours (Check-ins)
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Peak times when students check in to study</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={getPeakHoursData()}>
                <defs>
                  <linearGradient id="hourGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" stroke="#475569" fontSize={10} tickLine={false} />
                <YAxis stroke="#475569" fontSize={10} allowDecimals={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  labelClassName="text-white text-xs font-bold"
                  itemStyle={{ color: '#a855f7', fontSize: '11px' }}
                />
                <Bar dataKey="count" fill="url(#hourGrad)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Peak Days of the Week */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" /> Busiest Days of the Week
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Busiest study days grouped by check-in volume</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={getPeakDaysData()}>
                <XAxis dataKey="day" stroke="#475569" fontSize={10} tickLine={false} />
                <YAxis stroke="#475569" fontSize={10} allowDecimals={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                  labelClassName="text-white text-xs font-bold"
                  itemStyle={{ color: '#10b981', fontSize: '11px' }}
                />
                <Area type="monotone" dataKey="count" stroke="#10b981" fillOpacity={0.15} fill="url(#dayGrad)" />
                <defs>
                  <linearGradient id="dayGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Scanner and Leaderboard section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Scanner Panel */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <UserCheck className="w-4.5 h-4.5 text-primary" /> Gate Check-In/Out Interface
            </h3>
            <p className="text-xs text-slate-400">Scan QR codes or input student numbers manually.</p>
          </div>

          <div className="space-y-4 my-2">
            <div className="flex rounded-xl bg-slate-950 p-1 border border-white/5">
              <button
                type="button"
                onClick={() => setScanMethod('camera')}
                className={`w-1/2 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition ${
                  scanMethod === 'camera' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Scan Camera
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCameraScanner();
                  setScanMethod('manual');
                }}
                className={`w-1/2 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition ${
                  scanMethod === 'manual' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Manual Input
              </button>
            </div>

            {scanMethod === 'camera' ? (
              <div className="flex flex-col items-center justify-center p-6 border border-dashed border-white/10 rounded-2xl bg-slate-950/40 min-h-[160px] w-full">
                <QRScanner
                  active={scannerOpen}
                  onScanSuccess={(decodedText) => {
                    handleGateScan({ qrToken: decodedText });
                    stopCameraScanner();
                  }}
                  onClose={stopCameraScanner}
                  onStartClick={startCameraScanner}
                />
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (scanInput.trim()) {
                    handleGateScan({ studentIdCard: scanInput.trim() });
                  }
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Student ID Card (e.g. STU-2026-0001)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      placeholder="Enter Student Card ID"
                      className="w-full bg-slate-950 border border-white/5 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-primary/50"
                    />
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={scanning || !scanInput.trim()}
                  className="w-full py-2 bg-gradient-to-r from-primary to-accent-pink hover:brightness-110 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {scanning ? 'Verifying...' : 'Submit Entry / Exit'}
                </button>
              </form>
            )}

            {scanResult && (
              <div
                className={`p-3 rounded-xl flex items-start gap-2.5 text-xs border ${
                  scanResult.success
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                }`}
              >
                {scanResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <UserX className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{scanResult.message}</span>
              </div>
            )}
          </div>

          <div className="pt-2 text-[10px] text-slate-500 text-center font-semibold border-t border-white/5">
            Auto-Checkout logs automatically triggered at branch library closing times.
          </div>
        </div>

        {/* Leaderboard Panel */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-4 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Award className="w-4.5 h-4.5 text-amber-400" /> Student Attendance Leaderboard
              </h3>
              <p className="text-[10px] text-slate-400">High-achieving library studious students</p>
            </div>
            <div className="flex rounded-lg bg-slate-950 p-0.5 border border-white/5">
              <button
                type="button"
                onClick={() => setLeaderboardTab('hours')}
                className={`flex items-center gap-1 px-3 py-1 text-[10px] font-bold rounded-md transition ${
                  leaderboardTab === 'hours' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Hours</span>
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardTab('streaks')}
                className={`flex items-center gap-1 px-3 py-1 text-[10px] font-bold rounded-md transition ${
                  leaderboardTab === 'streaks' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Streaks</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[220px] custom-scrollbar space-y-2 pr-1 my-2">
            {loadingLeaderboard ? (
              <div className="py-12 text-center text-xs text-slate-500">Loading Leaderboard...</div>
            ) : leaderboardTab === 'hours' ? (
              topHours.length > 0 ? (
                topHours.map((row, idx) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white/2 border border-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-lg font-bold text-xs flex items-center justify-center font-mono border ${
                          idx === 0
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                            : idx === 1
                            ? 'bg-slate-300/20 text-slate-300 border-slate-300/30'
                            : idx === 2
                            ? 'bg-amber-700/20 text-amber-600 border-amber-700/30'
                            : 'bg-slate-950 text-slate-500 border-white/5'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-white">{row.name}</p>
                        <p className="text-[10px] text-slate-500 font-bold">{row.student_id_card}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-primary font-mono">{formatDuration(row.totalSeconds)}</p>
                      <p className="text-[9px] text-slate-500">{row.branch_name}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">No records found.</div>
              )
            ) : topStreaks.length > 0 ? (
              topStreaks.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-white/2 border border-white/5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-lg font-bold text-xs flex items-center justify-center font-mono border ${
                        idx === 0
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          : idx === 1
                          ? 'bg-slate-300/20 text-slate-300 border-slate-300/30'
                          : idx === 2
                          ? 'bg-amber-700/20 text-amber-600 border-amber-700/30'
                          : 'bg-slate-950 text-slate-500 border-white/5'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">{row.name}</p>
                      <p className="text-[10px] text-slate-500 font-bold">{row.student_id_card}</p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-1 bg-amber-500/5 px-2.5 py-1 rounded-xl border border-amber-500/10">
                    <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span className="text-xs font-bold text-amber-400 font-mono">{row.streak} Days</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">No records found.</div>
            )}
          </div>

          <div className="text-[10px] text-slate-500 italic mt-1 font-medium">
            Leaderboard stats update automatically following active study duration logs.
          </div>
        </div>
      </div>

      {/* 5. Filterable Attendance Reports Table */}
      <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-primary" /> Raw Session Ledger
            </h3>
            <p className="text-xs text-slate-400 font-medium">Search, filter, and audit library study histories.</p>
          </div>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/5 hover:border-white/10 bg-slate-800 text-white text-xs font-bold cursor-pointer transition"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Filters Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Floor</label>
            <SearchableSelect
              value={floorFilter}
              onChange={(val) => setFloorFilter(val)}
              options={[
                { value: '', label: 'All Floors' },
                ...floors.map((f) => ({ value: f.id, label: f.name })),
              ]}
              placeholder="All Floors"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Room</label>
            <SearchableSelect
              value={roomFilter}
              onChange={(val) => setRoomFilter(val)}
              options={[
                { value: '', label: 'All Rooms' },
                ...rooms.map((r) => ({ value: r.id, label: r.name })),
              ]}
              placeholder="All Rooms"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Shift</label>
            <SearchableSelect
              value={shiftFilter}
              onChange={(val) => setShiftFilter(val)}
              options={[
                { value: '', label: 'All Shifts' },
                ...shifts.map((s) => ({ value: s.id, label: s.name })),
              ]}
              placeholder="All Shifts"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Check-in Status</label>
            <SearchableSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'NORMAL', label: 'Normal Session' },
                { value: 'LATE_ENTRY', label: 'Late check-in' },
                { value: 'EARLY_EXIT', label: 'Early checkout' },
                { value: 'HALF_DAY', label: 'Half-day study' },
                { value: 'EXTRA_STUDY', label: 'Extra Study' },
                { value: 'AUTO_CHECKOUT', label: 'Auto Checkout' },
                { value: 'INVALID_SESSION', label: 'Invalid (<15m)' },
              ]}
              placeholder="All Statuses"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Search Student</label>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, card ID or seat..."
                className="w-full bg-slate-950 border border-white/5 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none"
              />
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        {/* Raw Session Table */}
        <div className="overflow-auto max-h-[500px] rounded-2xl border border-white/5 bg-slate-950/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="sticky top-0 z-10 border-b border-white/5 bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="p-4 bg-slate-900">Student Card</th>
                <th className="p-4 bg-slate-900">Name</th>
                <th className="p-4 bg-slate-900">Seat / Shift</th>
                <th className="p-4 bg-slate-900">Check-In</th>
                <th className="p-4 bg-slate-900">Check-Out</th>
                <th className="p-4 bg-slate-900">Duration</th>
                <th className="p-4 bg-slate-900">Source</th>
                <th className="p-4 bg-slate-900">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {loadingReports ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-medium">
                    Loading session reports...
                  </td>
                </tr>
              ) : currentReports.length > 0 ? (
                currentReports.map((row) => (
                  <tr key={row.id} className="hover:bg-white/1 text-slate-300">
                    <td className="p-4 font-mono font-bold text-white">{row.student_id_card}</td>
                    <td className="p-4 font-medium text-white">{row.student_name}</td>
                    <td className="p-4">
                      <div>
                        <p className="font-semibold text-slate-200">Seat {row.seat_number || 'N/A'}</p>
                        <p className="text-[10px] text-slate-500 font-medium">{row.shift_name || 'No Shift'}</p>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-[11px]">
                      {row.check_in_time ? new Date(row.check_in_time).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="p-4 font-mono text-[11px]">
                      {row.check_out_time ? new Date(row.check_out_time).toLocaleString('en-IN') : 'Active Study'}
                    </td>
                    <td className="p-4 font-mono font-bold text-primary">
                      {row.check_out_time ? formatDuration(row.duration_seconds || 0) : 'Running...'}
                    </td>
                    <td className="p-4 font-semibold uppercase text-[10px] text-slate-500">
                      {row.checkout_type === 'QR_SCAN' ? 'QR Code' : row.device_source}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${getStatusBadge(row.status)}`}>
                        {row.status === 'INVALID_SESSION' ? 'INVALID' : row.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-medium">
                    No matching attendance logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center text-xs text-slate-400 font-medium pt-2 border-t border-white/5">
            <span>
              Showing {indexOfFirstReport + 1} to {Math.min(indexOfLastReport, filteredReports.length)} of{' '}
              {filteredReports.length} results
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded-lg border border-white/5 bg-slate-900 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-white">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded-lg border border-white/5 bg-slate-900 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
