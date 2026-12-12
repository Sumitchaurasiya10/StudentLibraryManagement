import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BookOpen,
  Calendar,
  CalendarCheck,
  ChevronRight,
  Clock,
  Headphones,
  Info,
  Landmark,
  LogOut,
  Receipt,
  Settings,
  User,
} from 'lucide-react-native';
import { StudentDashboardResponse } from 'shared-contract';
import { apiClient } from '../api/client';
import { AccountMenuBackdrop } from '../components/DashboardHeroScene';
import { StudyNestLogo } from '../components/StudyNestLogo';
import { BORDER_RADIUS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AccountSectionKey } from '../navigation/types';
import { fontScale, moderateScale } from '../utils/layout';

type MenuHighlightKey = AccountSectionKey | 'attendance';

interface AccountMenuItem {
  key: MenuHighlightKey;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  section?: AccountSectionKey;
}

const ACCOUNT_MENU_ITEMS: AccountMenuItem[] = [
  { key: 'profile', label: 'My Profile', icon: User, section: 'profile' },
  { key: 'attendance', label: 'My Attendance', icon: CalendarCheck },
  { key: 'catalog', label: 'My Plans', icon: BookOpen, section: 'catalog' },
  { key: 'payments', label: 'Receipts', icon: Receipt, section: 'payments' },
  { key: 'leaves', label: 'Leaves', icon: Calendar, section: 'leaves' },
  { key: 'timeline', label: 'Timeline', icon: Clock, section: 'timeline' },
  { key: 'complaints', label: 'Support', icon: Headphones, section: 'complaints' },
  { key: 'settings', label: 'Settings', icon: Settings, section: 'settings' },
  { key: 'about', label: 'About Us', icon: Info, section: 'about' },
];

export const ProfileScreen: React.FC<{ isDark?: boolean; toggleTheme?: () => void }> = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { isDark, themeColors, animatedColors } = useTheme();

  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedSection, setSelectedSection] = useState<MenuHighlightKey>('profile');

  const fetchAccountSummary = useCallback(async () => {
    try {
      const response = await apiClient.get<StudentDashboardResponse>('/student-portal/dashboard');
      if (response.data?.success) {
        setDashboardData(response.data);
      }
    } catch (e) {
      console.warn('Failed to fetch account summary:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchAccountSummary();
    }, [fetchAccountSummary])
  );

  const onRefresh = () => {
    setRefreshing(true);
    void fetchAccountSummary();
  };

  const handleMenuItemPress = (item: AccountMenuItem) => {
    setSelectedSection(item.key);
    if (item.key === 'attendance') {
      navigation.navigate('MainTabs', { screen: 'Attendance' });
      return;
    }
    if (item.section) {
      navigation.navigate('AccountSection', {
        section: item.section,
        title: item.label,
      });
    }
  };

  const handleLogoutPress = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of your StudyNest account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  const studentProfile: any = dashboardData?.student || user;
  const activeSub = dashboardData?.activeSubscription || null;

  const statusMeta = useMemo(() => {
    if (!activeSub) {
      const raw = String(studentProfile?.status || '').toLowerCase();
      if (raw === 'active') {
        return {
          label: 'Active',
          dotColor: '#22C55E',
          textColor: isDark ? '#6EE7B7' : '#15803D',
          pillBg: isDark ? '#15342E' : '#EBF9F3',
        };
      }
      return {
        label: 'Inactive',
        dotColor: themeColors.danger,
        textColor: themeColors.danger,
        pillBg: themeColors.dangerBg,
      };
    }

    const endMs = new Date(activeSub.end_date).getTime();
    const daysLeft = Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));

    if (activeSub.status !== 'active' || daysLeft === 0) {
      return {
        label: 'Expired',
        dotColor: themeColors.danger,
        textColor: themeColors.danger,
        pillBg: themeColors.dangerBg,
      };
    }
    if (daysLeft <= 7) {
      return {
        label: `Expiring • ${daysLeft}d left`,
        dotColor: themeColors.warning,
        textColor: themeColors.warning,
        pillBg: themeColors.warningBg,
      };
    }
    return {
      label: 'Active',
      dotColor: '#22C55E',
      textColor: isDark ? '#6EE7B7' : '#15803D',
      pillBg: isDark ? '#15342E' : '#EBF9F3',
    };
  }, [activeSub, isDark, studentProfile?.status, themeColors]);

  const displayName = String(studentProfile?.name || 'Student').trim() || 'Student';
  const studentId =
    studentProfile?.student_id_card || studentProfile?.studentIdCard || 'Student ID N/A';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  if (loading && !dashboardData && !user) {
    return (
      <Animated.View style={[styles.center, { backgroundColor: animatedColors.background }]}>
        <ActivityIndicator size="large" color={themeColors.primary} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: isDark ? animatedColors.background : '#FAFDFC' },
      ]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(SPACING.xl, insets.bottom + SPACING.md) },
        ]}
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
        {/* Top Illustrated Mint Hero Banner with StudyNest Brand + Profile Identity */}
        <View style={styles.topBanner}>
          <AccountMenuBackdrop />

          <View style={styles.brandRow}>
            <StudyNestLogo size="sm" subtitle={null} />
          </View>

          <View style={styles.profileIdentityRow}>
            <View
              style={[
                styles.avatarOuterRing,
                {
                  borderColor: isDark ? 'rgba(83, 214, 208, 0.35)' : 'rgba(255, 255, 255, 0.85)',
                  backgroundColor: isDark ? '#1C4850' : '#BEE6DF',
                },
              ]}
            >
              <Text style={[styles.avatarLetter, { color: isDark ? '#EDF7F5' : '#123D43' }]}>
                {avatarInitial}
              </Text>
            </View>

            <View style={styles.profileTextCol}>
              <Animated.Text
                numberOfLines={1}
                style={[styles.profileName, { color: animatedColors.text }]}
              >
                {displayName}
              </Animated.Text>
              <Text style={[styles.profileIdText, { color: themeColors.textSecondary }]}>
                {studentId}
              </Text>
              <View style={[styles.statusBadgePill, { backgroundColor: statusMeta.pillBg }]}>
                <View style={[styles.statusDot, { backgroundColor: statusMeta.dotColor }]} />
                <Text style={[styles.statusBadgeText, { color: statusMeta.textColor }]}>
                  {statusMeta.label}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Pill-Styled Account Navigation List */}
        <View style={styles.menuListContainer}>
          {ACCOUNT_MENU_ITEMS.map((item) => {
            const IconComponent = item.icon;
            const isSelected = selectedSection === item.key;

            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => handleMenuItemPress(item)}
                activeOpacity={0.78}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={[
                  styles.menuPillRow,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? '#1B3D44'
                        : '#E2F3EF'
                      : isDark
                      ? '#152A30'
                      : '#FFFFFF',
                  },
                ]}
              >
                <View style={styles.menuIconBox}>
                  <IconComponent
                    size={19}
                    color={isSelected ? themeColors.tabActiveTint : themeColors.primary}
                  />
                </View>

                <Text
                  style={[
                    styles.menuItemLabel,
                    {
                      color: themeColors.text,
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                >
                  {item.label}
                </Text>

                <ChevronRight
                  size={17}
                  color={isSelected ? themeColors.tabActiveTint : themeColors.textSecondary}
                />
              </TouchableOpacity>
            );
          })}

          {/* Soft Blush Pill Logout Button */}
          <TouchableOpacity
            onPress={handleLogoutPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Logout"
            style={[
              styles.logoutPillRow,
              {
                backgroundColor: isDark ? '#3A1F23' : '#FDF0F0',
              },
            ]}
          >
            <View
              style={[
                styles.logoutIconBadge,
                {
                  backgroundColor: isDark ? 'rgba(240, 128, 128, 0.16)' : '#FADADA',
                },
              ]}
            >
              <LogOut size={16} color={themeColors.danger} />
            </View>
            <Text style={[styles.logoutLabel, { color: themeColors.danger }]}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Library Branch Footer */}
        <View
          style={[
            styles.bottomBranchFooter,
            {
              backgroundColor: isDark ? '#142B31' : '#EAF6F3',
              borderTopColor: themeColors.borderSubtle,
            },
          ]}
        >
          <View style={[styles.footerAccentCorner, { backgroundColor: isDark ? '#1D434C' : '#D2ECE6' }]} />
          <View style={[styles.footerIconCircle, { backgroundColor: isDark ? '#1E464F' : '#D5EEE8' }]}>
            <Landmark size={22} color={themeColors.primary} />
          </View>
          <View style={styles.footerTextCol}>
            <Text numberOfLines={1} style={[styles.footerBranchName, { color: themeColors.text }]}>
              {studentProfile?.branch_name || 'StudyNest Library'}
            </Text>
            <Text style={[styles.footerMotto, { color: themeColors.textSecondary }]}>
              Learn • Read • Grow
            </Text>
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topBanner: {
    position: 'relative',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
    overflow: 'hidden',
    minHeight: 174,
    justifyContent: 'space-between',
  },
  brandRow: {
    zIndex: 2,
    marginBottom: SPACING.md,
  },
  profileIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    zIndex: 2,
    maxWidth: '72%',
  },
  avatarOuterRing: {
    width: moderateScale(70),
    height: moderateScale(70),
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: fontScale(28),
    fontWeight: '800',
  },
  profileTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    alignItems: 'flex-start',
  },
  profileName: {
    fontSize: fontScale(20),
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  profileIdText: {
    fontSize: fontScale(12),
    fontWeight: '600',
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.round,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  menuListContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    gap: 6,
  },
  menuPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: moderateScale(48),
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.round,
    gap: SPACING.md,
  },
  menuIconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemLabel: {
    flex: 1,
    fontSize: fontScale(14),
  },
  logoutPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: moderateScale(50),
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.round,
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  logoutIconBadge: {
    width: 28,
    height: 28,
    borderRadius: BORDER_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutLabel: {
    fontSize: fontScale(14),
    fontWeight: '700',
  },
  bottomBranchFooter: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    borderTopWidth: 1,
    gap: SPACING.md,
    overflow: 'hidden',
    marginTop: 'auto',
  },
  footerAccentCorner: {
    position: 'absolute',
    right: -24,
    bottom: -36,
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  footerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerTextCol: {
    gap: 1,
    zIndex: 1,
  },
  footerBranchName: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  footerMotto: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
});

export default ProfileScreen;
