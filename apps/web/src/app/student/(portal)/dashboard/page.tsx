'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock3,
  Sparkles,
  Armchair,
  Flame,
  Trash2,
  BarChart4,
  Award,
  Calendar,
  Bell,
  Library
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip
} from 'recharts';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentDashboardPage() {
  const {
    student,
    activeSubscription,
    activeSession,
    liveDuration,
    handleSelfCheckout,
    setShowRenewalModal,
    attendanceAnalytics,
    waitingList,
    handleCancelWaitingItem,
    monthlyAttendance,
    notifications,
    heatmapData,
    heatmapYear,
    setHeatmapYear
  } = useStudentPortal();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const formatDurationStr = (sec: number): string => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
  };

  const renderHeatmap = () => {
    if (!mounted) {
      return (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4 animate-pulse">
          <div className="h-5 w-40 bg-slate-800 rounded animate-pulse" />
          <div className="h-[95px] w-full bg-slate-800/20 rounded-2xl animate-pulse" />
        </div>
      );
    }
    const today = new Date();
    
    // Timezone-safe date key parsers
    const getHeatmapDateKey = (dateInput: any): string => {
      if (!dateInput) return '';
      if (typeof dateInput === 'string') {
        const match = dateInput.match(/^(\d{4}-\d{2}-\d{2})/);
        if (match) return match[1];
      }
      const d = new Date(dateInput);
      if (isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayVal = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayVal}`;
    };

    const getLocalDayKey = (d: Date): string => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayVal = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayVal}`;
    };

    const dateMap = new Map((heatmapData || []).map(h => [getHeatmapDateKey(h.date), Number(h.total_seconds)]));

    const monthsData = [];
    const isCurrent = heatmapYear === 'Current';
    const targetYear = isCurrent ? today.getFullYear() : parseInt(heatmapYear, 10);

    // Loop through 12 months
    for (let i = 11; i >= 0; i--) {
      let d;
      if (isCurrent) {
        d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      } else {
        d = new Date(targetYear, 11 - i, 1);
      }
      const year = d.getFullYear();
      const monthIdx = d.getMonth();

      const firstDayOfMonth = new Date(year, monthIdx, 1);
      const lastDayOfMonth = new Date(year, monthIdx + 1, 0);

      // Align start date to the Sunday of the first week of the month
      const monthStartDate = new Date(firstDayOfMonth);
      monthStartDate.setDate(1 - firstDayOfMonth.getDay());

      // Align end date to the Saturday of the last week of the month
      const monthEndDate = new Date(lastDayOfMonth);
      monthEndDate.setDate(lastDayOfMonth.getDate() + (6 - lastDayOfMonth.getDay()));

      const daysList = [];
      let tempDate = new Date(monthStartDate);
      while (tempDate <= monthEndDate) {
        if (tempDate.getMonth() === monthIdx && tempDate.getFullYear() === year) {
          daysList.push(new Date(tempDate));
        } else {
          daysList.push(null);
        }
        tempDate.setDate(tempDate.getDate() + 1);
      }

      // Group into weeks
      const monthWeeks = [];
      let currentWeek = [];
      for (const day of daysList) {
        currentWeek.push(day);
        if (currentWeek.length === 7) {
          monthWeeks.push(currentWeek);
          currentWeek = [];
        }
      }
      if (currentWeek.length > 0) {
        monthWeeks.push(currentWeek);
      }

      monthsData.push({
        label: firstDayOfMonth.toLocaleString('default', { month: 'short' }),
        weeks: monthWeeks,
        year
      });
    }

    const getColorClass = (seconds: number) => {
      if (seconds === 0) return 'bg-slate-800/40 hover:bg-slate-700/40';
      if (seconds < 4 * 3600) return 'bg-emerald-950/60 border border-emerald-900/30 hover:bg-emerald-900/60';
      if (seconds < 8 * 3600) return 'bg-emerald-700 border border-emerald-600/30 hover:bg-emerald-600';
      return 'bg-emerald-500 border border-emerald-400/30 hover:bg-emerald-400';
    };

    const currentYear = new Date().getFullYear();
    const yearsOptions = ['Current'];
    for (let yr = currentYear; yr >= 2024; yr--) {
      yearsOptions.push(String(yr));
    }

    return (
      <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" /> Attendance Intensity Heatmap
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
              {heatmapYear === 'Current' ? 'Your study activity density over the past 365 days' : `Your study activity density in calendar year ${heatmapYear}`}
            </p>
          </div>
          
          <div className="relative">
            <select
              value={heatmapYear}
              onChange={(e) => setHeatmapYear(e.target.value)}
              className="px-3 py-1.5 bg-slate-950/60 border border-white/5 rounded-xl text-[11px] text-slate-300 font-bold focus:outline-none focus:border-primary/50 cursor-pointer shadow-md"
            >
              {yearsOptions.map((yr) => (
                <option key={yr} value={yr} className="bg-slate-950 text-slate-300">
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="overflow-x-auto pb-2 custom-scrollbar">
          <div className="flex gap-[18px] min-w-[700px] select-none pt-2">
            {monthsData.map((month, mIdx) => (
              <div key={mIdx} className="flex flex-col items-center gap-2 shrink-0">
                <div className="flex gap-[3px]">
                  {month.weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-[3px] justify-between h-[88px]">
                      {week.map((day, dIdx) => {
                        if (!day) {
                          return <div key={dIdx} className="w-2.5 h-2.5 rounded-sm bg-transparent" />;
                        }
                        const dateStr = getLocalDayKey(day);
                        const seconds = dateMap.get(dateStr) || 0;
                        const hours = Math.round((seconds / 3600) * 10) / 10;
                        return (
                          <div
                            key={dIdx}
                            title={`${day.toLocaleDateString()}: ${hours} study hours`}
                            className={`w-2.5 h-2.5 rounded-sm transition-all duration-150 cursor-pointer ${getColorClass(seconds)}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500 font-bold">
                  {month.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold pt-1.5 border-t border-white/5">
          <div className="flex items-center gap-1.5 font-mono">
            <span>Less</span>
            <div className="w-2.5 h-2.5 rounded-sm bg-slate-800/40" />
            <div className="w-2.5 h-2.5 rounded-sm bg-emerald-950/60" />
            <div className="w-2.5 h-2.5 rounded-sm bg-emerald-700" />
            <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            <span>More</span>
          </div>
          <span>Total Checked Days: {heatmapData?.length || 0}</span>
        </div>
      </div>
    );
  };

  // Calculate membership values
  const remainingDays = activeSubscription
    ? Math.max(0, Math.ceil((new Date(activeSubscription.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  let cardBorderColor = 'bg-gradient-to-br from-red-500/10 to-pink-500/10 border border-red-500/20 hover:border-red-500/50 hover:scale-[1.02] transition-all duration-300 shadow';
  let statusBadgeColor = 'bg-red-500/10 text-red-400 border-red-500/20';
  let statusText = 'Expired';
  
  if (activeSubscription && activeSubscription.status === 'active') {
    if (remainingDays > 7) {
      statusText = 'Active';
      cardBorderColor = 'bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 hover:border-emerald-500/50 hover:scale-[1.02] transition-all duration-300 shadow';
      statusBadgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    } else if (remainingDays > 0) {
      statusText = 'Expiring Soon';
      cardBorderColor = 'bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 hover:border-amber-500/50 hover:scale-[1.02] transition-all duration-300 shadow';
      statusBadgeColor = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    }
  }

  return (
    <div className="space-y-6">
      {/* Active Study Session Timer */}
      {activeSession && !activeSession.check_out_time && (
        <div className="p-6 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-[0_0_20px_rgba(16,185,129,0.08)]">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-emerald-500/20 text-emerald-400">
              <Clock3 className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">Active Study Session</span>
              <h4 className="text-sm font-bold text-white mt-0.5">Checked In: {new Date(activeSession.check_in_time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</h4>
            </div>
          </div>
          <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end">
            <div className="text-right">
              <span className="text-[9px] text-slate-400 font-semibold block uppercase tracking-wider">Duration</span>
              <span className="text-2xl font-black text-white font-mono">{liveDuration}</span>
            </div>
            <button
              onClick={handleSelfCheckout}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-500 to-rose-600 hover:opacity-90 text-white text-xs font-bold transition-all shadow-[0_4px_15px_rgba(244,63,94,0.3)] cursor-pointer"
            >
              Check Out
            </button>
          </div>
        </div>
      )}

      {/* Status widget grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Membership Status Widget */}
        <div className={`p-5 rounded-3xl flex flex-col justify-between h-40 transition-all duration-300 ${cardBorderColor}`}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Membership Plan</span>
              <h4 className="font-extrabold text-sm text-white pt-0.5">
                {activeSubscription ? activeSubscription.plan_name : 'No Subscription'}
              </h4>
              {activeSubscription && (
                <p className="text-[10px] text-slate-400 mt-1">
                  Expires: {new Date(activeSubscription.end_date).toLocaleDateString()}
                </p>
              )}
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${statusBadgeColor}`}>
              {statusText}
            </span>
          </div>
          <div className="flex justify-between items-end">
            <div className="text-[11px] font-bold text-white">
              {remainingDays > 0 ? `${remainingDays} Days Left` : '0 Days Left'}
            </div>
            <button
              onClick={() => setShowRenewalModal(true)}
              className="px-3 py-1.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-md flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Renew</span>
            </button>
          </div>
        </div>

        {/* Seat Widget */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-purple-500/10 to-indigo-500/10 border border-purple-500/20 hover:border-purple-500/50 hover:scale-[1.02] transition-all duration-300 shadow flex flex-col justify-between h-40">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Workspace Seat</span>
              <h4 className="font-extrabold text-2xl text-white pt-1">{student?.seat_number || 'N/A'}</h4>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-primary">
              <Armchair className="w-5 h-5" />
            </div>
          </div>
          <div className="text-[10px] text-slate-400">
            Floor: <strong className="text-white font-mono">{student?.floor_name || 'N/A'}</strong> | Room: <strong className="text-white">{student?.room_name || 'N/A'}</strong>
          </div>
        </div>

        {/* Study Streaks Widget */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 hover:border-amber-500/50 hover:scale-[1.02] transition-all duration-300 shadow flex flex-col justify-between h-40">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Study Streaks</span>
              <h4 className="font-extrabold text-lg text-amber-500 pt-1 flex items-center gap-1.5">
                <Flame className="w-5 h-5 text-amber-500 fill-amber-500 animate-pulse" />
                <span>{attendanceAnalytics?.currentStreak || 0} Days Current</span>
              </h4>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-amber-500">
              <span className="text-[9px] font-black uppercase tracking-wider block">Max: {attendanceAnalytics?.longestStreak || 0}d</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 flex justify-between items-end">
            <div>
              Avg: <strong className="text-white">{attendanceAnalytics?.avgDailyStudyHours || 0}h/day</strong>
            </div>
            <div className="text-right text-emerald-500 font-bold">
              {attendanceAnalytics?.attendancePercentage || 0}% Attend.
            </div>
          </div>
        </div>
      </div>

      {/* Waiting List Queue Widget */}
      {waitingList.filter(w => w.status === 'waiting').map(item => (
        <div key={item.id} className="p-5 rounded-3xl bg-yellow-500/10 border border-yellow-500/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-yellow-400 uppercase tracking-wider block">Waiting List Position</span>
            <h4 className="text-sm font-bold text-white">Queue Position: #{item.queue_position || 'Calculated'}</h4>
            <p className="text-xs text-slate-400">
              Type: <strong>{item.seat_type_name || 'AC Standard'}</strong> | Floor: <strong>{item.floor_name || 'Any'}</strong>
            </p>
          </div>
          <button
            onClick={() => handleCancelWaitingItem(item.id)}
            className="px-3.5 py-1.5 bg-red-950/40 border border-red-500/30 text-red-200 text-xs font-bold rounded-xl hover:bg-red-900/30 transition-all cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Leave Queue</span>
          </button>
        </div>
      ))}

      {/* Productivity Insights */}
      <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <BarChart4 className="w-4.5 h-4.5 text-primary" /> Study Productivity & Comparisons
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/20 hover:border-blue-500/50 hover:scale-[1.02] transition-all duration-300 text-center shadow-sm">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Today's Study</span>
            <span className="text-base font-black text-white font-mono mt-1 block">
              {attendanceAnalytics ? formatDurationStr(attendanceAnalytics.todaySeconds) : '00h 00m 00s'}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 hover:border-emerald-500/50 hover:scale-[1.02] transition-all duration-300 text-center shadow-sm">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">This Week</span>
            <span className="text-base font-black text-white font-mono mt-1 block">
              {attendanceAnalytics ? formatDurationStr(attendanceAnalytics.weeklySeconds) : '00h 00m 00s'}
            </span>
            {attendanceAnalytics && (
              <span className={`text-[9px] font-bold mt-1 inline-block ${attendanceAnalytics.weeklyGrowth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-450'}`}>
                {attendanceAnalytics.weeklyGrowth >= 0 ? `+${attendanceAnalytics.weeklyGrowth}%` : `${attendanceAnalytics.weeklyGrowth}%`} vs last week
              </span>
            )}
          </div>
          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 hover:border-purple-500/50 hover:scale-[1.02] transition-all duration-300 text-center shadow-sm">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block font-sans">This Month</span>
            <span className="text-base font-black text-white font-mono mt-1 block">
              {attendanceAnalytics ? formatDurationStr(attendanceAnalytics.monthlySeconds) : '00h 00m 00s'}
            </span>
            {attendanceAnalytics && (
              <span className={`text-[9px] font-bold mt-1 inline-block ${attendanceAnalytics.monthlyGrowth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-450'}`}>
                {attendanceAnalytics.monthlyGrowth >= 0 ? `+${attendanceAnalytics.monthlyGrowth}%` : `${attendanceAnalytics.monthlyGrowth}%`} vs last month
              </span>
            )}
          </div>
          <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 hover:border-amber-500/50 hover:scale-[1.02] transition-all duration-300 text-center shadow-sm">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block font-sans">This Year</span>
            <span className="text-base font-black text-white font-mono mt-1 block">
              {attendanceAnalytics ? formatDurationStr(attendanceAnalytics.yearlySeconds) : '00h 00m 00s'}
            </span>
          </div>
        </div>
      </div>

      {/* Achievements & Milestones */}
      {attendanceAnalytics?.achievements?.length > 0 && (
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4.5 h-4.5 text-yellow-400" /> Milestones & Achievements
          </h3>
          <div className="flex flex-wrap gap-3">
            {attendanceAnalytics.achievements.map((badge: any) => (
              <div key={badge.id} className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-yellow-500/10 to-amber-500/5 border border-yellow-500/20 rounded-xl text-xs text-yellow-300 font-bold shadow-[0_2px_10px_rgba(234,179,8,0.05)]">
                <Award className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                <span>{badge.achievement_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Heatmap widget */}
      {renderHeatmap()}

      {/* Chart and Activity side-by-side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Attendance Analytics preview */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart4 className="w-4 h-4 text-emerald-400" /> Attendance Analytics
          </h3>
          <div className="h-52 w-full text-xs">
            {monthlyAttendance.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyAttendance.slice(-7)}>
                  <defs>
                    <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#64748b" tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '10px' }} />
                  <Area type="monotone" dataKey="studyHours" stroke="#10b981" fillOpacity={1} fill="url(#colorHours)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500">No chart data found in registry.</div>
            )}
          </div>
        </div>

        {/* announcements */}
        <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-accent-pink" /> Library Announcements
          </h3>
          <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
            {notifications.slice(0, 3).map(n => (
              <div key={n.id} className="p-3 rounded-2xl bg-white/2 border border-white/5 space-y-1 text-xs">
                <h4 className="text-xs font-bold text-white">{n.title}</h4>
                <p className="text-[11px] text-slate-400">{n.body}</p>
                <span className="text-[9px] text-slate-500 block">{new Date(n.created_at).toLocaleDateString()}</span>
              </div>
            ))}
            {notifications.length === 0 && (
              <p className="text-xs text-slate-500 py-12 text-center">No updates from library logged.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
