'use client';

import React from 'react';
import { NotificationCenter } from '../../../components/NotificationCenter';

export default function StudentNotificationCenterPage() {
  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-xs dark:shadow-xl">
      <NotificationCenter isAdmin={false} />
    </div>
  );
}
