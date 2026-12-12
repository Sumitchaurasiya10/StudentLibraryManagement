'use client';

import React, { useEffect } from 'react';
import { CalendarDays, Calendar, Clock, PlusCircle } from 'lucide-react';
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
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
          Leaves & Absence
        </h3>
        <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
          Apply for temporary absence and view approval workflow status history
        </p>
      </div>

      {/* Form & Table Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        <div className="md:col-span-1 p-5 bg-[#F4F8F5] dark:bg-[#122429] rounded-3xl border border-[#DCE8E5] dark:border-[#315057]/60 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1] flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
            Apply Absence Leave
          </h4>
          {leaveSuccess && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">{leaveSuccess}</p>}
          {leaveError && <p className="text-xs text-red-600 dark:text-red-400 font-bold">{leaveError}</p>}
          
          <form onSubmit={handleRaiseLeaveSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1 font-medium">Start Date</label>
              <input
                type="date"
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, startDate: e.target.value }))}
                required
                className="w-full p-2.5 bg-white dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
              />
            </div>

            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1 font-medium">End Date</label>
              <input
                type="date"
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, endDate: e.target.value }))}
                required
                className="w-full p-2.5 bg-white dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
              />
            </div>

            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1 font-medium">Reason</label>
              <textarea
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm((prev: any) => ({ ...prev, reason: e.target.value }))}
                required
                rows={3}
                placeholder="Exam prep / Vacation / Family emergency..."
                className="w-full p-2.5 bg-white dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
              />
            </div>

            <button 
              type="submit" 
              className="w-full py-2.5 bg-[#123D43] hover:bg-[#187F83] text-white font-bold rounded-xl shadow-md transition-all cursor-pointer"
            >
              Submit Request
            </button>
          </form>
        </div>

        {/* Leaves ledger */}
        <div className="md:col-span-2 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1]">
            Leave Logs & Timeline Status
          </h4>
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {leaveRequests.map(item => (
              <div key={item.id} className="p-4.5 bg-[#F4F8F5] dark:bg-[#122429] rounded-2xl border border-[#DCE8E5] dark:border-[#315057]/60 space-y-3">
                <div className="flex justify-between items-center text-xs flex-wrap gap-2">
                  <div>
                    <p className="font-bold text-[#172C30] dark:text-[#EDF7F5]">
                      Period: {new Date(item.start_date).toLocaleDateString()} - {new Date(item.end_date).toLocaleDateString()}
                    </p>
                    <p className="text-[11px] text-[#526A6D] dark:text-[#B4CAC7] mt-0.5 font-medium">
                      Reason: {item.reason}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                    item.status === 'approved' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' :
                    item.status === 'rejected' ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' :
                    'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                  }`}>
                    {item.status}
                  </span>
                </div>

                {/* Leave Workflow Timeline */}
                {item.history && item.history.length > 0 && (
                  <div className="border-t border-[#DCE8E5] dark:border-[#315057] pt-2.5 text-[10px] space-y-2">
                    <span className="font-bold text-[#718589] dark:text-[#8AA4A1] uppercase tracking-widest block font-mono">
                      Workflow Timeline
                    </span>
                    <div className="space-y-2 pl-3 border-l border-[#DCE8E5] dark:border-[#315057] ml-1">
                      {item.history.map((hist: any) => (
                        <div key={hist.id} className="relative">
                          <div className="absolute -left-[16px] top-1 w-2 h-2 rounded-full bg-[#187F83] dark:bg-[#53D6D0]" />
                          <div className="flex justify-between text-[#172C30] dark:text-[#EDF7F5] font-bold">
                            <span>{hist.action.toUpperCase()} - {hist.user_name}</span>
                            <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] font-normal">{new Date(hist.created_at).toLocaleString()}</span>
                          </div>
                          <p className="text-[#526A6D] dark:text-[#B4CAC7] mt-0.5 font-medium">{hist.comments || 'No comments left.'}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {leaveRequests.length === 0 && (
              <p className="text-xs text-[#718589] dark:text-[#8AA4A1] py-12 text-center">No leaves requested yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
