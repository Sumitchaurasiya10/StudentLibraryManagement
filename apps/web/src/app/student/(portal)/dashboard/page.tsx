'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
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
  TrendingUp,
  TrendingDown,
  MapPin,
  CheckCircle2,
  CreditCard,
  ArrowUpRight,
  CircleDot,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useStudentPortal } from '../StudentPortalContext';
import { useNotifications } from '../../../providers/NotificationContext';
import { AttendanceHeatmap } from '../../../../components/student/AttendanceHeatmap';

type AnalyticsPeriod = 'daily' | 'weekly' | 'monthly';

export default function StudentDashboardPage() {
  const {
    loading,
    student,
    activeSubscription,
    payments,
    activeSession,
    attendance,
    liveDuration,
    handleSelfCheckout,
    setShowRenewalModal,
    attendanceAnalytics,
    waitingList,
    handleCancelWaitingItem,
    monthlyAttendance,
    weeklyAttendance,
    monthlyAggregateAttendance,
    heatmapData,
    heatmapYear,
    setHeatmapYear,
    heatmapSummary,
    heatmapAvailableYears,
    heatmapError,
    refreshHeatmap,
    heatmapLoading,
  } = useStudentPortal();

  const { notifications: portalNotifications, markRead } = useNotifications();

  const [nowMs, setNowMs] = useState<number>(0);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<AnalyticsPeriod>('daily');

  useEffect(() => {
    const timer = setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const formatDurationStr = (sec: number): string => {
    const safeSec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(safeSec / 3600);
    const m = Math.floor((safeSec % 3600) / 60);
    const s = safeSec % 60;
    return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
  };

  const formatTimeShort = (iso?: string | null): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  };

  const formatDateMedium = (iso?: string | null): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Derive real membership status, dates, remaining days, and payment state
  const membershipInfo = useMemo(() => {
    if (!activeSubscription) {
      return {
        planName: 'No Subscription',
        statusText: 'Inactive',
        cardClass: 'bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm',
        badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        paymentLabel: 'No Plan',
        paymentBadgeClass: 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300',
        startDate: '—',
        endDate: '—',
        remainingDays: 0,
        progressPercent: 0,
      };
    }

    const referenceNowMs = nowMs || (activeSubscription.start_date ? new Date(activeSubscription.start_date).getTime() : 0);
    const startMs = activeSubscription.start_date ? new Date(activeSubscription.start_date).getTime() : referenceNowMs;
    const endMs = activeSubscription.end_date ? new Date(activeSubscription.end_date).getTime() : referenceNowMs;
    const remainingDays = nowMs ? Math.max(0, Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24))) : 0;
    const totalSpanDays = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)));
    const progressPercent = Math.min(100, Math.max(0, Math.round((remainingDays / totalSpanDays) * 100)));

    let statusText = 'Expired';
    let cardClass = 'bg-rose-50/70 dark:bg-[#193138] border border-rose-200 dark:border-rose-500/25 shadow-sm';
    let badgeClass = 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/25';

    if (activeSubscription.status === 'active') {
      if (remainingDays > 7) {
        statusText = 'Active';
        cardClass = 'bg-emerald-50/60 dark:bg-[#193138] border border-emerald-200 dark:border-emerald-500/25 shadow-sm';
        badgeClass = 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16866B] dark:text-[#50C7A1] border-emerald-200 dark:border-emerald-500/25';
      } else if (remainingDays > 0) {
        statusText = 'Expiring Soon';
        cardClass = 'bg-amber-50/60 dark:bg-[#193138] border border-amber-200 dark:border-amber-500/25 shadow-sm';
        badgeClass = 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/25';
      }
    }

    const dueAmount = Number(activeSubscription.due_amount || 0);
    const matchingPayment = (payments || []).find((p: { subscription_id?: string; payment_status?: string }) => p.subscription_id === activeSubscription.id);
    const rawPayStatus = activeSubscription.latest_payment_status || matchingPayment?.payment_status;

    let paymentLabel = 'Paid';
    let paymentBadgeClass = 'bg-emerald-100/80 dark:bg-emerald-950/50 text-[#16866B] dark:text-[#50C7A1]';

    if (dueAmount > 0) {
      paymentLabel = `Due ₹${dueAmount.toLocaleString()}`;
      paymentBadgeClass = 'bg-amber-100/90 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300';
    } else if (rawPayStatus && rawPayStatus !== 'completed') {
      paymentLabel = String(rawPayStatus).charAt(0).toUpperCase() + String(rawPayStatus).slice(1);
      paymentBadgeClass = 'bg-amber-100/90 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300';
    }

    return {
      planName: activeSubscription.plan_name || 'Standard Plan',
      statusText,
      cardClass,
      badgeClass,
      paymentLabel,
      paymentBadgeClass,
      startDate: formatDateMedium(activeSubscription.start_date),
      endDate: formatDateMedium(activeSubscription.end_date),
      remainingDays,
      progressPercent,
    };
  }, [activeSubscription, payments, nowMs]);

  // Derive real today check-in status and seat status
  const workspaceStatus = useMemo(() => {
    const rawSeatStatus = student?.seat_status
      ? String(student.seat_status).replace(/_/g, ' ')
      : student?.seat_number
      ? 'occupied'
      : 'unassigned';

    const seatStatusLabel = rawSeatStatus.charAt(0).toUpperCase() + rawSeatStatus.slice(1);
    const seatStatusClass =
      rawSeatStatus === 'occupied' || rawSeatStatus === 'active'
        ? 'bg-[#D8F0EC] dark:bg-[#187F83]/25 text-[#123D43] dark:text-[#53D6D0] border-[#187F83]/25'
        : rawSeatStatus === 'available'
        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16866B] dark:text-[#50C7A1] border-emerald-200 dark:border-emerald-500/25'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayAttendanceEntry = (attendance || []).find((a: { check_in_time?: string }) => {
      if (!a?.check_in_time) return false;
      return new Date(a.check_in_time) >= todayStart;
    });

    if (activeSession && !activeSession.check_out_time) {
      return {
        seatStatusLabel,
        seatStatusClass,
        checkInLabel: `Checked In (${formatTimeShort(activeSession.check_in_time)})`,
        checkInDotClass: 'bg-emerald-500 animate-pulse',
        checkInTextClass: 'text-[#16866B] dark:text-[#50C7A1]',
      };
    }

    const completedToday = activeSession?.check_out_time ? activeSession : todayAttendanceEntry;
    if (completedToday) {
      return {
        seatStatusLabel,
        seatStatusClass,
        checkInLabel: completedToday.check_out_time
          ? `Checked Out (${formatTimeShort(completedToday.check_out_time)})`
          : `Checked In (${formatTimeShort(completedToday.check_in_time)})`,
        checkInDotClass: 'bg-[#187F83]',
        checkInTextClass: 'text-[#123D43] dark:text-[#53D6D0]',
      };
    }

    return {
      seatStatusLabel,
      seatStatusClass,
      checkInLabel: 'Not Checked In Today',
      checkInDotClass: 'bg-slate-400',
      checkInTextClass: 'text-[#526A6D] dark:text-[#8AA4A1]',
    };
  }, [student, activeSession, attendance]);

  // Select chart series based on Daily / Weekly / Monthly toggle
  const chartData = useMemo(() => {
    if (analyticsPeriod === 'weekly') return weeklyAttendance || [];
    if (analyticsPeriod === 'monthly') return monthlyAggregateAttendance || [];
    return (monthlyAttendance || []).slice(-14);
  }, [analyticsPeriod, monthlyAttendance, weeklyAttendance, monthlyAggregateAttendance]);

  const hasAnyAnalyticsData =
    (monthlyAttendance?.length || 0) > 0 ||
    (weeklyAttendance?.length || 0) > 0 ||
    (monthlyAggregateAttendance?.length || 0) > 0;

  // Library announcements: prioritize 'announcements' category, falling back cleanly to active student notifications
  const dashboardAnnouncements = useMemo(() => {
    const list = portalNotifications || [];
    const announcementItems = list.filter((n) => n.category === 'announcements');
    return (announcementItems.length > 0 ? announcementItems : list).slice(0, 4);
  }, [portalNotifications]);

  // Real benchmark targets for productivity card progress bars (8h/day, 40h/wk, 160h/mo, 1200h/yr)
  const todaySeconds = Number(attendanceAnalytics?.todaySeconds || 0);
  const weeklySeconds = Number(attendanceAnalytics?.weeklySeconds || 0);
  const monthlySeconds = Number(attendanceAnalytics?.monthlySeconds || 0);
  const yearlySeconds = Number(attendanceAnalytics?.yearlySeconds || 0);

  const productivityCards = [
    {
      label: "Today's Study",
      seconds: todaySeconds,
      icon: Clock3,
      subText: `${attendanceAnalytics?.todayDays ? 'Checked in today' : 'No session today'}`,
      progress: Math.min(100, Math.round((todaySeconds / (8 * 3600)) * 100)),
      growth: null as number | null,
      growthLabel: '',
    },
    {
      label: 'This Week',
      seconds: weeklySeconds,
      icon: Calendar,
      subText: `${attendanceAnalytics?.weeklyDays || 0} active day${(attendanceAnalytics?.weeklyDays || 0) === 1 ? '' : 's'}`,
      progress: Math.min(100, Math.round((weeklySeconds / (40 * 3600)) * 100)),
      growth: attendanceAnalytics ? Number(attendanceAnalytics.weeklyGrowth || 0) : 0,
      growthLabel: 'vs last week',
    },
    {
      label: 'This Month',
      seconds: monthlySeconds,
      icon: TrendingUp,
      subText: `${attendanceAnalytics?.monthlyDays || 0} active day${(attendanceAnalytics?.monthlyDays || 0) === 1 ? '' : 's'}`,
      progress: Math.min(100, Math.round((monthlySeconds / (160 * 3600)) * 100)),
      growth: attendanceAnalytics ? Number(attendanceAnalytics.monthlyGrowth || 0) : 0,
      growthLabel: 'vs last month',
    },
    {
      label: 'This Year',
      seconds: yearlySeconds,
      icon: Award,
      subText: `${attendanceAnalytics?.totalStudyDays || 0} total day${(attendanceAnalytics?.totalStudyDays || 0) === 1 ? '' : 's'}`,
      progress: Math.min(100, Math.round((yearlySeconds / (1200 * 3600)) * 100)),
      growth: null as number | null,
      growthLabel: '',
    },
  ];

  const getPriorityBadgeStyle = (priority?: string) => {
    switch (priority) {
      case 'critical':
        return 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-500/30';
      case 'high':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-500/30';
      case 'low':
        return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      default:
        return 'bg-[#D8F0EC] text-[#123D43] border-[#187F83]/20 dark:bg-[#187F83]/25 dark:text-[#53D6D0] dark:border-[#53D6D0]/25';
    }
  };

  if (loading && !student) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057]" />
          ))}
        </div>
        <div className="h-44 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057]" />
        <div className="h-48 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Active Study Session Banner */}
      {activeSession && !activeSession.check_out_time && (
        <div className="p-5 sm:p-6 rounded-3xl bg-[#D8F0EC]/65 dark:bg-[#203A41]/60 border border-[#187F83]/30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm text-[#172C30] dark:text-[#EDF7F5]">
          <div className="flex items-center gap-4">
            <div className="p-3.5 rounded-2xl bg-[#187F83]/15 text-[#187F83] dark:text-[#53D6D0]">
              <Clock3 className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-black text-[#187F83] dark:text-[#53D6D0] uppercase tracking-widest block">
                Active Study Session
              </span>
              <h4 className="text-sm font-bold text-[#172C30] dark:text-white mt-0.5">
                Checked In: {formatTimeShort(activeSession.check_in_time)}
                {student?.seat_number ? ` • Seat ${student.seat_number}` : ''}
              </h4>
            </div>
          </div>
          <div className="flex items-center gap-5 w-full sm:w-auto justify-between sm:justify-end">
            <div className="text-left sm:text-right">
              <span className="text-[9px] text-[#526A6D] dark:text-[#B4CAC7] font-semibold block uppercase tracking-wider">
                Live Duration
              </span>
              <span className="text-2xl font-black text-[#172C30] dark:text-white font-mono">
                {liveDuration}
              </span>
            </div>
            <button
              onClick={handleSelfCheckout}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              Check Out
            </button>
          </div>
        </div>
      )}

      {/* Primary KPI Grid: Membership, Workspace Seat, Study Streaks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
        {/* 1. Membership Card */}
        <div className={`p-5 rounded-3xl flex flex-col justify-between min-h-[184px] transition-all duration-300 ${membershipInfo.cardClass}`}>
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block">
                Membership Plan
              </span>
              <h4 className="font-extrabold text-base text-[#172C30] dark:text-white pt-0.5 truncate">
                {membershipInfo.planName}
              </h4>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${membershipInfo.badgeClass}`}>
                {membershipInfo.statusText}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 py-2.5 my-1 border-y border-[#DCE8E5]/70 dark:border-white/10 text-[10px]">
            <div>
              <span className="text-[#718589] dark:text-[#8AA4A1] block font-medium">Start Date</span>
              <span className="font-bold text-[#172C30] dark:text-white">{membershipInfo.startDate}</span>
            </div>
            <div className="text-right">
              <span className="text-[#718589] dark:text-[#8AA4A1] block font-medium">Expiry Date</span>
              <span className="font-bold text-[#172C30] dark:text-white">{membershipInfo.endDate}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="w-full h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#187F83] dark:bg-[#53D6D0] transition-all duration-500"
                style={{ width: `${membershipInfo.progressPercent}%` }}
              />
            </div>
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-[#172C30] dark:text-white">
                  {membershipInfo.remainingDays} Days Left
                </span>
                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold inline-flex items-center gap-1 ${membershipInfo.paymentBadgeClass}`}>
                  <CreditCard className="w-2.5 h-2.5" />
                  {membershipInfo.paymentLabel}
                </span>
              </div>
              <button
                onClick={() => setShowRenewalModal(true)}
                className="px-3 py-1.5 bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Renew</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Workspace Seat Card */}
        <div className="p-5 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between min-h-[184px]">
          <div className="flex justify-between items-start gap-3">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block">
                Workspace Seat
              </span>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <h4 className="font-extrabold text-2xl text-[#172C30] dark:text-white leading-none">
                  {student?.seat_number || 'Unassigned'}
                </h4>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${workspaceStatus.seatStatusClass}`}>
                  {workspaceStatus.seatStatusLabel}
                </span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] shrink-0">
              <Armchair className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-1.5 py-2 border-y border-[#DCE8E5]/70 dark:border-white/10 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#526A6D] dark:text-[#B4CAC7]">
              <MapPin className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
              <span className="truncate font-semibold text-[#172C30] dark:text-white">
                {student?.branch_name || 'Assigned Branch'}
              </span>
            </div>
            <div className="text-[10px] text-[#526A6D] dark:text-[#B4CAC7] flex flex-wrap gap-x-2">
              <span>Floor: <strong className="text-[#172C30] dark:text-white">{student?.floor_name || 'N/A'}</strong></span>
              <span>•</span>
              <span>Room: <strong className="text-[#172C30] dark:text-white">{student?.room_name || 'N/A'}</strong></span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className={`inline-flex items-center gap-1.5 ${workspaceStatus.checkInTextClass}`}>
              <span className={`w-2 h-2 rounded-full ${workspaceStatus.checkInDotClass}`} />
              {workspaceStatus.checkInLabel}
            </span>
            {student?.shift_name && (
              <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] font-semibold truncate max-w-[110px]">
                {student.shift_name}
              </span>
            )}
          </div>
        </div>

        {/* 3. Study Streaks Card */}
        <div className="p-5 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex flex-col justify-between min-h-[184px]">
          <div className="flex justify-between items-start gap-2">
            <div>
              <span className="text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block">
                Study Streaks
              </span>
              <h4 className="font-extrabold text-xl text-amber-600 dark:text-amber-400 pt-1.5 flex items-center gap-1.5">
                <Flame className="w-5 h-5 text-amber-500 fill-amber-500" />
                <span>{attendanceAnalytics?.currentStreak || 0} Days Current</span>
              </h4>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400 shrink-0">
              <span className="text-[9px] font-black uppercase tracking-wider block">
                Longest: {attendanceAnalytics?.longestStreak || 0}d
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#DCE8E5]/70 dark:border-white/10">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-[#526A6D] dark:text-[#B4CAC7] font-semibold">
                Attendance Consistency
              </span>
              <span className="text-[#16866B] dark:text-[#50C7A1] font-extrabold">
                {attendanceAnalytics?.attendancePercentage ?? 0}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EDF4F2] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#187F83] to-[#53D6D0] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, attendanceAnalytics?.attendancePercentage ?? 0))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Waiting List Queue Widget */}
      {waitingList.filter((w) => w.status === 'waiting').map((item) => (
        <div key={item.id} className="p-5 rounded-3xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">
              Waiting List Position
            </span>
            <h4 className="text-sm font-bold text-[#172C30] dark:text-white">
              Queue Position: #{item.queue_position || 'Calculated'}
            </h4>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
              Type: <strong>{item.seat_type_name || 'Standard'}</strong> | Floor: <strong>{item.floor_name || 'Any'}</strong>
            </p>
          </div>
          <button
            onClick={() => handleCancelWaitingItem(item.id)}
            className="px-3.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold rounded-xl hover:bg-rose-100 transition-all cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Leave Queue</span>
          </button>
        </div>
      ))}

      {/* 4. Study Productivity & Comparisons */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4 text-[#172C30] dark:text-[#EDF7F5]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <BarChart4 className="w-4.5 h-4.5 text-[#187F83] dark:text-[#53D6D0]" /> Study Productivity &amp; Comparisons
          </h3>
          <span className="text-[10px] font-semibold text-[#526A6D] dark:text-[#B4CAC7]">
            Computed from verified check-in &amp; check-out logs
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {productivityCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="p-4 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] flex flex-col justify-between space-y-3 shadow-xs hover:border-[#53D6D0]/60 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#526A6D] dark:text-[#B4CAC7] font-bold uppercase tracking-wider">
                    {card.label}
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div>
                  <span className="text-lg font-black text-[#172C30] dark:text-white font-mono tracking-tight block">
                    {formatDurationStr(card.seconds)}
                  </span>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span className="text-[10px] text-[#718589] dark:text-[#8AA4A1] font-medium">
                      {card.subText}
                    </span>
                    {card.growth !== null && (
                      <span
                        className={`text-[9px] font-bold inline-flex items-center gap-0.5 ${
                          card.growth >= 0
                            ? 'text-[#16866B] dark:text-[#50C7A1]'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {card.growth >= 0 ? (
                          <TrendingUp className="w-2.5 h-2.5" />
                        ) : (
                          <TrendingDown className="w-2.5 h-2.5" />
                        )}
                        {card.growth >= 0 ? `+${card.growth}%` : `${card.growth}%`} {card.growthLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[#DCE8E5] dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#187F83] to-[#53D6D0] transition-all duration-500"
                    style={{ width: `${card.progress}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievements & Milestones */}
      {attendanceAnalytics?.achievements?.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <Award className="w-4.5 h-4.5 text-amber-500" /> Milestones &amp; Achievements
          </h3>
          <div className="flex flex-wrap gap-3">
            {attendanceAnalytics.achievements.map((badge: { id: string; achievement_name: string }) => (
              <div
                key={badge.id}
                className="flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/20 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-bold shadow-xs"
              >
                <Award className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>{badge.achievement_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. GitHub-Style Attendance Intensity Heatmap */}
      <AttendanceHeatmap
        data={heatmapData}
        year={heatmapYear}
        onYearChange={setHeatmapYear}
        availableYears={heatmapAvailableYears}
        summary={heatmapSummary}
        fallbackAnalytics={attendanceAnalytics}
        assignedSeatNumber={student?.seat_number}
        loading={heatmapLoading}
        error={heatmapError}
        onRetry={refreshHeatmap}
      />

      {/* 6. Attendance Analytics & Library Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Analytics Card */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4 text-[#172C30] dark:text-[#EDF7F5] flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
                <BarChart4 className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" /> Attendance Analytics
              </h3>

              <div className="inline-flex p-1 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]">
                {(['daily', 'weekly', 'monthly'] as AnalyticsPeriod[]).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setAnalyticsPeriod(period)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize transition-all cursor-pointer ${
                      analyticsPeriod === period
                        ? 'bg-[#187F83] text-white shadow-xs'
                        : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>

            {/* Three Compact Attendance Performance Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="px-3 py-2.5 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5]/80 dark:border-[#315057]">
                <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] block font-bold uppercase tracking-wider">
                  Attendance %
                </span>
                <span className="text-sm font-extrabold text-[#16866B] dark:text-[#50C7A1] mt-0.5 block">
                  {attendanceAnalytics?.attendancePercentage ?? 0}%
                </span>
              </div>
              <div className="px-3 py-2.5 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5]/80 dark:border-[#315057]">
                <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] block font-bold uppercase tracking-wider">
                  Present Days
                </span>
                <span className="text-sm font-extrabold text-[#187F83] dark:text-[#53D6D0] mt-0.5 block">
                  {attendanceAnalytics?.presentDays ?? attendanceAnalytics?.totalStudyDays ?? 0}
                </span>
              </div>
              <div className="px-3 py-2.5 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5]/80 dark:border-[#315057]">
                <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] block font-bold uppercase tracking-wider">
                  Total Check-ins
                </span>
                <span className="text-sm font-extrabold text-[#172C30] dark:text-white mt-0.5 block">
                  {attendanceAnalytics?.totalCheckIns ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="h-52 w-full text-xs">
            {hasAnyAnalyticsData && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {analyticsPeriod === 'daily' ? (
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E5" strokeOpacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#526A6D"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#526A6D"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#123D43',
                        borderColor: '#187F83',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '11px',
                      }}
                      labelStyle={{ color: '#80D5CB', fontWeight: 700 }}
                      itemStyle={{ color: '#FFFFFF' }}
                      formatter={(value: unknown) => [
                        `${value} check-in${Number(value) === 1 ? '' : 's'}`,
                        'Attendance Frequency',
                      ]}
                    />
                    <Bar
                      dataKey="checkIns"
                      fill="#187F83"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                ) : (
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="studentAttendancePctFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#187F83" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#53D6D0" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE8E5" strokeOpacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#526A6D"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#526A6D"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      domain={[0, 100]}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#123D43',
                        borderColor: '#187F83',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '11px',
                      }}
                      labelStyle={{ color: '#80D5CB', fontWeight: 700 }}
                      itemStyle={{ color: '#FFFFFF' }}
                      formatter={(value: unknown, _name, item) => [
                        `${value}% (${item?.payload?.attendedDays ?? 0} days • ${item?.payload?.checkIns ?? 0} check-ins)`,
                        'Attendance Rate',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="attendancePct"
                      stroke="#187F83"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#studentAttendancePctFill)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-4 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-dashed border-[#DCE8E5] dark:border-[#315057]">
                <div className="w-10 h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center mb-2.5">
                  <BarChart4 className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#172C30] dark:text-white">
                  No attendance performance records yet
                </p>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-1 max-w-xs leading-relaxed">
                  Check in at your study centre using your digital QR card to track daily, weekly, and monthly attendance frequency and punctuality.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Library Announcements Card */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4 text-[#172C30] dark:text-[#EDF7F5] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" /> Library Announcements
            </h3>
            <Link
              href="/student/notifications"
              className="text-[11px] font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3 max-h-[268px] overflow-y-auto pr-1 custom-scrollbar flex-1">
            {dashboardAnnouncements.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-2xl border transition-all space-y-2 text-xs ${
                  !n.is_read
                    ? 'bg-[#D8F0EC]/35 dark:bg-[#187F83]/15 border-[#187F83]/30'
                    : 'bg-[#F4F8F5] dark:bg-[#122429] border-[#DCE8E5] dark:border-[#315057]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {!n.is_read ? (
                      <CircleDot className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#718589] dark:text-[#8AA4A1] shrink-0" />
                    )}
                    <h4 className="text-xs font-bold text-[#172C30] dark:text-white truncate">
                      {n.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {n.category && (
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[9px] font-bold uppercase text-[#526A6D] dark:text-[#B4CAC7]">
                        {n.category}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[9px] font-bold uppercase ${getPriorityBadgeStyle(
                        n.priority
                      )}`}
                    >
                      {n.priority || 'medium'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] line-clamp-2 leading-relaxed">
                  {n.body}
                </p>

                <div className="flex items-center justify-between text-[10px] text-[#718589] dark:text-[#8AA4A1] pt-1">
                  <span>
                    {new Date(n.created_at).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>

                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="text-[10px] font-bold text-[#187F83] dark:text-[#53D6D0] hover:underline cursor-pointer"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            ))}

            {dashboardAnnouncements.length === 0 && (
              <div className="flex flex-col items-center justify-center h-48 text-center px-4 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-dashed border-[#DCE8E5] dark:border-[#315057]">
                <div className="w-10 h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#187F83] dark:text-[#53D6D0] flex items-center justify-center mb-2.5">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#172C30] dark:text-white">
                  No library announcements yet
                </p>
                <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-1 max-w-xs">
                  Notices, schedule updates, and reminders for your branch will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
