'use client';

import React, { useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Armchair,
  Layers
} from 'lucide-react';
import { useStudentPortal } from '../StudentPortalContext';
import SearchableSelect from '../../../../components/SearchableSelect';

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
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
            <Armchair className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
            Interactive Library Layout
          </h3>
          <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
            View available seats, rooms, and floor occupancy
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button 
            onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.1))} 
            className="p-2 bg-[#EDF4F2] dark:bg-[#122429] rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#D8F0EC] dark:hover:bg-white/10 text-[#172C30] dark:text-[#EDF7F5] cursor-pointer transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-3 py-1.5 bg-[#F4F8F5] dark:bg-[#122429] rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-[#172C30] dark:text-[#EDF7F5] font-mono text-xs flex items-center justify-center font-bold">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button 
            onClick={() => setZoomLevel(Math.min(2, zoomLevel + 0.1))} 
            className="p-2 bg-[#EDF4F2] dark:bg-[#122429] rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:bg-[#D8F0EC] dark:hover:bg-white/10 text-[#172C30] dark:text-[#EDF7F5] cursor-pointer transition"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selector row */}
      <div className="flex flex-wrap gap-4 text-xs">
        <div className="flex flex-col gap-1 min-w-[180px]">
          <label className="text-[10px] text-[#718589] dark:text-[#8AA4A1] font-bold uppercase tracking-wider">
            Select Floor
          </label>
          <SearchableSelect
            value={selectedFloorId}
            onChange={(val) => handleFloorChange(val)}
            options={(seatLayout?.floors || []).map((f: any) => ({
              value: f.id,
              label: f.name
            }))}
            placeholder="Select Floor"
            className="w-full"
          />
        </div>

        <div className="flex flex-col gap-1 min-w-[180px]">
          <label className="text-[10px] text-[#718589] dark:text-[#8AA4A1] font-bold uppercase tracking-wider">
            Select Room
          </label>
          <SearchableSelect
            value={selectedRoomId}
            onChange={(val) => setSelectedRoomId(val)}
            options={(seatLayout?.rooms || [])
              .filter((r: any) => r.floor_id === selectedFloorId)
              .map((r: any) => ({
                value: r.id,
                label: r.name
              }))}
            placeholder="Select Room"
            className="w-full"
          />
        </div>
      </div>

      {/* Color Indicators Legend */}
      <div className="p-4 bg-[#F4F8F5] dark:bg-[#122429] rounded-2xl border border-[#DCE8E5] dark:border-[#315057] flex flex-wrap gap-5 text-[10px] font-bold uppercase tracking-wider">
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-emerald-500/20 border border-emerald-500/40 block" />
          <span className="text-emerald-600 dark:text-emerald-400">Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-red-500/20 border border-red-500/40 block" />
          <span className="text-red-600 dark:text-red-400">Occupied</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-amber-500/20 border border-amber-500/40 block" />
          <span className="text-amber-600 dark:text-amber-400">Reserved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-[#123D43] border border-[#53D6D0] block" />
          <span className="text-[#187F83] dark:text-[#53D6D0]">Your Seat</span>
        </div>
      </div>

      {/* Seating Grid visualization container */}
      <div className="overflow-auto border border-[#DCE8E5] dark:border-[#315057] rounded-3xl p-6 bg-[#F4F8F5] dark:bg-[#122429] max-h-[500px]">
        <div 
          className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-3 mx-auto w-fit transition-transform origin-top-left"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {seatLayout?.seats?.filter((s: any) => s.room_id === selectedRoomId).map((seat: any) => {
            const isYourSeat = seat.seat_number === student?.seat_number;
            let seatColor = 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400';
            if (isYourSeat) seatColor = 'bg-[#123D43] border-2 border-[#53D6D0] text-white font-black animate-pulse shadow-md';
            else if (seat.status === 'occupied') seatColor = 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400';
            else if (seat.status === 'reserved') seatColor = 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400';
            
            return (
              <div 
                key={seat.id}
                className={`w-14 h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${seatColor}`}
                title={`Seat Type: ${seat.seat_type} | Locker: ${seat.has_locker ? 'Yes' : 'No'}`}
              >
                <span>{seat.seat_number}</span>
                {seat.has_locker && (
                  <span className="text-[8px] bg-black/10 dark:bg-black/30 px-1 rounded font-mono">
                    L
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
