'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Calendar,
  CalendarCheck,
  Clock3,
  Flame,
  Trophy,
  Armchair,
  RefreshCw,
  AlertCircle,
  BookOpen,
} from 'lucide-react';

export interface HeatmapRecord {
  date: string;
  total_seconds: number | string;
  first_check_in?: string | null;
  last_check_out?: string | null;
  is_active_session?: boolean;
  session_count?: number;
  seat_number?: string | null;
  attendance_status?: string | null;
}

export interface HeatmapSummary {
  totalStudyDays: number;
  totalStudySeconds: number;
  currentStreak: number;
  longestStreak: number;
  daysDeltaPct: number | null;
  hoursDeltaPct: number | null;
}

interface AttendanceHeatmapProps {
  data: HeatmapRecord[];
  year: string;
  onYearChange: (year: string) => void;
  availableYears?: number[];
  summary?: HeatmapSummary | null;
  fallbackAnalytics?: {
    currentStreak?: number;
    longestStreak?: number;
    avgDailyStudyHours?: number;
  } | null;
  assignedSeatNumber?: string | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

interface DayCell {
  date: Date;
  dateStr: string;
  inRange: boolean;
  level: 0 | 1 | 2 | 3 | 4;
  entry?: HeatmapRecord;
}

interface ActiveTooltip {
  cell: DayCell;
  leftPx: number;
  topPx: number;
  maxWidthPx: number;
  placeAbove: boolean;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const LEVEL_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-[#EDF4F2] dark:bg-[#12262C] border border-[#DCE8E5]/70 dark:border-[#244149]/80',
  1: 'bg-[#C8EBE5] dark:bg-[#194C52] border border-[#80D5CB]/55 dark:border-[#266E76]/70',
  2: 'bg-[#80D5CB] dark:bg-[#23888D] border border-[#299D98]/45 dark:border-[#34A0A5]/70',
  3: 'bg-[#299D98] dark:bg-[#38B9B1] border border-[#124F52]/25 dark:border-[#53D6D0]/65',
  4: 'bg-[#124F52] dark:bg-[#53D6D0] border border-[#0B3538]/40 dark:border-white/30',
};

const getLocalDayKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseRecordDateKey = (dateInput: unknown): string => {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Only treat bare YYYY-MM-DD dates as calendar dates directly; full ISO timestamps must convert to local date
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const d = new Date(dateInput as string | Date);
  if (isNaN(d.getTime())) return '';
  return getLocalDayKey(d);
};

// Map study seconds using realistic library shift thresholds:
// 0 = No attendance | < 2h = Short | 2h–5h = Moderate | 5h–8h = Full Shift | 8h+ = Extended
const getIntensityLevel = (seconds: number): 0 | 1 | 2 | 3 | 4 => {
  if (seconds <= 0) return 0;
  if (seconds < 2 * 3600) return 1;
  if (seconds < 5 * 3600) return 2;
  if (seconds < 8 * 3600) return 3;
  return 4;
};

const formatHoursMins = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const formatTimeShort = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};

const formatStatusLabel = (entry?: HeatmapRecord): { label: string; badgeClass: string } => {
  if (!entry) {
    return {
      label: 'No Attendance',
      badgeClass: 'bg-white/10 text-[#DCEEEF] border-white/20',
    };
  }
  if (entry.is_active_session) {
    return {
      label: 'Active Now',
      badgeClass: 'bg-[#53D6D0]/20 text-[#53D6D0] border-[#53D6D0]/40',
    };
  }
  switch (entry.attendance_status) {
    case 'LATE_ENTRY':
      return {
        label: 'Late Entry',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
      };
    case 'HALF_DAY':
      return {
        label: 'Half Day',
        badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/35',
      };
    case 'EARLY_EXIT':
      return {
        label: 'Early Exit',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
      };
    default:
      return {
        label: 'Present',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
      };
  }
};

export function AttendanceHeatmap({
  data,
  year,
  onYearChange,
  availableYears = [],
  summary,
  fallbackAnalytics,
  assignedSeatNumber,
  loading = false,
  error = null,
  onRetry,
}: AttendanceHeatmapProps) {
  const [todayKey, setTodayKey] = useState<string>('');
  const [activeTooltip, setActiveTooltip] = useState<ActiveTooltip | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTodayKey(getLocalDayKey(new Date()));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Dismiss tooltip when clicking outside the grid
  useEffect(() => {
    if (!activeTooltip) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setActiveTooltip(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [activeTooltip]);

  // Build dynamic year dropdown options (Current rolling 365 days + current/previous/historical years)
  const yearOptions = useMemo(() => {
    const currentYr = todayKey ? parseInt(todayKey.slice(0, 4), 10) : new Date().getFullYear();
    const yearSet = new Set<number>([currentYr, currentYr - 1, currentYr - 2]);
    availableYears.forEach((y) => {
      if (!isNaN(y) && y >= 2020) yearSet.add(y);
    });
    const sortedYears = Array.from(yearSet).sort((a, b) => b - a).map(String);
    return ['Current', ...sortedYears];
  }, [availableYears, todayKey]);

  // Memoize 53-week Mon–Sun calendar matrix & month positions
  const { weeks, monthLabels } = useMemo(() => {
    if (!todayKey) {
      return { weeks: [] as DayCell[][], monthLabels: [] as { label: string; colIndex: number }[] };
    }

    const recordMap = new Map<string, HeatmapRecord>();
    (data || []).forEach((rec) => {
      const k = parseRecordDateKey(rec.date);
      if (k) recordMap.set(k, rec);
    });

    const isRollingCurrent = year === 'Current';
    const anchorToday = new Date(`${todayKey}T00:00:00`);

    let rangeStart: Date;
    let rangeEnd: Date;
    let gridStart: Date;
    let gridEnd: Date;

    if (isRollingCurrent) {
      rangeEnd = new Date(anchorToday);
      rangeStart = new Date(anchorToday);
      rangeStart.setDate(rangeStart.getDate() - 364);

      // Align final column to the Mon–Sun week containing today, spanning 53 columns (371 days)
      const endDowMon0 = (rangeEnd.getDay() + 6) % 7;
      const endWeekMonday = new Date(rangeEnd);
      endWeekMonday.setDate(rangeEnd.getDate() - endDowMon0);

      gridStart = new Date(endWeekMonday);
      gridStart.setDate(endWeekMonday.getDate() - 52 * 7);

      gridEnd = new Date(endWeekMonday);
      gridEnd.setDate(endWeekMonday.getDate() + 6);
    } else {
      const targetYear = parseInt(year, 10) || anchorToday.getFullYear();
      rangeStart = new Date(targetYear, 0, 1);
      rangeEnd = new Date(targetYear, 11, 31);

      const startDowMon0 = (rangeStart.getDay() + 6) % 7;
      gridStart = new Date(rangeStart);
      gridStart.setDate(rangeStart.getDate() - startDowMon0);

      const endDowMon0 = (rangeEnd.getDay() + 6) % 7;
      gridEnd = new Date(rangeEnd);
      gridEnd.setDate(rangeEnd.getDate() + (6 - endDowMon0));
    }

    const weeksMatrix: DayCell[][] = [];
    const cursor = new Date(gridStart);

    while (cursor <= gridEnd) {
      const weekCol: DayCell[] = [];
      for (let row = 0; row < 7; row++) {
        const cellDate = new Date(cursor);
        const dateStr = getLocalDayKey(cellDate);
        const inRange = cellDate >= rangeStart && cellDate <= rangeEnd;
        const entry = inRange ? recordMap.get(dateStr) : undefined;
        const totalSec = entry ? Number(entry.total_seconds || 0) : 0;

        weekCol.push({
          date: cellDate,
          dateStr,
          inRange,
          level: inRange ? getIntensityLevel(totalSec) : 0,
          entry,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeksMatrix.push(weekCol);
    }

    // Position month labels directly above the first week containing that month (preventing tight edge collisions)
    const months: { label: string; colIndex: number }[] = [];
    let lastShownMonthKey = '';
    let lastShownCol = -4;

    weeksMatrix.forEach((week, colIndex) => {
      const firstOfMonth = week.find((c) => c.inRange && c.date.getDate() === 1);
      const fallbackFirstInRange = colIndex === 0 ? week.find((c) => c.inRange) : undefined;
      const targetCell = firstOfMonth || fallbackFirstInRange;

      if (targetCell) {
        const monthKey = `${targetCell.date.getFullYear()}-${targetCell.date.getMonth()}`;
        if (monthKey !== lastShownMonthKey) {
          // Ensure at least 2 columns clearance from a previous label (e.g., partial first week vs month 1st)
          if (colIndex - lastShownCol >= 2) {
            months.push({
              label: targetCell.date.toLocaleString('default', { month: 'short' }),
              colIndex,
            });
            lastShownCol = colIndex;
            lastShownMonthKey = monthKey;
          } else if (months.length > 0 && colIndex <= 2 && firstOfMonth) {
            // Replace tight column-0 partial label with the clean next month label
            months[months.length - 1] = {
              label: targetCell.date.toLocaleString('default', { month: 'short' }),
              colIndex,
            };
            lastShownCol = colIndex;
            lastShownMonthKey = monthKey;
          }
        }
      }
    });

    return { weeks: weeksMatrix, monthLabels: months };
  }, [data, year, todayKey]);

  // Derived summary statistics (backed by API response or computed deterministically from data)
  const stats = useMemo(() => {
    const totalDays = summary?.totalStudyDays ?? (data?.length || 0);
    const totalSeconds =
      summary?.totalStudySeconds ??
      (data || []).reduce((acc, item) => acc + Number(item.total_seconds || 0), 0);

    const currentStreak =
      summary?.currentStreak ??
      (year === 'Current' ? fallbackAnalytics?.currentStreak ?? 0 : 0);

    const longestStreak =
      summary?.longestStreak ??
      (year === 'Current' ? fallbackAnalytics?.longestStreak ?? 0 : 0);

    return {
      totalDays,
      totalSeconds,
      currentStreak,
      longestStreak,
      daysDeltaPct: summary?.daysDeltaPct ?? null,
      hoursDeltaPct: summary?.hoursDeltaPct ?? null,
    };
  }, [summary, data, year, fallbackAnalytics]);

  const handleCellActivate = (cell: DayCell, targetEl: HTMLElement) => {
    if (!cell.inRange || !cardRef.current) return;
    const cardRect = cardRef.current.getBoundingClientRect();
    const cellRect = targetEl.getBoundingClientRect();

    const maxWidthPx = Math.min(240, Math.max(180, cardRect.width - 16));
    const halfWidth = maxWidthPx / 2 + 8;
    const rawLeft = cellRect.left - cardRect.left + cellRect.width / 2;
    const clampedLeft = Math.max(halfWidth, Math.min(cardRect.width - halfWidth, rawLeft));
    const cellTop = cellRect.top - cardRect.top;
    const placeAbove = cellTop > 180;

    setActiveTooltip({
      cell,
      leftPx: clampedLeft,
      topPx: placeAbove ? cellTop - 10 : cellTop + cellRect.height + 10,
      maxWidthPx,
      placeAbove,
    });
  };

  if (!todayKey) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4 animate-pulse">
        <div className="h-6 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800/40" />
          ))}
        </div>
        <div className="h-[135px] w-full bg-slate-100 dark:bg-slate-800/30 rounded-2xl" />
      </div>
    );
  }

  const periodSubtitle =
    year === 'Current'
      ? 'Track your daily study consistency over the past 365 days'
      : `Your verified daily study attendance for ${year}`;

  const isEmpty = !loading && !error && (data?.length || 0) === 0;

  return (
    <div
      ref={cardRef}
      className="relative min-w-0 w-full p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm space-y-4 sm:space-y-5 text-[#172C30] dark:text-[#EDF7F5]"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#203A41] text-[#124F52] dark:text-[#53D6D0] flex items-center justify-center shrink-0 border border-[#80D5CB]/40 dark:border-[#315057]">
            <Calendar className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[#172C30] dark:text-[#EDF7F5] tracking-tight truncate">
              Attendance Intensity Heatmap
            </h3>
            <p className="text-[11px] sm:text-xs text-[#526A6D] dark:text-[#B4CAC7] mt-0.5 font-medium">
              {periodSubtitle}
            </p>
          </div>
        </div>

        {/* Year Filter Selector */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
          {loading && (
            <span className="text-[11px] font-semibold text-[#299D98] dark:text-[#53D6D0] inline-flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Updating...</span>
            </span>
          )}
          <div className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#124F52] dark:text-[#53D6D0] absolute left-3 pointer-events-none" />
            <select
              aria-label="Select heatmap year"
              value={year}
              onChange={(e) => {
                setActiveTooltip(null);
                onYearChange(e.target.value);
              }}
              className="pl-8 pr-4 py-1.5 sm:py-2 bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] font-bold focus:outline-none focus:ring-2 focus:ring-[#299D98] cursor-pointer shadow-xs transition-colors hover:border-[#80D5CB]"
            >
              {yearOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-white dark:bg-[#122429]">
                  {opt === 'Current' ? 'Past 365 Days' : opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer transition-colors"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Four Compact Summary Statistics Cards (2x2 on phone/tablet, 4-across on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* 1. Total Study Days */}
        <div className="p-3 sm:px-4 sm:py-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#D8F0EC] dark:bg-[#194C52] text-[#124F52] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block truncate">
              Total Study Days
            </span>
            <p className="text-base sm:text-lg font-extrabold text-[#172C30] dark:text-white leading-tight mt-0.5 truncate">
              {stats.totalDays} {stats.totalDays === 1 ? 'Day' : 'Days'}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#299D98] dark:text-[#53D6D0] block truncate">
              {stats.daysDeltaPct !== null
                ? `${stats.daysDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(stats.daysDeltaPct)}% vs prior`
                : year === 'Current'
                ? 'Last 365 days'
                : `Recorded in ${year}`}
            </span>
          </div>
        </div>

        {/* 2. Total Study Hours */}
        <div className="p-3 sm:px-4 sm:py-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#D8F0EC] dark:bg-[#194C52] text-[#124F52] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
            <Clock3 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block truncate">
              Total Study Hours
            </span>
            <p className="text-base sm:text-lg font-extrabold text-[#172C30] dark:text-white leading-tight mt-0.5 font-mono truncate">
              {formatHoursMins(stats.totalSeconds)}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#299D98] dark:text-[#53D6D0] block truncate">
              {stats.hoursDeltaPct !== null
                ? `${stats.hoursDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(stats.hoursDeltaPct)}% vs prior`
                : 'Verified logs'}
            </span>
          </div>
        </div>

        {/* 3. Current Study Streak */}
        <div className="p-3 sm:px-4 sm:py-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-amber-100/80 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-amber-500/70" />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block truncate">
              Current Streak
            </span>
            <p className="text-base sm:text-lg font-extrabold text-[#172C30] dark:text-white leading-tight mt-0.5 truncate">
              {stats.currentStreak} {stats.currentStreak === 1 ? 'Day' : 'Days'}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-amber-700 dark:text-amber-400 block truncate">
              {stats.currentStreak > 0 ? 'Keep going!' : 'Check in to start!'}
            </span>
          </div>
        </div>

        {/* 4. Longest Study Streak */}
        <div className="p-3 sm:px-4 sm:py-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#D8F0EC] dark:bg-[#194C52] text-[#124F52] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] sm:text-[10px] font-bold text-[#526A6D] dark:text-[#B4CAC7] uppercase tracking-wider block truncate">
              Longest Streak
            </span>
            <p className="text-base sm:text-lg font-extrabold text-[#172C30] dark:text-white leading-tight mt-0.5 truncate">
              {stats.longestStreak} {stats.longestStreak === 1 ? 'Day' : 'Days'}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#526A6D] dark:text-[#B4CAC7] block truncate">
              {stats.longestStreak > 0 ? 'Best in period' : 'No streak yet'}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile horizontal scroll helper hint */}
      <div className="flex items-center justify-between text-[10px] text-[#526A6D] dark:text-[#B4CAC7] font-semibold lg:hidden">
        <span>Tap any day square for details</span>
        <span>Swipe horizontally →</span>
      </div>

      {/* GitHub-Style Unified 53-Week × 7-Row (Mon–Sun) Contribution Calendar */}
      <div
        className={`w-full max-w-full overflow-x-auto pb-2 custom-scrollbar transition-opacity duration-200 ${
          loading ? 'opacity-65' : 'opacity-100'
        }`}
        onMouseLeave={() => setActiveTooltip(null)}
        onScroll={() => {
          if (activeTooltip) setActiveTooltip(null);
        }}
      >
        <div
          className="w-full select-none"
          style={{
            display: 'grid',
            gridTemplateColumns: `34px repeat(${weeks.length}, minmax(11px, 1fr))`,
            gridTemplateRows: '18px repeat(7, minmax(0, auto))',
            gap: '3px',
            alignItems: 'center',
          }}
        >
          {/* Top-left empty sticky corner */}
          <div
            style={{ gridColumnStart: 1, gridRowStart: 1 }}
            className="sticky left-0 z-10 bg-white dark:bg-[#193138] h-full"
          />

          {/* Month Header Labels aligned directly above week columns */}
          {monthLabels.map((m) => (
            <span
              key={`${m.label}-${m.colIndex}`}
              style={{ gridColumnStart: m.colIndex + 2, gridRowStart: 1 }}
              className="text-[10px] sm:text-[11px] font-bold text-[#526A6D] dark:text-[#B4CAC7] whitespace-nowrap leading-none w-0 overflow-visible"
            >
              {m.label}
            </span>
          ))}

          {/* Sticky Left Weekday Labels (Mon–Sun) aligned 1:1 with grid rows */}
          {WEEKDAY_LABELS.map((dayName, rIdx) => (
            <span
              key={dayName}
              style={{ gridColumnStart: 1, gridRowStart: rIdx + 2 }}
              className="sticky left-0 z-10 bg-white dark:bg-[#193138] pr-1.5 text-[10px] font-semibold text-[#526A6D] dark:text-[#B4CAC7] leading-none flex items-center h-full"
            >
              {dayName}
            </span>
          ))}

          {/* 53-Week × 7-Row Square Cells */}
          {weeks.map((week, wIdx) =>
            week.map((cell, rIdx) => {
              const gridCol = wIdx + 2;
              const gridRow = rIdx + 2;

              if (!cell.inRange) {
                return (
                  <div
                    key={`${wIdx}-${rIdx}`}
                    style={{ gridColumnStart: gridCol, gridRowStart: gridRow }}
                    className="w-full aspect-square max-w-[16px] justify-self-center rounded-[3px] sm:rounded-[3.5px] opacity-0 pointer-events-none"
                  />
                );
              }

              const isSelected = activeTooltip?.cell.dateStr === cell.dateStr;

              return (
                <button
                  type="button"
                  key={cell.dateStr}
                  style={{ gridColumnStart: gridCol, gridRowStart: gridRow }}
                  aria-label={`${cell.date.toDateString()}: ${
                    cell.entry ? formatHoursMins(Number(cell.entry.total_seconds || 0)) : 'No study logged'
                  }`}
                  onMouseEnter={(e) => handleCellActivate(cell, e.currentTarget)}
                  onFocus={(e) => handleCellActivate(cell, e.currentTarget)}
                  onClick={(e) => handleCellActivate(cell, e.currentTarget)}
                  className={`w-full aspect-square max-w-[16px] justify-self-center rounded-[3px] sm:rounded-[3.5px] transition-all duration-150 cursor-pointer relative ${
                    LEVEL_STYLES[cell.level]
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#124F52] dark:ring-white scale-115 z-10'
                      : 'hover:scale-120 hover:z-10 hover:ring-2 hover:ring-[#124F52]/70 dark:hover:ring-white/80'
                  }`}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Empty State Message (keeps calendar cells intact in neutral #EDF4F2) */}
      {isEmpty && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-dashed border-[#80D5CB]/70 dark:border-[#315057]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D8F0EC] dark:bg-[#194C52] text-[#124F52] dark:text-[#53D6D0] flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#172C30] dark:text-white">
                Your study journey starts here!
              </p>
              <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
                No study sessions recorded yet.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#D8F0EC] dark:bg-[#194C52] text-[#124F52] dark:text-[#53D6D0]">
            Scan Gate QR to log Day 1
          </span>
        </div>
      )}

      {/* Legend & Total Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#526A6D] dark:text-[#B4CAC7] font-semibold pt-2 border-t border-[#DCE8E5] dark:border-white/5">
        <div className="flex items-center gap-2">
          <span>Less Activity</span>
          <div className="flex items-center gap-1">
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`w-3 h-3 rounded-[3.5px] inline-block ${LEVEL_STYLES[lvl]}`}
                title={
                  lvl === 0
                    ? '0h (No attendance)'
                    : lvl === 1
                    ? '< 2h (Short)'
                    : lvl === 2
                    ? '2h – 5h (Moderate)'
                    : lvl === 3
                    ? '5h – 8h (High)'
                    : '8h+ (Excellent)'
                }
              />
            ))}
          </div>
          <span>More Activity</span>
        </div>

        <span className="font-bold text-[#526A6D] dark:text-[#B4CAC7]">
          Total Study Days:{' '}
          <strong className="text-[#172C30] dark:text-white">{stats.totalDays}</strong>
        </span>
      </div>

      {/* Floating Rich Interactive Tooltip (Dark Navy/Petrol StudyNest Card, exempted from light-mode text-white override via bg-[#123D43]) */}
      {activeTooltip && (
        <div
          style={{
            left: `${activeTooltip.leftPx}px`,
            top: `${activeTooltip.topPx}px`,
            width: `${activeTooltip.maxWidthPx}px`,
            transform: activeTooltip.placeAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
          }}
          className="absolute z-40 pointer-events-none rounded-2xl bg-[#123D43] text-white border border-[#53D6D0]/45 shadow-2xl p-3.5 space-y-2 transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Calendar className="w-3.5 h-3.5 text-[#53D6D0]" />
              {activeTooltip.cell.date.toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          </div>

          {(() => {
            const statusInfo = formatStatusLabel(activeTooltip.cell.entry);
            return (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.badgeClass}`}
              >
                {statusInfo.label}
              </span>
            );
          })()}

          <div className="space-y-1 pt-1.5 border-t border-white/15 text-[11px]">
            <div className="flex items-center justify-between text-[#CBE3E6]">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="w-3 h-3 text-[#80D5CB]" />
                Check-in:
              </span>
              <strong className="text-white font-semibold">
                {formatTimeShort(activeTooltip.cell.entry?.first_check_in)}
              </strong>
            </div>

            <div className="flex items-center justify-between text-[#CBE3E6]">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="w-3 h-3 text-[#80D5CB]" />
                Check-out:
              </span>
              <strong className="text-white font-semibold">
                {activeTooltip.cell.entry?.is_active_session
                  ? 'Active Now'
                  : formatTimeShort(activeTooltip.cell.entry?.last_check_out)}
              </strong>
            </div>

            <div className="flex items-center justify-between text-[#CBE3E6]">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="w-3 h-3 text-[#53D6D0]" />
                Study Duration:
              </span>
              <strong className="text-[#53D6D0] font-bold font-mono">
                {activeTooltip.cell.entry
                  ? formatHoursMins(Number(activeTooltip.cell.entry.total_seconds || 0))
                  : '0h 00m'}
              </strong>
            </div>

            {(activeTooltip.cell.entry?.seat_number || assignedSeatNumber) && (
              <div className="flex items-center justify-between text-[#CBE3E6]">
                <span className="inline-flex items-center gap-1.5">
                  <Armchair className="w-3 h-3 text-[#80D5CB]" />
                  Assigned Seat:
                </span>
                <strong className="text-white font-semibold">
                  {activeTooltip.cell.entry?.seat_number || assignedSeatNumber}
                </strong>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
