'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';
import { useTheme } from '../../../providers';

export default function StudentAttendancePage() {
  const {
    attendance,
    currentMonth,
    setCurrentMonth
  } = useStudentPortal();
  const { theme } = useTheme();

  const isDark = theme === 'dark';

  const getDaysArray = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const arr = [];
    for (let i = 0; i < firstDay; i++) arr.push(null);
    for (let i = 1; i <= totalDays; i++) arr.push(i);
    return arr;
  };

  const getAttendanceForDay = (day: number | null) => {
    if (!day) return null;
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return attendance.find(a => new Date(a.check_in).toISOString().startsWith(dateStr));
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

  // Filter logs for selected month
  const filteredLogs = attendance.filter(log => {
    const logDate = new Date(log.check_in);
    return logDate.getFullYear() === currentMonth.getFullYear() &&
           logDate.getMonth() === currentMonth.getMonth();
  });

  return (
    <div className={`p-6 rounded-3xl space-y-6 ${isDark ? 'bg-slate-900/40 border border-white/5 shadow-xl' : 'bg-white border border-neutral-200 shadow-md'}`}>
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-black flex items-center gap-2">Study Attendance Calendar</h3>
        <div className={`flex items-center gap-2 p-1.5 rounded-xl border text-xs ${isDark ? 'bg-slate-950/60 border-white/5 text-slate-300' : 'bg-neutral-50 border-neutral-200 text-neutral-800 font-bold'}`}>
          <button onClick={handlePrevMonth} className={`p-1 rounded-lg cursor-pointer transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-neutral-200/60'}`}>
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-bold px-2">
            {currentMonth.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={handleNextMonth} className={`p-1 rounded-lg cursor-pointer transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-neutral-200/60'}`}>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Custom Calendar */}
      <div className={`p-4 rounded-3xl border space-y-4 ${isDark ? 'bg-slate-950/60 border-white/5' : 'bg-neutral-50/50 border-neutral-200'}`}>
        <div className={`grid grid-cols-7 gap-1 text-center text-[10px] uppercase font-bold tracking-widest font-mono ${isDark ? 'text-slate-500' : 'text-neutral-500'}`}>
          <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
          {getDaysArray().map((day, idx) => {
            const log = getAttendanceForDay(day);
            return (
              <div 
                key={idx} 
                className={`h-11 rounded-xl flex flex-col items-center justify-between p-1.5 border transition-all duration-200 ${
                  !day ? 'border-transparent' :
                  log ? (isDark ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800 font-bold shadow-sm shadow-emerald-100/50') :
                  (isDark ? 'bg-white/2 border-white/5 text-slate-400 hover:bg-white/5 hover:border-slate-800' : 'bg-white border-neutral-200 text-neutral-800 font-bold shadow-sm hover:shadow-md hover:border-neutral-400 hover:bg-neutral-50')
                }`}
              >
                {day && <span className="font-bold font-mono">{day}</span>}
                {log && <span className={`rounded-full ${isDark ? 'w-2 h-2 bg-emerald-400 animate-pulse' : 'w-1.5 h-1.5 bg-emerald-500 animate-pulse'}`} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Study Logs List */}
      <div className={`p-5 rounded-3xl border space-y-4 ${isDark ? 'bg-slate-950/40 border-white/5' : 'bg-neutral-50/20 border-neutral-200'}`}>
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-primary" /> Daily Library Time Spend Logs
        </h4>
        
        <div className="overflow-x-auto rounded-2xl border border-white/5 bg-slate-950/30">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`border-b text-[10px] font-bold uppercase tracking-wider ${isDark ? 'border-white/5 bg-slate-900/60 text-slate-400' : 'border-neutral-200 bg-neutral-100 text-neutral-500'}`}>
                <th className="p-3">Date</th>
                <th className="p-3">Check-In</th>
                <th className="p-3">Check-Out</th>
                <th className="p-3">Duration</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs text-slate-300">
              {filteredLogs.length > 0 ? (
                filteredLogs.map((log) => (
                  <tr key={log.id} className={`${isDark ? 'hover:bg-white/1' : 'hover:bg-neutral-50'} transition-colors`}>
                    <td className={`p-3 font-medium ${isDark ? 'text-white' : 'text-neutral-800'}`}>
                      {new Date(log.check_in).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="p-3 font-mono">
                      {new Date(log.check_in).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-3 font-mono">
                      {log.check_out ? new Date(log.check_out).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Active Study'}
                    </td>
                    <td className="p-3 font-mono font-bold text-primary">
                      {log.check_out ? formatDuration(log.duration_seconds || 0) : 'Running...'}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${getStatusBadge(log.status)}`}>
                        {log.status === 'INVALID_SESSION' ? 'INVALID' : log.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500 font-medium">
                    No attendance logs found for this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
