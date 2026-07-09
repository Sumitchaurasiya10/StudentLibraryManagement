'use client';

import React, { useEffect } from 'react';
import {
  Trash2,
  RefreshCw
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentSeatsPage() {
  const {
    seatChangeSuccess,
    seatChangeError,
    seatChangeForm,
    setSeatChangeForm,
    handleRaiseSeatChangeSubmit,
    availableSeats,
    waitingSuccess,
    waitingError,
    waitingForm,
    setWaitingForm,
    handleJoinWaitingList,
    seatTypes,
    seatLayout,
    seatChangeRequests,
    fetchSeatChangesPortal,
    fetchWaitingListInfo
  } = useStudentPortal();

  useEffect(() => {
    fetchSeatChangesPortal();
    fetchWaitingListInfo();
  }, []);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Seat Migration</h3>
        <p className="text-xs text-slate-400">Request seat changes or join waiting queue for preferred seat configurations</p>
      </div>

      {/* Form & Queue Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Seat Change Request Form */}
        <div className="p-5 bg-slate-950/60 rounded-3xl border border-white/5 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Request Seat Change</h4>
          {seatChangeSuccess && <p className="text-xs text-emerald-400 font-bold">{seatChangeSuccess}</p>}
          {seatChangeError && <p className="text-xs text-red-400 font-bold">{seatChangeError}</p>}
          
          <form onSubmit={handleRaiseSeatChangeSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1.5 font-medium">Select Preferred Seat (Optional)</label>
              <select 
                value={seatChangeForm.requestedSeatId}
                onChange={(e) => setSeatChangeForm((prev: any) => ({ ...prev, requestedSeatId: e.target.value }))}
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
              >
                <option value="">-- Let Admin choose best --</option>
                {availableSeats.map(s => (
                  <option key={s.id} value={s.id}>{s.seat_number} - {s.seat_type_name} (₹{s.base_price}/mo)</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1.5 font-medium">Reason for request</label>
              <textarea
                value={seatChangeForm.reason}
                onChange={(e) => setSeatChangeForm((prev: any) => ({ ...prev, reason: e.target.value }))}
                required
                rows={3}
                placeholder="Explain why you wish to migrate seats..."
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
              />
            </div>

            <button type="submit" className="w-full py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl hover:opacity-90 transition-all cursor-pointer">
              Submit Transfer Request
            </button>
          </form>
        </div>

        {/* Waiting List Queue Join */}
        <div className="p-5 bg-slate-950/60 rounded-3xl border border-white/5 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Join Waiting Queue</h4>
          {waitingSuccess && <p className="text-xs text-emerald-400 font-bold">{waitingSuccess}</p>}
          {waitingError && <p className="text-xs text-red-400 font-bold">{waitingError}</p>}

          <form onSubmit={handleJoinWaitingList} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1.5 font-medium">Preferred Seat Type</label>
              <select
                value={waitingForm.requestedSeatTypeId}
                onChange={(e) => setWaitingForm((prev: any) => ({ ...prev, requestedSeatTypeId: e.target.value }))}
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
              >
                <option value="">-- Any Seat Type --</option>
                {seatTypes.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1.5 font-medium">Preferred Floor</label>
              <select
                value={waitingForm.requestedFloorId}
                onChange={(e) => setWaitingForm((prev: any) => ({ ...prev, requestedFloorId: e.target.value }))}
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
              >
                <option value="">-- Any Floor --</option>
                {seatLayout?.floors?.map((f: any) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1.5 font-medium">Remarks / Requests</label>
              <input
                value={waitingForm.remarks}
                onChange={(e) => setWaitingForm((prev: any) => ({ ...prev, remarks: e.target.value }))}
                type="text"
                placeholder="e.g., preference near window..."
                className="w-full p-2.5 bg-slate-900 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
              />
            </div>

            <button type="submit" className="w-full py-2.5 bg-white/5 border border-white/10 text-slate-200 font-bold rounded-xl hover:bg-white/10 transition-all cursor-pointer">
              Queue in Waiting List
            </button>
          </form>
        </div>
      </div>

      {/* Logs Table */}
      <div className="space-y-4 pt-4 border-t border-white/5 text-xs">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Transfer Request Logs</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/5 text-slate-500 uppercase tracking-widest font-mono">
                <th className="pb-3 px-2">Current Seat</th>
                <th className="pb-3 px-2">Requested Seat</th>
                <th className="pb-3 px-2">Reason</th>
                <th className="pb-3 px-2">Date Submitted</th>
                <th className="pb-3 px-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-350">
              {seatChangeRequests.map(item => (
                <tr key={item.id} className="hover:bg-white/2">
                  <td className="py-3 px-2 font-mono">{item.current_seat_number}</td>
                  <td className="py-3 px-2 font-mono">{item.requested_seat_number || 'Admin Auto'}</td>
                  <td className="py-3 px-2 max-w-xs truncate" title={item.reason}>{item.reason}</td>
                  <td className="py-3 px-2">{new Date(item.created_at).toLocaleDateString()}</td>
                  <td className="py-3 px-2 text-right">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400' :
                      item.status === 'rejected' ? 'bg-red-500/10 text-red-400' :
                      'bg-yellow-500/10 text-yellow-400'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
              {seatChangeRequests.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No seat change request logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
