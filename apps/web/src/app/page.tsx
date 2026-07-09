'use client';

import { useEffect } from 'react';

export default function RootPage() {
  useEffect(() => {
    const userPayload = localStorage.getItem('user_payload');
    const token = localStorage.getItem('access_token');

    if (userPayload && token) {
      try {
        const user = JSON.parse(userPayload);
        if (user.role === 'student') {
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
