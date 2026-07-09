'use client';

import React, { useEffect } from 'react';
import {
  Printer,
  FileDown
} from 'lucide-react';
import { apiClient } from '../../../../lib/api-client';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentReceiptsPage() {
  const {
    student,
    receipts,
    fetchReceipts
  } = useStudentPortal();

  useEffect(() => {
    fetchReceipts();
  }, []);

  const printInvoiceReceipt = (payment: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>LibrarySaaS Invoice Receipt</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; }
            .receipt-box { max-width: 600px; margin: auto; border: 1px solid #eee; padding: 30px; border-radius: 10px; box-shadow: 0 0 10px rgba(0,0,0,0.05); }
            h2 { color: #8b5cf6; margin-top: 0; }
            .meta-row { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 13px; color: #666; }
            .details-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            .details-table th, .details-table td { border-bottom: 1px solid #eee; padding: 12px; text-align: left; }
            .details-table th { background: #f9f9f9; font-weight: bold; }
            .total-row { font-size: 18px; font-weight: bold; color: #8b5cf6; text-align: right; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="receipt-box">
            <h2>LibrarySaaS Receipt</h2>
            <div class="meta-row">
              <div>
                <strong>Transaction/Receipt:</strong> ${payment.transaction_id || 'N/A'}<br/>
                <strong>Date:</strong> ${new Date(payment.payment_date).toLocaleDateString()}
              </div>
              <div style="text-align: right;">
                <strong>Student:</strong> ${student?.name}<br/>
                <strong>ID:</strong> ${student?.student_id_card}
              </div>
            </div>
            <table class="details-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Membership Subscription renewal plan - ${payment.plan_name || 'N/A'}</td>
                  <td>₹${Number(payment.amount).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
            <div class="total-row">Total Paid: ₹${Number(payment.amount).toLocaleString()}</div>
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Receipt Center</h3>
        <p className="text-xs text-slate-400">View, print, and download your billing receipts & membership card</p>
      </div>

      <div className="grid grid-cols-1 gap-4 text-xs">
        {receipts.map((receipt) => (
          <div key={receipt.id} className="p-4 rounded-2xl bg-white/2 border border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-amber-450">{receipt.receipt_number}</span>
                <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-slate-405 font-mono">TXN: {receipt.transaction_id || 'N/A'}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold capitalize ${
                  receipt.payment_source === 'self' ? 'bg-indigo-950/80 text-indigo-400 border border-indigo-500/20' :
                  receipt.payment_source === 'employee' ? 'bg-amber-950/80 text-amber-400 border border-amber-500/20' :
                  'bg-emerald-950/80 text-emerald-400 border border-emerald-500/20'
                }`}>
                  Source: {receipt.payment_source || 'self'}
                </span>
              </div>
              <p className="text-xs text-slate-350">Amount: <strong className="text-slate-200 font-extrabold">₹{Number(receipt.amount).toLocaleString()}</strong> via {receipt.payment_method?.toUpperCase()}</p>
              <p className="text-[10px] text-slate-500">Date: {new Date(receipt.payment_date).toLocaleString()}</p>
            </div>
            
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={() => printInvoiceReceipt({
                  transaction_id: receipt.transaction_id || receipt.receipt_number,
                  payment_date: receipt.payment_date,
                  amount: receipt.amount,
                  plan_name: `Receipt Ref: ${receipt.receipt_number}`
                })}
                className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-all"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    const dlRes = await apiClient.get(`/student-portal/receipts/${receipt.id}/download`);
                    window.open(dlRes.data.downloadUrl || `/receipts/${receipt.id}.pdf`, '_blank');
                  } catch (err) {
                    console.error('Failed to trigger download:', err);
                    printInvoiceReceipt({
                      transaction_id: receipt.transaction_id || receipt.receipt_number,
                      payment_date: receipt.payment_date,
                      amount: receipt.amount,
                      plan_name: `Receipt Ref: ${receipt.receipt_number}`
                    });
                  }
                }}
                className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-all shadow-md"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        ))}

        {receipts.length === 0 && (
          <p className="text-xs text-slate-550 py-12 text-center">No payment receipts found in your records.</p>
        )}
      </div>
    </div>
  );
}
