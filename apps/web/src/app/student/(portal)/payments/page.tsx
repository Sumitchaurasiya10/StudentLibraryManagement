'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CreditCard,
  FileText,
  Printer,
  FileDown,
  Calendar,
  Sparkles,
  Receipt,
  RotateCcw,
  Eye
} from 'lucide-react';
import { apiClient } from '../../../../lib/api-client';
import { useStudentPortal } from '../StudentPortalContext';
import {
  NormalizedStudyNestReceipt,
  RawReceiptInput,
  normalizeStudyNestReceipt,
  formatCurrencyINR,
} from '../../../../components/billing/receiptUtils';
import { PaymentReceiptModal } from '../../../../components/billing/PaymentReceiptModal';

function StudentPaymentsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [prevTabParam, setPrevTabParam] = useState(tabParam);
  const [activeTab, setActiveTab] = useState<'fees' | 'receipts'>(
    tabParam === 'receipts' ? 'receipts' : 'fees'
  );

  if (tabParam !== prevTabParam) {
    setPrevTabParam(tabParam);
    if (tabParam === 'receipts' || tabParam === 'fees') {
      setActiveTab(tabParam);
    }
  }

  const {
    student,
    activeSubscription,
    payments,
    setShowRenewalModal,
    receipts,
    fetchReceipts
  } = useStudentPortal();

  useEffect(() => {
    fetchReceipts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Membership status calculation
  const calculateMembershipStatus = () => {
    if (!activeSubscription || !activeSubscription.end_date) {
      return {
        status: 'NONE',
        label: 'No Active Plan',
        badgeClass: 'bg-slate-500/10 text-slate-500 border-slate-500/20',
        daysText: 'No subscription found',
        daysCount: 0
      };
    }

    const now = new Date();
    const endDate = new Date(activeSubscription.end_date);
    const diffTime = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
      const overdueDays = Math.abs(diffDays);
      return {
        status: 'EXPIRED',
        label: 'Expired',
        badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
        daysText: overdueDays === 0 ? 'Expired today' : `${overdueDays} day${overdueDays > 1 ? 's' : ''} overdue`,
        daysCount: diffDays
      };
    }

    if (diffDays <= 7) {
      return {
        status: 'EXPIRING_SOON',
        label: 'Expiring Soon',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        daysText: `${diffDays} day${diffDays > 1 ? 's' : ''} remaining`,
        daysCount: diffDays
      };
    }

    return {
      status: 'ACTIVE',
      label: 'Active',
      badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      daysText: `${diffDays} days remaining`,
      daysCount: diffDays
    };
  };

  const membershipStatus = calculateMembershipStatus();
  const dueAmount = Number(activeSubscription?.due_amount || 0);

  const [previewReceipt, setPreviewReceipt] = useState<NormalizedStudyNestReceipt | null>(null);
  const [printReceiptTarget, setPrintReceiptTarget] = useState<NormalizedStudyNestReceipt | null>(null);
  const originalTitleRef = useRef<string | null>(null);

  useEffect(() => {
    const handleAfterPrint = () => {
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      setPrintReceiptTarget(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
    };
  }, []);

  const resolveNormalizedReceipt = async (
    rawOrNormalized: RawReceiptInput | NormalizedStudyNestReceipt
  ): Promise<NormalizedStudyNestReceipt> => {
    if ('receiptNumber' in rawOrNormalized && 'totalPayable' in rawOrNormalized) {
      return rawOrNormalized as NormalizedStudyNestReceipt;
    }

    let sourceRecord: RawReceiptInput = rawOrNormalized as RawReceiptInput;
    if (sourceRecord.plan_price == null && sourceRecord.id) {
      try {
        const res = await apiClient.get(`/student-portal/receipts/${sourceRecord.id}`);
        if (res.data?.receipt) {
          sourceRecord = res.data.receipt as RawReceiptInput;
        }
      } catch {
        // Fallback to existing record if detail lookup is unavailable
      }
    }

    return normalizeStudyNestReceipt(sourceRecord, student as RawReceiptInput | null);
  };

  const handlePreviewReceipt = async (rawRecord: RawReceiptInput) => {
    const normalized = await resolveNormalizedReceipt(rawRecord);
    setPreviewReceipt(normalized);
  };

  const printInvoiceReceipt = async (
    rawOrNormalized: RawReceiptInput | NormalizedStudyNestReceipt
  ) => {
    const normalized = await resolveNormalizedReceipt(rawOrNormalized);
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }
    const safeRef = normalized.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '-');
    document.title = `StudyNest-Receipt-${safeRef}`;
    setPrintReceiptTarget(normalized);

    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
            Payments & Billing
          </h3>
          <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
            Manage subscription plans, check pending fee dues, and access payment receipts
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs w-fit">
          <button
            onClick={() => setActiveTab('fees')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'fees'
                ? 'bg-[#123D43] text-white shadow-xs'
                : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white hover:bg-[#EDF4F2] dark:hover:bg-white/5'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Fees & Plans</span>
          </button>

          <button
            onClick={() => setActiveTab('receipts')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === 'receipts'
                ? 'bg-[#123D43] text-white shadow-xs'
                : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white hover:bg-[#EDF4F2] dark:hover:bg-white/5'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Payment History & Receipts</span>
          </button>
        </div>
      </div>

      {/* TAB 1: Fees & Plans */}
      {activeTab === 'fees' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Card: Active Membership Plan & Fee Status */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div>
                  <h4 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">
                    Active Membership Plan & Fee Status
                  </h4>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">
                    View your current plan validity, payment status, and renewal actions
                  </p>
                </div>

                <div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border inline-block ${membershipStatus.badgeClass}`}>
                    {membershipStatus.label}
                  </span>
                </div>

                <div className="space-y-1">
                  <h4 className="text-xl font-black text-[#172C30] dark:text-[#EDF7F5]">
                    {activeSubscription ? activeSubscription.plan_name : 'No Active Plan'}
                  </h4>
                  <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                    <span>
                      Expires: {activeSubscription?.end_date ? new Date(activeSubscription.end_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'N/A'}
                    </span>
                  </p>
                </div>

                <div className="pt-4 border-t border-[#DCE8E5] dark:border-[#315057] grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#718589] dark:text-[#8AA4A1] block tracking-wider">PAYMENT STATUS</span>
                    <span className={`text-xs font-bold uppercase inline-block mt-0.5 ${dueAmount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {dueAmount > 0 ? 'DUES PENDING' : 'FULLY PAID'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#718589] dark:text-[#8AA4A1] block tracking-wider">REMAINING DAYS</span>
                    <span className="text-xs font-bold text-[#187F83] dark:text-[#53D6D0] inline-block mt-0.5">
                      {membershipStatus.status === 'ACTIVE' || membershipStatus.status === 'EXPIRING_SOON'
                        ? `${membershipStatus.daysCount} Days`
                        : membershipStatus.daysText}
                    </span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowRenewalModal(true)} 
                className="w-full py-2.5 mt-2 bg-[#123D43] hover:bg-[#187F83] text-white font-bold rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#53D6D0]" />
                <span>Renew Membership</span>
              </button>
            </div>

            {/* Right Card: Classical Library Building Illustration */}
            <div className="p-6 rounded-3xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <svg className="w-48 h-32 mx-auto mb-2 text-[#187F83] dark:text-[#53D6D0]" viewBox="0 0 240 160" fill="none" xmlns="http://www.w3.org/2000/svg">
                <ellipse cx="40" cy="110" rx="30" ry="32" fill="#53D6D0" fillOpacity="0.25" />
                <ellipse cx="30" cy="98" rx="20" ry="24" fill="#187F83" fillOpacity="0.3" />
                <ellipse cx="200" cy="110" rx="30" ry="32" fill="#53D6D0" fillOpacity="0.25" />
                <ellipse cx="210" cy="98" rx="20" ry="24" fill="#187F83" fillOpacity="0.3" />

                <path d="M120 32 L58 64 L182 64 Z" fill="#D8F0EC" stroke="#187F83" strokeWidth="2.5" strokeLinejoin="round" />
                <circle cx="120" cy="52" r="7" fill="#187F83" opacity="0.6" />
                <rect x="54" y="64" width="132" height="10" rx="2" fill="#D8F0EC" stroke="#187F83" strokeWidth="2" />

                <rect x="68" y="74" width="16" height="46" rx="2" fill="#FFFFFF" stroke="#187F83" strokeWidth="2" />
                <rect x="98" y="74" width="16" height="46" rx="2" fill="#FFFFFF" stroke="#187F83" strokeWidth="2" />
                <rect x="126" y="74" width="16" height="46" rx="2" fill="#FFFFFF" stroke="#187F83" strokeWidth="2" />
                <rect x="156" y="74" width="16" height="46" rx="2" fill="#FFFFFF" stroke="#187F83" strokeWidth="2" />

                <rect x="52" y="120" width="136" height="8" rx="2" fill="#D8F0EC" stroke="#187F83" strokeWidth="2" />
                <rect x="42" y="128" width="156" height="8" rx="2" fill="#D8F0EC" stroke="#187F83" strokeWidth="2" />
                <line x1="20" y1="136" x2="220" y2="136" stroke="#187F83" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
              </svg>

              <h4 className="font-extrabold text-base text-[#172C30] dark:text-[#EDF7F5]">
                {membershipStatus.status === 'EXPIRED' ? 'Membership is expired!' : 'Your membership is active!'}
              </h4>
              <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] mt-1 max-w-sm">
                {membershipStatus.status === 'EXPIRED' 
                  ? 'Renew your subscription to regain uninterrupted access to library resources.'
                  : 'Enjoy uninterrupted access to library resources.'}
              </p>
            </div>
          </div>

          {/* Renewal History Table */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4.5 h-4.5 text-[#187F83] dark:text-[#53D6D0]" />
              <h4 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5]">
                Renewal History
              </h4>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#DCE8E5] dark:border-[#315057]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE8E5] dark:border-[#315057] text-[#718589] dark:text-[#8AA4A1] uppercase tracking-wider text-[10px] font-bold bg-[#F4F8F5] dark:bg-[#122429]">
                    <th className="py-3 px-4">Transaction ID</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Membership Plan</th>
                    <th className="py-3 px-4">Payment Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE8E5] dark:divide-[#315057] text-[#526A6D] dark:text-[#B4CAC7]">
                  {payments && payments.length > 0 ? (
                    payments.map((payment: RawReceiptInput) => {
                      const normalized = normalizeStudyNestReceipt(payment, student);
                      const statusBadgeStyle =
                        normalized.statusKey === 'paid'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          : normalized.statusKey === 'partial'
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                            : normalized.statusKey === 'failed'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                              : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
                      const dotColor =
                        normalized.statusKey === 'paid'
                          ? 'bg-emerald-500'
                          : normalized.statusKey === 'partial'
                            ? 'bg-amber-500'
                            : normalized.statusKey === 'failed'
                              ? 'bg-rose-500'
                              : 'bg-slate-500';

                      return (
                        <tr key={payment.id} className="hover:bg-[#F4F8F5]/60 dark:hover:bg-white/5 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#172C30] dark:text-[#EDF7F5]">
                            {normalized.transactionId}
                          </td>
                          <td className="py-3.5 px-4">{normalized.formattedDate}</td>
                          <td className="py-3.5 px-4 font-medium text-[#172C30] dark:text-[#EDF7F5]">
                            {payment.plan_name || activeSubscription?.plan_name || normalized.planName}
                          </td>
                          <td className="py-3.5 px-4 font-semibold">{normalized.paymentMethodLabel}</td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadgeStyle}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                              {normalized.statusLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePreviewReceipt(payment)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-white/10 font-bold transition-all cursor-pointer text-xs"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => printInvoiceReceipt(payment)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-[#123D43] dark:text-[#53D6D0] hover:bg-[#D8F0EC]/30 font-bold transition-all cursor-pointer text-xs"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#718589] dark:text-[#8AA4A1]">
                        No renewal transactions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Payment History & Receipts */}
      {activeTab === 'receipts' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
          <div>
            <h4 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
              Payment History & Receipts
            </h4>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
              View past payments, download official invoices, and print receipts
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 text-xs">
            {receipts.map((receipt) => {
              const normalized = normalizeStudyNestReceipt(receipt, student);
              const badgeClass =
                normalized.statusKey === 'paid'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : normalized.statusKey === 'partial'
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                    : normalized.statusKey === 'failed'
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                      : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';

              return (
                <div
                  key={receipt.id}
                  className="p-4.5 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-all hover:border-[#187F83]/40"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#187F83] dark:text-[#53D6D0]">
                        {normalized.receiptNumber}
                      </span>
                      <span className="text-[10px] bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] px-2 py-0.5 rounded text-[#718589] dark:text-[#8AA4A1] font-mono">
                        TXN: {normalized.transactionId}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${badgeClass}`}>
                        {normalized.statusLabel}
                      </span>
                      {receipt.payment_source && (
                        <span className="text-[10px] bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] px-2 py-0.5 rounded text-[#718589] dark:text-[#8AA4A1] capitalize font-mono">
                          Source: {receipt.payment_source}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                      Amount:{' '}
                      <strong className="text-[#172C30] dark:text-[#EDF7F5] font-extrabold">
                        {formatCurrencyINR(normalized.transactionAmount)}
                      </strong>{' '}
                      via <span className="font-semibold">{normalized.paymentMethodLabel}</span>
                      {normalized.balanceDue > 0 && (
                        <span className="ml-2 text-amber-600 dark:text-amber-400 font-semibold">
                          • Balance Due: {formatCurrencyINR(normalized.balanceDue)}
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-[#718589] dark:text-[#8AA4A1]">
                      Date: {normalized.formattedDate}, {normalized.formattedTime} • {normalized.planName}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => handlePreviewReceipt(receipt)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-white/10 text-[#172C30] dark:text-[#EDF7F5] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                      <span>View Receipt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => printInvoiceReceipt(receipt)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-white/10 text-[#172C30] dark:text-[#EDF7F5] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => printInvoiceReceipt(receipt)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition shadow-md"
                    >
                      <FileDown className="w-3.5 h-3.5 text-[#53D6D0]" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {receipts.length === 0 && (
              <div className="py-12 text-center text-[#718589] dark:text-[#8AA4A1]">
                <Receipt className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs font-medium">No payment receipts found in your records.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Official StudyNest Payment Receipt Modal + A4 Print/PDF Root */}
      <PaymentReceiptModal
        receipt={previewReceipt}
        printReceipt={printReceiptTarget}
        isOpen={Boolean(previewReceipt)}
        onClose={() => setPreviewReceipt(null)}
        onPrint={() => {
          if (previewReceipt) printInvoiceReceipt(previewReceipt);
        }}
        onDownloadPdf={() => {
          if (previewReceipt) printInvoiceReceipt(previewReceipt);
        }}
      />
    </div>
  );
}

export default function StudentPaymentsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-[#718589]">Loading payments...</div>}>
      <StudentPaymentsContent />
    </Suspense>
  );
}
