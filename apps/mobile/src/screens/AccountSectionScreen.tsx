import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import {
  Armchair,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  MessageSquare,
  Moon,
  Phone,
  Sun,
  User,
  X,
} from 'lucide-react-native';
import { apiClient } from '../api/client';
import { AccountMenuBackdrop } from '../components/DashboardHeroScene';
import { StudyNestLogo } from '../components/StudyNestLogo';
import { BORDER_RADIUS, BRAND, COLORS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AccountSectionKey, AppStackParamList } from '../navigation/types';
import { fontScale, moderateScale } from '../utils/layout';

interface Plan {
  id: string;
  name: string;
  duration_months: number;
  price: string | number;
  description?: string;
}

interface ReceiptItem {
  id: string;
  receipt_number?: string;
  amount: string | number;
  payment_mode?: string;
  payment_date: string;
  payment_status: string;
  transaction_id?: string;
  plan_name: string;
  branch_name?: string;
}

interface Complaint {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed' | 'offline_queued';
  remarks?: string | null;
  created_at: string;
}

interface LeaveRequest {
  id: string;
  reason: string;
  start_date: string;
  end_date: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface ActivityItem {
  title: string;
  description: string;
  category: string;
  timestamp: string;
}

interface NotificationSettings {
  complaints: boolean;
  seat_requests: boolean;
  attendance: boolean;
  payments: boolean;
  announcements: boolean;
  system_updates: boolean;
}

export const AccountSectionScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AppStackParamList, 'AccountSection'>>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { isDark, themeColors, animatedColors, toggleTheme } = useTheme();

  const section: AccountSectionKey = route.params?.section || 'profile';

  const [studentProfile, setStudentProfile] = useState<any>(null);
  const [activeSubscription, setActiveSubscription] = useState<any>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Submission guard shared with complaint/leave modals
  const [submitting, setSubmitting] = useState(false);

  // Complaint modals
  const [complaintModalVisible, setComplaintModalVisible] = useState(false);
  const [complaintTitle, setComplaintTitle] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintError, setComplaintError] = useState('');
  const [complaintSuccessVisible, setComplaintSuccessVisible] = useState(false);

  // Leaves modals
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveError, setLeaveError] = useState('');
  const [leaveSuccessVisible, setLeaveSuccessVisible] = useState(false);

  // Notification preferences
  const [prefSettings, setPrefSettings] = useState<NotificationSettings>({
    complaints: true,
    seat_requests: true,
    attendance: true,
    payments: true,
    announcements: true,
    system_updates: true,
  });

  const loadSectionData = useCallback(async () => {
    try {
      if (section === 'profile' || section === 'about') {
        const res = await apiClient.get('/student-portal/dashboard');
        if (res.data?.success) {
          setStudentProfile(res.data.student || null);
          setActiveSubscription(res.data.activeSubscription || null);
        }
      } else if (section === 'catalog') {
        const res = await apiClient.get('/admin/plans');
        if (res.data?.success) {
          setPlans(res.data.plans || []);
        }
      } else if (section === 'payments') {
        try {
          const receiptsRes = await apiClient.get('/student-portal/receipts');
          if (receiptsRes.data?.success) {
            setReceipts(receiptsRes.data.receipts || []);
            return;
          }
        } catch {
          // Fall back to dashboard payments if receipts endpoint is unavailable
        }
        const dashRes = await apiClient.get('/student-portal/dashboard');
        if (dashRes.data?.success) {
          setReceipts(dashRes.data.payments || []);
        }
      } else if (section === 'complaints') {
        const res = await apiClient.get('/complaints');
        if (res.data?.success) {
          setComplaints(res.data.complaints || []);
        }
      } else if (section === 'leaves') {
        const res = await apiClient.get('/student-portal/leaves');
        if (res.data?.success) {
          setLeaves(res.data.leaves || []);
        }
      } else if (section === 'timeline') {
        const res = await apiClient.get('/student-portal/activity');
        if (res.data?.success) {
          setActivities(res.data.activities || []);
        }
      } else if (section === 'settings') {
        const res = await apiClient.get('/student-portal/notifications/settings');
        if (res.data?.success && res.data.settings) {
          const data = res.data.settings;
          setPrefSettings({
            complaints: data.complaints ?? true,
            seat_requests: data.seat_requests ?? true,
            attendance: data.attendance ?? true,
            payments: data.payments ?? true,
            announcements: data.announcements ?? true,
            system_updates: data.system_updates ?? true,
          });
        }
      }
    } catch (e) {
      console.warn(`Failed to load account section "${section}":`, e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [section]);

  useFocusEffect(
    useCallback(() => {
      void loadSectionData();
    }, [loadSectionData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadSectionData();
  };

  const handleUpdatePreference = async (key: keyof NotificationSettings, val: boolean) => {
    setPrefSettings((prev) => ({ ...prev, [key]: val }));
    try {
      await apiClient.put('/student-portal/notifications/settings', { [key]: val });
    } catch (e) {
      console.warn('Failed to save notification settings preference:', e);
      void loadSectionData();
    }
  };

  const handleOpenRenew = (plan: Plan) => {
    navigation.navigate('RenewMembership', { initialPlanId: plan.id });
  };

  const handleOpenComplaint = () => {
    setComplaintTitle('');
    setComplaintDesc('');
    setComplaintError('');
    setComplaintModalVisible(true);
  };

  const handleComplaintSubmit = async () => {
    setComplaintError('');
    if (!complaintTitle.trim()) {
      setComplaintError('Subject title is required.');
      return;
    }
    if (!complaintDesc.trim()) {
      setComplaintError('Description details are required.');
      return;
    }
    try {
      setSubmitting(true);
      const response = await apiClient.post('/complaints', {
        title: complaintTitle.trim(),
        description: complaintDesc.trim(),
      });
      if (response.data?.success) {
        setComplaintModalVisible(false);
        setComplaintSuccessVisible(true);
        void loadSectionData();
      } else {
        setComplaintError(response.data?.message || 'Failed to submit complaint ticket.');
      }
    } catch (e: any) {
      setComplaintError(e.response?.data?.message || 'Failed to file support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenLeave = () => {
    setLeaveReason('');
    setLeaveStart('');
    setLeaveEnd('');
    setLeaveError('');
    setLeaveModalVisible(true);
  };

  const handleLeaveSubmit = async () => {
    setLeaveError('');
    if (!leaveReason.trim()) {
      setLeaveError('Reason for leave is required.');
      return;
    }
    if (!leaveStart.trim() || !leaveEnd.trim()) {
      setLeaveError('Start and End dates are required.');
      return;
    }
    try {
      setSubmitting(true);
      const response = await apiClient.post('/student-portal/leaves', {
        reason: leaveReason.trim(),
        startDate: leaveStart.trim(),
        endDate: leaveEnd.trim(),
      });
      if (response.data?.success) {
        setLeaveModalVisible(false);
        setLeaveSuccessVisible(true);
        void loadSectionData();
      } else {
        setLeaveError(response.data?.message || 'Failed to submit leave request.');
      }
    } catch (e: any) {
      setLeaveError(e.response?.data?.message || 'Failed to submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const profileData = studentProfile || user;
  const studentIdText =
    profileData?.student_id_card || profileData?.studentIdCard || 'N/A';

  const membershipMeta = useMemo(() => {
    if (!activeSubscription) {
      const raw = String(profileData?.status || '').toLowerCase();
      if (raw === 'active') {
        return {
          label: 'ACTIVE',
          shortLabel: 'Active',
          bg: themeColors.successBg,
          text: themeColors.success,
        };
      }
      return {
        label: 'INACTIVE',
        shortLabel: 'Inactive',
        bg: themeColors.dangerBg,
        text: themeColors.danger,
      };
    }

    const endMs = new Date(activeSubscription.end_date).getTime();
    const daysLeft = Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));

    if (activeSubscription.status !== 'active' || daysLeft === 0) {
      return {
        label: 'EXPIRED',
        shortLabel: 'Expired',
        bg: themeColors.dangerBg,
        text: themeColors.danger,
      };
    }
    if (daysLeft <= 7) {
      return {
        label: `EXPIRING (${daysLeft}D)`,
        shortLabel: `Expiring (${daysLeft}d)`,
        bg: themeColors.warningBg,
        text: themeColors.warning,
      };
    }
    return {
      label: activeSubscription.plan_name
        ? `ACTIVE • ${String(activeSubscription.plan_name).toUpperCase()}`
        : 'ACTIVE',
      shortLabel: activeSubscription.plan_name
        ? `Active • ${activeSubscription.plan_name}`
        : 'Active',
      bg: themeColors.successBg,
      text: themeColors.success,
    };
  }, [activeSubscription, profileData?.status, themeColors]);

  const joinDateText = useMemo(() => {
    const rawDate = activeSubscription?.start_date || profileData?.admission_date;
    if (!rawDate) return 'Not available';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return 'Not available';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }, [activeSubscription?.start_date, profileData?.admission_date]);

  const seatAndShiftText = useMemo(() => {
    const parts = [
      profileData?.seat_number ? `Seat ${profileData.seat_number}` : null,
      profileData?.shift_name || null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' • ') : 'No seat assigned';
  }, [profileData?.seat_number, profileData?.shift_name]);

  return (
    <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
      <AccountMenuBackdrop />

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={themeColors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(SPACING.xxxl, insets.bottom + SPACING.xl) },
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
          {/* 1. COMBINED MY PROFILE & STUDYNEST MEMBER PASS */}
          {section === 'profile' ? (
            <View style={styles.sectionStack}>
              {/* Card 1: Profile Information Card */}
              <Animated.View
                style={[
                  styles.card,
                  { backgroundColor: animatedColors.surface, borderColor: animatedColors.border },
                ]}
              >
                <View style={styles.profileHeader}>
                  <View
                    style={[
                      styles.profileAvatar,
                      {
                        backgroundColor: themeColors.accentSoft,
                        borderColor: themeColors.borderActive,
                      },
                    ]}
                  >
                    <Text style={[styles.avatarText, { color: themeColors.tabActiveTint }]}>
                      {String(profileData?.name || 'S').charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.profileHeadTextCol}>
                    <Animated.Text
                      numberOfLines={1}
                      style={[styles.profileName, { color: animatedColors.text }]}
                    >
                      {profileData?.name || 'Student'}
                    </Animated.Text>
                    <Text style={[styles.profileRole, { color: themeColors.primary }]}>
                      {studentIdText}
                    </Text>
                  </View>

                  <View style={[styles.statusBadge, { backgroundColor: membershipMeta.bg }]}>
                    <Text
                      numberOfLines={1}
                      style={[styles.statusBadgeText, { color: membershipMeta.text }]}
                    >
                      {membershipMeta.label}
                    </Text>
                  </View>
                </View>

                <View style={[styles.divider, { backgroundColor: themeColors.borderSubtle }]} />

                <View style={styles.profileMetaList}>
                  <View style={styles.profileInfoRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.secondaryBg }]}
                    >
                      <Mail size={14} color={themeColors.primary} />
                    </View>
                    <View style={styles.profileInfoTextCol}>
                      <Text style={[styles.profileInfoLabel, { color: themeColors.textMuted }]}>
                        EMAIL ADDRESS
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.profileInfoValue, { color: themeColors.text }]}
                      >
                        {profileData?.email || 'Not provided'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.profileInfoRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.secondaryBg }]}
                    >
                      <Phone size={14} color={themeColors.primary} />
                    </View>
                    <View style={styles.profileInfoTextCol}>
                      <Text style={[styles.profileInfoLabel, { color: themeColors.textMuted }]}>
                        PHONE NUMBER
                      </Text>
                      <Text style={[styles.profileInfoValue, { color: themeColors.text }]}>
                        {profileData?.mobile || 'Not provided'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.profileInfoRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.secondaryBg }]}
                    >
                      <Building2 size={14} color={themeColors.primary} />
                    </View>
                    <View style={styles.profileInfoTextCol}>
                      <Text style={[styles.profileInfoLabel, { color: themeColors.textMuted }]}>
                        LIBRARY BRANCH
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.profileInfoValue, { color: themeColors.text }]}
                      >
                        {profileData?.branch_name || 'Assigned Branch'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.profileInfoRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.secondaryBg }]}
                    >
                      <Armchair size={14} color={themeColors.primary} />
                    </View>
                    <View style={styles.profileInfoTextCol}>
                      <Text style={[styles.profileInfoLabel, { color: themeColors.textMuted }]}>
                        ASSIGNED SEAT &amp; SHIFT
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.profileInfoValue, { color: themeColors.text }]}
                      >
                        {seatAndShiftText}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.profileInfoRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.secondaryBg }]}
                    >
                      <Calendar size={14} color={themeColors.primary} />
                    </View>
                    <View style={styles.profileInfoTextCol}>
                      <Text style={[styles.profileInfoLabel, { color: themeColors.textMuted }]}>
                        MEMBERSHIP JOIN DATE
                      </Text>
                      <Text style={[styles.profileInfoValue, { color: themeColors.text }]}>
                        {joinDateText}
                      </Text>
                    </View>
                  </View>
                </View>
              </Animated.View>

              {/* Card 2: Library Card Section (StudyNest Member Pass) */}
              <Animated.View
                style={[
                  styles.passCard,
                  { backgroundColor: animatedColors.surface, borderColor: animatedColors.border },
                ]}
              >
                <View style={styles.passCardHeader}>
                  <View style={styles.passTitleRow}>
                    <View
                      style={[styles.profileInfoIcon, { backgroundColor: themeColors.accentSoft }]}
                    >
                      <Award size={16} color={themeColors.primary} />
                    </View>
                    <View>
                      <Text style={[styles.passCardTitleText, { color: themeColors.text }]}>
                        StudyNest Member Pass
                      </Text>
                      <Text style={[styles.passSubtitleText, { color: themeColors.textMuted }]}>
                        Scan at library gate &amp; reading desk
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.statusBadge, { backgroundColor: membershipMeta.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: membershipMeta.text }]}>
                      {membershipMeta.shortLabel.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.passQrStage,
                    {
                      backgroundColor: themeColors.secondaryBg,
                      borderColor: themeColors.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.passQrWrapper}>
                    {studentIdText !== 'N/A' ? (
                      <QRCode
                        value={studentIdText}
                        size={moderateScale(168)}
                        quietZone={6}
                        backgroundColor="#FFFFFF"
                        color="#124F52"
                      />
                    ) : (
                      <View style={styles.passQrPlaceholder}>
                        <User size={28} color="#718589" />
                        <Text style={styles.passQrUnavailableText}>Member ID unavailable</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.passMetaGrid}>
                  <View
                    style={[
                      styles.passMetaCell,
                      {
                        backgroundColor: themeColors.secondaryBg,
                        borderColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.passLabelText, { color: themeColors.textMuted }]}>
                      STUDENT ID
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.passValueText, { color: themeColors.text }]}
                    >
                      {studentIdText}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.passMetaCell,
                      {
                        backgroundColor: themeColors.secondaryBg,
                        borderColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.passLabelText, { color: themeColors.textMuted }]}>
                      ASSIGNED SEAT
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.passValueText, { color: themeColors.text }]}
                    >
                      {profileData?.seat_number ? `Seat ${profileData.seat_number}` : 'Unassigned'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.passMetaCell,
                      {
                        backgroundColor: themeColors.secondaryBg,
                        borderColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.passLabelText, { color: themeColors.textMuted }]}>
                      LIBRARY BRANCH
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.passValueText, { color: themeColors.text }]}
                    >
                      {profileData?.branch_name || 'Assigned Branch'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.passMetaCell,
                      {
                        backgroundColor: themeColors.secondaryBg,
                        borderColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.passLabelText, { color: themeColors.textMuted }]}>
                      MEMBERSHIP
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.passValueText, { color: membershipMeta.text }]}
                    >
                      {membershipMeta.shortLabel}
                    </Text>
                  </View>
                </View>
              </Animated.View>
            </View>
          ) : null}

          {/* 3. MY PLANS */}
          {section === 'catalog' ? (
            <View style={styles.sectionStack}>
              {plans.length > 0 ? (
                plans.map((plan) => (
                  <Animated.View
                    key={plan.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: animatedColors.surface,
                        borderColor: animatedColors.border,
                      },
                    ]}
                  >
                    <View style={styles.planHeader}>
                      <Animated.Text style={[styles.planName, { color: animatedColors.text }]}>
                        {plan.name}
                      </Animated.Text>
                      <Text style={[styles.planPrice, { color: themeColors.primary }]}>
                        ₹{plan.price}
                      </Text>
                    </View>
                    <Text style={[styles.planDuration, { color: themeColors.textSecondary }]}>
                      Duration: {plan.duration_months} Month{plan.duration_months > 1 ? 's' : ''}
                    </Text>
                    {plan.description ? (
                      <Text style={[styles.planDesc, { color: themeColors.textMuted }]}>
                        {plan.description}
                      </Text>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => handleOpenRenew(plan)}
                      style={[styles.primaryBtn, { backgroundColor: themeColors.buttonBg }]}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.primaryBtnText}>Renew Plan</Text>
                    </TouchableOpacity>
                  </Animated.View>
                ))
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>
                    No subscription plans available.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* 4. RECEIPTS */}
          {section === 'payments' ? (
            <View style={styles.sectionStack}>
              {receipts.length > 0 ? (
                receipts.map((item) => {
                  const isPaid =
                    item.payment_status === 'paid' || item.payment_status === 'completed';
                  return (
                    <Animated.View
                      key={item.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: animatedColors.surface,
                          borderColor: animatedColors.border,
                        },
                      ]}
                    >
                      <View style={styles.planHeader}>
                        <Animated.Text style={[styles.paymentPlan, { color: animatedColors.text }]}>
                          {item.plan_name}
                        </Animated.Text>
                        <Animated.Text
                          style={[styles.paymentAmount, { color: animatedColors.text }]}
                        >
                          ₹{item.amount}
                        </Animated.Text>
                      </View>
                      <View style={styles.paymentDetailsRow}>
                        <Text style={[styles.paymentDate, { color: themeColors.textSecondary }]}>
                          {new Date(item.payment_date).toLocaleDateString()}
                          {item.payment_mode
                            ? ` • ${String(item.payment_mode).toUpperCase()}`
                            : ''}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: isPaid
                                ? themeColors.successBg
                                : themeColors.warningBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: isPaid ? themeColors.success : themeColors.warning },
                            ]}
                          >
                            {item.payment_status?.toUpperCase() || 'PENDING'}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[styles.paymentTxn, { color: themeColors.textMuted }]}
                        numberOfLines={1}
                      >
                        Receipt: {item.receipt_number || item.transaction_id || 'Recorded'}
                      </Text>
                    </Animated.View>
                  );
                })
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>
                    No receipts or payment history found.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* 5. LEAVES */}
          {section === 'leaves' ? (
            <View style={styles.sectionStack}>
              <TouchableOpacity
                onPress={handleOpenLeave}
                style={[styles.actionBannerBtn, { backgroundColor: themeColors.buttonBg }]}
                activeOpacity={0.85}
              >
                <Calendar size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>Request Leave / Holiday</Text>
              </TouchableOpacity>

              {leaves.length > 0 ? (
                leaves.map((req) => {
                  let statusColor = themeColors.warning;
                  if (req.status === 'approved') statusColor = themeColors.success;
                  else if (req.status === 'rejected') statusColor = themeColors.danger;

                  return (
                    <Animated.View
                      key={req.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: animatedColors.surface,
                          borderColor: animatedColors.border,
                        },
                      ]}
                    >
                      <View style={styles.ticketHeader}>
                        <Animated.Text
                          style={[styles.ticketTitleText, { color: animatedColors.text }]}
                          numberOfLines={1}
                        >
                          {req.reason}
                        </Animated.Text>
                        <View
                          style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}
                        >
                          <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                            {req.status?.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.ticketDescText, { color: themeColors.textSecondary }]}>
                        Duration: {new Date(req.start_date).toLocaleDateString()} to{' '}
                        {new Date(req.end_date).toLocaleDateString()}
                      </Text>
                      <Text style={[styles.ticketTimeText, { color: themeColors.textMuted }]}>
                        Submitted: {new Date(req.created_at).toLocaleDateString()}
                      </Text>
                    </Animated.View>
                  );
                })
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>
                    No leave requests registered.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* 6. TIMELINE */}
          {section === 'timeline' ? (
            <View style={styles.sectionStack}>
              {activities.length > 0 ? (
                <Animated.View
                  style={[
                    styles.card,
                    {
                      backgroundColor: animatedColors.surface,
                      borderColor: animatedColors.border,
                    },
                  ]}
                >
                  <View style={styles.timelineWrapper}>
                    <View
                      style={[styles.timelineLine, { backgroundColor: themeColors.border }]}
                    />
                    {activities.map((act, idx) => (
                      <View key={`${act.timestamp}-${idx}`} style={styles.timelineNode}>
                        <View
                          style={[
                            styles.timelineBullet,
                            { backgroundColor: themeColors.primary },
                          ]}
                        />
                        <View style={styles.timelineContent}>
                          <View style={styles.timelineNodeHeader}>
                            <Animated.Text
                              style={[styles.timelineNodeTitle, { color: animatedColors.text }]}
                            >
                              {act.title}
                            </Animated.Text>
                            <View
                              style={[
                                styles.categoryBadge,
                                { backgroundColor: themeColors.accentSoft },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.categoryBadgeText,
                                  { color: themeColors.tabActiveTint },
                                ]}
                              >
                                {act.category?.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                          <Text
                            style={[styles.timelineNodeDesc, { color: themeColors.textSecondary }]}
                          >
                            {act.description}
                          </Text>
                          <Text
                            style={[styles.timelineNodeTime, { color: themeColors.textMuted }]}
                          >
                            {new Date(act.timestamp).toLocaleString()}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </Animated.View>
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>
                    No activity history logged yet.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* 7. SUPPORT */}
          {section === 'complaints' ? (
            <View style={styles.sectionStack}>
              <TouchableOpacity
                onPress={handleOpenComplaint}
                style={[styles.actionBannerBtn, { backgroundColor: themeColors.buttonBg }]}
                activeOpacity={0.85}
              >
                <MessageSquare size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>Raise Support Ticket</Text>
              </TouchableOpacity>

              {complaints.length > 0 ? (
                complaints.map((ticket) => {
                  let statusColor = themeColors.warning;
                  if (ticket.status === 'open') statusColor = themeColors.danger;
                  else if (ticket.status === 'resolved') statusColor = themeColors.success;
                  else if (ticket.status === 'closed') statusColor = themeColors.textMuted;
                  else if (ticket.status === 'offline_queued') statusColor = themeColors.primary;

                  return (
                    <Animated.View
                      key={ticket.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: animatedColors.surface,
                          borderColor: animatedColors.border,
                        },
                      ]}
                    >
                      <View style={styles.ticketHeader}>
                        <Animated.Text
                          style={[styles.ticketTitleText, { color: animatedColors.text }]}
                          numberOfLines={1}
                        >
                          {ticket.title}
                        </Animated.Text>
                        <View
                          style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}
                        >
                          <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                            {ticket.status === 'offline_queued'
                              ? 'QUEUED'
                              : ticket.status?.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.ticketDescText, { color: themeColors.textSecondary }]}>
                        {ticket.description}
                      </Text>
                      {ticket.remarks ? (
                        <View
                          style={[
                            styles.remarksBox,
                            {
                              backgroundColor: themeColors.surfaceLight,
                              borderColor: themeColors.border,
                            },
                          ]}
                        >
                          <View style={styles.remarksRow}>
                            <Info size={12} color={themeColors.primary} />
                            <Text style={[styles.remarksLabel, { color: themeColors.text }]}>
                              Admin Remarks:
                            </Text>
                          </View>
                          <Text style={[styles.remarksText, { color: themeColors.textSecondary }]}>
                            {ticket.remarks}
                          </Text>
                        </View>
                      ) : null}
                      <Text style={[styles.ticketTimeText, { color: themeColors.textMuted }]}>
                        Opened: {new Date(ticket.created_at).toLocaleDateString()}
                      </Text>
                    </Animated.View>
                  );
                })
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>
                    No support tickets registered.
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* 8. SETTINGS */}
          {section === 'settings' ? (
            <View style={styles.sectionStack}>
              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: animatedColors.surface,
                    borderColor: animatedColors.border,
                  },
                ]}
              >
                <Text style={[styles.groupTitle, { color: themeColors.textMuted }]}>
                  APPEARANCE
                </Text>
                <View
                  style={[
                    styles.themeSettingRow,
                    {
                      backgroundColor: themeColors.surfaceLight,
                      borderColor: themeColors.border,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
                    {isDark ? (
                      <Moon size={18} color={themeColors.primary} />
                    ) : (
                      <Sun size={18} color={themeColors.warning} />
                    )}
                    <View>
                      <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>
                        Dark Mode
                      </Text>
                      <Text style={{ fontSize: fontScale(10), color: themeColors.textMuted }}>
                        {isDark ? 'Deep Ocean Charcoal active' : 'Porcelain Mint-White active'}
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={isDark}
                    onValueChange={toggleTheme}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={isDark ? COLORS.primary : '#ffffff'}
                  />
                </View>
              </Animated.View>

              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: animatedColors.surface,
                    borderColor: animatedColors.border,
                  },
                ]}
              >
                <Text style={[styles.groupTitle, { color: themeColors.textMuted }]}>
                  NOTIFICATION PREFERENCES
                </Text>
                {(
                  [
                    { key: 'announcements', label: 'Library Announcements' },
                    { key: 'attendance', label: 'Attendance Alerts' },
                    { key: 'complaints', label: 'Support Ticket Alerts' },
                    { key: 'payments', label: 'Payments & Invoices' },
                    { key: 'seat_requests', label: 'Seat Allocation Alerts' },
                    { key: 'system_updates', label: 'System Notifications' },
                  ] as const
                ).map((item, idx) => (
                  <View
                    key={item.key}
                    style={[
                      styles.settingsItem,
                      idx > 0 && {
                        borderTopWidth: 1,
                        borderTopColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>
                      {item.label}
                    </Text>
                    <Switch
                      value={prefSettings[item.key]}
                      onValueChange={(val) => void handleUpdatePreference(item.key, val)}
                      trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                      thumbColor={prefSettings[item.key] ? themeColors.primary : '#f4f3f4'}
                    />
                  </View>
                ))}
              </Animated.View>
            </View>
          ) : null}

          {/* 9. ABOUT US */}
          {section === 'about' ? (
            <View style={styles.sectionStack}>
              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: animatedColors.surface,
                    borderColor: animatedColors.border,
                  },
                ]}
              >
                <StudyNestLogo size="lg" subtitle={BRAND.tagline} />
                <View style={[styles.divider, { backgroundColor: themeColors.borderSubtle }]} />
                <Text style={[styles.aboutBody, { color: themeColors.textSecondary }]}>
                  {BRAND.subtitle}. Built to help students stay focused with real-time study tracking,
                  seamless QR gate check-ins, and effortless membership management.
                </Text>

                {profileData?.branch_name ? (
                  <View
                    style={[
                      styles.branchInfoBox,
                      {
                        backgroundColor: themeColors.secondaryBg,
                        borderColor: themeColors.borderSubtle,
                      },
                    ]}
                  >
                    <View style={styles.metaRow}>
                      <Building2 size={14} color={themeColors.primary} />
                      <Text style={[styles.branchInfoTitle, { color: themeColors.text }]}>
                        {profileData.branch_name}
                      </Text>
                    </View>
                    {profileData?.branch_address ? (
                      <Text style={[styles.branchInfoSub, { color: themeColors.textSecondary }]}>
                        {profileData.branch_address}
                      </Text>
                    ) : null}
                    {profileData?.branch_contact ? (
                      <Text style={[styles.branchInfoSub, { color: themeColors.textSecondary }]}>
                        Contact: {profileData.branch_contact}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.versionRow}>
                  <Clock size={13} color={themeColors.textMuted} />
                  <Text style={[styles.versionText, { color: themeColors.textMuted }]}>
                    StudyNest Mobile • Version 1.0.0
                  </Text>
                </View>
              </Animated.View>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Support Complaint Modal */}
      <Modal
        visible={complaintModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setComplaintModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>
                Raise Support Ticket
              </Text>
              <TouchableOpacity onPress={() => setComplaintModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                Ticket Subject
              </Text>
              <TextInput
                value={complaintTitle}
                onChangeText={setComplaintTitle}
                placeholder="e.g. WiFi issue, Seat cleaning"
                placeholderTextColor={themeColors.textMuted}
                style={[
                  styles.textInput,
                  {
                    color: themeColors.text,
                    borderColor: themeColors.border,
                    backgroundColor: themeColors.surfaceLight,
                  },
                ]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                Description Details
              </Text>
              <TextInput
                value={complaintDesc}
                onChangeText={setComplaintDesc}
                placeholder="Provide detailed information regarding the problem..."
                placeholderTextColor={themeColors.textMuted}
                multiline
                numberOfLines={4}
                style={[
                  styles.textArea,
                  {
                    color: themeColors.text,
                    borderColor: themeColors.border,
                    backgroundColor: themeColors.surfaceLight,
                  },
                ]}
              />
              {complaintError ? (
                <Text style={[styles.errorText, { color: themeColors.danger }]}>
                  {complaintError}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={handleComplaintSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: themeColors.buttonBg }]}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Support Ticket</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Support Success Modal */}
      <Modal
        visible={complaintSuccessVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setComplaintSuccessVisible(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View
            style={[
              styles.successModalCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <CheckCircle2 size={moderateScale(42)} color={themeColors.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>
              Support Ticket Filed
            </Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your support ticket has been registered. The library team will review it shortly.
            </Text>
            <TouchableOpacity
              onPress={() => setComplaintSuccessVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: themeColors.success }]}
            >
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Request Leave Modal */}
      <Modal
        visible={leaveModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeaveModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Request Leave</Text>
              <TouchableOpacity onPress={() => setLeaveModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                Start Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={leaveStart}
                onChangeText={setLeaveStart}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={themeColors.textMuted}
                style={[
                  styles.textInput,
                  {
                    color: themeColors.text,
                    borderColor: themeColors.border,
                    backgroundColor: themeColors.surfaceLight,
                  },
                ]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                End Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={leaveEnd}
                onChangeText={setLeaveEnd}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={themeColors.textMuted}
                style={[
                  styles.textInput,
                  {
                    color: themeColors.text,
                    borderColor: themeColors.border,
                    backgroundColor: themeColors.surfaceLight,
                  },
                ]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                Reason Details
              </Text>
              <TextInput
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Sick, vacation, exams, etc..."
                placeholderTextColor={themeColors.textMuted}
                style={[
                  styles.textInput,
                  {
                    color: themeColors.text,
                    borderColor: themeColors.border,
                    backgroundColor: themeColors.surfaceLight,
                  },
                ]}
              />
              {leaveError ? (
                <Text style={[styles.errorText, { color: themeColors.danger }]}>
                  {leaveError}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={handleLeaveSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: themeColors.buttonBg }]}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Leave Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Leave Success Modal */}
      <Modal
        visible={leaveSuccessVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLeaveSuccessVisible(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View
            style={[
              styles.successModalCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <CheckCircle2 size={moderateScale(42)} color={themeColors.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>Leave Filed</Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your leave request has been submitted. The library team will review and update its
              status.
            </Text>
            <TouchableOpacity
              onPress={() => setLeaveSuccessVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: themeColors.success }]}
            >
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    padding: SPACING.lg,
  },
  sectionStack: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: SPACING.md,
  },
  card: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  profileAvatar: {
    width: moderateScale(52),
    height: moderateScale(52),
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarText: {
    fontWeight: '900',
    fontSize: fontScale(20),
  },
  profileHeadTextCol: {
    flex: 1,
    minWidth: 0,
  },
  profileName: {
    fontSize: fontScale(16),
    fontWeight: '800',
  },
  profileRole: {
    fontSize: fontScale(11),
    fontWeight: '700',
    marginTop: 1,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.xs,
  },
  profileMetaList: {
    gap: SPACING.sm,
  },
  profileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  profileInfoIcon: {
    width: 30,
    height: 30,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfoTextCol: {
    flex: 1,
    minWidth: 0,
  },
  profileInfoLabel: {
    fontSize: fontScale(8),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  profileInfoValue: {
    fontSize: fontScale(12),
    fontWeight: '600',
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  metaText: {
    fontSize: fontScale(12),
    fontWeight: '500',
    flex: 1,
  },
  passCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  passCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  passTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  passCardTitleText: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  passSubtitleText: {
    fontSize: fontScale(10),
    fontWeight: '500',
    marginTop: 1,
  },
  passQrStage: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passQrWrapper: {
    backgroundColor: '#ffffff',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  passQrPlaceholder: {
    width: moderateScale(168),
    height: moderateScale(168),
    backgroundColor: '#F4F8F5',
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  passQrUnavailableText: {
    fontSize: fontScale(11),
    fontWeight: '600',
    color: '#718589',
  },
  passMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  passMetaCell: {
    width: '48%',
    flexGrow: 1,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  passLabelText: {
    fontSize: fontScale(8),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  passValueText: {
    fontSize: fontScale(12),
    fontWeight: '800',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planName: {
    fontSize: fontScale(15),
    fontWeight: '800',
  },
  planPrice: {
    fontSize: fontScale(18),
    fontWeight: '800',
  },
  planDuration: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  planDesc: {
    fontSize: fontScale(11),
    lineHeight: fontScale(16),
  },
  primaryBtn: {
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '800',
  },
  actionBannerBtn: {
    height: moderateScale(44),
    borderRadius: BORDER_RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  paymentPlan: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  paymentAmount: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  paymentDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentDate: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  paymentTxn: {
    fontSize: fontScale(10),
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.round,
  },
  statusBadgeText: {
    fontSize: fontScale(9),
    fontWeight: '800',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.md,
  },
  ticketTitleText: {
    fontSize: fontScale(13),
    fontWeight: '800',
    flex: 1,
  },
  ticketDescText: {
    fontSize: fontScale(11),
    lineHeight: fontScale(15),
  },
  ticketTimeText: {
    fontSize: fontScale(9),
    fontWeight: '500',
  },
  remarksBox: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    gap: 2,
  },
  remarksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  remarksLabel: {
    fontSize: fontScale(10),
    fontWeight: '700',
  },
  remarksText: {
    fontSize: fontScale(10),
    lineHeight: fontScale(14),
    marginLeft: 16,
  },
  timelineWrapper: {
    paddingLeft: SPACING.xl,
    position: 'relative',
    gap: SPACING.xl,
  },
  timelineLine: {
    position: 'absolute',
    left: 4,
    top: 6,
    bottom: 6,
    width: 2,
  },
  timelineNode: {
    position: 'relative',
  },
  timelineBullet: {
    position: 'absolute',
    left: -21,
    top: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  timelineContent: {
    gap: 4,
  },
  timelineNodeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  timelineNodeTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
    flex: 1,
  },
  categoryBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BORDER_RADIUS.sm,
  },
  categoryBadgeText: {
    fontSize: fontScale(8),
    fontWeight: '800',
  },
  timelineNodeDesc: {
    fontSize: fontScale(11),
    lineHeight: fontScale(15),
  },
  timelineNodeTime: {
    fontSize: fontScale(9),
    fontWeight: '500',
  },
  groupTitle: {
    fontSize: fontScale(9),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  themeSettingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  settingsItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  settingsLabelText: {
    fontSize: fontScale(12),
    fontWeight: '600',
  },
  aboutBody: {
    fontSize: fontScale(12),
    lineHeight: 18,
  },
  branchInfoBox: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    gap: 4,
  },
  branchInfoTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  branchInfoSub: {
    fontSize: fontScale(11),
    lineHeight: 15,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
  },
  versionText: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  emptyView: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalCard: {
    borderTopLeftRadius: BORDER_RADIUS.xxl,
    borderTopRightRadius: BORDER_RADIUS.xxl,
    borderTopWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
  },
  planDetailsBox: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  confirmPlanName: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  confirmPlanPrice: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  formGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: fontScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  textInput: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    fontSize: fontScale(12),
  },
  textArea: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    fontSize: fontScale(12),
    height: 90,
    textAlignVertical: 'top',
  },
  paymentSelectorRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  paymentModeBtn: {
    flex: 1,
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentModeBtnText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  errorText: {
    fontSize: fontScale(10),
    fontWeight: '600',
    marginTop: 2,
  },
  submitBtn: {
    height: moderateScale(45),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  successModalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  successTitle: {
    fontSize: fontScale(15),
    fontWeight: '800',
    textAlign: 'center',
  },
  successText: {
    fontSize: fontScale(11),
    textAlign: 'center',
    lineHeight: fontScale(16),
  },
  dismissBtn: {
    width: '100%',
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
});

export default AccountSectionScreen;
