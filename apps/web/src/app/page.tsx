'use client';

import { useEffect } from 'react';
import { getAuthStorageItem } from '../lib/api-client';

export default function RootPage() {
  useEffect(() => {
    const userPayload = getAuthStorageItem('user_payload');
    const token = getAuthStorageItem('access_token');

    if (userPayload && token) {
      try {
        const user = JSON.parse(userPayload);
        if (user.role === 'Platform Admin' || user.permissions?.includes('platform:manage')) {
          window.location.href = '/platform/dashboard';
        } else if (user.role === 'student') {
          window.location.href = '/student/dashboard';
        } else {
          window.location.href = '/admin';
        }
      } catch (e) {
        window.location.href = '/login';
      }
    } else {
      window.location.href = '/login';
    }
  }, []);

  return null;
}
