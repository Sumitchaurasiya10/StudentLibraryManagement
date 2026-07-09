'use client';

import React, { useEffect } from 'react';
import { useStudentPortal } from '../StudentPortalContext';

export default function StudentTimelinePage() {
  const {
    activities,
    fetchActivityTimeline
  } = useStudentPortal();

  useEffect(() => {
    fetchActivityTimeline();
  }, []);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Student Activity Timeline</h3>
        <p className="text-xs text-slate-400">Complete chronological audit history logs of your library desk subscription</p>
      </div>

      {/* Chronological Timeline items */}
      <div className="space-y-6 pl-4 border-l border-white/10 ml-2 relative text-xs">
        {activities.map((act, idx) => (
          <div key={idx} className="relative">
            {/* Bullet */}
            <div className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-primary border-2 border-slate-950 shadow-[0_0_8px_rgba(168,85,247,0.5)]" />
            
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm">{act.title}</span>
                <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded text-slate-500 font-bold uppercase font-mono">{act.category}</span>
              </div>
              <p className="text-slate-400 leading-normal font-medium">{act.description}</p>
              <span className="text-[9px] text-slate-550 font-medium block">{new Date(act.timestamp).toLocaleString()}</span>
            </div>
          </div>
        ))}

        {activities.length === 0 && (
          <p className="text-xs text-slate-550 py-12 text-center">No timeline activity logged.</p>
        )}
      </div>
    </div>
  );
}
