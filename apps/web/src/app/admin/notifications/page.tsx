'use client';

import React from 'react';
import { NotificationCenter } from '../../components/NotificationCenter';

export default function AdminNotificationCenterPage() {
  return (
    <NotificationCenter isAdmin={true} />
  );
}
