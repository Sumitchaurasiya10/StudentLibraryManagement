'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiClient } from '../../../../../lib/api-client';
import { useAuth } from '../../../../providers';
import { Printer, ArrowLeft, Loader2, IndianRupee, HelpCircle } from 'lucide-react';

export default function PayslipDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payslip, setPayslip] = useState<any>(null);

  useEffect(() => {
    if (id) {
      fetchPayslipDetails();
    }
  }, [id]);

  const fetchPayslipDetails = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await apiClient.get(`/admin/payroll/payslips/${id}`);
      if (res.data.success) {
        setPayslip(res.data.payslip);
      } else {
        setErrorMsg('Failed to load payslip data.');
      }
    } catch (err: any) {
      console.error('Failed to fetch payslip details:', err);
      setErrorMsg(err.response?.data?.message || 'Error occurred while loading payslip.');
    } finally {
      setLoading(false);
    }
  };

  // Trigger print dialog once loaded successfully
  useEffect(() => {
    if (payslip) {
      const timer = setTimeout(() => {
        window.print();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [payslip]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(217,33%,4%)] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <span className="text-xs text-slate-400 font-medium">Fetching salary record details...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !payslip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(217,33%,4%)] text-white p-6">
        <div className="max-w-md w-full p-6 bg-slate-900 border border-white/5 rounded-3xl text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25 flex items-center justify-center mx-auto text-red-400">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold">Failed to load Payslip</h3>
          <p className="text-xs text-slate-400">{errorMsg || 'The payslip record could not be found or you do not have permission to view it.'}</p>
          <button
            onClick={() => router.back()}
            className="w-full py-2 bg-slate-800 border border-white/10 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const baseVal = Number(payslip.base_salary || 0);
  const allowancesVal = Number(payslip.allowances || 0);
  const deductionsVal = Number(payslip.deductions || 0);
  const bonusVal = Number(payslip.bonus || 0);
  const advVal = Number(payslip.advance_deduction || 0);
  const leaveVal = Number(payslip.leave_deduction || 0);
  const netVal = Number(payslip.net_salary || 0);

  const totalEarnings = baseVal + allowancesVal + bonusVal;
  const totalDeductions = deductionsVal + advVal + leaveVal;

  return (
    <div className="min-h-screen bg-[hsl(217,33%,4%)] text-slate-100 font-sans antialiased p-4 md:p-8 print:bg-white print:text-black print:p-0">
      {/* 1. Header Control Bar (Hidden on print) */}
      <div className="max-w-4xl mx-auto mb-6 flex items-center justify-between print:hidden">
        <button
          onClick={() => router.back()}
          className="px-4 py-2 bg-slate-900 border border-white/5 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Console</span>
        </button>

        <button
          onClick={() => window.print()}
          className="px-4 py-2 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-[0_4px_12px_rgba(168,85,247,0.25)] flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Payslip</span>
        </button>
      </div>

      {/* 2. Main Payslip Sheet Container */}
      <div className="max-w-4xl mx-auto bg-slate-900/60 backdrop-blur-xl border border-white/5 rounded-3xl p-6 md:p-10 shadow-2xl space-y-8 print:border-none print:shadow-none print:bg-transparent print:p-0 print:text-black">
        
        {/* Header Block: Logo & Branch info */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-6 border-b border-white/5 print:border-slate-300 print:pb-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary print:bg-black" />
              <span className="text-base font-extrabold tracking-tight text-white uppercase print:text-black">
                {payslip.branch_name || 'StudyNest Study Centre'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 space-y-0.5 font-medium print:text-slate-600">
              <p>{payslip.branch_address || 'Main Branch Study Center & Reading Room'}</p>
              <p>Contact: {payslip.branch_contact || '—'}</p>
              <p className="font-mono text-[10px]">Payslip ID: {payslip.id}</p>
            </div>
          </div>
          <div className="text-right sm:text-right space-y-1">
            <span className="px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 print:border-black print:text-black print:bg-transparent">
              {payslip.status}
            </span>
            <h2 className="text-sm font-bold text-slate-300 print:text-slate-700 mt-2 font-mono uppercase tracking-wider">
              {new Date(payslip.month_year + '-02').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </h2>
            <p className="text-[10px] text-slate-400 print:text-slate-500">Monthly Salary Statement</p>
          </div>
        </div>

        {/* Employee Profile Metadata details */}
        <div className="bg-white/2 border border-white/5 rounded-2xl p-4 md:p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs print:bg-transparent print:border-slate-300 print:rounded-none">
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block print:text-slate-600">Employee Name</span>
            <span className="font-bold text-white print:text-black block">{payslip.employee_name}</span>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block print:text-slate-600">Designation / Role</span>
            <span className="font-semibold text-slate-300 print:text-black block">{payslip.role_name}</span>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block print:text-slate-600">Email Address</span>
            <span className="font-mono text-slate-300 print:text-black block">{payslip.employee_email}</span>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block print:text-slate-600">Contact Number</span>
            <span className="font-mono text-slate-300 print:text-black block">{payslip.employee_mobile || '—'}</span>
          </div>
        </div>

        {/* Financial Earnings and Deductions Breakdowns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Earnings Column */}
          <div className="border border-white/5 rounded-2xl overflow-hidden print:border-slate-300">
            <div className="px-4 py-2.5 bg-white/5 border-b border-white/5 text-[10px] font-bold uppercase tracking-wider text-primary print:text-black print:bg-slate-100 print:border-slate-300">
              Earnings & Additions
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <tbody className="divide-y divide-white/5 font-medium text-slate-300 print:divide-slate-200 print:text-black">
                <tr>
                  <td className="p-3">Base Basic Salary</td>
                  <td className="p-3 text-right font-mono">₹{baseVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="p-3">All Allowances (HRA/Medical)</td>
                  <td className="p-3 text-right font-mono">₹{allowancesVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="p-3">Performance Incentives & Bonus</td>
                  <td className="p-3 text-right font-mono">₹{bonusVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr className="font-bold text-white print:text-black bg-white/2">
                  <td className="p-3">Gross Earnings</td>
                  <td className="p-3 text-right font-mono">₹{totalEarnings.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Deductions Column */}
          <div className="border border-white/5 rounded-2xl overflow-hidden print:border-slate-300">
            <div className="px-4 py-2.5 bg-white/5 border-b border-white/5 text-[10px] font-bold uppercase tracking-wider text-accent-pink print:text-black print:bg-slate-100 print:border-slate-300">
              Deductions & Adjustments
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <tbody className="divide-y divide-white/5 font-medium text-slate-300 print:divide-slate-200 print:text-black">
                <tr>
                  <td className="p-3">Standard Deductions (PF/Tax)</td>
                  <td className="p-3 text-right font-mono text-red-400 print:text-black">₹{deductionsVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="p-3">
                    Leave Adjustments
                    {payslip.unpaid_leaves > 0 && (
                      <span className="text-[10px] text-slate-500 print:text-slate-600 block">({payslip.unpaid_leaves} unpaid leaves logged)</span>
                    )}
                  </td>
                  <td className="p-3 text-right font-mono text-red-400 print:text-black">₹{leaveVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td className="p-3">Salary Advance Recovery</td>
                  <td className="p-3 text-right font-mono text-red-400 print:text-black">₹{advVal.toLocaleString('en-IN')}</td>
                </tr>
                <tr className="font-bold text-white print:text-black bg-white/2">
                  <td className="p-3">Gross Deductions</td>
                  <td className="p-3 text-right font-mono">₹{totalDeductions.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bank & Disbursal details */}
        <div className="border border-white/5 rounded-2xl p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs print:border-slate-300 print:rounded-none">
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider block print:text-black">Disbursal Account Info</span>
            {payslip.bank_name ? (
              <div className="grid grid-cols-2 gap-y-1.5 font-medium text-slate-300 print:text-black">
                <span className="text-slate-500">Bank Channel:</span>
                <span>{payslip.bank_name}</span>
                <span className="text-slate-500">Account No:</span>
                <span className="font-mono">{payslip.account_number}</span>
                <span className="text-slate-500">IFSC Routing:</span>
                <span className="font-mono">{payslip.ifsc_code}</span>
                <span className="text-slate-500">Permanent PAN:</span>
                <span className="font-mono">{payslip.pan_number || '—'}</span>
              </div>
            ) : (
              <p className="text-slate-500 italic">No direct bank details mapped during setup profile.</p>
            )}
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider block print:text-black">Payment Record details</span>
            <div className="grid grid-cols-2 gap-y-1.5 font-medium text-slate-300 print:text-black">
              <span className="text-slate-500">Payment Mode:</span>
              <span className="uppercase">{payslip.payment_mode || '—'}</span>
              <span className="text-slate-500">Disbursed On:</span>
              <span className="font-mono">{payslip.payment_date ? new Date(payslip.payment_date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</span>
              <span className="text-slate-500">Processed By:</span>
              <span>{payslip.processed_by_name || 'System'}</span>
              <span className="text-slate-500">Authorized By:</span>
              <span>{payslip.approved_by_name || '—'}</span>
            </div>
          </div>
        </div>

        {/* Net Salary Highlight Box */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-primary/10 to-accent-pink/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:bg-slate-100 print:border-slate-300 print:text-black">
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block print:text-slate-700">Net Take-Home Salary Payable</span>
            <p className="text-[11px] text-slate-500 print:text-slate-600 mt-0.5">Calculated Net = Gross Earnings - Gross Deductions</p>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black text-white tracking-tight flex items-center justify-end gap-1.5 print:text-black font-mono">
              <IndianRupee className="w-5 h-5 text-primary print:text-black shrink-0" />
              {netVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Payslip Remarks notes */}
        {payslip.remarks && (
          <div className="text-xs space-y-1 text-slate-400 print:text-slate-600 font-medium">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Office Ledger Remarks:</span>
            <p className="italic">{payslip.remarks}</p>
          </div>
        )}

        {/* Footer Signature boxes (Only shows when printing) */}
        <div className="hidden print:grid grid-cols-2 gap-12 pt-16 text-center text-xs text-slate-700">
          <div className="space-y-1">
            <div className="border-t border-slate-300 pt-2" />
            <p className="font-bold">Employee Signature</p>
            <p className="text-[10px] text-slate-500">Date: _________________</p>
          </div>
          <div className="space-y-1">
            <div className="border-t border-slate-300 pt-2" />
            <p className="font-bold">Authorized Signatory</p>
            <p className="text-[10px] text-slate-500">{payslip.approved_by_name || 'StudyNest Administration'}</p>
          </div>
        </div>

        {/* System verification stamp */}
        <div className="text-center text-[10px] text-slate-500 pt-6 border-t border-white/5 print:border-slate-300 print:text-slate-500">
          This is an electronically generated statement and does not require a physical signature.
        </div>
      </div>
    </div>
  );
}
