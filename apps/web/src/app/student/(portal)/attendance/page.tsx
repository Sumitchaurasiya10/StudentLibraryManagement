'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Camera,
  CheckCircle2,
  AlertCircle,
  X,
  Building,
  LogIn,
  LogOut,
  Sparkles,
  MapPin,
  Calendar as CalendarIcon
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';
import { useTheme } from '../../../providers';
import { apiClient } from '../../../../lib/api-client';

const QRScanner = dynamic<any>(() => import('../../../../components/QRScanner'), { ssr: false });

export default function StudentAttendancePage() {
  const {
    student,
    attendance,
    setAttendance,
    currentMonth,
    setCurrentMonth
  } = useStudentPortal();
  const { theme } = useTheme();

  const isDark = theme === 'dark';

  // Scanner modal states
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    action?: 'CHECK_IN' | 'CHECK_OUT';
    message: string;
    branchName?: string;
    checkInTime?: string;
    checkOutTime?: string;
    durationFormatted?: string;
    seatNumber?: string;
  } | null>(null);

  // Active session tracking & elapsed timer
  const [activeSession, setActiveSession] = useState<any>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Find active session from attendance array or fetch today session
  useEffect(() => {
    const active = attendance.find(a => !a.check_out && !a.check_out_time);
    if (active) {
      setActiveSession(active);
      const checkInTime = new Date(active.check_in || active.check_in_time).getTime();
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - checkInTime) / 1000)));
    } else {
      setActiveSession(null);
      setElapsedSeconds(0);
    }
  }, [attendance]);

  // Live timer tick for active session
  useEffect(() => {
    if (!activeSession) return;
    const interval = setInterval(() => {
      const checkInTime = new Date(activeSession.check_in || activeSession.check_in_time).getTime();
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - checkInTime) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const refreshAttendanceHistory = async () => {
    try {
      const res = await apiClient.get('/attendance/history');
      if (res.data?.history) {
        setAttendance(res.data.history);
      }
    } catch (e) {
      console.error('Failed to reload attendance history:', e);
    }
  };

  const handleScanSuccess = async (decodedText: string) => {
    if (scanLoading) return;
    setScanLoading(true);
    setScanResult(null);

    try {
      const res = await apiClient.post('/attendance/verify-gate-qr', {
        qrData: decodedText
      });

      if (res.data?.success) {
        setScanResult({
          success: true,
          action: res.data.action,
          message: res.data.message || (res.data.action === 'CHECK_IN' ? 'Check-in successful! Welcome to the library.' : 'Check-out successful! Great study session.'),
          branchName: res.data.branchName,
          checkInTime: res.data.checkInTime,
          checkOutTime: res.data.checkOutTime,
          durationFormatted: res.data.durationFormatted,
          seatNumber: res.data.seatNumber || student?.seat_number
        });

        await refreshAttendanceHistory();
        setTimeout(() => {
          setScannerOpen(false);
        }, 2200);
      } else {
        setScanResult({
          success: false,
          message: res.data?.message || 'Invalid or unrecognized QR code.'
        });
      }
    } catch (err: any) {
      console.error('Scan verification error:', err);
      const errorMsg = err.response?.data?.message || err.message || 'Verification failed. Please scan a valid library gate code.';
      setScanResult({
        success: false,
        message: errorMsg
      });
    } finally {
      setScanLoading(false);
    }
  };

  const getDaysArray = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let i = 1; i <= totalDays; i++) {
      days.push(i);
    }
    return days;
  };

  const getAttendanceForDay = (day: number | null) => {
    if (!day) return null;
    return attendance.find(a => {
      const checkIn = a.check_in || a.check_in_time;
      if (!checkIn) return false;
      const d = new Date(checkIn);
      return d.getFullYear() === currentMonth.getFullYear() &&
             d.getMonth() === currentMonth.getMonth() &&
             d.getDate() === day;
    });
  };

  const handlePrevMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    return `${m}m ${s}s`;
  };

  const isAbsentSession = (log?: { status?: string | null; is_valid_session?: boolean | null } | null): boolean => {
    if (!log) return false;
    if (log.is_valid_session === false) return true;
    const upper = String(log.status || '').trim().toUpperCase();
    return upper === 'ABSENT' || upper === 'INVALID_SESSION';
  };

  const getStatusBadge = (log?: { status?: string | null; is_valid_session?: boolean | null } | null) => {
    if (isAbsentSession(log)) {
      return 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20';
    }
    return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
  };

  const getStatusLabel = (log?: { status?: string | null; is_valid_session?: boolean | null } | null): 'PRESENT' | 'ABSENT' => {
    return isAbsentSession(log) ? 'ABSENT' : 'PRESENT';
  };

  // Filter logs for selected month
  const filteredLogs = attendance.filter(log => {
    const checkIn = log.check_in || log.check_in_time;
    if (!checkIn) return false;
    const logDate = new Date(checkIn);
    return logDate.getFullYear() === currentMonth.getFullYear() &&
           logDate.getMonth() === currentMonth.getMonth();
  });

  return (
    <div className="space-y-6">
      {/* 1. Gate Scanner Callout & Active Session Banner */}
      <div className="p-6 rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] shadow-xs dark:shadow-xl transition-all">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${activeSession ? 'bg-emerald-500 animate-ping' : 'bg-[#187F83]'}`} />
              <h2 className="text-xl font-black tracking-tight text-[#172C30] dark:text-[#EDF7F5]">
                {activeSession ? 'Currently In Library Session' : 'Library Gate Check-In / Check-Out'}
              </h2>
            </div>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
              {activeSession
                ? `You checked in at ${new Date(activeSession.check_in || activeSession.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Scan the Exit QR when leaving.`
                : 'Scan the branch Entry QR when entering, and Exit QR when leaving.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {activeSession && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#D8F0EC] dark:bg-[#187F83]/20 border border-[#187F83]/30 text-[#123D43] dark:text-[#53D6D0] font-mono font-bold text-sm">
                <Clock className="w-4 h-4 animate-spin text-[#187F83] dark:text-[#53D6D0]" />
                <span>{formatDuration(elapsedSeconds)}</span>
              </div>
            )}

            <button
              onClick={() => {
                setScanResult(null);
                setScannerOpen(true);
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#123D43] hover:bg-[#187F83] text-white font-bold text-sm shadow-md hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#53D6D0]" />
              <span>{activeSession ? 'Scan Exit Gate QR' : 'Scan Gate QR'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Result Alert Toast if present */}
      {scanResult && (
        <div className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${scanResult.success ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-300' : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-500/20 text-red-800 dark:text-red-300'}`}>
          <div className="flex items-start gap-3">
            {scanResult.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-sm font-bold">{scanResult.message}</p>
              {scanResult.action === 'CHECK_IN' && scanResult.seatNumber && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Assigned Seat: {scanResult.seatNumber}</p>
              )}
              {scanResult.action === 'CHECK_OUT' && scanResult.durationFormatted && (
                <p className="text-xs text-[#187F83] dark:text-[#53D6D0] mt-0.5">Completed study duration: {scanResult.durationFormatted}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setScanResult(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#526A6D] dark:text-[#B4CAC7] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Calendar Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
            Study Attendance Calendar
          </h3>
          <div className="flex items-center gap-2 p-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] bg-[#F4F8F5] dark:bg-[#122429] text-xs font-bold text-[#172C30] dark:text-[#EDF7F5]">
            <button onClick={handlePrevMonth} className="p-1 rounded-lg hover:bg-white dark:hover:bg-white/10 transition cursor-pointer">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-bold px-2">
              {currentMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <button onClick={handleNextMonth} className="p-1 rounded-lg hover:bg-white dark:hover:bg-white/10 transition cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Custom Calendar Grid */}
        <div className="p-4 rounded-3xl border border-[#DCE8E5] dark:border-[#315057]/60 bg-[#F4F8F5] dark:bg-[#122429] space-y-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase font-bold tracking-widest font-mono text-[#718589] dark:text-[#8AA4A1]">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
            {getDaysArray().map((day, idx) => {
              const log = getAttendanceForDay(day);
              const absentDay = log ? isAbsentSession(log) : false;
              return (
                <div 
                  key={idx} 
                  className={`h-11 rounded-xl flex flex-col items-center justify-between p-1.5 border transition-all duration-200 ${
                    !day ? 'border-transparent' :
                    log && absentDay ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400 font-bold shadow-xs' :
                    log ? 'bg-[#D8F0EC] dark:bg-[#187F83]/20 border-[#187F83]/30 text-[#123D43] dark:text-[#53D6D0] font-bold shadow-xs' :
                    'bg-white dark:bg-[#193138] border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] font-bold shadow-xs hover:border-[#187F83]'
                  }`}
                >
                  {day && <span className="font-bold font-mono">{day}</span>}
                  {log && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        absentDay ? 'bg-red-500' : 'bg-[#187F83] dark:bg-[#53D6D0] animate-pulse'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Study Logs List */}
        <div className="p-5 rounded-3xl border border-[#DCE8E5] dark:border-[#315057]/60 bg-[#F4F8F5] dark:bg-[#122429] space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" /> Daily Library Time Spend Logs
          </h4>
          
          <div className="overflow-x-auto rounded-2xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE8E5] dark:border-[#315057] text-[10px] font-bold uppercase tracking-wider bg-[#F4F8F5] dark:bg-[#122429] text-[#718589] dark:text-[#8AA4A1]">
                  <th className="p-3">Date</th>
                  <th className="p-3">Check-In</th>
                  <th className="p-3">Check-Out</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE8E5] dark:divide-[#315057] text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log) => {
                    const checkIn = log.check_in || log.check_in_time;
                    const checkOut = log.check_out || log.check_out_time;
                    const duration = log.duration_seconds || 0;
                    return (
                      <tr key={log.id} className="hover:bg-[#F4F8F5]/60 dark:hover:bg-white/5 transition-colors">
                        <td className="p-3 font-semibold text-[#172C30] dark:text-[#EDF7F5]">
                          {new Date(checkIn).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="p-3 font-mono">
                          {new Date(checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="p-3 font-mono">
                          {checkOut ? new Date(checkOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold text-[#187F83] dark:text-[#53D6D0]">
                          {checkOut ? formatDuration(duration) : formatDuration(elapsedSeconds)}
                        </td>
                        <td className="p-3 font-mono text-[10px] text-[#718589] dark:text-[#8AA4A1]">
                          {log.device_source || 'QR_CODE'}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${getStatusBadge(log)}`}>
                            {getStatusLabel(log)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#718589] dark:text-[#8AA4A1] font-medium">
                      No attendance logs found for this month.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. Gate Camera Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE8E5] dark:border-[#315057]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#D8F0EC] dark:bg-[#187F83]/20 text-[#123D43] dark:text-[#53D6D0] border border-[#187F83]/30">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">Scan Branch Gate QR</h3>
                  <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">Point your camera at Entry QR or Exit QR</p>
                </div>
              </div>
              <button
                onClick={() => setScannerOpen(false)}
                className="p-1.5 rounded-xl hover:bg-[#EDF4F2] dark:hover:bg-white/10 text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-black/90 border border-[#DCE8E5] dark:border-[#315057] p-2 flex flex-col items-center">
              <QRScanner
                active={scannerOpen}
                scannerId="student-gate-scanner"
                onScanSuccess={handleScanSuccess}
                onClose={() => setScannerOpen(false)}
                onStartClick={() => {}}
              />
              <p className="text-[11px] text-[#B4CAC7] text-center mt-3">
                Ensure good lighting and hold steady. Scanning will automatically check you in or out.
              </p>
            </div>

            {scanLoading && (
              <div className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#D8F0EC] dark:bg-[#187F83]/20 border border-[#187F83]/30 text-[#123D43] dark:text-[#53D6D0] text-xs font-bold">
                <Clock className="w-4 h-4 animate-spin text-[#187F83] dark:text-[#53D6D0]" />
                <span>Verifying Gate Pass...</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
