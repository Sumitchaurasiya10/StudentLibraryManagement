'use client';

import React from 'react';
import { NotificationCenter } from '../../../components/NotificationCenter';

export default function StudentNotificationCenterPage() {
  return (
    <div className="p-6 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl">
      <NotificationCenter isAdmin={false} />
    </div>
  );
}
