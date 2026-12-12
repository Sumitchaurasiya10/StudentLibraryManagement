'use client';

import React, { useEffect } from 'react';
import {
  Trash2,
  RefreshCw,
  Users,
  Clock,
  ArrowRightLeft
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';
import SearchableSelect from '../../../../components/SearchableSelect';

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
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
          Seat Migration
        </h3>
        <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
          Request seat changes or join waiting queue for preferred seat configurations
        </p>
      </div>

      {/* Form & Queue Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Seat Change Request Form */}
        <div className="p-5 bg-[#F4F8F5] dark:bg-[#122429] rounded-3xl border border-[#DCE8E5] dark:border-[#315057]/60 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1] flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
            Request Seat Change
          </h4>
          {seatChangeSuccess && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">{seatChangeSuccess}</p>}
          {seatChangeError && <p className="text-xs text-red-600 dark:text-red-400 font-bold">{seatChangeError}</p>}
          
          <form onSubmit={handleRaiseSeatChangeSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1.5 font-medium">Select Preferred Seat (Optional)</label>
              <SearchableSelect
                value={seatChangeForm.requestedSeatId}
                onChange={(val) => setSeatChangeForm((prev: any) => ({ ...prev, requestedSeatId: val }))}
                options={[
                  { value: '', label: '-- Let Admin choose best --' },
                  ...availableSeats.map(s => ({
                    value: s.id,
                    label: `${s.seat_number} - ${s.seat_type_name} (₹${s.base_price}/mo)`
                  }))
                ]}
                placeholder="-- Let Admin choose best --"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1.5 font-medium">Reason for request</label>
              <textarea
                value={seatChangeForm.reason}
                onChange={(e) => setSeatChangeForm((prev: any) => ({ ...prev, reason: e.target.value }))}
                required
                rows={3}
                placeholder="Explain why you wish to migrate seats..."
                className="w-full p-2.5 bg-white dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
              />
            </div>

            <button 
              type="submit" 
              className="w-full py-2.5 bg-[#123D43] hover:bg-[#187F83] text-white font-bold rounded-xl shadow-md transition-all cursor-pointer"
            >
              Submit Seat Change Request
            </button>
          </form>
        </div>

        {/* Waiting List Queue Join */}
        <div className="p-5 bg-[#F4F8F5] dark:bg-[#122429] rounded-3xl border border-[#DCE8E5] dark:border-[#315057]/60 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
            Join Waiting Queue
          </h4>
          {waitingSuccess && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">{waitingSuccess}</p>}
          {waitingError && <p className="text-xs text-red-600 dark:text-red-400 font-bold">{waitingError}</p>}

          <form onSubmit={handleJoinWaitingList} className="space-y-4 text-xs">
            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1.5 font-medium">Preferred Seat Type</label>
              <SearchableSelect
                value={waitingForm.requestedSeatTypeId}
                onChange={(val) => setWaitingForm((prev: any) => ({ ...prev, requestedSeatTypeId: val }))}
                options={[
                  { value: '', label: '-- Any Seat Type --' },
                  ...seatTypes.map(p => ({
                    value: p.id,
                    label: p.name
                  }))
                ]}
                placeholder="-- Any Seat Type --"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1.5 font-medium">Preferred Floor</label>
              <SearchableSelect
                value={waitingForm.requestedFloorId}
                onChange={(val) => setWaitingForm((prev: any) => ({ ...prev, requestedFloorId: val }))}
                options={[
                  { value: '', label: '-- Any Floor --' },
                  ...(seatLayout?.floors || []).map((f: any) => ({
                    value: f.id,
                    label: f.name
                  }))
                ]}
                placeholder="-- Any Floor --"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-[#526A6D] dark:text-[#B4CAC7] mb-1.5 font-medium">Remarks / Requests</label>
              <input
                value={waitingForm.remarks}
                onChange={(e) => setWaitingForm((prev: any) => ({ ...prev, remarks: e.target.value }))}
                type="text"
                placeholder="e.g., preference near window..."
                className="w-full p-2.5 bg-white dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
              />
            </div>

            <button 
              type="submit" 
              className="w-full py-2.5 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#122429] font-bold rounded-xl transition-all cursor-pointer shadow-xs"
            >
              Queue in Waiting List
            </button>
          </form>
        </div>
      </div>

      {/* Logs Table */}
      <div className="space-y-4 pt-4 border-t border-[#DCE8E5] dark:border-[#315057] text-xs">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#718589] dark:text-[#8AA4A1]">Seat Migration History</h4>
        <div className="overflow-x-auto rounded-2xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138]">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[#DCE8E5] dark:border-[#315057] text-[#718589] dark:text-[#8AA4A1] uppercase tracking-wider text-[10px] font-bold bg-[#F4F8F5] dark:bg-[#122429]">
                <th className="py-3 px-4">Current Seat</th>
                <th className="py-3 px-4">Requested Seat</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Date Submitted</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE8E5] dark:divide-[#315057] text-[#526A6D] dark:text-[#B4CAC7]">
              {seatChangeRequests.map(item => (
                <tr key={item.id} className="hover:bg-[#F4F8F5]/60 dark:hover:bg-white/5 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-[#172C30] dark:text-[#EDF7F5]">{item.current_seat_number}</td>
                  <td className="py-3 px-4 font-mono text-[#187F83] dark:text-[#53D6D0] font-bold">{item.requested_seat_number || 'Admin Auto'}</td>
                  <td className="py-3 px-4 max-w-xs truncate" title={item.reason}>{item.reason}</td>
                  <td className="py-3 px-4">{new Date(item.created_at).toLocaleDateString()}</td>
                  <td className="py-3 px-4 text-right">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.status === 'approved' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                      item.status === 'rejected' ? 'bg-red-500/10 text-red-600 dark:text-red-400' :
                      'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
              {seatChangeRequests.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#718589] dark:text-[#8AA4A1]">No seat change request logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
