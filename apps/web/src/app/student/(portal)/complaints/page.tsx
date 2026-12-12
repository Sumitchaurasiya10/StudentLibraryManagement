'use client';

import React from 'react';
import {
  PlusCircle,
  MessageSquare,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentComplaintsPage() {
  const {
    complaints,
    setShowComplaintModal
  } = useStudentPortal();

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
            Complaints Helpdesk
          </h3>
          <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
            File support tickets and monitor branch staff resolutions
          </p>
        </div>
        <button 
          onClick={() => setShowComplaintModal(true)} 
          className="px-4 py-2 bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition"
        >
          <PlusCircle className="w-4 h-4 text-[#53D6D0]" />
          <span>Raise Ticket</span>
        </button>
      </div>

      {/* Tickets Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#DCE8E5] dark:border-[#315057] text-[10px] font-bold text-[#718589] dark:text-[#8AA4A1] uppercase tracking-wider bg-[#F4F8F5] dark:bg-[#122429]">
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Resolution Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE8E5] dark:divide-[#315057] text-[#526A6D] dark:text-[#B4CAC7]">
            {complaints.map(item => (
              <tr key={item.id} className="hover:bg-[#F4F8F5]/60 dark:hover:bg-white/5 transition-colors">
                <td className="py-3.5 px-4 font-bold text-[#172C30] dark:text-[#EDF7F5]">{item.title}</td>
                <td className="py-3.5 px-4 text-[#526A6D] dark:text-[#B4CAC7] font-medium max-w-xs truncate" title={item.description}>
                  {item.description}
                </td>
                <td className="py-3.5 px-4 text-[#718589] dark:text-[#8AA4A1] font-medium">
                  {new Date(item.created_at).toLocaleDateString()}
                </td>
                <td className="py-3.5 px-4">
                  <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase inline-block ${
                    item.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' :
                    item.status === 'closed' ? 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20' :
                    item.status === 'in_progress' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 animate-pulse' :
                    'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                  }`}>
                    {item.status}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-[#187F83] dark:text-[#53D6D0] font-bold max-w-xs truncate" title={item.remarks || ''}>
                  {item.remarks || <span className="text-[#718589] dark:text-[#8AA4A1] font-normal italic">No remarks yet</span>}
                </td>
              </tr>
            ))}

            {complaints.length === 0 && (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#718589] dark:text-[#8AA4A1] font-medium">
                  No complaints or support tickets raised.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
