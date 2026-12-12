export interface ReceiptAddonItem {
  name: string;
  monthlyRate: number;
  months: number;
  amount: number;
}

export type ReceiptPaymentStatusKey = 'paid' | 'partial' | 'pending' | 'failed' | 'refunded';

export interface NormalizedStudyNestReceipt {
  id: string;
  receiptNumber: string;
  transactionId: string;
  paymentDateRaw: string;
  formattedDate: string;
  formattedTime: string;
  paymentMethodCode: string;
  paymentMethodLabel: string;
  paymentSourceLabel: string;
  remarks: string | null;

  // Branch & Brand
  branchName: string;
  branchAddress: string | null;
  branchContact: string | null;
  supportEmail: string | null;

  // Student & Membership
  studentName: string;
  studentIdCard: string;
  planName: string;
  durationMonths: number;
  seatTypeName: string | null;
  assignedSeatNumber: string | null;
  startDateFormatted: string | null;
  endDateFormatted: string | null;

  // Financial Breakdown (Collect Fee Desk aligned)
  planPrice: number;
  addons: ReceiptAddonItem[];
  fineAmount: number;
  previousDuesCleared: number;
  subtotal: number;
  discount: number;
  totalPayable: number;
  transactionAmount: number;
  priorPaidAmount: number;
  cumulativePaidAmount: number;
  balanceDue: number;
  currentInvoiceBalanceDue: number;
  subscriptionPaymentCount: number;
  isMultiPayment: boolean;

  statusKey: ReceiptPaymentStatusKey;
  statusLabel: string;
}

const PAYMENT_MODE_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  net_banking: 'Net Banking',
  cheque: 'Cheque',
};

export function formatCurrencyINR(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `₹${safeAmount.toLocaleString('en-IN', {
    minimumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateShort(value?: string | Date | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeShort(value?: string | Date | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatPaymentModeLabel(mode?: string | null): string {
  if (!mode) return 'Online';
  const key = mode.toLowerCase().trim();
  return PAYMENT_MODE_LABELS[key] || mode.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatPaymentSourceLabel(source?: string | null): string {
  const key = (source || 'self').toLowerCase().trim();
  if (key === 'branch admin') return 'Branch Admin Desk';
  if (key === 'employee') return 'Staff Fee Counter';
  return 'Online Self Checkout';
}

export interface RawReceiptAddonInput {
  name?: string | null;
  monthlyRate?: number | string | null;
  base_price?: number | string | null;
  months?: number | string | null;
  amount?: number | string | null;
}

export interface RawReceiptInput {
  id?: string | number | null;
  receipt_number?: string | null;
  transaction_id?: string | null;
  payment_date?: string | null;
  created_at?: string | null;
  amount?: number | string | null;
  transaction_amount?: number | string | null;
  payment_mode?: string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  payment_source?: string | null;
  remarks?: string | null;
  branch_name?: string | null;
  branch_address?: string | null;
  branch_contact?: string | null;
  support_email?: string | null;
  student_name?: string | null;
  name?: string | null;
  student_id_card?: string | null;
  plan_name?: string | null;
  duration_months?: number | string | null;
  plan_price?: number | string | null;
  start_date?: string | null;
  end_date?: string | null;
  discount_amount?: number | string | null;
  due_amount?: number | string | null;
  fine_amount?: number | string | null;
  addon_seat_type_id?: string | null;
  seat_type_id?: string | null;
  seat_type_name?: string | null;
  resolved_seat_type_name?: string | null;
  seat_type?: string | null;
  seat_type_price?: number | string | null;
  assigned_seat_number?: string | null;
  seat_number?: string | null;
  subscription_payment_count?: number | string | null;
  subscription_total_paid?: number | string | null;
  cumulative_paid_at_txn?: number | string | null;
  addons?: RawReceiptAddonInput[];
  [key: string]: unknown;
}

export function normalizeStudyNestReceipt(
  raw: RawReceiptInput,
  fallbackStudent?: RawReceiptInput | null
): NormalizedStudyNestReceipt {
  const durationMonths = Math.max(1, Number(raw.duration_months || 1));
  const transactionAmount = Number(raw.transaction_amount ?? raw.amount ?? 0);
  const rawPlanPrice = raw.plan_price != null ? Number(raw.plan_price) : transactionAmount;
  const planPrice = Number.isFinite(rawPlanPrice) ? rawPlanPrice : 0;

  // Build add-ons only if actually recorded in billing/subscription
  const addons: ReceiptAddonItem[] = [];
  if (Array.isArray(raw.addons) && raw.addons.length > 0) {
    for (const item of raw.addons) {
      const monthlyRate = Number(item.monthlyRate ?? item.base_price ?? 0);
      const months = Math.max(1, Number(item.months ?? durationMonths));
      const amount = item.amount != null ? Number(item.amount) : monthlyRate * months;
      if (amount > 0 || monthlyRate > 0) {
        addons.push({
          name: item.name || 'Seat Add-on',
          monthlyRate,
          months,
          amount,
        });
      }
    }
  } else if (
    (raw.addon_seat_type_id || raw.seat_type_id || raw.seat_type_name) &&
    Number(raw.seat_type_price ?? 0) > 0
  ) {
    const monthlyRate = Number(raw.seat_type_price || 0);
    addons.push({
      name: raw.seat_type_name || 'Seat Amenities',
      monthlyRate,
      months: durationMonths,
      amount: monthlyRate * durationMonths,
    });
  }

  const addonsTotal = addons.reduce((sum, item) => sum + item.amount, 0);
  const fineAmount = Math.max(0, Number(raw.fine_amount || 0));
  const discount = Math.max(0, Number(raw.discount_amount || 0));

  // If online renewal bundled previous unpaid dues (recorded in remarks), reflect it faithfully
  const remarksStr = typeof raw.remarks === 'string' ? raw.remarks.trim() : '';
  let previousDuesCleared = 0;
  const basePayable = Math.max(0, planPrice + addonsTotal + fineAmount - discount);
  if (remarksStr) {
    const duesMatch = remarksStr.match(/Dues:\s*₹\s*([\d,]+(?:\.\d+)?)/i);
    if (duesMatch) {
      const parsedDues = Number(duesMatch[1].replace(/,/g, ''));
      if (Number.isFinite(parsedDues) && parsedDues > 0 && transactionAmount > basePayable) {
        previousDuesCleared = parsedDues;
      }
    }
  }

  const subtotal = planPrice + addonsTotal + fineAmount + previousDuesCleared;
  const totalPayable = Math.max(0, subtotal - discount);

  const rawStatus = String(raw.payment_status || 'completed').toLowerCase().trim();
  const isVoided = rawStatus === 'failed' || rawStatus === 'refunded';

  const subscriptionPaymentCount = Math.max(1, Number(raw.subscription_payment_count || 1));
  const isMultiPayment = subscriptionPaymentCount > 1;

  const cumulativePaidAtTxn =
    raw.cumulative_paid_at_txn != null
      ? Number(raw.cumulative_paid_at_txn)
      : isVoided
        ? 0
        : transactionAmount;

  const priorPaidAmount = Math.max(
    0,
    cumulativePaidAtTxn - (isVoided ? 0 : transactionAmount)
  );

  const subscriptionTotalPaid =
    raw.subscription_total_paid != null
      ? Number(raw.subscription_total_paid)
      : cumulativePaidAtTxn;

  const currentInvoiceBalanceDue =
    raw.due_amount != null
      ? Math.max(0, Number(raw.due_amount))
      : Math.max(0, totalPayable - subscriptionTotalPaid);

  let balanceDue: number;
  if (isMultiPayment) {
    balanceDue = Math.max(0, totalPayable - cumulativePaidAtTxn);
  } else if (raw.due_amount != null) {
    balanceDue = Math.max(0, Number(raw.due_amount));
  } else {
    balanceDue = Math.max(0, totalPayable - transactionAmount);
  }

  let statusKey: ReceiptPaymentStatusKey = 'paid';
  let statusLabel = 'Fully Paid';

  if (rawStatus === 'failed') {
    statusKey = 'failed';
    statusLabel = 'Failed';
  } else if (rawStatus === 'refunded') {
    statusKey = 'refunded';
    statusLabel = 'Refunded';
  } else if (rawStatus === 'pending' || transactionAmount <= 0) {
    statusKey = 'pending';
    statusLabel = 'Pending';
  } else if (balanceDue > 0) {
    statusKey = 'partial';
    statusLabel = 'Partially Paid';
  }

  const paymentDateRaw = raw.payment_date || raw.created_at || new Date().toISOString();
  const receiptNumber =
    raw.receipt_number || raw.transaction_id || `REC-${String(raw.id || '').slice(0, 8).toUpperCase()}`;
  const transactionId = raw.transaction_id || receiptNumber;
  const paymentMethodCode = raw.payment_mode || raw.payment_method || 'online';

  return {
    id: String(raw.id || transactionId),
    receiptNumber,
    transactionId,
    paymentDateRaw,
    formattedDate: formatDateShort(paymentDateRaw) || '—',
    formattedTime: formatTimeShort(paymentDateRaw),
    paymentMethodCode,
    paymentMethodLabel: formatPaymentModeLabel(paymentMethodCode),
    paymentSourceLabel: formatPaymentSourceLabel(raw.payment_source),
    remarks: remarksStr || null,

    branchName: raw.branch_name || fallbackStudent?.branch_name || 'StudyNest Study Centre',
    branchAddress: raw.branch_address || fallbackStudent?.branch_address || null,
    branchContact: raw.branch_contact || fallbackStudent?.branch_contact || null,
    supportEmail: raw.support_email || null,

    studentName: raw.student_name || fallbackStudent?.name || 'Student',
    studentIdCard: raw.student_id_card || fallbackStudent?.student_id_card || '—',
    planName: raw.plan_name || 'Library Membership Plan',
    durationMonths,
    seatTypeName: raw.resolved_seat_type_name || raw.seat_type_name || fallbackStudent?.seat_type || null,
    assignedSeatNumber: raw.assigned_seat_number || fallbackStudent?.seat_number || null,
    startDateFormatted: formatDateShort(raw.start_date),
    endDateFormatted: formatDateShort(raw.end_date),

    planPrice,
    addons,
    fineAmount,
    previousDuesCleared,
    subtotal,
    discount,
    totalPayable,
    transactionAmount,
    priorPaidAmount,
    cumulativePaidAmount: cumulativePaidAtTxn,
    balanceDue,
    currentInvoiceBalanceDue,
    subscriptionPaymentCount,
    isMultiPayment,

    statusKey,
    statusLabel,
  };
}
