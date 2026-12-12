'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  GraduationCap,
  Building2,
  MapPin,
  Phone,
  ReceiptText,
  Fingerprint,
  CalendarDays,
  Clock,
  UserRound,
  Contact,
  CreditCard,
  CalendarCheck,
  Armchair,
  Package,
  BadgePercent,
  Calculator,
  Wallet,
  CircleCheck,
  AlertCircle,
  ShieldCheck,
  FileText,
  Smartphone,
  Banknote,
  Landmark,
  Printer,
  FileDown,
  X,
} from 'lucide-react';
import { StudyNestMark } from '../brand/StudyNestLogo';
import {
  NormalizedStudyNestReceipt,
  ReceiptPaymentStatusKey,
  formatCurrencyINR,
} from './receiptUtils';

const LIGHT_RECEIPT_THEME_VARS: React.CSSProperties = {
  ['--background' as string]: '#FFFFFF',
  ['--secondary-bg' as string]: '#EDF4F2',
  ['--surface' as string]: '#FFFFFF',
  ['--surface-secondary' as string]: '#EDF4F2',
  ['--text-primary' as string]: '#172D35',
  ['--text-secondary' as string]: '#526A6D',
  ['--text-muted' as string]: '#718589',
  ['--border' as string]: '#DCEBE6',
  colorScheme: 'light',
};

function PaymentStatusBadge({
  statusKey,
  label,
}: {
  statusKey: ReceiptPaymentStatusKey;
  label: string;
}) {
  if (statusKey === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E6F7F0] text-[#117A54] border border-[#B7E7D3]">
        <CircleCheck className="w-3.5 h-3.5 text-[#16866B] shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (statusKey === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3E6] text-[#B45309] border border-[#FAD6A5]">
        <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (statusKey === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEECEC] text-[#B91C1C] border border-[#FECACA]">
        <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]">
      <Clock className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
      <span>{label}</span>
    </span>
  );
}

function PaymentModeIcon({ mode }: { mode: string }) {
  const normalized = mode.toLowerCase();
  if (normalized === 'upi') return <Smartphone className="w-4 h-4 text-[#168B89] shrink-0" />;
  if (normalized === 'cash') return <Banknote className="w-4 h-4 text-[#168B89] shrink-0" />;
  if (normalized === 'bank_transfer' || normalized === 'net_banking') {
    return <Landmark className="w-4 h-4 text-[#168B89] shrink-0" />;
  }
  if (normalized === 'cheque') return <FileText className="w-4 h-4 text-[#168B89] shrink-0" />;
  return <CreditCard className="w-4 h-4 text-[#168B89] shrink-0" />;
}

/**
 * Pure white, StudyNest-branded receipt document rendered identically for
 * on-screen preview, Print, and Download PDF.
 */
export function StudyNestReceiptDocument({ receipt }: { receipt: NormalizedStudyNestReceipt }) {
  return (
    <div
      style={LIGHT_RECEIPT_THEME_VARS}
      className="studynest-receipt-doc bg-white text-[#172D35] border border-[#DCEBE6] rounded-2xl overflow-hidden shadow-sm max-w-[720px] mx-auto font-sans"
    >
      {/* Top StudyNest Accent Strip */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#124F52] via-[#168B89] to-[#55D0C6]" />

      <div className="p-5 sm:p-6 space-y-4">
        {/* 1. Professional Receipt Header */}
        <header className="studynest-no-break flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-[#DCEBE6]">
          <div className="flex items-start gap-3">
            <StudyNestMark className="w-11 h-11 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[#124F52]">
                  StudyNest
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#EDF4F2] text-[#124F52] border border-[#C8EBE5]">
                  <GraduationCap className="w-3 h-3 text-[#168B89]" />
                  Official Statement
                </span>
              </div>
              <h2 className="text-base font-bold text-[#172D35] mt-0.5 leading-snug">
                Payment Receipt
              </h2>
              <p className="text-[11px] text-[#526A6D]">Official Transaction Statement</p>
            </div>
          </div>

          <div className="sm:text-right space-y-1 text-[11px] text-[#526A6D] max-w-xs">
            <div className="flex sm:justify-end items-center gap-1.5 font-bold text-[#124F52] text-xs">
              <Building2 className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
              <span>{receipt.branchName}</span>
            </div>
            {receipt.branchAddress && (
              <div className="flex sm:justify-end items-start gap-1.5 leading-snug">
                <MapPin className="w-3.5 h-3.5 text-[#168B89] shrink-0 mt-0.5" />
                <span>{receipt.branchAddress}</span>
              </div>
            )}
            {receipt.branchContact && (
              <div className="flex sm:justify-end items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                <span>{receipt.branchContact}</span>
              </div>
            )}
          </div>
        </header>

        {/* 2. Receipt & Transaction Details (Two-Column Layout) */}
        <section className="studynest-no-break grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F6FBFA] border border-[#DCEBE6] text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <ReceiptText className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Receipt Ref No.
              </span>
              <span className="font-mono font-bold text-[#124F52]">{receipt.receiptNumber}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <Fingerprint className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Transaction ID
              </span>
              <span className="font-mono font-semibold text-[#172D35]">{receipt.transactionId}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <CalendarDays className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Payment Date
              </span>
              <span className="font-semibold text-[#172D35]">{receipt.formattedDate}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Payment Time
              </span>
              <span className="font-semibold text-[#172D35]">{receipt.formattedTime}</span>
            </div>
          </div>

          <div className="space-y-2 sm:border-l sm:border-[#DCEBE6] sm:pl-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <UserRound className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Student Name
              </span>
              <span className="font-bold text-[#172D35] text-right">{receipt.studentName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <Contact className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Student ID
              </span>
              <span className="font-mono font-semibold text-[#124F52]">{receipt.studentIdCard}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <CreditCard className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Payment Method
              </span>
              <span className="font-semibold text-[#172D35]">{receipt.paymentMethodLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#526A6D] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-[#168B89] shrink-0" />
                Payment Status
              </span>
              <PaymentStatusBadge statusKey={receipt.statusKey} label={receipt.statusLabel} />
            </div>
          </div>
        </section>

        {/* 3. Student & Membership Details */}
        <section className="studynest-no-break rounded-xl border border-[#DCEBE6] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#E7F5F1] pb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#124F52] flex items-center gap-1.5">
              <UserRound className="w-3.5 h-3.5 text-[#168B89]" />
              Student &amp; Membership Details
            </h3>
            {receipt.assignedSeatNumber && (
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#EDF4F2] text-[#124F52] border border-[#C8EBE5]">
                Seat {receipt.assignedSeatNumber}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                <UserRound className="w-3 h-3 text-[#168B89]" /> Student Name
              </span>
              <p className="font-bold text-[#172D35] mt-0.5">{receipt.studentName}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                <Contact className="w-3 h-3 text-[#168B89]" /> Student ID
              </span>
              <p className="font-mono font-semibold text-[#172D35] mt-0.5">{receipt.studentIdCard}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                <Package className="w-3 h-3 text-[#168B89]" /> Subscription Plan
              </span>
              <p className="font-semibold text-[#172D35] mt-0.5">
                {receipt.planName}
                <span className="text-[10px] text-[#526A6D] font-normal ml-1">
                  ({receipt.durationMonths} {receipt.durationMonths === 1 ? 'Month' : 'Months'})
                </span>
              </p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                <Armchair className="w-3 h-3 text-[#168B89]" /> Seat Type
              </span>
              <p className="font-semibold text-[#172D35] mt-0.5">
                {receipt.seatTypeName || 'Standard Study Desk'}
              </p>
            </div>
            {receipt.startDateFormatted && (
              <div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                  <CalendarCheck className="w-3 h-3 text-[#168B89]" /> Start Date
                </span>
                <p className="font-semibold text-[#172D35] mt-0.5">{receipt.startDateFormatted}</p>
              </div>
            )}
            {receipt.endDateFormatted && (
              <div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                  <CalendarCheck className="w-3 h-3 text-[#168B89]" /> End Date
                </span>
                <p className="font-semibold text-[#172D35] mt-0.5">{receipt.endDateFormatted}</p>
              </div>
            )}
            <div className={!receipt.startDateFormatted && !receipt.endDateFormatted ? 'col-span-2 sm:col-span-1' : ''}>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#718589] flex items-center gap-1">
                <Building2 className="w-3 h-3 text-[#168B89]" /> Branch Name
              </span>
              <p className="font-semibold text-[#172D35] mt-0.5">{receipt.branchName}</p>
            </div>
          </div>
        </section>

        {/* 4. Itemized Amount Breakdown (Aligned with Collect Fee Desk Invoice Preview) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#124F52] flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-[#168B89]" />
              Itemized Amount Breakdown
            </h3>
            {receipt.isMultiPayment && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF4F2] text-[#124F52] border border-[#C8EBE5]">
                Installment Payment Statement
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[#DCEBE6] overflow-hidden">
            <table className="studynest-receipt-table w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#EDF4F2] text-[#124F52]">
                  <th className="py-2.5 px-3.5 text-left text-[11px] font-bold uppercase tracking-wider">
                    Particulars
                  </th>
                  <th className="py-2.5 px-3.5 text-right text-[11px] font-bold uppercase tracking-wider">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F5F1] bg-white">
                {/* Subscription Plan Line */}
                <tr className="studynest-no-break">
                  <td className="py-2.5 px-3.5 text-[#172D35] font-medium">
                    <span>{receipt.planName} Subscription</span>
                    <span className="block text-[10px] text-[#718589]">
                      Membership duration: {receipt.durationMonths}{' '}
                      {receipt.durationMonths === 1 ? 'month' : 'months'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-[#172D35] align-top">
                    {formatCurrencyINR(receipt.planPrice)}
                  </td>
                </tr>

                {/* Individual Seat Type Add-on Lines */}
                {receipt.addons.map((addon, idx) => (
                  <tr key={`${addon.name}-${idx}`} className="studynest-no-break">
                    <td className="py-2.5 px-3.5 text-[#172D35] font-medium">
                      <span>{addon.name} (Add-on)</span>
                      <span className="block text-[10px] text-[#718589]">
                        {formatCurrencyINR(addon.monthlyRate)}/month × {addon.months}{' '}
                        {addon.months === 1 ? 'month' : 'months'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-[#172D35] align-top">
                      {formatCurrencyINR(addon.amount)}
                    </td>
                  </tr>
                ))}

                {/* Fine if explicitly recorded */}
                {receipt.fineAmount > 0 && (
                  <tr className="studynest-no-break">
                    <td className="py-2.5 px-3.5 text-[#172D35] font-medium">Late / Fine Charges</td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-[#172D35]">
                      {formatCurrencyINR(receipt.fineAmount)}
                    </td>
                  </tr>
                )}

                {/* Previous Pending Dues Cleared if explicitly bundled in online checkout */}
                {receipt.previousDuesCleared > 0 && (
                  <tr className="studynest-no-break">
                    <td className="py-2.5 px-3.5 text-[#172D35] font-medium">
                      Previous Pending Dues Cleared
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-[#172D35]">
                      {formatCurrencyINR(receipt.previousDuesCleared)}
                    </td>
                  </tr>
                )}

                {/* Subtotal */}
                <tr className="studynest-no-break bg-[#FAFDFC]">
                  <td className="py-2 px-3.5 font-semibold text-[#526A6D]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-[#168B89]" />
                      Subtotal
                    </span>
                  </td>
                  <td className="py-2 px-3.5 text-right font-mono font-bold text-[#172D35]">
                    {formatCurrencyINR(receipt.subtotal)}
                  </td>
                </tr>

                {/* Discount */}
                <tr className="studynest-no-break">
                  <td className="py-2 px-3.5 font-medium text-[#526A6D]">
                    <span className="inline-flex items-center gap-1.5">
                      <BadgePercent className="w-3.5 h-3.5 text-[#168B89]" />
                      Discount
                    </span>
                  </td>
                  <td
                    className={`py-2 px-3.5 text-right font-mono font-semibold ${
                      receipt.discount > 0 ? 'text-[#B91C1C]' : 'text-[#526A6D]'
                    }`}
                  >
                    -{formatCurrencyINR(receipt.discount)}
                  </td>
                </tr>

                {/* Total Payable */}
                <tr className="studynest-no-break bg-[#EDF4F2]">
                  <td className="py-2.5 px-3.5 font-bold text-[#124F52] text-[13px]">
                    Total Payable
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-extrabold text-[#124F52] text-[13px]">
                    {formatCurrencyINR(receipt.totalPayable)}
                  </td>
                </tr>

                {/* Multi-payment breakdown vs single payment */}
                {receipt.isMultiPayment ? (
                  <>
                    {receipt.priorPaidAmount > 0 && (
                      <tr className="studynest-no-break">
                        <td className="py-2 px-3.5 text-[#526A6D] font-medium">
                          Previously Paid (Earlier Installments)
                        </td>
                        <td className="py-2 px-3.5 text-right font-mono font-semibold text-[#526A6D]">
                          {formatCurrencyINR(receipt.priorPaidAmount)}
                        </td>
                      </tr>
                    )}
                    <tr className="studynest-no-break">
                      <td className="py-2 px-3.5 font-bold text-[#117A54]">
                        <span className="inline-flex items-center gap-1.5">
                          <Wallet className="w-3.5 h-3.5 text-[#16866B]" />
                          Amount Paid (This Transaction)
                        </span>
                      </td>
                      <td className="py-2 px-3.5 text-right font-mono font-bold text-[#117A54]">
                        {formatCurrencyINR(receipt.transactionAmount)}
                      </td>
                    </tr>
                    <tr className="studynest-no-break bg-[#F6FBFA]">
                      <td className="py-2 px-3.5 text-[#172D35] font-semibold">
                        Cumulative Paid (Through This Receipt)
                      </td>
                      <td className="py-2 px-3.5 text-right font-mono font-bold text-[#172D35]">
                        {formatCurrencyINR(receipt.cumulativePaidAmount)}
                      </td>
                    </tr>
                  </>
                ) : (
                  <tr className="studynest-no-break">
                    <td className="py-2 px-3.5 font-bold text-[#117A54]">
                      <span className="inline-flex items-center gap-1.5">
                        <Wallet className="w-3.5 h-3.5 text-[#16866B]" />
                        Amount Paid
                      </span>
                    </td>
                    <td className="py-2 px-3.5 text-right font-mono font-bold text-[#117A54]">
                      {formatCurrencyINR(receipt.transactionAmount)}
                    </td>
                  </tr>
                )}

                {/* Balance Due */}
                <tr className="studynest-no-break">
                  <td className="py-2 px-3.5 font-bold text-[#172D35]">
                    Balance Due
                    {receipt.isMultiPayment &&
                      receipt.balanceDue > 0 &&
                      receipt.currentInvoiceBalanceDue === 0 && (
                        <span className="block text-[10px] font-normal text-[#526A6D]">
                          Current subscription balance settled in later payment (Current Due: ₹0)
                        </span>
                      )}
                  </td>
                  <td
                    className={`py-2 px-3.5 text-right font-mono font-extrabold ${
                      receipt.balanceDue > 0 ? 'text-[#B45309]' : 'text-[#124F52]'
                    }`}
                  >
                    {formatCurrencyINR(receipt.balanceDue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Prominent Payment Summary Strip */}
        <section className="studynest-no-break grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F2F9F6] border border-[#C8EBE5]">
          <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCEBE6]">
            <span className="text-[9px] uppercase tracking-wider font-bold text-[#718589] block">
              Total Payable
            </span>
            <span className="text-sm font-extrabold font-mono text-[#124F52] mt-0.5 block">
              {formatCurrencyINR(receipt.totalPayable)}
            </span>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCEBE6]">
            <span className="text-[9px] uppercase tracking-wider font-bold text-[#718589] block">
              {receipt.isMultiPayment ? 'This Txn / Total Paid' : 'Amount Paid'}
            </span>
            <span className="text-sm font-extrabold font-mono text-[#117A54] mt-0.5 block">
              {formatCurrencyINR(receipt.transactionAmount)}
              {receipt.isMultiPayment && (
                <span className="text-[10px] font-semibold text-[#526A6D] ml-1">
                  / {formatCurrencyINR(receipt.cumulativePaidAmount)}
                </span>
              )}
            </span>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCEBE6]">
            <span className="text-[9px] uppercase tracking-wider font-bold text-[#718589] block">
              Balance Due
            </span>
            <span
              className={`text-sm font-extrabold font-mono mt-0.5 block ${
                receipt.balanceDue > 0 ? 'text-[#B45309]' : 'text-[#172D35]'
              }`}
            >
              {formatCurrencyINR(receipt.balanceDue)}
            </span>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCEBE6] flex flex-col justify-between">
            <span className="text-[9px] uppercase tracking-wider font-bold text-[#718589] block">
              Status
            </span>
            <div className="mt-1">
              <PaymentStatusBadge statusKey={receipt.statusKey} label={receipt.statusLabel} />
            </div>
          </div>
        </section>

        {/* 6. Payment Mode & Conditional Remarks */}
        <section className="studynest-no-break space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F6FBFA] border border-[#DCEBE6]">
            <div className="flex items-center gap-2">
              <PaymentModeIcon mode={receipt.paymentMethodCode} />
              <span className="text-[#526A6D] font-medium">Payment Mode:</span>
              <span className="font-bold text-[#172D35]">{receipt.paymentMethodLabel}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#124F52] px-2.5 py-0.5 rounded-full bg-white border border-[#DCEBE6]">
              {receipt.paymentSourceLabel}
            </span>
          </div>

          {receipt.remarks && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#FAFDFC] border border-[#DCEBE6]">
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#526A6D] flex items-center gap-1.5 mb-1">
                <FileText className="w-3.5 h-3.5 text-[#168B89]" />
                Remarks / Notes
              </span>
              <p className="text-xs text-[#172D35] leading-relaxed">{receipt.remarks}</p>
            </div>
          )}
        </section>

        {/* 7. Professional StudyNest Footer */}
        <footer className="studynest-no-break pt-3 border-t border-[#DCEBE6] text-center space-y-1">
          <p className="text-xs font-bold text-[#124F52] inline-flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#168B89]" />
            <span>Thank you for choosing StudyNest!</span>
          </p>
          {(receipt.branchContact || receipt.supportEmail) && (
            <p className="text-[11px] text-[#526A6D]">
              {receipt.branchContact ? `Branch Contact: ${receipt.branchContact}` : ''}
              {receipt.branchContact && receipt.supportEmail ? '  •  ' : ''}
              {receipt.supportEmail ? `Support: ${receipt.supportEmail}` : ''}
            </p>
          )}
          <p className="text-[10px] text-[#718589]">
            This is a computer-generated receipt and does not require a signature.
          </p>
        </footer>
      </div>
    </div>
  );
}

/**
 * Interactive Preview Modal + Portal Print Root so Screen Preview, Print,
 * and Download PDF render the exact same StudyNest Receipt Document.
 */
const emptySubscribe = () => () => {};

export function PaymentReceiptModal({
  receipt,
  printReceipt,
  isOpen,
  onClose,
  onPrint,
  onDownloadPdf,
}: {
  receipt: NormalizedStudyNestReceipt | null;
  printReceipt: NormalizedStudyNestReceipt | null;
  isOpen: boolean;
  onClose: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activePrintTarget = printReceipt || (isOpen ? receipt : null);

  return (
    <>
      {isOpen && receipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="StudyNest Payment Receipt Preview"
        >
          <div
            onClick={onClose}
            className="absolute inset-0 bg-[#0D1E22]/70 backdrop-blur-xs"
          />

          <div className="relative w-full max-w-[780px] max-h-[92vh] bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Control Bar (hidden in print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white dark:bg-[#193138] border-b border-[#DCE8E5] dark:border-[#315057] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] text-[#168B89] dark:text-[#53D6D0] flex items-center justify-center">
                  <ReceiptText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#172C30] dark:text-[#EDF7F5] leading-tight">
                    Payment Receipt Preview
                  </h3>
                  <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] font-mono">
                    {receipt.receiptNumber}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPrint}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-white/10 text-[#172C30] dark:text-[#EDF7F5] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Printer className="w-3.5 h-3.5 text-[#168B89] dark:text-[#53D6D0]" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadPdf}
                  className="px-3.5 py-2 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#53D6D0]" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close receipt preview"
                  className="w-8 h-8 rounded-xl bg-[#EDF4F2] dark:bg-[#203A41] text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white flex items-center justify-center cursor-pointer transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable White Paper Receipt Sheet */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <StudyNestReceiptDocument receipt={receipt} />
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Body-Level Print Portal (Active Only in @media print) */}
      {mounted &&
        activePrintTarget &&
        createPortal(
          <div id="studynest-print-root">
            <StudyNestReceiptDocument receipt={activePrintTarget} />
          </div>,
          document.body
        )}
    </>
  );
}
