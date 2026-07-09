import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Switch,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useAuth } from '../context/AuthContext';
import { useRoute } from '@react-navigation/native';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { LogOut, Building, Shield, CreditCard, Receipt, User, CheckCircle2, X, MessageSquare, Info, Settings, Calendar, Clock, Award } from 'lucide-react-native';

interface Plan {
  id: string;
  name: string;
  duration_months: number;
  price: string | number;
  description?: string;
}

interface Payment {
  id: string;
  amount: string | number;
  payment_mode: string;
  payment_date: string;
  payment_status: string;
  transaction_id: string;
  plan_name: string;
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

export const ProfileScreen: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const { user, logout } = useAuth();
  const route = useRoute<any>();
  const themeColors = isDark ? COLORS.dark : COLORS.light;

  // Tabs states
  const [activeSegment, setActiveSegment] = useState<'info' | 'catalog' | 'payments' | 'complaints' | 'leaves' | 'timeline'>('info');

  // Data states
  const [studentProfile, setStudentProfile] = useState<any>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Renewal states
  const [renewModalVisible, setRenewModalVisible] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [paymentMode, setPaymentMode] = useState<'upi' | 'card' | 'net_banking'>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successModalVisible, setSuccessModalVisible] = useState(false);

  // Complaint filing states
  const [complaintModalVisible, setComplaintModalVisible] = useState(false);
  const [complaintTitle, setComplaintTitle] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintError, setComplaintError] = useState('');
  const [complaintSuccessVisible, setComplaintSuccessVisible] = useState(false);

  // Leaves filing states
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveError, setLeaveError] = useState('');
  const [leaveSuccessVisible, setLeaveSuccessVisible] = useState(false);

  // Preferences Settings states
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [prefSettings, setPrefSettings] = useState<NotificationSettings>({
    complaints: true,
    seat_requests: true,
    attendance: true,
    payments: true,
    announcements: true,
    system_updates: true,
  });

  // Switch segments when routed from left drawer menu params
  useEffect(() => {
    if (route.params?.segment) {
      setActiveSegment(route.params.segment);
    }
  }, [route.params?.segment]);

  useEffect(() => {
    if (activeSegment === 'info') {
      fetchProfileDashboard();
    } else if (activeSegment === 'catalog') {
      fetchPlans();
    } else if (activeSegment === 'payments') {
      fetchPaymentsHistory();
    } else if (activeSegment === 'complaints') {
      fetchComplaints();
    } else if (activeSegment === 'leaves') {
      fetchLeaves();
    } else if (activeSegment === 'timeline') {
      fetchTimeline();
    }
  }, [activeSegment]);

  const fetchProfileDashboard = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/student-portal/dashboard');
      if (response.data && response.data.success) {
        setStudentProfile(response.data.student || null);
      }
    } catch (e) {
      console.warn('Failed to fetch profile dashboard:', e);
    } finally {
      setLoading(false);
    }
  };



  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/admin/plans');
      if (response.data && response.data.success) {
        setPlans(response.data.plans || []);
      }
    } catch (e) {
      console.warn('Failed to fetch pricing plans catalog:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentsHistory = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/student-portal/dashboard');
      if (response.data && response.data.success) {
        setPayments(response.data.payments || []);
      }
    } catch (e) {
      console.warn('Failed to fetch payments history:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchComplaints = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/complaints');
      if (response.data && response.data.success) {
        const serverTickets = response.data.complaints || [];
        
        setComplaints(serverTickets);
      }
    } catch (e) {
      console.warn('Failed to load complaints tickets:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaves = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/student-portal/leaves');
      if (response.data && response.data.success) {
        setLeaves(response.data.leaves || []);
      }
    } catch (e) {
      console.warn('Failed to load leave requests:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchTimeline = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/student-portal/activity');
      if (response.data && response.data.success) {
        setActivities(response.data.activities || []);
      }
    } catch (e) {
      console.warn('Failed to fetch activity logs:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPreferences = async () => {
    try {
      setSettingsLoading(true);
      const response = await apiClient.get('/student-portal/notifications/settings');
      if (response.data && response.data.success) {
        const data = response.data.settings;
        setPrefSettings({
          complaints: data.complaints ?? true,
          seat_requests: data.seat_requests ?? true,
          attendance: data.attendance ?? true,
          payments: data.payments ?? true,
          announcements: data.announcements ?? true,
          system_updates: data.system_updates ?? true,
        });
      }
    } catch (e) {
      console.warn('Failed to load notification settings:', e);
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleUpdatePreference = async (key: keyof NotificationSettings, val: boolean) => {
    // Optimistic Update
    setPrefSettings(prev => ({ ...prev, [key]: val }));

    try {
      await apiClient.put('/student-portal/notifications/settings', {
        [key]: val,
      });
    } catch (e) {
      console.warn('Failed to save notification settings preference:', e);
    }
  };

  const handleOpenRenew = (plan: Plan) => {
    setSelectedPlan(plan);
    setPaymentMode('upi');
    setErrorMsg('');
    setRenewModalVisible(true);
  };

  const handleRenewSubmit = async () => {
    if (!selectedPlan) return;
    setErrorMsg('');



    try {
      setSubmitting(true);
      const response = await apiClient.post('/student-portal/renew', {
        planId: selectedPlan.id,
        seatTypeId: null,
        paymentMode: paymentMode,
      });

      if (response.data && response.data.success) {
        setRenewModalVisible(false);
        setSuccessModalVisible(true);
      } else {
        setErrorMsg(response.data.message || 'Payment renewal failed.');
      }
    } catch (e: any) {
      setErrorMsg(e.response?.data?.message || 'Transaction declined. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
        title: complaintTitle,
        description: complaintDesc,
      });

      if (response.data && response.data.success) {
        setComplaintModalVisible(false);
        setComplaintSuccessVisible(true);
        fetchComplaints(); // Reload ticket lists
      } else {
        setComplaintError(response.data.message || 'Failed to submit complaint ticket.');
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
        reason: leaveReason,
        startDate: leaveStart,
        endDate: leaveEnd,
      });

      if (response.data && response.data.success) {
        setLeaveModalVisible(false);
        setLeaveSuccessVisible(true);
        fetchLeaves(); // Reload leaves list
      } else {
        setLeaveError(response.data.message || 'Failed to submit leave request.');
      }
    } catch (e: any) {
      setLeaveError(e.response?.data?.message || 'Failed to submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenSettings = () => {
    fetchPreferences();
    setSettingsModalVisible(true);
  };

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Selector Segments Bar wrapped inside a Horizontal ScrollView */}
      <View style={[styles.segmentContainer, { borderBottomColor: themeColors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentScroll}>
          <TouchableOpacity
            onPress={() => setActiveSegment('info')}
            style={[styles.segmentTab, activeSegment === 'info' && { borderBottomColor: COLORS.primary }]}
          >
            <User size={14} color={activeSegment === 'info' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'info' ? themeColors.text : themeColors.textSecondary }]}>
              Profile
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveSegment('catalog')}
            style={[styles.segmentTab, activeSegment === 'catalog' && { borderBottomColor: COLORS.primary }]}
          >
            <CreditCard size={14} color={activeSegment === 'catalog' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'catalog' ? themeColors.text : themeColors.textSecondary }]}>
              Plans
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveSegment('payments')}
            style={[styles.segmentTab, activeSegment === 'payments' && { borderBottomColor: COLORS.primary }]}
          >
            <Receipt size={14} color={activeSegment === 'payments' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'payments' ? themeColors.text : themeColors.textSecondary }]}>
              Receipts
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveSegment('complaints')}
            style={[styles.segmentTab, activeSegment === 'complaints' && { borderBottomColor: COLORS.primary }]}
          >
            <MessageSquare size={14} color={activeSegment === 'complaints' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'complaints' ? themeColors.text : themeColors.textSecondary }]}>
              Support
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveSegment('leaves')}
            style={[styles.segmentTab, activeSegment === 'leaves' && { borderBottomColor: COLORS.primary }]}
          >
            <Calendar size={14} color={activeSegment === 'leaves' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'leaves' ? themeColors.text : themeColors.textSecondary }]}>
              Leaves
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveSegment('timeline')}
            style={[styles.segmentTab, activeSegment === 'timeline' && { borderBottomColor: COLORS.primary }]}
          >
            <Clock size={14} color={activeSegment === 'timeline' ? COLORS.primary : themeColors.textMuted} />
            <Text style={[styles.segmentText, { color: activeSegment === 'timeline' ? themeColors.text : themeColors.textSecondary }]}>
              Timeline
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Main View Area */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* SEGMENT 1: Profile details */}
          {activeSegment === 'info' && (
            <View style={styles.cardContainer}>
              {/* Digital Student Pass Card */}
              <View style={[styles.passCardWrapper, { shadowColor: COLORS.primary }]}>
                <View style={[styles.passIdCard, { backgroundColor: isDark ? '#1e1b4b' : '#ede9fe', borderColor: isDark ? 'rgba(124,58,237,0.3)' : 'rgba(124,58,237,0.15)' }]}>
                  <View style={styles.passCardHeader}>
                    <View style={styles.passCardHeaderRow}>
                      <Award size={fontScale(18)} color={COLORS.primary} />
                      <Text style={[styles.passCardTitleText, { color: COLORS.primary }]}>Downtown Library Pass</Text>
                    </View>
                    <View style={[styles.passStatusBadge, { backgroundColor: (studentProfile?.status || user?.status) === 'active' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)' }]}>
                      <Text style={[styles.passStatusBadgeText, { color: (studentProfile?.status || user?.status) === 'active' ? COLORS.success : COLORS.danger }]}>
                        {(studentProfile?.status || user?.status)?.toUpperCase() || 'INACTIVE'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.passCardBody}>
                    <View style={styles.passQrWrapper}>
                      {(studentProfile?.student_id_card || user?.student_id_card || user?.studentIdCard) ? (
                        <QRCode
                          value={studentProfile?.student_id_card || user?.student_id_card || user?.studentIdCard}
                          size={moderateScale(105)}
                          backgroundColor="transparent"
                          color={isDark ? '#f1f5f9' : '#0f172a'}
                        />
                      ) : (
                        <View style={styles.passQrPlaceholder} />
                      )}
                    </View>

                    <View style={styles.passProfileDetails}>
                      <View style={styles.passProfileRow}>
                        <User size={12} color={isDark ? '#c084fc' : COLORS.primary} />
                        <Text style={[styles.passProfileLabelText, { color: themeColors.textSecondary }]}>Student ID</Text>
                      </View>
                      <Text style={[styles.passProfileValueText, { color: themeColors.text }]}>
                        {studentProfile?.student_id_card || user?.student_id_card || user?.studentIdCard || 'N/A'}
                      </Text>

                      <View style={[styles.passProfileRow, { marginTop: SPACING.sm }]}>
                        <Calendar size={12} color={isDark ? '#c084fc' : COLORS.primary} />
                        <Text style={[styles.passProfileLabelText, { color: themeColors.textSecondary }]}>Seat Assigned</Text>
                      </View>
                      <Text style={[styles.passProfileValueText, { color: themeColors.text }]}>
                        {studentProfile?.seat_number || user?.seat_number ? `Seat ${studentProfile?.seat_number || user?.seat_number}` : 'No Active Seat'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={[styles.infoCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
                <View style={styles.profileHeader}>
                  <View style={styles.profileAvatar}>
                    <Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase() || 'S'}</Text>
                  </View>
                  <View>
                    <Text style={[styles.profileName, { color: themeColors.text }]}>{user?.name}</Text>
                    <Text style={[styles.profileRole, { color: COLORS.primaryLight }]}>
                      {user?.studentIdCard || 'Student'}
                    </Text>
                  </View>
                </View>
                <View style={styles.divider} />

                <View style={styles.metaRow}>
                  <Building size={14} color={themeColors.textMuted} style={styles.metaIcon} />
                  <Text style={[styles.metaText, { color: themeColors.textSecondary }]}>
                    Email: {user?.email}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Shield size={14} color={themeColors.textMuted} style={styles.metaIcon} />
                  <Text style={[styles.metaText, { color: themeColors.textSecondary }]}>
                    Scope Access: Student Portal
                  </Text>
                </View>
              </View>

              {/* Notification Preferences settings trigger */}
              <TouchableOpacity
                onPress={handleOpenSettings}
                style={[styles.settingsBtn, { borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
                activeOpacity={0.8}
              >
                <Settings size={16} color={COLORS.primary} />
                <Text style={[styles.settingsBtnText, { color: themeColors.text }]}>Notification Settings</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={logout}
                style={[styles.logoutBtn, { backgroundColor: COLORS.danger }]}
                activeOpacity={0.85}
              >
                <LogOut size={16} color="#ffffff" style={styles.logoutIcon} />
                <Text style={styles.logoutBtnText}>Log Out Session</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* SEGMENT 2: Pricing catalog */}
          {activeSegment === 'catalog' && (
            <View style={styles.plansContainer}>
              {plans.length > 0 ? (
                plans.map(plan => (
                  <View
                    key={plan.id}
                    style={[styles.planCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
                  >
                    <View style={styles.planHeader}>
                      <Text style={[styles.planName, { color: themeColors.text }]}>{plan.name}</Text>
                      <Text style={[styles.planPrice, { color: COLORS.primary }]}>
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
                      style={[styles.renewBtn, { backgroundColor: COLORS.primary }]}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.renewBtnText}>Renew Plan</Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>No subscription plans available.</Text>
                </View>
              )}
            </View>
          )}

          {/* SEGMENT 3: Billing receipts */}
          {activeSegment === 'payments' && (
            <View style={styles.paymentsContainer}>
              {payments.length > 0 ? (
                payments.map(payment => (
                  <View
                    key={payment.id}
                    style={[styles.paymentCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
                  >
                    <View style={styles.paymentHeader}>
                      <Text style={[styles.paymentPlan, { color: themeColors.text }]}>
                        {payment.plan_name}
                      </Text>
                      <Text style={[styles.paymentAmount, { color: themeColors.text }]}>
                        ₹{payment.amount}
                      </Text>
                    </View>

                    <View style={styles.paymentDetailsRow}>
                      <Text style={[styles.paymentDate, { color: themeColors.textSecondary }]}>
                        Date: {new Date(payment.payment_date).toLocaleDateString()}
                      </Text>
                      <View style={[
                        styles.statusBadge,
                        { backgroundColor: payment.payment_status === 'paid' ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)' }
                      ]}>
                        <Text style={[
                          styles.statusBadgeText,
                          { color: payment.payment_status === 'paid' ? COLORS.success : COLORS.warning }
                        ]}>
                          {payment.payment_status?.toUpperCase() || 'PENDING'}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.paymentTxn, { color: themeColors.textMuted }]} numberOfLines={1}>
                      Txn: {payment.transaction_id || 'Cash/Manual'}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>No billing history available.</Text>
                </View>
              )}
            </View>
          )}

          {/* SEGMENT 4: Complaints Helpdesk */}
          {activeSegment === 'complaints' && (
            <View style={styles.complaintsContainer}>
              <TouchableOpacity
                onPress={handleOpenComplaint}
                style={[styles.newComplaintBtn, { backgroundColor: COLORS.primary }]}
                activeOpacity={0.85}
              >
                <MessageSquare size={16} color="#ffffff" style={styles.logoutIcon} />
                <Text style={styles.newComplaintBtnText}>Raise Support Ticket</Text>
              </TouchableOpacity>

              {complaints.length > 0 ? (
                complaints.map(ticket => {
                  let statusColor = COLORS.warning;
                  if (ticket.status === 'open') statusColor = COLORS.danger;
                  else if (ticket.status === 'resolved') statusColor = COLORS.success;
                  else if (ticket.status === 'closed') statusColor = themeColors.textMuted;
                  else if (ticket.status === 'offline_queued') statusColor = COLORS.primary;

                  return (
                    <View
                      key={ticket.id}
                      style={[styles.ticketCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
                    >
                      <View style={styles.ticketHeader}>
                        <Text style={[styles.ticketTitleText, { color: themeColors.text }]} numberOfLines={1}>
                          {ticket.title}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
                          <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                            {ticket.status === 'offline_queued' ? 'QUEUED' : ticket.status?.toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.ticketDescText, { color: themeColors.textSecondary }]}>
                        {ticket.description}
                      </Text>

                      {/* Admin Remarks Section */}
                      {ticket.remarks ? (
                        <View style={[styles.remarksBox, { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border }]}>
                          <View style={styles.remarksRow}>
                            <Info size={12} color={COLORS.primary} />
                            <Text style={[styles.remarksLabel, { color: themeColors.text }]}>Admin Remarks:</Text>
                          </View>
                          <Text style={[styles.remarksText, { color: themeColors.textSecondary }]}>
                            {ticket.remarks}
                          </Text>
                        </View>
                      ) : null}

                      <Text style={[styles.ticketTimeText, { color: themeColors.textMuted }]}>
                        Opened: {new Date(ticket.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>No support tickets registered.</Text>
                </View>
              )}
            </View>
          )}

          {/* SEGMENT 5: Leaves / Holidays requests */}
          {activeSegment === 'leaves' && (
            <View style={styles.complaintsContainer}>
              <TouchableOpacity
                onPress={handleOpenLeave}
                style={[styles.newComplaintBtn, { backgroundColor: COLORS.primary }]}
                activeOpacity={0.85}
              >
                <Calendar size={16} color="#ffffff" style={styles.logoutIcon} />
                <Text style={styles.newComplaintBtnText}>Request Leave / Holiday</Text>
              </TouchableOpacity>

              {leaves.length > 0 ? (
                leaves.map(req => {
                  let statusColor = COLORS.warning;
                  if (req.status === 'approved') statusColor = COLORS.success;
                  else if (req.status === 'rejected') statusColor = COLORS.danger;

                  return (
                    <View
                      key={req.id}
                      style={[styles.ticketCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
                    >
                      <View style={styles.ticketHeader}>
                        <Text style={[styles.ticketTitleText, { color: themeColors.text }]} numberOfLines={1}>
                          Reason: {req.reason}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
                          <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                            {req.status?.toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.ticketDescText, { color: themeColors.textSecondary }]}>
                        Duration: {new Date(req.start_date).toLocaleDateString()} to {new Date(req.end_date).toLocaleDateString()}
                      </Text>

                      <Text style={[styles.ticketTimeText, { color: themeColors.textMuted }]}>
                        Submitted: {new Date(req.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                  );
                })
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>No leave requests registered.</Text>
                </View>
              )}
            </View>
          )}

          {/* SEGMENT 6: Activity History Timeline */}
          {activeSegment === 'timeline' && (
            <View style={styles.complaintsContainer}>
              <View style={styles.timelineHeaderBlock}>
                <Text style={[styles.timelineTitle, { color: themeColors.text }]}>Student Activity Timeline</Text>
                <Text style={[styles.timelineSub, { color: themeColors.textSecondary }]}>
                  Complete chronological audit history logs of your library desk subscription
                </Text>
              </View>

              {activities.length > 0 ? (
                <View style={styles.timelineWrapper}>
                  {/* Vertical connector line */}
                  <View style={[styles.timelineLine, { backgroundColor: themeColors.border }]} />

                  {activities.map((act, idx) => (
                    <View key={idx} style={styles.timelineNode}>
                      {/* Indicator bullet */}
                      <View style={[styles.timelineBullet, { backgroundColor: COLORS.primary }]} />
                      
                      <View style={styles.timelineContent}>
                        <View style={styles.timelineNodeHeader}>
                          <Text style={[styles.timelineNodeTitle, { color: themeColors.text }]}>{act.title}</Text>
                          <View style={styles.categoryBadge}>
                            <Text style={styles.categoryBadgeText}>{act.category?.toUpperCase()}</Text>
                          </View>
                        </View>
                        <Text style={[styles.timelineNodeDesc, { color: themeColors.textSecondary }]}>
                          {act.description}
                        </Text>
                        <Text style={[styles.timelineNodeTime, { color: themeColors.textMuted }]}>
                          {new Date(act.timestamp).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyView}>
                  <Text style={{ color: themeColors.textSecondary }}>No activity history logged.</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Notification Preferences Modal */}
      <Modal
        visible={settingsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSettingsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Notification Settings</Text>
              <TouchableOpacity onPress={() => setSettingsModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {settingsLoading ? (
              <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: SPACING.xl }} />
            ) : (
              <View style={styles.settingsForm}>
                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>Library Announcements</Text>
                  <Switch
                    value={prefSettings.announcements}
                    onValueChange={(val) => handleUpdatePreference('announcements', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.announcements ? COLORS.primary : '#f4f3f4'}
                  />
                </View>

                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>Attendance Alerts</Text>
                  <Switch
                    value={prefSettings.attendance}
                    onValueChange={(val) => handleUpdatePreference('attendance', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.attendance ? COLORS.primary : '#f4f3f4'}
                  />
                </View>

                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>Support Ticket Alerts</Text>
                  <Switch
                    value={prefSettings.complaints}
                    onValueChange={(val) => handleUpdatePreference('complaints', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.complaints ? COLORS.primary : '#f4f3f4'}
                  />
                </View>

                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>Payments & Invoices</Text>
                  <Switch
                    value={prefSettings.payments}
                    onValueChange={(val) => handleUpdatePreference('payments', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.payments ? COLORS.primary : '#f4f3f4'}
                  />
                </View>

                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>Seat Allocation Alerts</Text>
                  <Switch
                    value={prefSettings.seat_requests}
                    onValueChange={(val) => handleUpdatePreference('seat_requests', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.seat_requests ? COLORS.primary : '#f4f3f4'}
                  />
                </View>

                <View style={styles.settingsItem}>
                  <Text style={[styles.settingsLabelText, { color: themeColors.text }]}>System Notifications</Text>
                  <Switch
                    value={prefSettings.system_updates}
                    onValueChange={(val) => handleUpdatePreference('system_updates', val)}
                    trackColor={{ false: themeColors.border, true: COLORS.primaryLight }}
                    thumbColor={prefSettings.system_updates ? COLORS.primary : '#f4f3f4'}
                  />
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={() => setSettingsModalVisible(false)}
              style={[styles.submitBtn, { backgroundColor: COLORS.primary }]}
            >
              <Text style={styles.submitBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Purchase/Renewal Modal */}
      <Modal
        visible={renewModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setRenewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Confirm Renewal</Text>
              <TouchableOpacity onPress={() => setRenewModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.planDetailsBox, { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border }]}>
              <Text style={[styles.confirmPlanName, { color: themeColors.text }]}>{selectedPlan?.name}</Text>
              <Text style={[styles.confirmPlanPrice, { color: COLORS.primary }]}>Total Price: ₹{selectedPlan?.price}</Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Select Payment Mode</Text>
              <View style={styles.paymentSelectorRow}>
                {(['upi', 'card', 'net_banking'] as const).map(mode => {
                  const isSelected = paymentMode === mode;
                  const labelMap = { upi: 'UPI', card: 'Card', net_banking: 'NetBanking' };
                  return (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => setPaymentMode(mode)}
                      style={[
                        styles.paymentModeBtn,
                        {
                          backgroundColor: isSelected ? COLORS.primaryLight : themeColors.surfaceLight,
                          borderColor: isSelected ? COLORS.primary : themeColors.border,
                        }
                      ]}
                    >
                      <Text style={[
                        styles.paymentModeBtnText,
                        { color: isSelected ? COLORS.primaryDark : themeColors.textSecondary }
                      ]}>
                        {labelMap[mode]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            </View>

            <TouchableOpacity
              onPress={handleRenewSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: COLORS.primary }]}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Pay & Process Renewal</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Success Renewal Modal */}
      <Modal
        visible={successModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSuccessModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.successModalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <CheckCircle2 size={moderateScale(42)} color={COLORS.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>Purchase Succeeded</Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your subscription plan renewal request has been successfully recorded. Check your active details on the dashboard!
            </Text>
            <TouchableOpacity
              onPress={() => setSuccessModalVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: COLORS.success }]}
            >
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Raise Complaint Ticket Modal */}
      <Modal
        visible={complaintModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setComplaintModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Raise Support Ticket</Text>
              <TouchableOpacity onPress={() => setComplaintModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Ticket Subject</Text>
              <TextInput
                value={complaintTitle}
                onChangeText={setComplaintTitle}
                placeholder="e.g. WiFi issue, Seat cleaning"
                placeholderTextColor={themeColors.textMuted}
                style={[styles.textInput, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Description Details</Text>
              <TextInput
                value={complaintDesc}
                onChangeText={setComplaintDesc}
                placeholder="Provide detailed information regarding the problem..."
                placeholderTextColor={themeColors.textMuted}
                multiline={true}
                numberOfLines={4}
                style={[styles.textArea, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
              {complaintError ? <Text style={styles.errorText}>{complaintError}</Text> : null}
            </View>

            <TouchableOpacity
              onPress={handleComplaintSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: COLORS.primary }]}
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

      {/* Success Complaint Modal */}
      <Modal
        visible={complaintSuccessVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setComplaintSuccessVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.successModalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <CheckCircle2 size={moderateScale(42)} color={COLORS.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>Support Ticket Filed</Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your support ticket has been successfully registered. The library administration team will look into it shortly.
            </Text>
            <TouchableOpacity
              onPress={() => setComplaintSuccessVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: COLORS.success }]}
            >
              <Text style={styles.dismissBtnText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Request Leave / Holiday Modal */}
      <Modal
        visible={leaveModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setLeaveModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Request Leave</Text>
              <TouchableOpacity onPress={() => setLeaveModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Start Date (YYYY-MM-DD)</Text>
              <TextInput
                value={leaveStart}
                onChangeText={setLeaveStart}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={themeColors.textMuted}
                style={[styles.textInput, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>End Date (YYYY-MM-DD)</Text>
              <TextInput
                value={leaveEnd}
                onChangeText={setLeaveEnd}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={themeColors.textMuted}
                style={[styles.textInput, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Reason Details</Text>
              <TextInput
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Sick, vacation, exams, etc..."
                placeholderTextColor={themeColors.textMuted}
                style={[styles.textInput, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
              {leaveError ? <Text style={styles.errorText}>{leaveError}</Text> : null}
            </View>

            <TouchableOpacity
              onPress={handleLeaveSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: COLORS.primary }]}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Request Leave / Holiday</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Success Leave Modal */}
      <Modal
        visible={leaveSuccessVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setLeaveSuccessVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.successModalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <CheckCircle2 size={moderateScale(42)} color={COLORS.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>Leave Filed</Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your leave request has been successfully registered. The library administration team will review and approve it shortly.
            </Text>
            <TouchableOpacity
              onPress={() => setLeaveSuccessVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: COLORS.success }]}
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
  segmentContainer: {
    width: '100%',
    borderBottomWidth: 1,
  },
  segmentScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
  },
  segmentTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.xs,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  segmentText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    gap: SPACING.xl,
  },
  infoCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  profileAvatar: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: 'rgba(124, 58, 237, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.2)',
  },
  avatarText: {
    color: COLORS.primaryLight,
    fontWeight: '800',
    fontSize: fontScale(18),
  },
  profileName: {
    fontSize: fontScale(15),
    fontWeight: '800',
  },
  profileRole: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    marginVertical: SPACING.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  metaIcon: {
    marginTop: 1,
  },
  metaText: {
    fontSize: fontScale(12),
    fontWeight: '500',
  },
  settingsBtn: {
    height: moderateScale(42),
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  settingsBtnText: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  logoutBtn: {
    height: moderateScale(46),
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  logoutIcon: {
    opacity: 0.9,
  },
  logoutBtnText: {
    color: '#ffffff',
    fontSize: fontScale(13),
    fontWeight: '700',
  },
  plansContainer: {
    gap: SPACING.md,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  planCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.xs,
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
    marginTop: SPACING.xs,
    lineHeight: fontScale(16),
  },
  renewBtn: {
    height: moderateScale(38),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  renewBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  paymentsContainer: {
    gap: SPACING.md,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  paymentCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.xs,
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    marginTop: 2,
  },
  paymentDate: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
  },
  statusBadgeText: {
    fontSize: fontScale(9),
    fontWeight: '800',
  },
  paymentTxn: {
    fontSize: fontScale(10),
    fontWeight: '500',
  },
  complaintsContainer: {
    gap: SPACING.md,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  newComplaintBtn: {
    height: moderateScale(42),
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
    marginBottom: SPACING.sm,
  },
  newComplaintBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  ticketCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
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
    marginTop: 2,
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
    color: COLORS.danger,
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
    width: '85%',
    maxWidth: 340,
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    alignSelf: 'center',
    marginVertical: 'auto',
    gap: SPACING.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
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
  settingsForm: {
    gap: SPACING.md,
  },
  settingsItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  settingsLabelText: {
    fontSize: fontScale(12),
    fontWeight: '600',
  },
  timelineHeaderBlock: {
    marginBottom: SPACING.md,
    gap: 2,
  },
  timelineTitle: {
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  timelineSub: {
    fontSize: fontScale(11),
    lineHeight: fontScale(15),
  },
  timelineWrapper: {
    paddingLeft: SPACING.xl,
    position: 'relative',
    gap: SPACING.xl,
    marginTop: SPACING.sm,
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
    backgroundColor: 'rgba(124, 58, 237, 0.12)',
  },
  categoryBadgeText: {
    color: COLORS.primaryLight,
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
  passCardWrapper: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
    marginBottom: SPACING.lg,
  },
  passIdCard: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  passCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  passCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  passCardTitleText: {
    fontSize: fontScale(13),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  passStatusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADIUS.sm,
  },
  passStatusBadgeText: {
    fontSize: fontScale(9),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  passCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xl,
  },
  passQrWrapper: {
    backgroundColor: '#ffffff',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  passQrPlaceholder: {
    width: moderateScale(105),
    height: moderateScale(105),
    backgroundColor: '#e2e8f0',
  },
  passProfileDetails: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  passProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  passProfileLabelText: {
    fontSize: fontScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  passProfileValueText: {
    fontSize: fontScale(14),
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
export default ProfileScreen;
