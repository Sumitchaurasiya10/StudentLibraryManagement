import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Armchair,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Lock,
  Receipt,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react-native';
import { apiClient } from '../api/client';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { BORDER_RADIUS, SPACING } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { AppStackParamList } from '../navigation/types';
import { fontScale, moderateScale } from '../utils/layout';

interface PlanOption {
  id: string;
  name: string;
  duration_months: number;
  price: number;
  description?: string | null;
}

interface SeatTypeOption {
  id: string;
  name: string;
  base_price: number;
  has_locker?: boolean;
  is_premium?: boolean;
  availableSeatsCount: number;
  totalBranchSeatsCount: number;
  isCurrent: boolean;
}

interface PaymentMethodOption {
  id: 'upi' | 'card' | 'net_banking';
  label: string;
  description: string;
}

interface RenewalPreviewResponse {
  success: boolean;
  plans: PlanOption[];
  seatTypes: SeatTypeOption[];
  currentAssignment: {
    seatId: string | null;
    seatNumber: string | null;
    seatTypeId: string | null;
    seatTypeName: string | null;
    seatTypePrice: number;
    branchId: string;
    branchName: string;
  };
  currentSubscription: {
    id: string;
    planId: string;
    planName: string;
    seatTypeId: string | null;
    startDate: string;
    endDate: string;
    isActive: boolean;
  } | null;
  pricingBreakdown: {
    planId: string;
    planName: string;
    durationMonths: number;
    membershipFee: number;
    seatTypeId: string | null;
    seatTypeName: string;
    seatMonthlyRate: number;
    seatCharges: number;
    outstandingDues: number;
    discountAmount: number;
    taxAmount: number;
    totalPayable: number;
    isRetainingSeat: boolean;
  };
  validity: {
    startDate: string;
    endDate: string;
    durationMonths: number;
  };
  paymentMethods: PaymentMethodOption[];
}

interface PaymentConfirmationData {
  receiptNumber: string;
  transactionId: string;
  planName: string;
  seatTypeName: string;
  durationMonths: number;
  planFee: number;
  seatCharges: number;
  outstandingDues: number;
  totalPaid: number;
  startDate: string;
  endDate: string;
  paymentMode: 'upi' | 'card' | 'net_banking';
}

const formatInr = (value: number | string | null | undefined): string => {
  const num = Math.round(Number(value || 0));
  return `₹${num.toLocaleString('en-IN')}`;
};

const formatCalendarDateLong = (ymd?: string | null): string => {
  if (!ymd) return 'N/A';
  const match = String(ymd).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return ymd;
  const local = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return local.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const formatDurationText = (months: number): string => {
  const n = Math.max(1, Number(months || 1));
  return `${n} ${n === 1 ? 'Month' : 'Months'}`;
};

export const RenewMembershipScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AppStackParamList, 'RenewMembership'>>();
  const insets = useSafeAreaInsets();
  const { themeColors, animatedColors } = useTheme();

  const initialPlanId = route.params?.initialPlanId || null;

  const [preview, setPreview] = useState<RenewalPreviewResponse | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(initialPlanId);
  const [selectedSeatTypeId, setSelectedSeatTypeId] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<'upi' | 'card' | 'net_banking'>('upi');

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshingQuote, setRefreshingQuote] = useState(false);
  const [refreshingPull, setRefreshingPull] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // Payment confirmation / gateway flow states
  const [gatewayModalVisible, setGatewayModalVisible] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>('');
  const [successData, setSuccessData] = useState<PaymentConfirmationData | null>(null);

  const requestSeqRef = useRef(0);
  const hasLoadedRef = useRef(false);
  const inFlightSubmitRef = useRef(false);

  const loadRenewalPreview = useCallback(
    async (
      planIdParam?: string | null,
      seatTypeIdParam?: string | null,
      options?: { silent?: boolean }
    ): Promise<RenewalPreviewResponse | null> => {
      const seq = ++requestSeqRef.current;
      try {
        if (!hasLoadedRef.current && !options?.silent) {
          setInitialLoading(true);
        } else {
          setRefreshingQuote(true);
        }
        setErrorMsg(null);

        const params: Record<string, string> = {};
        if (planIdParam) params.planId = planIdParam;
        if (seatTypeIdParam) params.seatTypeId = seatTypeIdParam;

        const res = await apiClient.get<RenewalPreviewResponse>(
          '/student-portal/renewal-preview',
          { params }
        );

        // Discard stale out-of-order responses
        if (seq !== requestSeqRef.current) return null;

        if (res.data?.success) {
          hasLoadedRef.current = true;
          setPreview(res.data);
          setSelectedPlanId(res.data.pricingBreakdown.planId);
          setSelectedSeatTypeId(res.data.pricingBreakdown.seatTypeId);
          return res.data;
        }
        setErrorMsg('Unable to load renewal details.');
        return null;
      } catch (err: any) {
        if (seq !== requestSeqRef.current) return null;
        const msg =
          err?.response?.data?.message || 'Failed to fetch live renewal pricing. Pull to retry.';
        setErrorMsg(msg);
        return null;
      } finally {
        if (seq === requestSeqRef.current) {
          setInitialLoading(false);
          setRefreshingQuote(false);
          setRefreshingPull(false);
        }
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      void loadRenewalPreview(selectedPlanId || initialPlanId, selectedSeatTypeId);
    }, [initialPlanId]) // load cleanly on screen focus
  );

  const handleSelectPlan = (planId: string) => {
    if (planId === selectedPlanId || submittingPayment) return;
    setInfoNotice(null);
    setErrorMsg(null);
    setSelectedPlanId(planId);
    void loadRenewalPreview(planId, selectedSeatTypeId, { silent: true });
  };

  const handleSelectSeatType = (seatTypeId: string) => {
    if (seatTypeId === selectedSeatTypeId || submittingPayment) return;
    setInfoNotice(null);
    setErrorMsg(null);
    setSelectedSeatTypeId(seatTypeId);
    void loadRenewalPreview(selectedPlanId, seatTypeId, { silent: true });
  };

  const handlePullRefresh = () => {
    setRefreshingPull(true);
    void loadRenewalPreview(selectedPlanId, selectedSeatTypeId, { silent: true });
  };

  const handleInitiateCheckout = async () => {
    if (submittingPayment || refreshingQuote) return;
    setInfoNotice(null);
    setErrorMsg(null);
    setGatewayError(null);

    const activePlanId = selectedPlanId || preview?.pricingBreakdown.planId;
    if (!activePlanId) {
      setErrorMsg('Please select a membership plan to continue.');
      return;
    }

    // Re-verify latest authoritative pricing & outstanding dues before opening payment confirmation
    const freshPreview = await loadRenewalPreview(activePlanId, selectedSeatTypeId, {
      silent: true,
    });
    if (!freshPreview) {
      return;
    }

    const uniqueKey = `RENEW-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setCheckoutIdempotencyKey(uniqueKey);
    setGatewayModalVisible(true);
  };

  const handleCancelGateway = () => {
    if (submittingPayment) return;
    setGatewayModalVisible(false);
    setGatewayError(null);
    setInfoNotice('Payment cancelled. Your existing membership was not modified.');
  };

  const handleConfirmPayment = async () => {
    if (inFlightSubmitRef.current || submittingPayment || !preview) return;
    inFlightSubmitRef.current = true;
    setSubmittingPayment(true);
    setGatewayError(null);

    try {
      const response = await apiClient.post('/student-portal/renew', {
        planId: preview.pricingBreakdown.planId,
        seatTypeId: preview.pricingBreakdown.seatTypeId,
        paymentMode,
        idempotencyKey: checkoutIdempotencyKey,
        expectedTotal: preview.pricingBreakdown.totalPayable,
      });

      if (response.data?.success) {
        const resData = response.data;
        setGatewayModalVisible(false);
        setSuccessData({
          receiptNumber: resData.receiptNumber || 'CONFIRMED',
          transactionId: resData.payment?.transaction_id || 'ONLINE',
          planName: preview.pricingBreakdown.planName,
          seatTypeName: resData.seatTypeName || preview.pricingBreakdown.seatTypeName,
          durationMonths: preview.pricingBreakdown.durationMonths,
          planFee: Number(resData.planFee ?? preview.pricingBreakdown.membershipFee),
          seatCharges: Number(resData.seatCharges ?? preview.pricingBreakdown.seatCharges),
          outstandingDues: Number(resData.outstandingDues ?? preview.pricingBreakdown.outstandingDues),
          totalPaid: Number(resData.totalPaid ?? preview.pricingBreakdown.totalPayable),
          startDate: resData.validity?.startDate || preview.validity.startDate,
          endDate: resData.validity?.endDate || preview.validity.endDate,
          paymentMode,
        });
      } else {
        setGatewayError(response.data?.message || 'Payment could not be verified. Please retry.');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        'Payment failed due to a network or gateway error. No renewal was applied.';
      setGatewayError(msg);
      if (status === 409 || status === 400) {
        void loadRenewalPreview(selectedPlanId, selectedSeatTypeId, { silent: true });
      }
    } finally {
      setSubmittingPayment(false);
      inFlightSubmitRef.current = false;
    }
  };

  const breakdown = preview?.pricingBreakdown;
  const validity = preview?.validity;
  const plans = preview?.plans || [];
  const seatTypes = preview?.seatTypes || [];
  const assignment = preview?.currentAssignment;
  const currentSub = preview?.currentSubscription;
  const paymentMethods: PaymentMethodOption[] = preview?.paymentMethods || [
    { id: 'upi', label: 'UPI', description: 'GPay, PhonePe, Paytm' },
    { id: 'card', label: 'Card', description: 'Debit / Credit Card' },
    { id: 'net_banking', label: 'NetBanking', description: 'All major banks' },
  ];

  const isChangingSeatType = Boolean(
    assignment?.seatTypeId &&
      breakdown?.seatTypeId &&
      assignment.seatTypeId !== breakdown.seatTypeId
  );

  const renderPaymentIcon = (id: PaymentMethodOption['id'], color: string) => {
    if (id === 'upi') return <Smartphone size={18} color={color} />;
    if (id === 'card') return <CreditCard size={18} color={color} />;
    return <Building2 size={18} color={color} />;
  };

  return (
    <Animated.View
      style={[styles.screenContainer, { backgroundColor: animatedColors.background }]}
    >
      {/* HEADER */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 4,
            backgroundColor: themeColors.headerBg,
            borderBottomColor: themeColors.borderSubtle,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          disabled={submittingPayment}
          style={[
            styles.backBtn,
            { backgroundColor: themeColors.secondaryBg, borderColor: themeColors.border },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ArrowLeft size={18} color={themeColors.text} />
        </TouchableOpacity>

        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: themeColors.text }]}>
            Renew Membership
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: themeColors.textSecondary }]}
            numberOfLines={2}
          >
            Renew your subscription and continue using your library seat.
          </Text>
        </View>

        <ThemeToggleButton size={34} />
      </View>

      {initialLoading && !preview ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={themeColors.primary} />
          <Text style={[styles.loadingText, { color: themeColors.textSecondary }]}>
            Loading live plans, seat pricing & dues...
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, 16) + 96 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshingPull}
                onRefresh={handlePullRefresh}
                tintColor={themeColors.primary}
              />
            }
          >
            {/* Current Status Banner */}
            {assignment || currentSub ? (
              <View
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor: themeColors.surface,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <View style={styles.statusBannerLeft}>
                  <View
                    style={[
                      styles.statusIconWrap,
                      { backgroundColor: themeColors.accentSoft },
                    ]}
                  >
                    <Crown size={16} color={themeColors.primary} />
                  </View>
                  <View style={styles.statusBannerText}>
                    <Text style={[styles.statusPrimaryText, { color: themeColors.text }]}>
                      {currentSub
                        ? `${currentSub.planName} • ${
                            currentSub.isActive
                              ? `Active till ${formatCalendarDateLong(currentSub.endDate)}`
                              : `Expired on ${formatCalendarDateLong(currentSub.endDate)}`
                          }`
                        : 'No Active Subscription'}
                    </Text>
                    <Text style={[styles.statusSubText, { color: themeColors.textSecondary }]}>
                      {assignment?.branchName || 'Library Branch'}
                      {assignment?.seatNumber
                        ? ` • Seat ${assignment.seatNumber}${
                            assignment.seatTypeName ? ` (${assignment.seatTypeName})` : ''
                          }`
                        : ' • No Seat Assigned'}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Alerts */}
            {errorMsg ? (
              <View
                style={[
                  styles.alertCard,
                  { backgroundColor: themeColors.dangerBg, borderColor: themeColors.danger },
                ]}
              >
                <AlertCircle size={16} color={themeColors.danger} />
                <Text style={[styles.alertText, { color: themeColors.danger }]}>{errorMsg}</Text>
              </View>
            ) : null}

            {infoNotice ? (
              <View
                style={[
                  styles.alertCard,
                  { backgroundColor: themeColors.warningBg, borderColor: themeColors.warning },
                ]}
              >
                <AlertCircle size={16} color={themeColors.warning} />
                <Text style={[styles.alertText, { color: themeColors.warning }]}>
                  {infoNotice}
                </Text>
              </View>
            ) : null}

            {/* SECTION 1: SELECT MEMBERSHIP PLAN */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionEyebrow, { color: themeColors.textMuted }]}>
                1. SELECT MEMBERSHIP PLAN
              </Text>
              <View style={styles.optionsList}>
                {plans.map((plan) => {
                  const isSelected = plan.id === (selectedPlanId || breakdown?.planId);
                  return (
                    <TouchableOpacity
                      key={plan.id}
                      onPress={() => handleSelectPlan(plan.id)}
                      activeOpacity={0.85}
                      style={[
                        styles.optionCard,
                        {
                          backgroundColor: isSelected
                            ? themeColors.accentSoft
                            : themeColors.surface,
                          borderColor: isSelected ? themeColors.primary : themeColors.border,
                          borderWidth: isSelected ? 1.8 : 1,
                        },
                      ]}
                    >
                      <View style={styles.optionLeft}>
                        <View
                          style={[
                            styles.radioOuter,
                            {
                              borderColor: isSelected
                                ? themeColors.primary
                                : themeColors.textMuted,
                              backgroundColor: isSelected
                                ? themeColors.primary
                                : 'transparent',
                            },
                          ]}
                        >
                          {isSelected ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                        <View style={styles.optionCopy}>
                          <Text style={[styles.optionTitle, { color: themeColors.text }]}>
                            {plan.name}
                          </Text>
                          <Text
                            style={[styles.optionSub, { color: themeColors.textSecondary }]}
                          >
                            Duration: {formatDurationText(plan.duration_months)}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.optionPrice,
                          {
                            color: isSelected ? themeColors.primaryDeep : themeColors.text,
                          },
                        ]}
                      >
                        {formatInr(plan.price)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* SECTION 2: SELECT SEAT TYPE */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionEyebrow, { color: themeColors.textMuted }]}>
                2. SELECT SEAT TYPE
              </Text>
              {seatTypes.length > 0 ? (
                <View style={styles.optionsList}>
                  {seatTypes.map((st) => {
                    const isSelected = st.id === (selectedSeatTypeId || breakdown?.seatTypeId);
                    return (
                      <TouchableOpacity
                        key={st.id}
                        onPress={() => handleSelectSeatType(st.id)}
                        activeOpacity={0.85}
                        style={[
                          styles.optionCard,
                          {
                            backgroundColor: isSelected
                              ? themeColors.accentSoft
                              : themeColors.surface,
                            borderColor: isSelected ? themeColors.primary : themeColors.border,
                            borderWidth: isSelected ? 1.8 : 1,
                          },
                        ]}
                      >
                        <View style={styles.optionLeft}>
                          <View
                            style={[
                              styles.seatIconBox,
                              {
                                backgroundColor: isSelected
                                  ? themeColors.surface
                                  : themeColors.secondaryBg,
                              },
                            ]}
                          >
                            <Armchair
                              size={16}
                              color={isSelected ? themeColors.primary : themeColors.textSecondary}
                            />
                          </View>
                          <View style={styles.optionCopy}>
                            <View style={styles.seatNameRow}>
                              <Text style={[styles.optionTitle, { color: themeColors.text }]}>
                                {st.name}
                              </Text>
                              {st.isCurrent ? (
                                <View
                                  style={[
                                    styles.tagPill,
                                    { backgroundColor: themeColors.successBg },
                                  ]}
                                >
                                  <Text
                                    style={[styles.tagPillText, { color: themeColors.success }]}
                                  >
                                    Current Seat Type
                                  </Text>
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.tagPill,
                                    { backgroundColor: themeColors.infoBg },
                                  ]}
                                >
                                  <Text style={[styles.tagPillText, { color: themeColors.info }]}>
                                    {st.availableSeatsCount} open
                                  </Text>
                                </View>
                              )}
                            </View>
                            <Text
                              style={[styles.optionSub, { color: themeColors.textSecondary }]}
                            >
                              {st.has_locker ? 'Includes Locker' : 'Standard Desk'}
                              {st.is_premium ? ' • Premium Zone' : ''}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.seatPriceCol}>
                          <Text
                            style={[
                              styles.optionPrice,
                              {
                                color: isSelected ? themeColors.primaryDeep : themeColors.text,
                              },
                            ]}
                          >
                            {formatInr(st.base_price)}
                          </Text>
                          <Text style={[styles.perMonthLabel, { color: themeColors.textMuted }]}>
                            /month
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View
                  style={[
                    styles.infoBox,
                    { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                  ]}
                >
                  <Text style={[styles.infoBoxText, { color: themeColors.textSecondary }]}>
                    General library admission (no branch seat add-on configured).
                  </Text>
                </View>
              )}

              {assignment?.seatNumber ? (
                <Text style={[styles.helperCaption, { color: themeColors.textMuted }]}>
                  {isChangingSeatType
                    ? `Your existing seat (${assignment.seatNumber}) stays reserved until seat migration is approved for the new seat type.`
                    : `Existing assigned seat ${assignment.seatNumber} will be preserved upon renewal.`}
                </Text>
              ) : null}
            </View>

            {/* SECTION 3: PAYMENT METHOD */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionEyebrow, { color: themeColors.textMuted }]}>
                3. PAYMENT METHOD
              </Text>
              <View style={styles.paymentMethodGrid}>
                {paymentMethods.map((method) => {
                  const isSelected = paymentMode === method.id;
                  const iconClr = isSelected ? themeColors.primary : themeColors.textSecondary;
                  return (
                    <TouchableOpacity
                      key={method.id}
                      onPress={() => setPaymentMode(method.id)}
                      activeOpacity={0.85}
                      style={[
                        styles.methodCard,
                        {
                          backgroundColor: isSelected
                            ? themeColors.accentSoft
                            : themeColors.surface,
                          borderColor: isSelected ? themeColors.primary : themeColors.border,
                          borderWidth: isSelected ? 1.8 : 1,
                        },
                      ]}
                    >
                      {renderPaymentIcon(method.id, iconClr)}
                      <Text
                        style={[
                          styles.methodTitle,
                          {
                            color: isSelected
                              ? themeColors.primaryDeep
                              : themeColors.text,
                          },
                        ]}
                      >
                        {method.label}
                      </Text>
                      <Text
                        style={[styles.methodDesc, { color: themeColors.textMuted }]}
                        numberOfLines={1}
                      >
                        {method.description}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* SECTION 4: PAYMENT SUMMARY */}
            {breakdown ? (
              <View
                style={[
                  styles.summaryCard,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
              >
                <View
                  style={[
                    styles.summaryHeaderRow,
                    { borderBottomColor: themeColors.borderSubtle },
                  ]}
                >
                  <View style={styles.summaryTitleRow}>
                    <Receipt size={16} color={themeColors.primary} />
                    <Text style={[styles.summaryHeaderTitle, { color: themeColors.text }]}>
                      PAYMENT SUMMARY
                    </Text>
                  </View>
                  {refreshingQuote ? (
                    <ActivityIndicator size="small" color={themeColors.primary} />
                  ) : null}
                </View>

                <View style={styles.summaryLines}>
                  <View style={styles.summaryLine}>
                    <Text style={[styles.lineLabel, { color: themeColors.textSecondary }]}>
                      {breakdown.planName} Membership Fee
                    </Text>
                    <Text style={[styles.lineValue, { color: themeColors.text }]}>
                      {formatInr(breakdown.membershipFee)}
                    </Text>
                  </View>

                  <View style={styles.summaryLine}>
                    <Text style={[styles.lineLabel, { color: themeColors.textSecondary }]}>
                      {breakdown.seatTypeName} Seat Charges
                      {breakdown.durationMonths > 1
                        ? ` (${breakdown.durationMonths} Months)`
                        : ''}
                    </Text>
                    <Text style={[styles.lineValue, { color: themeColors.text }]}>
                      {formatInr(breakdown.seatCharges)}
                    </Text>
                  </View>

                  <View style={styles.summaryLine}>
                    <Text style={[styles.lineLabel, { color: themeColors.textSecondary }]}>
                      Outstanding Dues
                    </Text>
                    <Text
                      style={[
                        styles.lineValue,
                        {
                          color:
                            breakdown.outstandingDues > 0
                              ? themeColors.warning
                              : themeColors.text,
                        },
                      ]}
                    >
                      {formatInr(breakdown.outstandingDues)}
                    </Text>
                  </View>

                  {breakdown.discountAmount > 0 ? (
                    <View style={styles.summaryLine}>
                      <Text style={[styles.lineLabel, { color: themeColors.success }]}>
                        Discount
                      </Text>
                      <Text style={[styles.lineValue, { color: themeColors.success }]}>
                        -{formatInr(breakdown.discountAmount)}
                      </Text>
                    </View>
                  ) : null}

                  {breakdown.taxAmount > 0 ? (
                    <View style={styles.summaryLine}>
                      <Text style={[styles.lineLabel, { color: themeColors.textSecondary }]}>
                        Taxes
                      </Text>
                      <Text style={[styles.lineValue, { color: themeColors.text }]}>
                        {formatInr(breakdown.taxAmount)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={[styles.totalDivider, { borderTopColor: themeColors.border }]}>
                  <Text style={[styles.totalLabel, { color: themeColors.text }]}>
                    TOTAL PAYABLE
                  </Text>
                  <Text style={[styles.totalAmount, { color: themeColors.primary }]}>
                    {formatInr(breakdown.totalPayable)}
                  </Text>
                </View>

                <Text style={[styles.durationFootnote, { color: themeColors.textMuted }]}>
                  Membership Duration: {formatDurationText(breakdown.durationMonths)}
                </Text>
              </View>
            ) : null}

            {/* SECTION 5: MEMBERSHIP VALIDITY */}
            {validity ? (
              <View
                style={[
                  styles.validityCard,
                  {
                    backgroundColor: themeColors.accentSoft,
                    borderColor: themeColors.primary,
                  },
                ]}
              >
                <View style={styles.validityHeader}>
                  <Calendar size={16} color={themeColors.primary} />
                  <Text style={[styles.validityEyebrow, { color: themeColors.primaryDeep }]}>
                    MEMBERSHIP VALIDITY
                  </Text>
                </View>

                <View style={styles.validityGrid}>
                  <View style={styles.validityRow}>
                    <Text style={[styles.validityKey, { color: themeColors.textSecondary }]}>
                      Selected Duration:
                    </Text>
                    <Text style={[styles.validityVal, { color: themeColors.text }]}>
                      {formatDurationText(validity.durationMonths)}
                    </Text>
                  </View>

                  <View style={styles.validityRow}>
                    <Text style={[styles.validityKey, { color: themeColors.textSecondary }]}>
                      Starts From:
                    </Text>
                    <Text style={[styles.validityVal, { color: themeColors.text }]}>
                      {formatCalendarDateLong(validity.startDate)}
                    </Text>
                  </View>

                  <View style={styles.validityRow}>
                    <Text style={[styles.validityKey, { color: themeColors.textSecondary }]}>
                      Valid Until:
                    </Text>
                    <Text
                      style={[
                        styles.validityValBold,
                        { color: themeColors.primaryDeep },
                      ]}
                    >
                      {formatCalendarDateLong(validity.endDate)}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* STICKY BOTTOM PAYMENT BAR */}
          <View
            style={[
              styles.stickyFooter,
              {
                paddingBottom: Math.max(insets.bottom, 14),
                backgroundColor: themeColors.surface,
                borderTopColor: themeColors.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={handleInitiateCheckout}
              disabled={!breakdown || refreshingQuote || submittingPayment}
              activeOpacity={0.88}
              style={[
                styles.payButton,
                {
                  backgroundColor: themeColors.buttonBg,
                  opacity: !breakdown || refreshingQuote || submittingPayment ? 0.65 : 1,
                },
              ]}
            >
              <Lock size={16} color={themeColors.buttonText} />
              <Text style={[styles.payButtonText, { color: themeColors.buttonText }]}>
                {`PAY ${formatInr(breakdown?.totalPayable)} & RENEW`}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* PAYMENT GATEWAY CONFIRMATION MODAL */}
      <Modal
        visible={gatewayModalVisible}
        transparent
        animationType="slide"
        onRequestClose={handleCancelGateway}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: themeColors.surface,
                borderColor: themeColors.border,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
          >
            <View style={styles.modalTopRow}>
              <View style={styles.gatewayBrandRow}>
                <View
                  style={[
                    styles.gatewayBadge,
                    { backgroundColor: themeColors.accentSoft },
                  ]}
                >
                  <ShieldCheck size={18} color={themeColors.primary} />
                </View>
                <View>
                  <Text style={[styles.modalTitle, { color: themeColors.text }]}>
                    Confirm Payment
                  </Text>
                  <Text style={[styles.modalSubtitle, { color: themeColors.textMuted }]}>
                    StudyNest Secure Renewal Checkout
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={handleCancelGateway}
                disabled={submittingPayment}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {breakdown && validity ? (
              <View
                style={[
                  styles.gatewaySummaryBox,
                  {
                    backgroundColor: themeColors.secondaryBg,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Plan
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {breakdown.planName} ({formatDurationText(breakdown.durationMonths)})
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Seat Type
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {breakdown.seatTypeName}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Payment Method
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {paymentMode === 'net_banking'
                      ? 'NetBanking'
                      : paymentMode.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Valid Until
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {formatCalendarDateLong(validity.endDate)}
                  </Text>
                </View>
                <View style={[styles.gatewayTotalRow, { borderTopColor: themeColors.border }]}>
                  <Text style={[styles.gatewayTotalLabel, { color: themeColors.text }]}>
                    Amount to Pay
                  </Text>
                  <Text style={[styles.gatewayTotalAmt, { color: themeColors.primary }]}>
                    {formatInr(breakdown.totalPayable)}
                  </Text>
                </View>
              </View>
            ) : null}

            {gatewayError ? (
              <View
                style={[
                  styles.alertCard,
                  { backgroundColor: themeColors.dangerBg, borderColor: themeColors.danger },
                ]}
              >
                <AlertCircle size={16} color={themeColors.danger} />
                <Text style={[styles.alertText, { color: themeColors.danger }]}>
                  {gatewayError}
                </Text>
              </View>
            ) : null}

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={handleConfirmPayment}
                disabled={submittingPayment}
                activeOpacity={0.85}
                style={[styles.payButton, { backgroundColor: themeColors.buttonBg }]}
              >
                {submittingPayment ? (
                  <ActivityIndicator size="small" color={themeColors.buttonText} />
                ) : (
                  <Text style={[styles.payButtonText, { color: themeColors.buttonText }]}>
                    {gatewayError
                      ? `Retry Payment • ${formatInr(breakdown?.totalPayable)}`
                      : `Confirm & Pay ${formatInr(breakdown?.totalPayable)}`}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCancelGateway}
                disabled={submittingPayment}
                activeOpacity={0.8}
                style={[
                  styles.cancelBtn,
                  {
                    backgroundColor: themeColors.secondaryBg,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <Text style={[styles.cancelBtnText, { color: themeColors.textSecondary }]}>
                  Cancel Payment
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* PAYMENT SUCCESS MODAL */}
      <Modal
        visible={Boolean(successData)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSuccessData(null);
          navigation.navigate('MainTabs', { screen: 'Home' });
        }}
      >
        <View style={styles.centerOverlay}>
          <View
            style={[
              styles.successCard,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            <View style={[styles.successIconCircle, { backgroundColor: themeColors.successBg }]}>
              <CheckCircle2 size={moderateScale(38)} color={themeColors.success} />
            </View>
            <Text style={[styles.successHeading, { color: themeColors.text }]}>
              Membership Renewed!
            </Text>
            <Text style={[styles.successLead, { color: themeColors.textSecondary }]}>
              Payment verified and your library access has been extended.
            </Text>

            {successData ? (
              <View
                style={[
                  styles.receiptMiniBox,
                  {
                    backgroundColor: themeColors.secondaryBg,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Receipt No.
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {successData.receiptNumber}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Transaction ID
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {successData.transactionId}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Plan & Seat
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.text }]}>
                    {successData.planName} • {successData.seatTypeName}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Total Paid
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.success }]}>
                    {formatInr(successData.totalPaid)}
                  </Text>
                </View>
                <View style={styles.gatewayRow}>
                  <Text style={[styles.gatewayKey, { color: themeColors.textSecondary }]}>
                    Valid Until
                  </Text>
                  <Text style={[styles.gatewayVal, { color: themeColors.primary }]}>
                    {formatCalendarDateLong(successData.endDate)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.successBtnsRow}>
              <TouchableOpacity
                onPress={() => {
                  setSuccessData(null);
                  navigation.replace('AccountSection', {
                    section: 'payments',
                    title: 'Receipts',
                  });
                }}
                style={[
                  styles.secondarySuccessBtn,
                  {
                    backgroundColor: themeColors.accentSoft,
                    borderColor: themeColors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.secondarySuccessBtnText, { color: themeColors.primaryDeep }]}
                >
                  View Receipt
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setSuccessData(null);
                  navigation.navigate('MainTabs', { screen: 'Home' });
                }}
                style={[styles.primarySuccessBtn, { backgroundColor: themeColors.buttonBg }]}
              >
                <Text style={[styles.primarySuccessBtnText, { color: themeColors.buttonText }]}>
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SPACING.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: fontScale(17),
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: fontScale(11.5),
    marginTop: 2,
    lineHeight: 15,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: SPACING.lg,
  },
  loadingText: {
    fontSize: fontScale(13),
    fontWeight: '600',
  },
  scrollContent: {
    padding: SPACING.md,
    gap: 16,
  },
  statusBanner: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: 12,
  },
  statusBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBannerText: {
    flex: 1,
  },
  statusPrimaryText: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
  },
  statusSubText: {
    fontSize: fontScale(11),
    marginTop: 2,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  alertText: {
    flex: 1,
    fontSize: fontScale(12),
    fontWeight: '600',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionEyebrow: {
    fontSize: fontScale(11),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  optionsList: {
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.lg,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCopy: {
    flex: 1,
  },
  optionTitle: {
    fontSize: fontScale(14),
    fontWeight: '700',
  },
  optionSub: {
    fontSize: fontScale(11.5),
    marginTop: 2,
  },
  optionPrice: {
    fontSize: fontScale(15),
    fontWeight: '800',
  },
  seatNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  tagPillText: {
    fontSize: fontScale(9.5),
    fontWeight: '700',
  },
  seatPriceCol: {
    alignItems: 'flex-end',
  },
  perMonthLabel: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  infoBox: {
    padding: 14,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  infoBoxText: {
    fontSize: fontScale(12),
  },
  helperCaption: {
    fontSize: fontScale(11),
    lineHeight: 15,
    marginTop: 2,
  },
  paymentMethodGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  methodCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: BORDER_RADIUS.lg,
    gap: 4,
  },
  methodTitle: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
  },
  methodDesc: {
    fontSize: fontScale(9.5),
    textAlign: 'center',
  },
  summaryCard: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 9,
    borderBottomWidth: 1,
  },
  summaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  summaryHeaderTitle: {
    fontSize: fontScale(12),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  summaryLines: {
    gap: 8,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  lineLabel: {
    flex: 1,
    fontSize: fontScale(12.5),
    fontWeight: '500',
  },
  lineValue: {
    fontSize: fontScale(13),
    fontWeight: '700',
  },
  totalDivider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: fontScale(13),
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  totalAmount: {
    fontSize: fontScale(18),
    fontWeight: '900',
  },
  durationFootnote: {
    fontSize: fontScale(11.5),
    fontWeight: '600',
  },
  validityCard: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  validityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  validityEyebrow: {
    fontSize: fontScale(11.5),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  validityGrid: {
    gap: 6,
  },
  validityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  validityKey: {
    fontSize: fontScale(12),
    fontWeight: '500',
  },
  validityVal: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
  },
  validityValBold: {
    fontSize: fontScale(13.5),
    fontWeight: '800',
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SPACING.md,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: BORDER_RADIUS.lg,
  },
  payButtonText: {
    fontSize: fontScale(14),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 18, 22, 0.62)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    borderTopWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    gap: 14,
  },
  modalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gatewayBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gatewayBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: fontScale(11.5),
  },
  modalCloseBtn: {
    padding: 4,
  },
  gatewaySummaryBox: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  gatewayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  gatewayKey: {
    fontSize: fontScale(12),
    fontWeight: '500',
  },
  gatewayVal: {
    fontSize: fontScale(12.5),
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  gatewayTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 2,
    borderTopWidth: 1,
  },
  gatewayTotalLabel: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  gatewayTotalAmt: {
    fontSize: fontScale(17),
    fontWeight: '900',
  },
  modalActions: {
    gap: 8,
  },
  cancelBtn: {
    height: 44,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: fontScale(13),
    fontWeight: '700',
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 18, 22, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  successCard: {
    width: '100%',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 12,
  },
  successIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successHeading: {
    fontSize: fontScale(18),
    fontWeight: '800',
  },
  successLead: {
    fontSize: fontScale(12.5),
    textAlign: 'center',
    lineHeight: 18,
  },
  receiptMiniBox: {
    width: '100%',
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: 12,
    gap: 7,
  },
  successBtnsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  secondarySuccessBtn: {
    flex: 1,
    height: 44,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondarySuccessBtnText: {
    fontSize: fontScale(13),
    fontWeight: '700',
  },
  primarySuccessBtn: {
    flex: 1,
    height: 44,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySuccessBtnText: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
});

export default RenewMembershipScreen;
