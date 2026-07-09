import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CheckCircle2, XCircle, ScanLine, X, Calendar as CalendarIcon, Info, ChevronLeft, ChevronRight } from 'lucide-react-native';

interface AttendanceLog {
  id: string;
  attendance_date: string;
  check_in?: string | null;
  check_out?: string | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  status: string;
  duration?: string | null;
  duration_seconds?: number | null;
}

export const AttendanceScreen: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const { user } = useAuth();
  
  // Camera Permissions Hook
  const [permission, requestPermission] = useCameraPermissions();
  
  // Screen States
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [scannerActive, setScannerActive] = useState(false);
  const [scanned, setScanned] = useState(false);
  
  // Scanner Modal feedback
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [scannedDetails, setScannedDetails] = useState<any>(null);

  const themeColors = isDark ? COLORS.dark : COLORS.light;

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

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/attendance/history');
      if (response.data && response.data.success) {
        setAttendanceLogs(response.data.history || response.data.data || []);
      }
    } catch (e) {
      console.warn('Failed to load attendance logs:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartScanner = async () => {
    if (!permission) {
      const status = await requestPermission();
      if (!status.granted) {
        Alert.alert('Permission Denied', 'Camera permission is required to scan gate QR codes.');
        return;
      }
    } else if (!permission.granted) {
      const status = await requestPermission();
      if (!status.granted) {
        Alert.alert('Permission Denied', 'Camera permission is required to scan gate QR codes.');
        return;
      }
    }
    setScanned(false);
    setScannerActive(true);
  };

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    setScanned(true);
    setScannerActive(false);



    try {
      const response = await apiClient.post('/attendance/scan', { qrToken: data });
      if (response.data && response.data.success) {
        setFeedbackSuccess(true);
        setFeedbackMsg(response.data.message || 'Check-in processed successfully!');
        setScannedDetails(response.data.data || null);
        fetchHistory(); // Reload attendance list
      } else {
        setFeedbackSuccess(false);
        setFeedbackMsg(response.data.message || 'Verification failed. Access Denied.');
        setScannedDetails(null);
      }
    } catch (e: any) {
      setFeedbackSuccess(false);
      setFeedbackMsg(e.response?.data?.message || 'Access Denied. Invalid gate token.');
      setScannedDetails(null);
    } finally {
      setFeedbackVisible(true);
    }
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

  const getAttendanceStatusForDay = (dayNum: number): AttendanceLog | undefined => {
    const dayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    return attendanceLogs.find(log => {
      const checkInStr = log.check_in_time || log.check_in || log.attendance_date;
      if (!checkInStr) return false;
      try {
        const dateObj = new Date(checkInStr);
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}` === dayStr;
      } catch {
        return false;
      }
    });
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
    const totalSlots = 35; // Standard 5-row grid

    // Empty spaces for month offset start
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<View key={`empty-${i}`} style={styles.calendarCellEmpty} />);
    }

    // Days in current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dayLog = getAttendanceStatusForDay(day);
      let cellBg = themeColors.surfaceLight;
      let textClr = themeColors.text;

      if (dayLog) {
        // Green for any study check-in presence day (matching web portal)
        cellBg = 'rgba(16, 185, 129, 0.15)';
        textClr = COLORS.success;
      }

      let statusDotColor = COLORS.danger;
      if (dayLog) {
        const statusLower = (dayLog.status || '').toLowerCase();
        if (
          statusLower === 'normal' ||
          statusLower === 'early_exit' ||
          statusLower === 'extra_study' ||
          statusLower === 'auto_checkout' ||
          statusLower === 'present'
        ) {
          statusDotColor = COLORS.success;
        } else if (
          statusLower === 'late_entry' ||
          statusLower === 'half_day' ||
          statusLower === 'late'
        ) {
          statusDotColor = COLORS.warning;
        }
      }

      cells.push(
        <View
          key={`day-${day}`}
          style={[styles.calendarCell, { backgroundColor: cellBg }]}
        >
          <Text style={[styles.calendarCellText, { color: textClr }]}>{day}</Text>
          {dayLog ? (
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
    let late = 0;
    let absent = 0;

    const today = new Date();
    let maxDayToCheck = daysInMonth;
    
    if (currentYear > today.getFullYear() || (currentYear === today.getFullYear() && currentMonth > today.getMonth())) {
      // Future month: no days have elapsed yet
      maxDayToCheck = 0;
    } else if (currentYear === today.getFullYear() && currentMonth === today.getMonth()) {
      // Current month: check up to today
      maxDayToCheck = today.getDate();
    }

    const admissionDate = parseAdmissionDate(user?.admission_date);

    for (let day = 1; day <= maxDayToCheck; day++) {
      const log = getAttendanceStatusForDay(day);
      if (!log) {
        // Only mark absent if the day is on or after the admission date
        if (admissionDate) {
          const checkDate = new Date(currentYear, currentMonth, day);
          const admissionMidnight = new Date(
            admissionDate.getFullYear(),
            admissionDate.getMonth(),
            admissionDate.getDate()
          );
          if (checkDate < admissionMidnight) {
            continue; // Skip marking absent before registration
          }
        }
        absent++;
      } else {
        const statusLower = (log.status || '').toLowerCase();
        if (
          statusLower === 'normal' || 
          statusLower === 'early_exit' || 
          statusLower === 'extra_study' || 
          statusLower === 'auto_checkout' || 
          statusLower === 'present'
        ) {
          present++;
        } else if (
          statusLower === 'late_entry' || 
          statusLower === 'half_day' || 
          statusLower === 'late'
        ) {
          late++;
        } else {
          // If session duration is under 15 min (or explicitly invalid/absent)
          absent++;
        }
      }
    }

    const totalCount = present + late + absent;
    const rate = totalCount > 0 ? Math.round(((present + late) / totalCount) * 100) : 100;
    return { present, late, absent, rate };
  };

  const stats = getAnalytics();

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: themeColors.background }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* 1. Main Content Feed */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Attendance Statistics Badges */}
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <Text style={[styles.statValue, { color: COLORS.success }]}>{stats.present}</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Presents</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <Text style={[styles.statValue, { color: COLORS.warning }]}>{stats.late}</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Lates</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <Text style={[styles.statValue, { color: COLORS.danger }]}>{stats.absent}</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Absents</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <Text style={[styles.statValue, { color: COLORS.primaryLight }]}>{stats.rate}%</Text>
            <Text style={[styles.statLabel, { color: themeColors.textSecondary }]}>Ratio</Text>
          </View>
        </View>

        {/* 2. Custom Month Calendar card */}
        <View style={[styles.calendarCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
          <View style={styles.calendarHeader}>
            <CalendarIcon size={16} color={COLORS.primary} />
            <View style={styles.monthSelector}>
              <TouchableOpacity onPress={handlePrevMonth} style={styles.monthSelectorBtn}>
                <ChevronLeft size={16} color={themeColors.text} />
              </TouchableOpacity>
              <Text style={[styles.calendarTitle, { color: themeColors.text }]}>
                {monthNames[currentMonth]} {currentYear}
              </Text>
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
        </View>

        {/* 3. Daily Library Time Spend Logs Registry */}
        <View style={[styles.logsCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
          <Text style={[styles.logsCardTitle, { color: themeColors.text }]}>
            Daily Library Time Spend Logs
          </Text>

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
              const checkInStr = log.check_in_time || log.check_in || log.attendance_date;
              if (!checkInStr) return false;
              try {
                const dateObj = new Date(checkInStr);
                return dateObj.getFullYear() === currentYear && dateObj.getMonth() === currentMonth;
              } catch {
                return false;
              }
            });

            const getStatusColorInfo = (status: string) => {
              const lower = status ? status.toLowerCase() : '';
              if (lower === 'normal' || lower === 'extra_study' || lower === 'present' || lower === 'success') {
                return {
                  bg: 'rgba(16, 185, 129, 0.15)',
                  text: COLORS.success,
                  label: 'Present'
                };
              }
              if (lower === 'late_entry' || lower === 'half_day' || lower === 'late') {
                return {
                  bg: 'rgba(245, 158, 11, 0.15)',
                  text: COLORS.warning,
                  label: 'Late'
                };
              }
              if (lower === 'invalid_session' || lower === 'absent' || lower === 'error') {
                return {
                  bg: 'rgba(239, 68, 68, 0.15)',
                  text: COLORS.danger,
                  label: 'Absent'
                };
              }
              // EARLY_EXIT, AUTO_CHECKOUT, etc.
              return {
                bg: 'rgba(59, 130, 246, 0.15)',
                text: '#3b82f6',
                label: status ? status.replace('_', ' ') : 'Present'
              };
            };

            const formatDuration = (seconds: number) => {
              const h = Math.floor(seconds / 3600);
              const m = Math.floor((seconds % 3600) / 60);
              return `${h}h ${m}m`;
            };

            if (filteredLogs.length > 0) {
              return filteredLogs.map((log, index) => {
                const checkInTime = log.check_in_time || log.check_in || log.attendance_date;
                const checkOutTime = log.check_out_time || log.check_out;

                const dateFormatted = checkInTime
                  ? new Date(checkInTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                  : 'N/A';

                const checkInFormatted = checkInTime
                  ? new Date(checkInTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : 'N/A';

                const checkOutFormatted = checkOutTime
                  ? new Date(checkOutTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                  : (log.check_in_time && !log.check_out_time ? 'Active' : 'N/A');

                const durationFormatted = log.check_out_time || log.check_out
                  ? formatDuration(Number(log.duration_seconds) || 0)
                  : (log.duration || (log.check_in_time && !log.check_out_time ? 'Running...' : 'N/A'));

                const statusColor = getStatusColorInfo(log.status);

                return (
                  <View key={log.id || `log-${index}`} style={[styles.tableRow, { borderBottomColor: themeColors.border }]}>
                    <Text style={[styles.tdText, styles.colDate, { color: themeColors.text, fontWeight: '700' }]}>
                      {dateFormatted}
                    </Text>

                    <View style={styles.colTime}>
                      <Text style={[styles.timeText, { color: themeColors.textSecondary }]}>In: {checkInFormatted}</Text>
                      <Text style={[styles.timeText, { color: themeColors.textMuted }]}>Out: {checkOutFormatted}</Text>
                    </View>

                    <Text style={[styles.tdText, styles.colDuration, { color: COLORS.primary, fontWeight: '700' }]}>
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
        </View>

        {/* Floating Scan Button */}
        <TouchableOpacity
          onPress={handleStartScanner}
          style={[styles.scanBtn, { backgroundColor: COLORS.primary }]}
          activeOpacity={0.85}
        >
          <ScanLine size={18} color="#ffffff" style={styles.scanIcon} />
          <Text style={styles.scanBtnText}>Scan Gate QR Code</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 3. Camera Scanner Overlay Screen Modal */}
      <Modal
        visible={scannerActive}
        animationType="slide"
        onRequestClose={() => setScannerActive(false)}
      >
        <View style={styles.scannerModal}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
          />
          {/* Target Scanning Box Overlay */}
          <View style={styles.reticleOverlay}>
            <View style={styles.reticleFrame} />
            <Text style={styles.scannerPrompt}>Align Library Gate QR Code to Scan</Text>
          </View>

          {/* Close Scanner Button */}
          <TouchableOpacity
            onPress={() => setScannerActive(false)}
            style={styles.closeScannerBtn}
          >
            <X size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </Modal>

      {/* 4. Feedback Result Popup Modal */}
      <Modal
        visible={feedbackVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setFeedbackVisible(false)}
      >
        <View style={styles.overlayBg}>
          <View style={[styles.feedbackModal, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            {feedbackSuccess ? (
              <CheckCircle2 size={moderateScale(42)} color={COLORS.success} />
            ) : (
              <XCircle size={moderateScale(42)} color={COLORS.danger} />
            )}

            <Text style={[styles.feedbackTitle, { color: themeColors.text }]}>
              {feedbackSuccess ? 'Check-in Recorded' : 'Access Denied'}
            </Text>
            <Text style={[styles.feedbackSubtitle, { color: themeColors.textSecondary }]}>
              {feedbackMsg}
            </Text>

            {/* Display parsed seat or session details if check-in succeeded */}
            {scannedDetails ? (
              <View style={[styles.detailsBox, { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border }]}>
                <View style={styles.detailsRow}>
                  <Info size={12} color={themeColors.textSecondary} />
                  <Text style={[styles.detailsText, { color: themeColors.text }]}>
                    Session Type: {scannedDetails.status?.toUpperCase() || 'LOG'}
                  </Text>
                </View>
                {scannedDetails.check_in ? (
                  <Text style={[styles.detailsSubText, { color: themeColors.textSecondary }]}>
                    Time: {new Date(scannedDetails.check_in).toLocaleTimeString()}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => setFeedbackVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: feedbackSuccess ? COLORS.success : COLORS.danger }]}
            >
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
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
    shadowColor: '#7c3aed',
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
  scannerModal: {
    flex: 1,
    backgroundColor: '#000000',
    position: 'relative',
  },
  reticleOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  reticleFrame: {
    width: moderateScale(220),
    height: moderateScale(220),
    borderWidth: 2,
    borderColor: COLORS.primaryLight,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: 'transparent',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
  },
  scannerPrompt: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
    marginTop: SPACING.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  closeScannerBtn: {
    position: 'absolute',
    top: 40,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.round,
  },
  overlayBg: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackModal: {
    width: '85%',
    maxWidth: 340,
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  feedbackTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
  },
  feedbackSubtitle: {
    fontSize: fontScale(12),
    textAlign: 'center',
    lineHeight: fontScale(16),
  },
  detailsBox: {
    width: '100%',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  detailsText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  detailsSubText: {
    fontSize: fontScale(10),
    fontWeight: '500',
    marginLeft: 16,
  },
  dismissBtn: {
    width: '100%',
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  dismissBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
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
