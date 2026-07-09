'use client';

import React from 'react';
import {
  PlusCircle
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentComplaintsPage() {
  const {
    complaints,
    setShowComplaintModal
  } = useStudentPortal();

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-bold text-white">Complaints Helpdesk</h3>
          <p className="text-xs text-slate-400">File support tickets and monitor resolutions</p>
        </div>
        <button onClick={() => setShowComplaintModal(true)} className="px-3.5 py-1.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-md flex items-center gap-1 cursor-pointer">
          <PlusCircle className="w-4 h-4" />
          <span>Raise Ticket</span>
        </button>
      </div>

      {/* Tickets Table */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <th className="py-3.5 px-4">Title</th>
              <th className="py-3.5 px-4">Description</th>
              <th className="py-3.5 px-4">Date</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Resolution Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-slate-300">
            {complaints.map(item => (
              <tr key={item.id} className="hover:bg-white/2 transition-colors">
                <td className="py-4 px-4 font-bold text-slate-200">{item.title}</td>
                <td className="py-4 px-4 text-slate-400 font-medium max-w-xs truncate" title={item.description}>
                  {item.description}
                </td>
                <td className="py-4 px-4 text-slate-450 font-medium">
                  {new Date(item.created_at).toLocaleDateString()}
                </td>
                <td className="py-4 px-4">
                  <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase inline-block ${
                    item.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-400' :
                    item.status === 'closed' ? 'bg-slate-500/10 text-slate-400' :
                    item.status === 'in_progress' ? 'bg-amber-500/10 text-amber-400 animate-pulse' :
                    'bg-red-500/10 text-red-400'
                  }`}>
                    {item.status}
                  </span>
                </td>
                <td className="py-4 px-4 text-emerald-400 font-bold max-w-xs truncate" title={item.remarks || ''}>
                  {item.remarks || <span className="text-slate-600 font-medium">No remarks yet</span>}
                </td>
              </tr>
            ))}

            {complaints.length === 0 && (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-550 font-medium">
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
