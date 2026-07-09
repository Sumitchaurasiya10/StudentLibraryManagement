'use client';

import React, { useEffect } from 'react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentLeavesPage() {
  const {
    leaveSuccess,
    leaveError,
    leaveForm,
    setLeaveForm,
    handleRaiseLeaveSubmit,
    leaveRequests,
    fetchLeavesPortal
  } = useStudentPortal();

  useEffect(() => {
    fetchLeavesPortal();
  }, []);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Leaves & Absence</h3>
        <p className="text-xs text-slate-400">Apply for temporary absence and view approval workflow status history</p>
      </div>

      {/* Form & Table Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        <div className="md:col-span-1 p-5 bg-slate-950/60 rounded-3xl border border-white/5 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Apply Absence Leave</h4>
          {leaveSuccess && <p className="text-xs text-emerald-400 font-bold">{leaveSuccess}</p>}
          {leaveError && <p className="text-xs text-red-400 font-bold">{leaveError}</p>}
          
          <form onSubmit={handleRaiseLeaveSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Start Date</label>
              <input
                type="date"
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, startDate: e.target.value }))}
                required
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-350 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">End Date</label>
              <input
                type="date"
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, endDate: e.target.value }))}
                required
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-350 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-medium">Reason</label>
              <textarea
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, reason: e.target.value }))}
                required
                rows={2}
                placeholder="Exam prep / Vacation / Family emergency..."
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-350 focus:outline-none"
              />
            </div>

            <button type="submit" className="w-full py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl hover:opacity-90 transition-all cursor-pointer">
              Submit Request
            </button>
          </form>
        </div>

        {/* Leaves ledger */}
        <div className="md:col-span-2 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Leave Logs & Timeline Status</h4>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {leaveRequests.map(item => (
              <div key={item.id} className="p-4 bg-slate-950/60 rounded-2xl border border-white/5 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <p className="font-bold text-white">Period: {new Date(item.start_date).toLocaleDateString()} - {new Date(item.end_date).toLocaleDateString()}</p>
                    <p className="text-[10px] text-slate-450 mt-0.5 font-medium">Reason: {item.reason}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                    item.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                    item.status === 'rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                    'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                  }`}>
                    {item.status}
                  </span>
                </div>

                {/* Leave Workflow Timeline */}
                {item.history && item.history.length > 0 && (
                  <div className="border-t border-white/5 pt-2 text-[10px] space-y-2">
                    <span className="font-bold text-slate-500 uppercase tracking-widest block font-mono">Workflow Timeline</span>
                    <div className="space-y-2 pl-2 border-l border-white/10 ml-1">
                      {item.history.map((hist: any) => (
                        <div key={hist.id} className="relative">
                          <div className="absolute -left-[11px] top-1 w-1.5 h-1.5 rounded-full bg-primary" />
                          <div className="flex justify-between text-slate-350 font-bold">
                            <span>{hist.action.toUpperCase()} - {hist.user_name}</span>
                            <span className="text-[9px] text-slate-550 font-normal">{new Date(hist.created_at).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-500 mt-0.5 font-medium">{hist.comments || 'No comments left.'}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {leaveRequests.length === 0 && (
              <p className="text-xs text-slate-550 py-12 text-center">No leaves requested yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
