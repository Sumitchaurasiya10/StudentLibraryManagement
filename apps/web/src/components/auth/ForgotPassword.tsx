'use client';

import React from 'react';
import Link from 'next/link';

export interface ForgotPasswordProps {
  href?: string;
  surface?: 'auto' | 'dark';
}

export function ForgotPassword({
  href = '/reset-password',
  surface = 'auto',
}: ForgotPasswordProps) {
  return (
    <Link
      href={href}
      className={`text-xs font-bold transition-colors ${
        surface === 'dark'
          ? 'text-[#55D0C6] hover:text-[#86EAE2]'
          : 'text-[#168B89] dark:text-[#55D0C6] hover:text-[#124F52] dark:hover:text-[#7EE8E0]'
      }`}
    >
      Forgot Password?
    </Link>
  );
}
