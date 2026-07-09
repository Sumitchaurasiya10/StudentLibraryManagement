'use client';

import React from 'react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentSubscriptionPage() {
  const {
    activeSubscription,
    setShowRenewalModal
  } = useStudentPortal();

  // Calculate membership values
  const remainingDays = activeSubscription
    ? Math.max(0, Math.ceil((new Date(activeSubscription.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Membership Plans & billing</h3>
        <p className="text-xs text-slate-400">View plan details, pricing, and invoices catalog</p>
      </div>

      {/* Plan Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="p-5 rounded-3xl bg-slate-950/60 border border-white/5 space-y-4">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-mono">Active Plan</span>
          <div className="space-y-1">
            <h4 className="text-lg font-black text-white">{activeSubscription ? activeSubscription.plan_name : 'No Active Plan'}</h4>
            <p className="text-xs text-slate-400">Expires: {activeSubscription ? new Date(activeSubscription.end_date).toLocaleDateString() : 'N/A'}</p>
          </div>
          <div className="pt-2 border-t border-white/5 flex justify-between text-xs text-slate-400">
            <span>Due Amount:</span>
            <span className="text-red-400 font-bold">₹{activeSubscription?.due_amount || '0.00'}</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-slate-950/60 border border-white/5 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-mono">Action</span>
            <p className="text-xs text-slate-400 pt-1 leading-normal">Select a catalog plan to renew or check out your dues instantly.</p>
          </div>
          <button onClick={() => setShowRenewalModal(true)} className="w-full py-2.5 mt-4 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl text-xs hover:opacity-90 transition-all cursor-pointer">
            Renew / Checkout Dues
          </button>
        </div>
      </div>
    </div>
  );
}
