import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { SkeletonLoader } from '../components/SkeletonLoader';
import { apiClient } from '../api/client';
import { StudentDashboardResponse } from 'shared-contract';
import { CreditCard, Award, Clock, Flame, Trash2 } from 'lucide-react-native';

interface AttendanceAnalytics {
  todaySeconds: number;
  weeklySeconds: number;
  monthlySeconds: number;
  yearlySeconds: number;
  longestSessionSeconds: number;
  currentStreak: number;
  longestStreak: number;
  attendancePercentage: number;
  weeklyGrowth: number;
  monthlyGrowth: number;
  avgDailyStudyHours: number;
  achievements: Array<{
    id: string;
    achievement_name: string;
    earned_at: string;
  }>;
}

interface ActiveSession {
  id: string;
  check_in_time: string;
  check_out_time?: string | null;
  status: string;
}

interface WaitingListItem {
  id: string;
  queue_position: number;
  seat_type_name: string;
  floor_name: string;
  status: string;
}

export const HomeScreen: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const { user } = useAuth();
  
  // Dashboard & Profile states
  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [analytics, setAnalytics] = useState<AttendanceAnalytics | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([]);
  const [liveDuration, setLiveDuration] = useState('00h 00m 00s');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  const themeColors = isDark ? COLORS.dark : COLORS.light;

  useEffect(() => {
    fetchAllData();
  }, []);

  // Live Timer effect for active study sessions
  useEffect(() => {
    let timer: any = null;
    if (activeSession && !activeSession.check_out_time) {
      const checkInTime = new Date(activeSession.check_in_time).getTime();
      const updateTimer = () => {
        const diffMs = Date.now() - checkInTime;
        const diffSec = Math.max(0, Math.floor(diffMs / 1000));
        const h = Math.floor(diffSec / 3600);
        const m = Math.floor((diffSec % 3600) / 60);
        const s = diffSec % 60;
        setLiveDuration(
          `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`
        );
      };
      updateTimer();
      timer = setInterval(updateTimer, 1000);
    } else {
      setLiveDuration('00h 00m 00s');
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeSession]);

  const fetchAllData = async () => {
    try {
      // 1. Fetch main dashboard
      const dashRes = await apiClient.get<StudentDashboardResponse>('/student-portal/dashboard');
      if (dashRes.data && dashRes.data.success) {
        setDashboardData(dashRes.data);
      }

      // 2. Fetch active session
      try {
        const sessionRes = await apiClient.get('/attendance/today');
        if (sessionRes.data && sessionRes.data.success) {
          setActiveSession(sessionRes.data.session || null);
        }
      } catch (e) {
        console.warn('Failed to fetch today session:', e);
      }

      // 3. Fetch attendance analytics
      try {
        const analyticsRes = await apiClient.get('/attendance/analytics');
        if (analyticsRes.data && analyticsRes.data.success) {
          setAnalytics(analyticsRes.data.analytics || null);
        }
      } catch (e) {
        console.warn('Failed to fetch analytics:', e);
      }

      // 4. Fetch waiting list position
      try {
        const waitingRes = await apiClient.get('/student-portal/waiting-list');
        if (waitingRes.data && waitingRes.data.success) {
          setWaitingList(waitingRes.data.waitingList || []);
        }
      } catch (e) {
        console.warn('Failed to fetch waiting list:', e);
      }

    } catch (e) {
      console.warn('Failed to fetch fresh dashboard:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSelfCheckout = async () => {
    try {
      setCheckingOut(true);
      const res = await apiClient.post('/attendance/check-out', {
        studentId: user?.id,
        checkoutType: 'MANUAL',
      });
      if (res.data && res.data.success) {
        Alert.alert('Checked Out', res.data.message || 'Check out processed successfully.');
        setActiveSession(null);
        fetchAllData();
      }
    } catch (e: any) {
      Alert.alert('Checkout Failed', e.response?.data?.message || 'Error occurred during checkout.');
    } finally {
      setCheckingOut(false);
    }
  };

  const handleCancelWaitingItem = async (id: string) => {
    Alert.alert(
      'Leave Queue',
      'Are you sure you want to cancel your waiting list position?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiClient.delete(`/student-portal/waiting-list/${id}`);
              if (res.data && res.data.success) {
                Alert.alert('Queue Cancelled', 'Successfully left the waiting list.');
                setWaitingList(prev => prev.filter(item => item.id !== id));
                fetchAllData();
              }
            } catch (e: any) {
              Alert.alert('Cancellation Failed', e.response?.data?.message || 'Could not cancel waiting position.');
            }
          }
        }
      ]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAllData();
  };

  const calculateProgress = (start: string, end: string) => {
    const startTime = new Date(start).getTime();
    const endTime = new Date(end).getTime();
    const now = new Date().getTime();
    
    if (now <= startTime) return 0;
    if (now >= endTime) return 1;
    
    return (now - startTime) / (endTime - startTime);
  };

  const getDaysRemaining = (end: string) => {
    const endTime = new Date(end).getTime();
    const now = new Date().getTime();
    const diff = endTime - now;
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  };

  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  };

  if (loading && !dashboardData) {
    return (
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <SkeletonLoader isDark={isDark} />
      </View>
    );
  }

  const studentProfile = dashboardData?.student || user;
  const activeSub = dashboardData?.activeSubscription;

  // Calculate validity progress metrics
  const progress = activeSub ? calculateProgress(activeSub.start_date, activeSub.end_date) : 0;
  const daysLeft = activeSub ? getDaysRemaining(activeSub.end_date) : 0;

  // Filter active queue waiting list
  const activeQueueItem = waitingList.find(w => w.status === 'waiting');

  return (
    <View style={{ flex: 1, backgroundColor: themeColors.background }}>
      <ScrollView
        style={[styles.container, { backgroundColor: themeColors.background }]}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header Greeting */}
        <View style={styles.header}>
          <Text style={[styles.greetingLabel, { color: themeColors.textSecondary }]}>Welcome Back</Text>
          <Text style={[styles.studentName, { color: themeColors.text }]}>{studentProfile?.name}</Text>
        </View>

        {/* 1. Active Study Session Tracker */}
        {activeSession && !activeSession.check_out_time && (
          <View style={[styles.sessionAlert, { shadowColor: COLORS.success }]}>
            <View style={styles.sessionHeaderRow}>
              <View style={styles.sessionIconBox}>
                <Clock size={fontScale(18)} color={COLORS.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sessionSubtitleText}>ACTIVE STUDY SESSION</Text>
                <Text style={[styles.sessionTitleText, { color: '#ffffff' }]}>
                  Checked In: {new Date(activeSession.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            </View>
            <View style={styles.sessionDivider} />
            <View style={styles.sessionFooterRow}>
              <View>
                <Text style={styles.sessionFooterLabel}>DURATION</Text>
                <Text style={styles.sessionDurationText}>{liveDuration}</Text>
              </View>
              <TouchableOpacity
                onPress={handleSelfCheckout}
                disabled={checkingOut}
                style={[styles.sessionCheckoutBtn, { backgroundColor: COLORS.danger }]}
              >
                {checkingOut ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.sessionCheckoutBtnText}>Check Out</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 2. Waiting List Queue Card */}
        {activeQueueItem && (
          <View style={[styles.waitingCard, { backgroundColor: '#fef3c7', borderColor: '#f59e0b' }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.waitingLabel, { color: '#b45309' }]}>WAITING LIST POSITION</Text>
              <Text style={[styles.waitingTitle, { color: '#78350f' }]}>
                Queue Position: #{activeQueueItem.queue_position}
              </Text>
              <Text style={[styles.waitingSubText, { color: '#92400e' }]}>
                Seat Type: {activeQueueItem.seat_type_name} | {activeQueueItem.floor_name}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => handleCancelWaitingItem(activeQueueItem.id)}
              style={styles.cancelQueueBtn}
            >
              <Trash2 size={16} color="#dc2626" />
            </TouchableOpacity>
          </View>
        )}
        {/* 4. Study Streaks Widget */}
        {analytics && (
          <View style={[styles.infoCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.infoCardHeader}>
              <Flame size={fontScale(18)} color="#f59e0b" />
              <Text style={[styles.infoCardTitle, { color: themeColors.text }]}>Study Streaks</Text>
            </View>

            <View style={styles.streakGrid}>
              <View style={styles.streakColumn}>
                <Text style={[styles.streakTitleText, { color: '#f59e0b' }]}>
                  {analytics.currentStreak} Days
                </Text>
                <Text style={[styles.streakLabelText, { color: themeColors.textSecondary }]}>Current Streak</Text>
              </View>
              <View style={styles.streakDivider} />
              <View style={styles.streakColumn}>
                <Text style={[styles.streakTitleText, { color: themeColors.text }]}>
                  {analytics.longestStreak} Days
                </Text>
                <Text style={[styles.streakLabelText, { color: themeColors.textSecondary }]}>Longest Streak</Text>
              </View>
            </View>

            <View style={styles.streakFooterRow}>
              <Text style={[styles.streakFooterText, { color: themeColors.textSecondary }]}>
                Avg: <Text style={{ color: themeColors.text, fontWeight: '700' }}>{analytics.avgDailyStudyHours}h/day</Text>
              </Text>
              <Text style={[styles.streakFooterText, { color: COLORS.success, fontWeight: '700' }]}>
                {analytics.attendancePercentage}% Attendance
              </Text>
            </View>
          </View>
        )}

        {/* 5. Productivity Stats Grid */}
        {analytics && (
          <View style={styles.productivityGrid}>
            <View style={[styles.productivityBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
              <Text style={[styles.prodLabel, { color: themeColors.textSecondary }]}>TODAY</Text>
              <Text style={[styles.prodVal, { color: themeColors.text }]}>{formatDuration(analytics.todaySeconds)}</Text>
            </View>

            <View style={[styles.productivityBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
              <Text style={[styles.prodLabel, { color: themeColors.textSecondary }]}>THIS WEEK</Text>
              <Text style={[styles.prodVal, { color: themeColors.text }]}>{formatDuration(analytics.weeklySeconds)}</Text>
              <Text style={[styles.prodSub, { color: analytics.weeklyGrowth >= 0 ? COLORS.success : COLORS.danger }]}>
                {analytics.weeklyGrowth >= 0 ? `+${analytics.weeklyGrowth}%` : `${analytics.weeklyGrowth}%`} vs last week
              </Text>
            </View>

            <View style={[styles.productivityBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
              <Text style={[styles.prodLabel, { color: themeColors.textSecondary }]}>THIS MONTH</Text>
              <Text style={[styles.prodVal, { color: themeColors.text }]}>{formatDuration(analytics.monthlySeconds)}</Text>
              <Text style={[styles.prodSub, { color: analytics.monthlyGrowth >= 0 ? COLORS.success : COLORS.danger }]}>
                {analytics.monthlyGrowth >= 0 ? `+${analytics.monthlyGrowth}%` : `${analytics.monthlyGrowth}%`} vs last month
              </Text>
            </View>

            <View style={[styles.productivityBox, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
              <Text style={[styles.prodLabel, { color: themeColors.textSecondary }]}>THIS YEAR</Text>
              <Text style={[styles.prodVal, { color: themeColors.text }]}>{formatDuration(analytics.yearlySeconds)}</Text>
            </View>
          </View>
        )}

        {/* 6. Achievements & Badges */}
        {analytics && analytics.achievements && analytics.achievements.length > 0 && (
          <View style={[styles.infoCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.infoCardHeader}>
              <Award size={fontScale(18)} color="#eab308" />
              <Text style={[styles.infoCardTitle, { color: themeColors.text }]}>Milestones & Achievements</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesScroll}>
              {analytics.achievements.map(badge => (
                <View key={badge.id} style={[styles.badgeItem, { backgroundColor: isDark ? 'rgba(234,179,8,0.1)' : 'rgba(234,179,8,0.05)', borderColor: 'rgba(234,179,8,0.2)' }]}>
                  <Award size={12} color="#eab308" />
                  <Text style={styles.badgeText}>{badge.achievement_name}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 7. Subscription info card */}
        <View style={[styles.infoCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
          <View style={styles.infoCardHeader}>
            <CreditCard size={fontScale(18)} color={COLORS.primary} />
            <Text style={[styles.infoCardTitle, { color: themeColors.text }]}>Subscription Status</Text>
          </View>

          {activeSub ? (
            <View style={styles.subContainer}>
              <View style={styles.subMetaRow}>
                <View>
                  <Text style={[styles.subPlanName, { color: themeColors.text }]}>{activeSub.plan_name}</Text>
                  <Text style={[styles.subDuration, { color: themeColors.textSecondary }]}>
                    Ends: {new Date(activeSub.end_date).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={[styles.subExpiryLabel, { color: daysLeft <= 3 ? COLORS.danger : COLORS.success }]}>
                  {daysLeft} days remaining
                </Text>
              </View>

              <View style={styles.progressContainer}>
                <View style={[styles.progressBarBg, { backgroundColor: themeColors.surfaceLight }]}>
                  <View style={[styles.progressBarFill, { width: `${progress * 100}%`, backgroundColor: COLORS.primary }]} />
                </View>
                <Text style={[styles.progressPercent, { color: themeColors.textSecondary }]}>
                  {Math.round(progress * 100)}% Used
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.noSubContainer}>
              <Text style={[styles.noSubText, { color: themeColors.textSecondary }]}>No Active Subscription found.</Text>
              <TouchableOpacity style={[styles.renewBtn, { backgroundColor: COLORS.primary }]}>
                <Text style={styles.renewBtnText}>Purchase Plan</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  header: {
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  greetingLabel: {
    fontSize: fontScale(12),
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  studentName: {
    fontSize: fontScale(22),
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sessionAlert: {
    backgroundColor: '#064e3b',
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1.5,
    borderColor: '#059669',
    padding: SPACING.xl,
    gap: SPACING.md,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  sessionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  sessionIconBox: {
    padding: SPACING.sm,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderRadius: BORDER_RADIUS.md,
  },
  sessionSubtitleText: {
    fontSize: fontScale(9),
    fontWeight: '800',
    color: '#34d399',
    letterSpacing: 0.6,
  },
  sessionTitleText: {
    fontSize: fontScale(13),
    fontWeight: '700',
    marginTop: 1,
  },
  sessionDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  sessionFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionFooterLabel: {
    fontSize: fontScale(8),
    fontWeight: '700',
    color: '#a7f3d0',
    letterSpacing: 0.4,
  },
  sessionDurationText: {
    fontSize: fontScale(20),
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 1,
    fontFamily: 'monospace',
  },
  sessionCheckoutBtn: {
    paddingHorizontal: SPACING.lg,
    height: moderateScale(34),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionCheckoutBtnText: {
    color: '#ffffff',
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  waitingCard: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  waitingLabel: {
    fontSize: fontScale(8),
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  waitingTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  waitingSubText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  cancelQueueBtn: {
    padding: SPACING.xs,
  },
  cardWrapper: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  idCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  cardTitleText: {
    fontSize: fontScale(13),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.sm,
  },
  statusBadgeText: {
    fontSize: fontScale(9),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xl,
  },
  qrWrapper: {
    backgroundColor: '#ffffff',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  qrPlaceholder: {
    width: moderateScale(105),
    height: moderateScale(105),
    backgroundColor: '#e2e8f0',
  },
  profileDetails: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  profileLabelText: {
    fontSize: fontScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  profileValueText: {
    fontSize: fontScale(14),
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  infoCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  infoCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  infoCardTitle: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  streakGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingVertical: SPACING.xs,
  },
  streakColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  streakTitleText: {
    fontSize: fontScale(18),
    fontWeight: '900',
  },
  streakLabelText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  streakDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  streakFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.03)',
    paddingTop: SPACING.sm,
  },
  streakFooterText: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  productivityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  productivityBox: {
    width: '47%',
    flexGrow: 1,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.md,
    gap: 4,
    alignItems: 'center',
  },
  prodLabel: {
    fontSize: fontScale(8),
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  prodVal: {
    fontSize: fontScale(14),
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  prodSub: {
    fontSize: fontScale(8),
    fontWeight: '700',
    marginTop: 2,
  },
  badgesScroll: {
    gap: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: fontScale(10),
    fontWeight: '700',
    color: '#eab308',
  },
  subContainer: {
    gap: SPACING.md,
  },
  subMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subPlanName: {
    fontSize: fontScale(15),
    fontWeight: '800',
  },
  subDuration: {
    fontSize: fontScale(11),
    fontWeight: '500',
    marginTop: 2,
  },
  subExpiryLabel: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  progressContainer: {
    gap: SPACING.xs,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercent: {
    fontSize: fontScale(10),
    fontWeight: '600',
    alignSelf: 'flex-end',
  },
  noSubContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
    gap: SPACING.md,
  },
  noSubText: {
    fontSize: fontScale(12),
    fontWeight: '500',
  },
  renewBtn: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  renewBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
});
export default HomeScreen;
