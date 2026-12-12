'use client';

import React, { useEffect } from 'react';
import { Clock3, Calendar, Activity } from 'lucide-react';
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
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl space-y-6">
      <div>
        <h3 className="text-base font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-2">
          <Clock3 className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
          Student Activity Timeline
        </h3>
        <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">
          Complete chronological audit history logs of your library desk subscription
        </p>
      </div>

      {/* Chronological Timeline items */}
      <div className="space-y-6 pl-4 border-l-2 border-[#DCE8E5] dark:border-[#315057] ml-2 relative text-xs">
        {activities.map((act, idx) => (
          <div key={idx} className="relative">
            {/* Bullet */}
            <div className="absolute -left-[23px] top-1.5 w-3 h-3 rounded-full bg-[#187F83] dark:bg-[#53D6D0] border-2 border-white dark:border-[#193138] shadow-xs" />
            
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#172C30] dark:text-[#EDF7F5] text-sm">{act.title}</span>
                <span className="text-[10px] bg-[#D8F0EC] dark:bg-[#187F83]/20 text-[#123D43] dark:text-[#53D6D0] border border-[#187F83]/20 px-2 py-0.5 rounded font-bold uppercase font-mono">
                  {act.category}
                </span>
              </div>
              <p className="text-[#526A6D] dark:text-[#B4CAC7] leading-relaxed font-medium">{act.description}</p>
              <span className="text-[10px] text-[#718589] dark:text-[#8AA4A1] font-medium block">
                {new Date(act.timestamp).toLocaleString()}
              </span>
            </div>
          </div>
        ))}

        {activities.length === 0 && (
          <p className="text-xs text-[#718589] dark:text-[#8AA4A1] py-12 text-center">No timeline activity logged.</p>
        )}
      </div>
    </div>
  );
}
