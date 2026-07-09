'use client';

import React, { useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentLayoutPage() {
  const {
    student,
    seatLayout,
    selectedFloorId,
    selectedRoomId,
    zoomLevel,
    setZoomLevel,
    handleFloorChange,
    setSelectedRoomId,
    fetchSeatLayout
  } = useStudentPortal();

  useEffect(() => {
    fetchSeatLayout();
  }, []);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h3 className="text-base font-bold text-white">Interactive Library Layout</h3>
          <p className="text-xs text-slate-400">View available seats, rooms, and floor occupancy</p>
        </div>
        <div className="flex gap-2 text-xs">
          <button onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.1))} className="p-2 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 text-slate-350 cursor-pointer"><ZoomOut className="w-4 h-4" /></button>
          <span className="px-3 py-2 bg-slate-950/60 rounded-xl border border-white/5 text-slate-400 font-mono text-[10px] flex items-center justify-center font-bold">{Math.round(zoomLevel * 100)}%</span>
          <button onClick={() => setZoomLevel(Math.min(2, zoomLevel + 0.1))} className="p-2 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 text-slate-350 cursor-pointer"><ZoomIn className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Selector row */}
      <div className="flex flex-wrap gap-4 text-xs">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Select Floor</label>
          <select 
            value={selectedFloorId}
            onChange={(e) => handleFloorChange(e.target.value)}
            className="p-2 py-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
          >
            {seatLayout?.floors?.map((f: any) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Select Room</label>
          <select 
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="p-2 py-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
          >
            {seatLayout?.rooms?.filter((r: any) => r.floor_id === selectedFloorId).map((r: any) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Color Indicators Legend */}
      <div className="p-4 bg-slate-950/60 rounded-2xl border border-white/5 flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-wider">
        <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-emerald-500/20 border border-emerald-500/40 block"></span><span className="text-emerald-400">Available</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-red-500/20 border border-red-500/40 block"></span><span className="text-red-400">Occupied</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-yellow-500/20 border border-yellow-500/40 block"></span><span className="text-yellow-400">Reserved</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-indigo-500 border border-indigo-400 block"></span><span className="text-indigo-400">Your Seat</span></div>
      </div>

      {/* Seating Grid visualization container */}
      <div className="overflow-auto border border-white/5 rounded-3xl p-6 bg-slate-950/40 max-h-[500px]">
        <div 
          className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-3 mx-auto w-fit transition-transform origin-top-left"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {seatLayout?.seats?.filter((s: any) => s.room_id === selectedRoomId).map((seat: any) => {
            const isYourSeat = seat.seat_number === student?.seat_number;
            let seatColor = 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
            if (isYourSeat) seatColor = 'bg-indigo-600 border-indigo-400 text-white font-black animate-pulse shadow-[0_0_12px_rgba(99,102,241,0.5)]';
            else if (seat.status === 'occupied') seatColor = 'bg-red-500/10 border-red-500/30 text-red-400';
            else if (seat.status === 'reserved') seatColor = 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400';
            
            return (
              <div 
                key={seat.id}
                className={`w-14 h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${seatColor}`}
                title={`Seat Type: ${seat.seat_type} | Locker: ${seat.has_locker ? 'Yes' : 'No'}`}
              >
                <span>{seat.seat_number}</span>
                {seat.has_locker && <span className="text-[8px] bg-slate-950/50 px-1 rounded text-slate-400 font-mono">L</span>}
              </div>
            );
          })}

          {seatLayout?.seats?.filter((s: any) => s.room_id === selectedRoomId).length === 0 && (
            <div className="text-xs text-slate-500 col-span-full py-12">No layout configuration maps for this room.</div>
          )}
        </div>
      </div>
    </div>
  );
}
