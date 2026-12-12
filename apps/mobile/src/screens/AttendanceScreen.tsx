import React, { useState, useCallback, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { GateQRScannerModal, useGateQRScanner } from '../components/GateQRScannerModal';
import { ScanLine, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react-native';

interface AttendanceLog {
  id: string;
  attendance_date: string;
  check_in?: string | null;
  check_out?: string | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  status: string;
  is_valid_session?: boolean | null;
  duration?: string | null;
  duration_seconds?: number | null;
}

type AttendanceOutcome = 'present' | 'absent';

const ABSENT_STATUSES = new Set(['invalid_session', 'absent', 'error']);

const classifyAttendanceStatus = (
  log: Pick<AttendanceLog, 'status' | 'is_valid_session'>
): AttendanceOutcome => {
  if (log.is_valid_session === false) {
    return 'absent';
  }
  const statusLower = (log.status || '').trim().toLowerCase();
  if (ABSENT_STATUSES.has(statusLower)) {
    return 'absent';
  }
  return 'present';
};

const getLogLocalDateKey = (log: AttendanceLog): string | null => {
  const raw = log.check_in_time || log.check_in || log.attendance_date;
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const dateObj = new Date(trimmed);
  if (isNaN(dateObj.getTime())) return null;
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const AttendanceScreen: React.FC<{ isDark?: boolean }> = () => {
  const { user } = useAuth();
  const { themeColors, animatedColors } = useTheme();
  const { scannerVisible, openScanner, closeScanner } = useGateQRScanner();

  // Screen States
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [admissionDateRaw, setAdmissionDateRaw] = useState<string | null>(
    user?.admission_date || null
  );
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);

  // Calendar dates variables
  const now = new Date();
  const [currentMonth, setCurrentMonth] = useState(now.getMonth()); // 0-indexed
  const [currentYear, setCurrentYear] = useState(now.getFullYear());

  const handlePrevMonth = () => {
    setCurrentMonth(prev => {
      if (prev === 0) {
        setCurrentYear(y => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => {
      if (prev === 11) {
        setCurrentYear(y => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  const fetchHistory = useCallback(async () => {
    try {
      if (!hasLoadedRef.current) {
        setLoading(true);
      }
      const [historyRes, dashboardRes] = await Promise.allSettled([
        apiClient.get('/attendance/history'),
        apiClient.get('/student-portal/dashboard'),
      ]);

      if (historyRes.status === 'fulfilled' && historyRes.value.data?.success) {
        setAttendanceLogs(historyRes.value.data.history || historyRes.value.data.data || []);
        hasLoadedRef.current = true;
      }

      if (dashboardRes.status === 'fulfilled' && dashboardRes.value.data?.success) {
        const dashData = dashboardRes.value.data;
        const resolvedAdmission =
          dashData.student?.admission_date ||
          user?.admission_date ||
          dashData.activeSubscription?.start_date ||
          null;
        if (resolvedAdmission) {
          setAdmissionDateRaw(resolvedAdmission);
        }
      }
    } catch (e) {
      console.warn('Failed to load attendance logs:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.admission_date]);

  useFocusEffect(
    useCallback(() => {
      void fetchHistory();
    }, [fetchHistory])
  );

  const handleStartScanner = () => {
    void openScanner();
  };

  // Calendar calculations
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay(); // 0 = Sunday, 1 = Monday
  };

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDayIndex = getFirstDayOfMonth(currentYear, currentMonth);

  const getDayLogs = (dayNum: number): AttendanceLog[] => {
    const dayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    return attendanceLogs.filter(log => getLogLocalDateKey(log) === dayStr);
  };

  const getDayOutcome = (logsForDay: AttendanceLog[]): AttendanceOutcome | null => {
    if (logsForDay.length === 0) return null;
    for (const log of logsForDay) {
      if (classifyAttendanceStatus(log) === 'present') {
        return 'present';
      }
    }
    return 'absent';
  };

  // Helper to parse Postgres date strings to a local midnight Date object
  const parseAdmissionDate = (dateStr: any): Date | null => {
    if (!dateStr) return null;
    try {
      const str = String(dateStr);
      const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (match) {
        const year = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1; // JS month is 0-indexed
        const day = parseInt(match[3], 10);
        return new Date(year, month, day);
      }
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return null;
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    } catch {
      return null;
    }
  };

  // Render Calendar Grid Cells
  const renderCalendarCells = () => {
    const cells = [];
    const totalSlots = Math.ceil((firstDayIndex + daysInMonth) / 7) * 7;

    // Empty spaces for month offset start
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.calendarCellEmpty} />);
    }

    // Days in current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dayLogs = getDayLogs(day);
      const dayOutcome = getDayOutcome(dayLogs);
      let cellBg = themeColors.surfaceLight;
      let textClr = themeColors.text;
      let statusDotColor = themeColors.danger;

      if (dayOutcome === 'present') {
        cellBg = themeColors.successBg;
        textClr = themeColors.success;
        statusDotColor = themeColors.success;
      } else if (dayOutcome === 'absent') {
        cellBg = themeColors.dangerBg;
        textClr = themeColors.danger;
        statusDotColor = themeColors.danger;
      }

      cells.push(
        <View
          key={`day-${day}`}
          style={[styles.calendarCell, { backgroundColor: cellBg }]}
        >
          <Text style={[styles.calendarCellText, { color: textClr }]}>{day}</Text>
          {dayOutcome !== null ? (
            <View style={[
              styles.statusDot,
              { backgroundColor: statusDotColor }
            ]} />
          ) : null}
        </View>
      );
    }

    // Empty spaces for month offset end
    const remainingSlots = totalSlots - cells.length;
    for (let i = 0; i < remainingSlots; i++) {
      cells.push(<View key={`empty-end-${i}`} style={styles.calendarCellEmpty} />);
    }

    return cells;
  };

  const getAnalytics = () => {
    let present = 0;
    let absent = 0;

    const today = new Date();
    const isCurrentMonth =
      currentYear === today.getFullYear() && currentMonth === today.getMonth();
    let maxDayToCheck = daysInMonth;

    if (
      currentYear > today.getFullYear() ||
      (currentYear === today.getFullYear() && currentMonth > today.getMonth())
    ) {
      // Future month: no days have elapsed yet
      maxDayToCheck = 0;
    } else if (isCurrentMonth) {
      // Current month: inspect up to today
      maxDayToCheck = today.getDate();
    }

    const admissionDate = parseAdmissionDate(admissionDateRaw || user?.admission_date);
    const admissionMidnight = admissionDate
      ? new Date(
          admissionDate.getFullYear(),
          admissionDate.getMonth(),
          admissionDate.getDate()
        )
      : null;

    for (let day = 1; day <= maxDayToCheck; day++) {
      const outcome = getDayOutcome(getDayLogs(day));
      if (outcome === 'present') {
        present++;
      } else if (outcome === 'absent') {
        absent++;
      } else {
        // Don't mark today as absent while the day is still in progress without a check-in yet
        if (isCurrentMonth && day === today.getDate()) {
          continue;
        }
        // Only mark absent if the day is on or after the admission/plan start date
        if (admissionMidnight) {
          const checkDate = new Date(currentYear, currentMonth, day);
          if (checkDate < admissionMidnight) {
            continue;
          }
        }
        absent++;
      }
    }

    const totalCount = present + absent;
    const rate = totalCount > 0 ? Math.round((present / totalCount) * 100) : 0;
    return { present, absent, rate };
  };

  const stats = getAnalytics();

  if (loading) {
    return (
      <Animated.View style={[styles.center, { backgroundColor: animatedColors.background }]}>
        <ActivityIndicator size="large" color={themeColors.primary} />
      </Animated.View>
    );
  }

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
      {/* 1. Main Content Feed */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Attendance Statistics Badges (Present, Absent, Attendance Ratio) */}
        <View style={styles.statsRow}>
          <Animated.View style={[styles.statBox, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
            <Text style={[styles.statValue, { color: themeColors.success }]}>{stats.present}</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Presents</Text>
          </Animated.View>
          <Animated.View style={[styles.statBox, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
            <Text style={[styles.statValue, { color: themeColors.danger }]}>{stats.absent}</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Absents</Text>
          </Animated.View>
          <Animated.View style={[styles.statBox, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
            <Text style={[styles.statValue, { color: themeColors.primary }]}>{stats.rate}%</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Ratio</Text>
          </Animated.View>
        </View>

        {/* 2. Custom Month Calendar card */}
        <Animated.View style={[styles.calendarCard, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
          <View style={styles.calendarHeader}>
            <CalendarIcon size={16} color={themeColors.primary} />
            <View style={styles.monthSelector}>
              <TouchableOpacity onPress={handlePrevMonth} style={styles.monthSelectorBtn}>
                <ChevronLeft size={16} color={themeColors.text} />
              </TouchableOpacity>
              <Animated.Text style={[styles.calendarTitle, { color: animatedColors.text }]}>
                {monthNames[currentMonth]} {currentYear}
              </Animated.Text>
              <TouchableOpacity onPress={handleNextMonth} style={styles.monthSelectorBtn}>
                <ChevronRight size={16} color={themeColors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Weekday Labels */}
          <View style={styles.weekdaysRow}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
              <Text key={`wk-${idx}`} style={[styles.weekdayText, { color: themeColors.textMuted }]}>
                {day}
              </Text>
            ))}
          </View>

          {/* Grid Cells */}
          <View style={styles.gridContainer}>{renderCalendarCells()}</View>
        </Animated.View>

        {/* 3. Daily Library Time Spend Logs Registry */}
        <Animated.View style={[styles.logsCard, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
          <Animated.Text style={[styles.logsCardTitle, { color: animatedColors.text }]}>
            Daily Library Time Spend Logs
          </Animated.Text>

          {/* Table Header */}
          <View style={[styles.tableHeader, { borderBottomColor: themeColors.border }]}>
            <Text style={[styles.thText, styles.colDate, { color: themeColors.textMuted }]}>Date</Text>
            <Text style={[styles.thText, styles.colTime, { color: themeColors.textMuted }]}>Check-In/Out</Text>
            <Text style={[styles.thText, styles.colDuration, { color: themeColors.textMuted }]}>Duration</Text>
            <Text style={[styles.thText, styles.colStatus, { color: themeColors.textMuted }]}>Status</Text>
          </View>

          {/* Table Content */}
          {(() => {
            const filteredLogs = attendanceLogs.filter(log => {
              const dateKey = getLogLocalDateKey(log);
              if (!dateKey) return false;
              const [yStr, mStr] = dateKey.split('-');
              return Number(yStr) === currentYear && Number(mStr) - 1 === currentMonth;
            });

            const getStatusColorInfo = (log: AttendanceLog) => {
              const outcome = classifyAttendanceStatus(log);
              if (outcome === 'absent') {
                return {
                  bg: themeColors.dangerBg,
                  text: themeColors.danger,
                  label: 'ABSENT',
                };
              }

              return {
                bg: themeColors.successBg,
                text: themeColors.success,
                label: 'PRESENT',
              };
            };

            const formatDuration = (seconds: number) => {
              const h = Math.floor(seconds / 3600);
              const m = Math.floor((seconds % 3600) / 60);
              return `${h}h ${m}m`;
            };

            if (filteredLogs.length > 0) {
              return filteredLogs.map((log, index) => {
                const checkOutTime = log.check_out_time || log.check_out;
                const dateKey = getLogLocalDateKey(log);

                let dateFormatted = 'N/A';
                if (dateKey) {
                  const [yStr, mStr, dStr] = dateKey.split('-');
                  const localDate = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
                  dateFormatted = localDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                }

                const checkInFormatted = log.check_in_time || log.check_in
                  ? new Date(String(log.check_in_time || log.check_in)).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : 'N/A';

                const checkOutFormatted = checkOutTime
                  ? new Date(checkOutTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : (log.check_in_time && !log.check_out_time ? 'Active' : 'N/A');

                const durationFormatted = log.check_out_time || log.check_out
                  ? formatDuration(Number(log.duration_seconds) || 0)
                  : (log.duration || (log.check_in_time && !log.check_out_time ? 'Running...' : 'N/A'));

                const statusColor = getStatusColorInfo(log);

                return (
                  <View key={log.id || `log-${index}`} style={[styles.tableRow, { borderBottomColor: themeColors.border }]}>
                    <Text style={[styles.tdText, styles.colDate, { color: themeColors.text, fontWeight: '700' }]}>
                      {dateFormatted}
                    </Text>

                    <View style={styles.colTime}>
                      <Text style={[styles.timeText, { color: themeColors.textSecondary }]}>In: {checkInFormatted}</Text>
                      <Text style={[styles.timeText, { color: themeColors.textMuted }]}>Out: {checkOutFormatted}</Text>
                    </View>

                    <Text style={[styles.tdText, styles.colDuration, { color: themeColors.primary, fontWeight: '700' }]}>
                      {durationFormatted}
                    </Text>

                    <View style={styles.colStatus}>
                      <View style={[styles.badgeContainer, { backgroundColor: statusColor.bg }]}>
                        <Text style={[styles.badgeText, { color: statusColor.text }]}>
                          {statusColor.label}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              });
            } else {
              return (
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyText, { color: themeColors.textMuted }]}>
                    No library spend logs for this month.
                  </Text>
                </View>
              );
            }
          })()}
        </Animated.View>

        {/* Floating Scan Button */}
        <TouchableOpacity
          onPress={handleStartScanner}
          style={[styles.scanBtn, { backgroundColor: themeColors.buttonBg }]}
          activeOpacity={0.85}
        >
          <ScanLine size={18} color="#ffffff" style={styles.scanIcon} />
          <Text style={styles.scanBtnText}>Scan Gate QR Code</Text>
        </TouchableOpacity>
      </ScrollView>

      <GateQRScannerModal
        visible={scannerVisible}
        onClose={closeScanner}
        onSuccess={() => {
          fetchHistory();
        }}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    width: '100%',
  },
  statBox: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: fontScale(18),
    fontWeight: '800',
  },
  statLabel: {
    fontSize: fontScale(9),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  calendarCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  calendarTitle: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  weekdaysRow: {
    flexDirection: 'row',
    width: '100%',
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: fontScale(10),
    fontWeight: '700',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
  calendarCell: {
    width: '13%',
    aspectRatio: 1,
    margin: '0.6%',
    borderRadius: BORDER_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  calendarCellEmpty: {
    width: '13%',
    aspectRatio: 1,
    margin: '0.6%',
  },
  calendarCellText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  statusDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    position: 'absolute',
    bottom: 4,
  },
  scanBtn: {
    height: moderateScale(46),
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: SPACING.sm,
  },
  scanIcon: {
    opacity: 0.9,
  },
  scanBtnText: {
    color: '#ffffff',
    fontSize: fontScale(13),
    fontWeight: '700',
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
    marginLeft: SPACING.md,
  },
  monthSelectorBtn: {
    padding: SPACING.xs,
  },
  logsCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  logsCardTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: fontScale(9),
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  tdText: {
    fontSize: fontScale(11),
  },
  colDate: {
    width: '18%',
  },
  colTime: {
    width: '37%',
    gap: 2,
  },
  colDuration: {
    width: '23%',
  },
  colStatus: {
    width: '22%',
    alignItems: 'flex-end',
  },
  timeText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  badgeContainer: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.sm,
  },
  badgeText: {
    fontSize: fontScale(8),
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  emptyContainer: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
});
export default AttendanceScreen;
