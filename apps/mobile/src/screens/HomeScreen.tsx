import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  BarChart2,
  Bell,
  Calendar,
  Clock,
  Flame,
  LogOut,
  MapPin,
  QrCode,
  RefreshCw,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react-native';
import { StudentDashboardResponse } from 'shared-contract';
import { apiClient } from '../api/client';
import {
  AttendanceHeatmapCard,
  MobileHeatmapRecord,
} from '../components/AttendanceHeatmapCard';
import {
  DashboardHeroScene,
  WorkspaceCardBackdrop,
} from '../components/DashboardHeroScene';
import {
  GateQRScannerModal,
  GateQRVerificationResult,
  useGateQRScanner,
} from '../components/GateQRScannerModal';
import { MembershipProgressRing } from '../components/MembershipProgressRing';
import { SkeletonLoader } from '../components/SkeletonLoader';
import { StudyNestMark } from '../components/StudyNestLogo';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { BORDER_RADIUS, BRAND, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fontScale, moderateScale } from '../utils/layout';

const ACTIVE_TIMER_STORAGE_KEY = 'studynest_active_session_timer_v1';

interface AttendanceAnalyticsData {
  todaySeconds: number;
  weeklySeconds: number;
  monthlySeconds: number;
  currentStreak: number;
  longestStreak: number;
  weeklyGrowth: number;
  monthlyGrowth: number;
  lastWeekSeconds?: number;
  lastMonthSeconds?: number;
  totalStudyDays?: number;
}

interface ActiveSessionData {
  id: string;
  check_in_time: string;
  check_out_time?: string | null;
  status: string;
}

interface PersistedSessionTimer {
  studentId?: string;
  sessionId: string;
  checkInTime: string;
  serverOffsetMs: number;
}

interface WaitingListItem {
  id: string;
  queue_position: number;
  seat_type_name: string;
  floor_name: string;
  status: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  is_read: boolean;
  is_pinned?: boolean;
  created_at: string;
}

const formatLocationPart = (prefix: 'Floor' | 'Room', value?: string | null): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const hasPrefix = new RegExp(`^${prefix}\\b`, 'i').test(trimmed);
  return hasPrefix ? trimmed : `${prefix} ${trimmed}`;
};

const getTimeGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const formatElapsedHms = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
};

const formatCompactHoursMins = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${h}h ${m}m`;
};

const formatShortDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const formatAnnouncementTime = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 6) return `${diffDays}d ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const HomeScreen: React.FC<{ isDark?: boolean }> = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isDark, themeColors, animatedColors, reduceMotion } = useTheme();
  const { scannerVisible, openScanner, closeScanner } = useGateQRScanner();

  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [analytics, setAnalytics] = useState<AttendanceAnalyticsData | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSessionData | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [heatmapRecords, setHeatmapRecords] = useState<MobileHeatmapRecord[]>([]);
  const [notifications, setNotifications] = useState<AnnouncementItem[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingListItem[]>([]);
  const [liveDuration, setLiveDuration] = useState('00h 00m 00s');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkingOutRef = useRef(false);
  const fetchingRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Hydrate persisted active session timer immediately across app restarts before network resolves
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ACTIVE_TIMER_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as PersistedSessionTimer;
        if (
          parsed?.sessionId &&
          parsed?.checkInTime &&
          (!parsed.studentId || !user?.id || parsed.studentId === user.id)
        ) {
          setActiveSession((prev) =>
            prev ?? {
              id: parsed.sessionId,
              check_in_time: parsed.checkInTime,
              check_out_time: null,
              status: 'ACTIVE',
            }
          );
          if (typeof parsed.serverOffsetMs === 'number') {
            setServerOffsetMs(parsed.serverOffsetMs);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Subtle pulse animation for LIVE dot while studying
  useEffect(() => {
    if (!activeSession || activeSession.check_out_time || reduceMotion) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [activeSession, pulseAnim, reduceMotion]);

  // Real-time monotonic elapsed timer synchronized with backend timestamp
  useEffect(() => {
    if (!activeSession || activeSession.check_out_time) {
      setLiveDuration('00h 00m 00s');
      return;
    }

    const checkInMs = new Date(activeSession.check_in_time).getTime();
    if (Number.isNaN(checkInMs)) {
      setLiveDuration('00h 00m 00s');
      return;
    }

    const updateTimer = () => {
      const alignedNowMs = Date.now() + serverOffsetMs;
      const elapsedSec = Math.max(0, Math.floor((alignedNowMs - checkInMs) / 1000));
      setLiveDuration(formatElapsedHms(elapsedSec));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeSession, serverOffsetMs]);

  const persistActiveTimer = useCallback(
    async (session: ActiveSessionData | null, offsetMs: number) => {
      try {
        if (session && !session.check_out_time) {
          const payload: PersistedSessionTimer = {
            studentId: user?.id,
            sessionId: session.id,
            checkInTime: session.check_in_time,
            serverOffsetMs: offsetMs,
          };
          await AsyncStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(payload));
        } else {
          await AsyncStorage.removeItem(ACTIVE_TIMER_STORAGE_KEY);
        }
      } catch {
        // Ignore storage persistence errors
      }
    },
    [user?.id]
  );

  const fetchAllData = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setErrorMessage(null);

    try {
      const reqStartMs = Date.now();
      const [dashRes, sessionRes, analyticsRes, heatmapRes, notificationsRes, waitingRes] =
        await Promise.allSettled([
          apiClient.get<StudentDashboardResponse>('/student-portal/dashboard'),
          apiClient.get('/attendance/today'),
          apiClient.get('/attendance/analytics'),
          apiClient.get('/attendance/heatmap', {
            params: {
              year: 'Current',
              tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
            },
          }),
          apiClient.get('/student-portal/notifications', {
            params: { status: 'all', limit: 15 },
          }),
          apiClient.get('/student-portal/waiting-list'),
        ]);

      let fetchedDashboard: StudentDashboardResponse | null = null;
      if (dashRes.status === 'fulfilled' && dashRes.value.data?.success) {
        fetchedDashboard = dashRes.value.data;
        hasLoadedRef.current = true;
        setDashboardData(fetchedDashboard);
      } else if (!hasLoadedRef.current) {
        setErrorMessage('Could not load dashboard data. Pull down to refresh.');
      }

      if (sessionRes.status === 'fulfilled' && sessionRes.value.data?.success) {
        const resData = sessionRes.value.data;
        const session: ActiveSessionData | null = resData.session || null;

        let computedOffset = 0;
        if (resData.serverTime) {
          const serverMs = new Date(resData.serverTime).getTime();
          if (!Number.isNaN(serverMs)) {
            const clientMidpointMs = Math.round((reqStartMs + Date.now()) / 2);
            computedOffset = serverMs - clientMidpointMs;
          }
        }

        setServerOffsetMs(computedOffset);
        setActiveSession(session);
        void persistActiveTimer(session, computedOffset);
      }

      if (analyticsRes.status === 'fulfilled' && analyticsRes.value.data?.success) {
        setAnalytics(analyticsRes.value.data.analytics || null);
      }

      if (heatmapRes.status === 'fulfilled' && heatmapRes.value.data?.success) {
        setHeatmapRecords(heatmapRes.value.data.heatmap || []);
      }

      if (notificationsRes.status === 'fulfilled' && notificationsRes.value.data?.success) {
        setNotifications(notificationsRes.value.data.notifications || []);
      } else if (fetchedDashboard?.notifications) {
        setNotifications(fetchedDashboard.notifications as AnnouncementItem[]);
      }

      if (waitingRes.status === 'fulfilled' && waitingRes.value.data?.success) {
        setWaitingList(waitingRes.value.data.waitingList || []);
      }
    } catch {
      if (!hasLoadedRef.current) {
        setErrorMessage('Unable to connect to StudyNest server. Pull down to retry.');
      }
    } finally {
      fetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [persistActiveTimer]);

  // Refresh whenever Dashboard tab gains focus
  useFocusEffect(
    useCallback(() => {
      void fetchAllData();
    }, [fetchAllData])
  );

  // Re-sync with backend clock & state when app resumes from background
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void fetchAllData();
      }
    });
    return () => subscription.remove();
  }, [fetchAllData]);

  const handleScanSuccess = useCallback(
    (result: GateQRVerificationResult) => {
      if (result.action === 'CHECK_IN' && result.session) {
        let computedOffset = serverOffsetMs;
        if (result.serverTime) {
          const serverMs = new Date(result.serverTime).getTime();
          if (!Number.isNaN(serverMs)) {
            computedOffset = serverMs - Date.now();
            setServerOffsetMs(computedOffset);
          }
        }
        setActiveSession(result.session);
        void persistActiveTimer(result.session, computedOffset);
      } else if (result.action === 'CHECK_OUT') {
        setActiveSession(result.session || null);
        void persistActiveTimer(null, 0);
      }
      void fetchAllData();
    },
    [fetchAllData, persistActiveTimer, serverOffsetMs]
  );

  const performCheckout = useCallback(async () => {
    if (checkingOutRef.current) return;
    checkingOutRef.current = true;
    setCheckingOut(true);

    try {
      const res = await apiClient.post('/attendance/check-out', {
        studentId: user?.id,
        checkoutType: 'MANUAL',
      });
      if (res.data?.success) {
        setActiveSession(res.data.session || null);
        await persistActiveTimer(null, 0);
        Alert.alert('Checked Out', res.data.message || 'Check out completed successfully.');
        void fetchAllData();
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      const msg = apiErr?.response?.data?.message || 'Error occurred during checkout.';
      if (msg.toLowerCase().includes('no active session')) {
        setActiveSession(null);
        await persistActiveTimer(null, 0);
        void fetchAllData();
      }
      Alert.alert('Checkout Status', msg);
    } finally {
      checkingOutRef.current = false;
      setCheckingOut(false);
    }
  }, [fetchAllData, persistActiveTimer, user?.id]);

  const handleSelfCheckout = useCallback(() => {
    if (checkingOutRef.current || checkingOut) return;
    Alert.alert('End Study Session?', 'Are you sure you want to check out from your seat now?', [
      { text: 'Keep Studying', style: 'cancel' },
      { text: 'Check Out', style: 'destructive', onPress: () => void performCheckout() },
    ]);
  }, [checkingOut, performCheckout]);

  const handleCancelWaitingItem = (id: string) => {
    Alert.alert('Leave Queue', 'Are you sure you want to cancel your waiting list position?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await apiClient.delete(`/student-portal/waiting-list/${id}`);
            if (res.data?.success) {
              setWaitingList((prev) => prev.filter((item) => item.id !== id));
              void fetchAllData();
            }
          } catch (err: unknown) {
            const apiErr = err as { response?: { data?: { message?: string } } };
            Alert.alert(
              'Cancellation Failed',
              apiErr?.response?.data?.message || 'Could not cancel waiting position.'
            );
          }
        },
      },
    ]);
  };

  const handleAnnouncementPress = async (item: AnnouncementItem) => {
    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      try {
        await apiClient.put(`/student-portal/notifications/${item.id}/read`);
      } catch {
        void fetchAllData();
      }
    }
    navigation.navigate('Notifications');
  };

  const onRefresh = () => {
    setRefreshing(true);
    void fetchAllData();
  };

  const studentProfile: any = dashboardData?.student || user;
  const activeSub = dashboardData?.activeSubscription || null;
  const activeQueueItem = waitingList.find((w) => w.status === 'waiting');
  const isStudyingLive = Boolean(activeSession && !activeSession.check_out_time);

  const membershipMeta = useMemo(() => {
    if (!activeSub) {
      return {
        statusLabel: 'INACTIVE',
        ringColor: themeColors.danger,
        badgeBg: themeColors.dangerBg,
        badgeText: themeColors.danger,
        daysLeft: 0,
        remainingPct: 0,
        alertType: 'expired' as 'none' | 'expiring' | 'expired',
        alertText: 'No active membership found. Choose a plan to stay active.',
      };
    }

    const startMs = new Date(activeSub.start_date).getTime();
    const endMs = new Date(activeSub.end_date).getTime();
    const now = Date.now();
    const daysLeft = Math.max(0, Math.ceil((endMs - now) / (1000 * 60 * 60 * 24)));
    const totalDays = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)));
    const remainingPct = Math.min(100, Math.max(0, Math.round((daysLeft / totalDays) * 100)));

    const isExpired = activeSub.status !== 'active' || daysLeft === 0;
    const isExpiringSoon = !isExpired && daysLeft <= 7;

    if (isExpired) {
      return {
        statusLabel: 'EXPIRED',
        ringColor: themeColors.danger,
        badgeBg: themeColors.dangerBg,
        badgeText: themeColors.danger,
        daysLeft: 0,
        remainingPct: 0,
        alertType: 'expired' as const,
        alertText: 'Your membership has expired. Renew now to keep seat access.',
      };
    }

    if (isExpiringSoon) {
      return {
        statusLabel: 'EXPIRING SOON',
        ringColor: themeColors.warning,
        badgeBg: themeColors.warningBg,
        badgeText: themeColors.warning,
        daysLeft,
        remainingPct,
        alertType: 'expiring' as const,
        alertText: `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}. Renew early to keep your seat.`,
      };
    }

    return {
      statusLabel: 'ACTIVE',
      ringColor: '#1EC29A',
      badgeBg: themeColors.successBg,
      badgeText: themeColors.success,
      daysLeft,
      remainingPct,
      alertType: 'none' as const,
      alertText: '',
    };
  }, [activeSub, themeColors]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const dashboardAnnouncements = useMemo(() => {
    const announcementItems = notifications.filter((n) => n.category === 'announcements');
    return (announcementItems.length > 0 ? announcementItems : notifications).slice(0, 3);
  }, [notifications]);

  const streakMotivation = useMemo(() => {
    const current = analytics?.currentStreak ?? 0;
    const longest = analytics?.longestStreak ?? 0;
    if (current === 0) return 'Check in today to start a new streak!';
    if (current >= longest && current >= 3) return "You're at your all-time best streak!";
    if (current >= 3) return "You're building a great study habit!";
    return 'Great start! Daily check-ins build momentum.';
  }, [analytics?.currentStreak, analytics?.longestStreak]);

  const studentName = useMemo(() => {
    const raw = String(studentProfile?.name || 'Student').trim();
    return raw || 'Student';
  }, [studentProfile?.name]);

  const avatarInitial = studentName.charAt(0).toUpperCase();

  if (loading && !dashboardData) {
    return (
      <Animated.View
        style={[
          styles.container,
          { backgroundColor: animatedColors.background, paddingTop: insets.top + SPACING.sm },
        ]}
      >
        <SkeletonLoader isDark={isDark} />
        <SkeletonLoader isDark={isDark} />
        <SkeletonLoader isDark={isDark} />
      </Animated.View>
    );
  }

  const rawSeatStatus = studentProfile?.seat_status
    ? String(studentProfile.seat_status).replace(/_/g, ' ')
    : studentProfile?.seat_number
    ? 'occupied'
    : 'unassigned';
  const seatStatusLabel = rawSeatStatus.charAt(0).toUpperCase() + rawSeatStatus.slice(1);

  return (
    <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={themeColors.primary}
            colors={[themeColors.primary]}
          />
        }
      >
        {/* SECTION 1: Welcome Header with Illustrated Mint Backdrop */}
        <View
          style={[
            styles.heroHeaderWrapper,
            { paddingTop: Math.max(SPACING.md, insets.top + SPACING.xs) },
          ]}
        >
          <DashboardHeroScene />

          {/* Top Bar: Logo + Wordmark + Utility Actions */}
          <View style={styles.topUtilityRow}>
            <View style={styles.brandRow}>
              <StudyNestMark size={32} />
              <Text
                style={[
                  styles.brandWordmark,
                  { color: isDark ? '#EDF7F5' : '#124F52' },
                ]}
              >
                Study<Text style={{ color: themeColors.primary }}>Nest</Text>
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={openScanner}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Scan Gate QR"
                style={[
                  styles.headerIconBtn,
                  {
                    backgroundColor: isDark ? 'rgba(25, 49, 56, 0.9)' : 'rgba(255, 255, 255, 0.92)',
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <QrCode size={16} color={themeColors.primary} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate('Notifications')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Open Notifications"
                style={[
                  styles.headerIconBtn,
                  {
                    backgroundColor: isDark ? 'rgba(25, 49, 56, 0.9)' : 'rgba(255, 255, 255, 0.92)',
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <Bell size={16} color={themeColors.text} />
                {unreadCount > 0 ? (
                  <View style={[styles.unreadDotBadge, { backgroundColor: themeColors.danger }]}>
                    <Text style={styles.unreadDotText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>

              <ThemeToggleButton size={34} />

              <TouchableOpacity
                onPress={() => navigation.navigate('Profile')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Open Profile"
                style={[
                  styles.avatarBtn,
                  {
                    backgroundColor: themeColors.accentSoft,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                {avatarInitial ? (
                  <Text style={[styles.avatarInitial, { color: themeColors.tabActiveTint }]}>
                    {avatarInitial}
                  </Text>
                ) : (
                  <User size={15} color={themeColors.tabActiveTint} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Greeting + Tagline + Branch Pill (Left Zone clearing Hero Illustration) */}
          <View style={styles.greetingZone}>
            <Animated.Text
              numberOfLines={1}
              style={[styles.greetingTitle, { color: animatedColors.text }]}
            >
              {getTimeGreeting()}, {studentName}! 👋
            </Animated.Text>
            <Animated.Text
              numberOfLines={1}
              style={[styles.greetingTagline, { color: animatedColors.textSecondary }]}
            >
              {BRAND.tagline}
            </Animated.Text>
            {studentProfile?.branch_name ? (
              <View
                style={[
                  styles.branchChip,
                  {
                    backgroundColor: isDark ? 'rgba(25, 49, 56, 0.88)' : 'rgba(216, 240, 236, 0.9)',
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <MapPin size={11} color={themeColors.primary} />
                <Text
                  numberOfLines={1}
                  style={[styles.branchText, { color: themeColors.tabActiveTint }]}
                >
                  {studentProfile.branch_name}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.cardsContainer}>
          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: themeColors.dangerBg, borderColor: themeColors.danger },
              ]}
            >
              <AlertTriangle size={16} color={themeColors.danger} />
              <Text style={[styles.errorBannerText, { color: themeColors.danger }]}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {/* SECTION 2: Combined Workspace Seat & Live Study Session */}
          <View
            style={[
              styles.heroSeatCard,
              {
                borderColor: isStudyingLive || isDark ? '#1D7C7B' : themeColors.border,
              },
            ]}
          >
            <WorkspaceCardBackdrop isLive={isStudyingLive} />

            {/* Top Section: Glowing Seat Icon + Seat Info + LIVE Badge */}
            <View style={styles.seatTopRow}>
              <View
                style={[
                  styles.seatIconSquare,
                  {
                    backgroundColor:
                      isStudyingLive || isDark
                        ? 'rgba(83, 214, 208, 0.2)'
                        : themeColors.accentSoft,
                    borderColor:
                      isStudyingLive || isDark
                        ? 'rgba(83, 214, 208, 0.38)'
                        : themeColors.border,
                  },
                ]}
              >
                <Armchair
                  size={fontScale(22)}
                  color={isStudyingLive || isDark ? '#FFFFFF' : themeColors.primary}
                />
              </View>

              <View style={styles.seatInfoCol}>
                <View style={styles.seatLabelBadgeRow}>
                  <Text
                    style={[
                      styles.seatHeaderCaption,
                      { color: isStudyingLive || isDark ? '#CBEBE8' : themeColors.textSecondary },
                    ]}
                  >
                    Workspace Seat
                  </Text>

                  {isStudyingLive ? (
                    <View style={styles.livePill}>
                      <Animated.View style={[styles.liveGreenDot, { opacity: pulseAnim }]} />
                      <Text style={styles.livePillText}>LIVE</Text>
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.statusPillSmall,
                        {
                          backgroundColor: isDark ? 'rgba(83,214,208,0.16)' : themeColors.accentSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillSmallText,
                          { color: isDark ? '#53D6D0' : themeColors.tabActiveTint },
                        ]}
                      >
                        {seatStatusLabel}
                      </Text>
                    </View>
                  )}
                </View>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.heroSeatCode,
                    { color: isStudyingLive || isDark ? '#FFFFFF' : themeColors.text },
                  ]}
                >
                  {studentProfile?.seat_number || 'Unassigned'}
                </Text>

                <View style={styles.locationLineRow}>
                  <MapPin
                    size={11}
                    color={isStudyingLive || isDark ? '#53D6D0' : themeColors.primary}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.heroLocationText,
                      { color: isStudyingLive || isDark ? '#DCEEEF' : themeColors.textSecondary },
                    ]}
                  >
                    {[
                      formatLocationPart('Floor', studentProfile?.floor_name),
                      formatLocationPart('Room', studentProfile?.room_name),
                      studentProfile?.shift_name || null,
                    ]
                      .filter(Boolean)
                      .join(' • ') || 'Scan the branch gate QR when you arrive'}
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.heroDivider,
                {
                  backgroundColor:
                    isStudyingLive || isDark
                      ? 'rgba(255, 255, 255, 0.16)'
                      : themeColors.borderSubtle,
                },
              ]}
            />

            {/* Bottom Bar: Checked-In Live Timer + Check Out OR Ready State + Scan QR */}
            {isStudyingLive && activeSession ? (
              <View style={styles.liveBottomBar}>
                <View style={styles.liveMetaGroup}>
                  <View style={styles.liveMetaItem}>
                    <Clock size={12} color="#53D6D0" />
                    <View>
                      <Text style={styles.liveMetaLabel}>Checked In</Text>
                      <Text style={styles.liveCheckInTime}>
                        {new Date(activeSession.check_in_time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.liveMetaItem}>
                    <Timer size={13} color="#53D6D0" />
                    <View>
                      <Text style={styles.liveMetaLabel}>Elapsed Time</Text>
                      <Text style={styles.liveElapsedDigits}>{liveDuration}</Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handleSelfCheckout}
                  disabled={checkingOut}
                  activeOpacity={0.85}
                  style={styles.heroCheckOutBtn}
                >
                  {checkingOut ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <LogOut size={13} color="#FFFFFF" />
                      <Text style={styles.heroCheckOutText}>Check Out</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.readyBottomBar}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text
                    style={[
                      styles.readyStateTitle,
                      { color: isDark ? '#FFFFFF' : themeColors.text },
                    ]}
                  >
                    {activeSession?.check_out_time ? 'Session Completed Today' : 'Not Checked In'}
                  </Text>
                  <Text
                    style={[
                      styles.readyStateSub,
                      { color: isDark ? '#B4CAC7' : themeColors.textSecondary },
                    ]}
                  >
                    {activeSession?.check_out_time
                      ? `Checked out at ${new Date(activeSession.check_out_time).toLocaleTimeString(
                          [],
                          { hour: '2-digit', minute: '2-digit' }
                        )}`
                      : 'Scan gate QR to start live study timer'}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={openScanner}
                  activeOpacity={0.85}
                  style={[
                    styles.heroScanBtn,
                    { backgroundColor: isDark ? '#53D6D0' : themeColors.buttonBg },
                  ]}
                >
                  <QrCode size={15} color={isDark ? '#0B1B20' : '#FFFFFF'} />
                  <Text
                    style={[
                      styles.heroScanBtnText,
                      { color: isDark ? '#0B1B20' : '#FFFFFF' },
                    ]}
                  >
                    Scan QR
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Optional Waiting List Banner */}
          {activeQueueItem ? (
            <View
              style={[
                styles.waitingCard,
                { backgroundColor: themeColors.warningBg, borderColor: themeColors.warning },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.waitingLabel, { color: themeColors.warning }]}>
                  WAITING LIST POSITION
                </Text>
                <Text style={[styles.waitingTitle, { color: themeColors.text }]}>
                  Queue #{activeQueueItem.queue_position} • {activeQueueItem.seat_type_name}
                </Text>
                <Text style={[styles.waitingSubText, { color: themeColors.textSecondary }]}>
                  {activeQueueItem.floor_name}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleCancelWaitingItem(activeQueueItem.id)}
                style={styles.cancelQueueBtn}
                accessibilityLabel="Cancel waiting list item"
              >
                <Trash2 size={16} color={themeColors.danger} />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* SECTION 3: Membership Plan (Icon + Plan/Dates + Circular Ring + Renew Pill) */}
          <Animated.View
            style={[
              styles.surfaceCard,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <View style={styles.membershipRow}>
              <View style={[styles.softIconSquare, { backgroundColor: themeColors.secondaryBg }]}>
                <Calendar size={fontScale(18)} color={themeColors.primary} />
              </View>

              <View style={styles.membershipCenterInfo}>
                <View style={styles.membershipTitleLine}>
                  <Text style={[styles.membershipOverline, { color: themeColors.textSecondary }]}>
                    Membership Plan
                  </Text>
                  <View style={[styles.miniStatusBadge, { backgroundColor: membershipMeta.badgeBg }]}>
                    <Text style={[styles.miniStatusText, { color: membershipMeta.badgeText }]}>
                      {membershipMeta.statusLabel}
                    </Text>
                  </View>
                </View>

                <Animated.Text
                  numberOfLines={1}
                  style={[styles.membershipPlanTitle, { color: animatedColors.text }]}
                >
                  {activeSub ? activeSub.plan_name : 'No Active Plan'}
                </Animated.Text>

                {activeSub ? (
                  <View style={styles.membershipDateCol}>
                    <Text style={[styles.membershipSubMeta, { color: themeColors.textSecondary }]}>
                      Expires: {formatShortDate(activeSub.end_date)} • {membershipMeta.daysLeft}d left
                    </Text>
                    <Text style={[styles.membershipStartMeta, { color: themeColors.textMuted }]}>
                      Started {formatShortDate(activeSub.start_date)}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.membershipSubMeta, { color: themeColors.textSecondary }]}>
                    Choose a plan to activate access
                  </Text>
                )}
              </View>

              <View style={styles.membershipRightCluster}>
                <MembershipProgressRing
                  percentage={membershipMeta.remainingPct}
                  statusColor={membershipMeta.ringColor}
                  size={50}
                  strokeWidth={5}
                />

                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('AccountSection', {
                      section: 'catalog',
                      title: 'My Plans',
                    })
                  }
                  activeOpacity={0.85}
                  style={[
                    styles.softRenewPill,
                    {
                      backgroundColor: themeColors.accentSoft,
                      borderColor: themeColors.border,
                    },
                  ]}
                >
                  <RefreshCw size={12} color={themeColors.tabActiveTint} />
                  <Text style={[styles.softRenewText, { color: themeColors.tabActiveTint }]}>
                    Renew
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {membershipMeta.alertType !== 'none' ? (
              <View
                style={[
                  styles.membershipAlert,
                  {
                    backgroundColor:
                      membershipMeta.alertType === 'expired'
                        ? themeColors.dangerBg
                        : themeColors.warningBg,
                  },
                ]}
              >
                <AlertTriangle
                  size={13}
                  color={
                    membershipMeta.alertType === 'expired'
                      ? themeColors.danger
                      : themeColors.warning
                  }
                />
                <Text
                  style={[
                    styles.membershipAlertText,
                    {
                      color:
                        membershipMeta.alertType === 'expired'
                          ? themeColors.danger
                          : themeColors.warning,
                    },
                  ]}
                >
                  {membershipMeta.alertText}
                </Text>
              </View>
            ) : null}
          </Animated.View>

          {/* SECTION 4: Study Streaks (Warm Cream/Amber Card matching mockup) */}
          <View
            style={[
              styles.streakCard,
              {
                backgroundColor: isDark ? '#202B27' : '#FFFBF2',
                borderColor: isDark ? '#463C29' : '#F4E3C1',
              },
            ]}
          >
            <View style={styles.streakLeftRow}>
              <View
                style={[
                  styles.streakFlameCircle,
                  { backgroundColor: isDark ? 'rgba(229, 177, 106, 0.16)' : '#FDEFD4' },
                ]}
              >
                <Flame size={fontScale(20)} color="#E5892A" />
              </View>
              <View style={{ flex: 1 }}>
                <Animated.Text style={[styles.streakCardTitle, { color: animatedColors.text }]}>
                  Study Streaks
                </Animated.Text>
                <Text
                  numberOfLines={2}
                  style={[styles.streakSubText, { color: isDark ? '#E5B16A' : '#B77932' }]}
                >
                  {streakMotivation}
                </Text>
              </View>
            </View>

            <View style={styles.streakStatsPair}>
              <View style={styles.streakStatItem}>
                <Text style={[styles.streakBigNum, { color: '#E57C23' }]}>
                  {analytics?.currentStreak ?? 0}
                </Text>
                <Text style={[styles.streakDaysUnit, { color: themeColors.text }]}>
                  {(analytics?.currentStreak ?? 0) === 1 ? 'Day' : 'Days'}
                </Text>
                <Text style={[styles.streakStatLabel, { color: themeColors.textSecondary }]}>
                  Current Streak
                </Text>
              </View>

              <View
                style={[
                  styles.streakVertDivider,
                  { backgroundColor: isDark ? '#3F3A2F' : '#EFE0C4' },
                ]}
              />

              <View style={styles.streakStatItem}>
                <View style={styles.longestValRow}>
                  <Trophy size={13} color="#D99B26" />
                  <Animated.Text style={[styles.streakBigNum, { color: animatedColors.text }]}>
                    {analytics?.longestStreak ?? 0}
                  </Animated.Text>
                </View>
                <Text style={[styles.streakDaysUnit, { color: themeColors.text }]}>
                  {(analytics?.longestStreak ?? 0) === 1 ? 'Day' : 'Days'}
                </Text>
                <Text style={[styles.streakStatLabel, { color: themeColors.textSecondary }]}>
                  Longest Streak
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 5: Study Productivity (Today, This Week, This Month) */}
          <Animated.View
            style={[
              styles.surfaceCard,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <BarChart2 size={17} color={themeColors.primary} />
                <Animated.Text style={[styles.sectionHeaderTitle, { color: animatedColors.text }]}>
                  Study Productivity
                </Animated.Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('Attendance')}
                activeOpacity={0.75}
                style={styles.inlineLinkBtn}
              >
                <Text style={[styles.inlineLinkText, { color: themeColors.primary }]}>
                  View Details
                </Text>
                <ArrowRight size={13} color={themeColors.primary} />
              </TouchableOpacity>
            </View>

            {/* Full-width compact Today row */}
            <Animated.View
              style={[
                styles.prodTodayBanner,
                {
                  backgroundColor: animatedColors.secondaryBg,
                  borderColor: animatedColors.borderSubtle,
                },
              ]}
            >
              <View style={styles.prodTileLeft}>
                <View style={[styles.prodIconCircle, { backgroundColor: themeColors.accentSoft }]}>
                  <Clock size={15} color={themeColors.primary} />
                </View>
                <View>
                  <Text style={[styles.prodTileLabel, { color: themeColors.textSecondary }]}>
                    Today&apos;s Study
                  </Text>
                  <Animated.Text style={[styles.prodTileValue, { color: animatedColors.text }]}>
                    {formatCompactHoursMins(analytics?.todaySeconds ?? 0)}
                  </Animated.Text>
                </View>
              </View>
              <View
                style={[
                  styles.todayPill,
                  {
                    backgroundColor:
                      (analytics?.todaySeconds ?? 0) > 0
                        ? themeColors.successBg
                        : themeColors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.todayPillText,
                    {
                      color:
                        (analytics?.todaySeconds ?? 0) > 0
                          ? themeColors.success
                          : themeColors.textMuted,
                    },
                  ]}
                >
                  {(analytics?.todaySeconds ?? 0) > 0 ? 'Active Today' : 'No Session Yet'}
                </Text>
              </View>
            </Animated.View>

            {/* Two side-by-side tiles: This Week + This Month */}
            <View style={styles.prodPairRow}>
              <Animated.View
                style={[
                  styles.prodHalfTile,
                  {
                    backgroundColor: animatedColors.secondaryBg,
                    borderColor: animatedColors.borderSubtle,
                  },
                ]}
              >
                <View style={[styles.prodIconCircle, { backgroundColor: themeColors.accentSoft }]}>
                  <Calendar size={15} color={themeColors.primary} />
                </View>
                <View style={styles.prodHalfTextCol}>
                  <Text style={[styles.prodTileLabel, { color: themeColors.textSecondary }]}>
                    This Week
                  </Text>
                  <Animated.Text style={[styles.prodTileValue, { color: animatedColors.text }]}>
                    {formatCompactHoursMins(analytics?.weeklySeconds ?? 0)}
                  </Animated.Text>
                  {(analytics?.lastWeekSeconds ?? 0) > 0 ? (
                    <View style={styles.deltaInlineRow}>
                      {(analytics?.weeklyGrowth ?? 0) >= 0 ? (
                        <TrendingUp size={10} color={themeColors.success} />
                      ) : (
                        <TrendingDown size={10} color={themeColors.danger} />
                      )}
                      <Text
                        style={[
                          styles.deltaInlineText,
                          {
                            color:
                              (analytics?.weeklyGrowth ?? 0) >= 0
                                ? themeColors.success
                                : themeColors.danger,
                          },
                        ]}
                      >
                        {(analytics?.weeklyGrowth ?? 0) >= 0
                          ? `+${analytics?.weeklyGrowth ?? 0}%`
                          : `${analytics?.weeklyGrowth ?? 0}%`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Animated.View>

              <Animated.View
                style={[
                  styles.prodHalfTile,
                  {
                    backgroundColor: animatedColors.secondaryBg,
                    borderColor: animatedColors.borderSubtle,
                  },
                ]}
              >
                <View style={[styles.prodIconCircle, { backgroundColor: themeColors.accentSoft }]}>
                  <Calendar size={15} color={themeColors.primary} />
                </View>
                <View style={styles.prodHalfTextCol}>
                  <Text style={[styles.prodTileLabel, { color: themeColors.textSecondary }]}>
                    This Month
                  </Text>
                  <Animated.Text style={[styles.prodTileValue, { color: animatedColors.text }]}>
                    {formatCompactHoursMins(analytics?.monthlySeconds ?? 0)}
                  </Animated.Text>
                  {(analytics?.lastMonthSeconds ?? 0) > 0 ? (
                    <View style={styles.deltaInlineRow}>
                      {(analytics?.monthlyGrowth ?? 0) >= 0 ? (
                        <TrendingUp size={10} color={themeColors.success} />
                      ) : (
                        <TrendingDown size={10} color={themeColors.danger} />
                      )}
                      <Text
                        style={[
                          styles.deltaInlineText,
                          {
                            color:
                              (analytics?.monthlyGrowth ?? 0) >= 0
                                ? themeColors.success
                                : themeColors.danger,
                          },
                        ]}
                      >
                        {(analytics?.monthlyGrowth ?? 0) >= 0
                          ? `+${analytics?.monthlyGrowth ?? 0}%`
                          : `${analytics?.monthlyGrowth ?? 0}%`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Animated.View>
            </View>
          </Animated.View>

          {/* SECTION 6: Attendance Heatmap */}
          <AttendanceHeatmapCard records={heatmapRecords} onScanPress={openScanner} />

          {/* SECTION 7: Library Announcements */}
          <Animated.View
            style={[
              styles.surfaceCard,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <Bell size={16} color={themeColors.primary} />
                <Animated.Text style={[styles.sectionHeaderTitle, { color: animatedColors.text }]}>
                  Library Announcements
                </Animated.Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('Notifications')}
                activeOpacity={0.75}
                style={styles.inlineLinkBtn}
              >
                <Text style={[styles.inlineLinkText, { color: themeColors.primary }]}>
                  View All
                </Text>
                <ArrowRight size={13} color={themeColors.primary} />
              </TouchableOpacity>
            </View>

            {dashboardAnnouncements.length > 0 ? (
              <View style={styles.noticesStack}>
                {dashboardAnnouncements.map((item) => {
                  const isUnread = !item.is_read;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => void handleAnnouncementPress(item)}
                      activeOpacity={0.8}
                      style={[
                        styles.noticeRowCard,
                        {
                          backgroundColor: themeColors.secondaryBg,
                          borderColor: isUnread
                            ? themeColors.borderActive
                            : themeColors.borderSubtle,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.noticeDot,
                          {
                            backgroundColor: isUnread
                              ? themeColors.primary
                              : themeColors.textMuted,
                            opacity: isUnread ? 1 : 0.45,
                          },
                        ]}
                      />
                      <View style={styles.noticeBodyCol}>
                        <View style={styles.noticeTopLine}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.noticeTitle,
                              {
                                color: themeColors.text,
                                fontWeight: isUnread ? '800' : '700',
                              },
                            ]}
                          >
                            {item.title}
                          </Text>
                          <Text style={[styles.noticeTime, { color: themeColors.textMuted }]}>
                            {formatAnnouncementTime(item.created_at)}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[styles.noticePreview, { color: themeColors.textSecondary }]}
                        >
                          {item.body}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View
                style={[
                  styles.emptyNoticesBox,
                  {
                    backgroundColor: themeColors.secondaryBg,
                    borderColor: themeColors.borderSubtle,
                  },
                ]}
              >
                <Bell size={16} color={themeColors.textMuted} />
                <Text style={[styles.emptyNoticesText, { color: themeColors.textSecondary }]}>
                  No library announcements yet. Branch notices will appear here.
                </Text>
              </View>
            )}
          </Animated.View>
        </View>
      </ScrollView>

      <GateQRScannerModal
        visible={scannerVisible}
        onClose={closeScanner}
        onSuccess={handleScanSuccess}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingBottom: SPACING.xxxl,
  },
  heroHeaderWrapper: {
    position: 'relative',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    minHeight: 204,
  },
  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    zIndex: 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandWordmark: {
    fontSize: fontScale(18),
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDotBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  greetingZone: {
    marginTop: SPACING.md,
    maxWidth: '61%',
    gap: 3,
    zIndex: 2,
  },
  greetingTitle: {
    fontSize: fontScale(20),
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  greetingTagline: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  branchChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    marginTop: 5,
  },
  branchText: {
    fontSize: fontScale(10),
    fontWeight: '700',
  },
  cardsContainer: {
    paddingHorizontal: SPACING.lg,
    marginTop: -SPACING.sm,
    gap: SPACING.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  heroSeatCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    overflow: 'hidden',
    shadowColor: '#0E4246',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  seatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  seatIconSquare: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatInfoCol: {
    flex: 1,
    gap: 2,
  },
  seatLabelBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seatHeaderCaption: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#19A974',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.round,
  },
  liveGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D6FFF1',
  },
  livePillText: {
    color: '#FFFFFF',
    fontSize: fontScale(9),
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  statusPillSmall: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.round,
  },
  statusPillSmallText: {
    fontSize: fontScale(9),
    fontWeight: '800',
  },
  heroSeatCode: {
    fontSize: fontScale(22),
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  locationLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroLocationText: {
    fontSize: fontScale(10),
    fontWeight: '500',
    flex: 1,
  },
  heroDivider: {
    height: 1,
    width: '100%',
  },
  liveBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  liveMetaGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  liveMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveMetaLabel: {
    color: '#BDE5E1',
    fontSize: fontScale(9),
    fontWeight: '600',
  },
  liveCheckInTime: {
    color: '#53D6D0',
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  liveElapsedDigits: {
    color: '#FFFFFF',
    fontSize: fontScale(14),
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  heroCheckOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#E54D5B',
    paddingHorizontal: SPACING.md,
    height: moderateScale(36),
    borderRadius: BORDER_RADIUS.md,
  },
  heroCheckOutText: {
    color: '#FFFFFF',
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  readyBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  readyStateTitle: {
    fontSize: fontScale(12),
    fontWeight: '800',
  },
  readyStateSub: {
    fontSize: fontScale(10),
    fontWeight: '500',
  },
  heroScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.lg,
    height: moderateScale(38),
    borderRadius: BORDER_RADIUS.md,
  },
  heroScanBtnText: {
    fontSize: fontScale(12),
    fontWeight: '800',
  },
  waitingCard: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  waitingLabel: {
    fontSize: fontScale(9),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  waitingTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  waitingSubText: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  cancelQueueBtn: {
    padding: SPACING.xs,
  },
  surfaceCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  membershipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  softIconSquare: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  membershipCenterInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  membershipTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  membershipOverline: {
    fontSize: fontScale(10),
    fontWeight: '700',
  },
  miniStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: BORDER_RADIUS.round,
  },
  miniStatusText: {
    fontSize: fontScale(8),
    fontWeight: '800',
  },
  membershipPlanTitle: {
    fontSize: fontScale(16),
    fontWeight: '900',
  },
  membershipDateCol: {
    gap: 1,
  },
  membershipSubMeta: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  membershipStartMeta: {
    fontSize: fontScale(9),
    fontWeight: '500',
  },
  membershipRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  softRenewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  softRenewText: {
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  membershipAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  membershipAlertText: {
    flex: 1,
    fontSize: fontScale(10),
    fontWeight: '700',
    lineHeight: 14,
  },
  streakCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  streakLeftRow: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  streakFlameCircle: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCardTitle: {
    fontSize: fontScale(13),
    fontWeight: '900',
  },
  streakSubText: {
    fontSize: fontScale(10),
    fontWeight: '600',
    lineHeight: 13,
    marginTop: 1,
  },
  streakStatsPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  streakStatItem: {
    alignItems: 'center',
    minWidth: 58,
  },
  longestValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  streakBigNum: {
    fontSize: fontScale(17),
    fontWeight: '900',
  },
  streakDaysUnit: {
    fontSize: fontScale(9),
    fontWeight: '700',
    marginTop: -2,
  },
  streakStatLabel: {
    fontSize: fontScale(8),
    fontWeight: '600',
    marginTop: 1,
  },
  streakVertDivider: {
    width: 1,
    height: 36,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionHeaderTitle: {
    fontSize: fontScale(14),
    fontWeight: '900',
  },
  inlineLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  inlineLinkText: {
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  prodTodayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  prodTileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  prodIconCircle: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodTileLabel: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  prodTileValue: {
    fontSize: fontScale(15),
    fontWeight: '900',
  },
  todayPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
  },
  todayPillText: {
    fontSize: fontScale(9),
    fontWeight: '800',
  },
  prodPairRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  prodHalfTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  prodHalfTextCol: {
    flex: 1,
    gap: 1,
  },
  deltaInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  deltaInlineText: {
    fontSize: fontScale(9),
    fontWeight: '800',
  },
  noticesStack: {
    gap: SPACING.xs,
  },
  noticeRowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  noticeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 5,
  },
  noticeBodyCol: {
    flex: 1,
    gap: 2,
  },
  noticeTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  noticeTitle: {
    fontSize: fontScale(12),
    flex: 1,
  },
  noticeTime: {
    fontSize: fontScale(9),
    fontWeight: '600',
  },
  noticePreview: {
    fontSize: fontScale(10),
    lineHeight: 14,
  },
  emptyNoticesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  emptyNoticesText: {
    flex: 1,
    fontSize: fontScale(11),
    fontWeight: '500',
    lineHeight: 15,
  },
});

export default HomeScreen;
