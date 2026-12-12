'use client';

import React from 'react';
import { ThemeToggle } from '../ThemeToggle';
import { BRAND } from '../../config/brand';

export interface AuthLayoutProps {
  variant: 'student' | 'management' | 'platform';
  background: React.ReactNode;
  children: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerTagline?: string;
  showThemeToggle?: boolean;
  maxWidthClass?: string;
}

export function AuthLayout({
  variant,
  background,
  children,
  footerLeft,
  footerTagline = BRAND.tagline,
  showThemeToggle = true,
  maxWidthClass = 'max-w-7xl',
}: AuthLayoutProps) {
  const isPlatform = variant === 'platform';

  return (
    <div
      className={`min-h-screen w-full flex flex-col justify-between relative overflow-x-hidden ${
        isPlatform
          ? 'bg-[#031018] bg-gradient-to-br from-[#020B11] via-[#061C24] to-[#04141C] text-[#EDF7F5]'
          : 'bg-gradient-to-br from-[#E7F5F1] via-[#F2F9F6] to-[#DCF0EB] dark:from-[#0B1B20] dark:via-[#101F25] dark:to-[#132B32] text-[#172D35] dark:text-[#EDF7F5]'
      }`}
    >
      {/* Portal-Specific Layered Atmospheric Background */}
      {background}

      {/* Top-Right Theme Toggle (Student & Management portals) */}
      {showThemeToggle && !isPlatform && (
        <div className="absolute top-4 right-4 sm:top-5 sm:right-6 z-30">
          <ThemeToggle size="lg" />
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-10 py-6 relative z-10 w-full">
        <div className={`w-full ${maxWidthClass} mx-auto`}>{children}</div>
      </main>

      {/* Bottom Responsive Footer */}
      <footer
        className={`relative z-10 w-full px-4 sm:px-8 py-2.5 border-t backdrop-blur-sm ${
          isPlatform
            ? 'border-[#163C45]/70 bg-[#030F16]/75'
            : 'border-[#CBE6E1]/65 dark:border-[#315057]/40 bg-[#F2F9F6]/75 dark:bg-[#0B1B20]/75'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2 text-xs">
          <div className="hidden md:flex items-center">{footerLeft}</div>

          <p
            className={`text-center text-[11px] font-medium ${
              isPlatform ? 'text-[#89AFB3]' : 'text-[#526A6D] dark:text-[#91AAA7]'
            }`}
          >
            {BRAND.copyright}
          </p>

          <div className="flex flex-col items-center md:items-end shrink-0">
            <span
              className={`text-[11px] font-bold tracking-wide ${
                isPlatform ? 'text-[#55D0C6]' : 'text-[#124F52] dark:text-[#55D0C6]'
              }`}
            >
              {footerTagline}
            </span>
            <svg viewBox="0 0 140 8" fill="none" className="w-28 h-1.5 mt-0.5">
              <path
                d="M2 6C42 1 98 1 138 5"
                stroke="#55D0C6"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </footer>
    </div>
  );
}
