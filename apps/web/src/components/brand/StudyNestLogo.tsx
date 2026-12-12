'use client';

import React, { useId } from 'react';
import { BRAND } from '../../config/brand';

export interface StudyNestLogoProps {
  variant?: 'icon' | 'full';
  surface?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string | null;
  collapsed?: boolean;
  bareMark?: boolean;
  className?: string;
}

const ICON_SIZES = {
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-10 h-10 rounded-2xl',
  lg: 'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl',
} as const;

/**
 * Contained StudyNest app mark (teal gradient square with white open-book + graduation cap).
 * Used for sidebars, favicons, and compact badges.
 */
export function StudyNestMark({ className = 'w-10 h-10' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `sn-bg-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="58" x2="58" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#124F52" />
          <stop offset="55%" stopColor="#168B89" />
          <stop offset="100%" stopColor="#55D0C6" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="3" y="3" width="58" height="58" rx="15" stroke="#55D0C6" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M32 13L46 19.5L32 25.5L18 19.5L32 13Z" fill="#FFFFFF" />
      <path d="M23 22V27.2C23 27.2 27 30 32 30C37 30 41 27.2 41 27.2V22L32 26L23 22Z" fill="#D5F4F0" />
      <path d="M44.5 20.5V27" stroke="#55D0C6" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M13 31.5C19.5 30 26.5 31.5 32 36V50.5C26.5 47 19.5 46 13 47.5V31.5Z" fill="#FFFFFF" />
      <path d="M51 31.5C44.5 30 37.5 31.5 32 36V50.5C37.5 47 44.5 46 51 47.5V31.5Z" fill="#DDF7F3" />
      <path d="M16 49.5C21.5 48.2 27.2 49.2 32 52C36.8 49.2 42.5 48.2 48 49.5" stroke="#55D0C6" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Bare transparent StudyNest emblem matching the hero lockup in the 3-portal reference image:
 * open teal-turquoise book with graduation cap above center spine.
 */
export function StudyNestEmblem({
  surface = 'auto',
  className = 'w-12 h-10',
}: {
  surface?: 'auto' | 'light' | 'dark';
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const leftGrad = `sn-left-${uid}`;
  const rightGrad = `sn-right-${uid}`;
  const isDark = surface === 'dark';

  return (
    <svg
      viewBox="0 0 72 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={leftGrad} x1="6" y1="20" x2="35" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isDark ? '#55D0C6' : '#124F52'} />
          <stop offset="100%" stopColor="#168B89" />
        </linearGradient>
        <linearGradient id={rightGrad} x1="36" y1="22" x2="66" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#55D0C6" />
          <stop offset="100%" stopColor={isDark ? '#9AF0E8' : '#2AB8AE'} />
        </linearGradient>
      </defs>
      {/* Graduation Cap */}
      <path
        d="M36 4L53 11.5L36 18.5L19 11.5L36 4Z"
        className={isDark ? 'fill-[#EDF7F5]' : 'fill-[#124F52] dark:fill-[#EDF7F5]'}
      />
      <path
        d="M25.5 15V20.8C25.5 20.8 30 24 36 24C42 24 46.5 20.8 46.5 20.8V15L36 19.5L25.5 15Z"
        className={isDark ? 'fill-[#55D0C6]' : 'fill-[#168B89] dark:fill-[#55D0C6]'}
      />
      <path
        d="M51 12.5V20.5"
        stroke="#55D0C6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="51" cy="21.5" r="1.8" fill="#55D0C6" />

      {/* Open Book Pages */}
      <path
        d="M8 23.5C17 21.5 27.5 23.8 35.5 30V48.5C27.5 43.8 17 42.5 8 44.5V23.5Z"
        fill={`url(#${leftGrad})`}
      />
      <path
        d="M64 23.5C55 21.5 44.5 23.8 36.5 30V48.5C44.5 43.8 55 42.5 64 44.5V23.5Z"
        fill={`url(#${rightGrad})`}
      />
      {/* Lower cradle wave */}
      <path
        d="M6 46.5C16.5 44 27 45.8 36 51C45 45.8 55.5 44 66 46.5"
        stroke="#55D0C6"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StudyNestLogo({
  variant = 'full',
  surface = 'auto',
  size = 'md',
  subtitle,
  collapsed = false,
  bareMark = false,
  className = '',
}: StudyNestLogoProps) {
  const firstColor =
    surface === 'dark'
      ? 'text-[#EDF7F5]'
      : surface === 'light'
      ? 'text-[#124F52]'
      : 'text-[#124F52] dark:text-[#EDF7F5]';

  const secondColor =
    surface === 'dark'
      ? 'text-[#55D0C6]'
      : surface === 'light'
      ? 'text-[#168B89]'
      : 'text-[#168B89] dark:text-[#55D0C6]';

  const subtitleColor =
    surface === 'dark'
      ? 'text-[#9ED4D6]'
      : surface === 'light'
      ? 'text-[#526A6D]'
      : 'text-[#526A6D] dark:text-[#B4CAC7]';

  if (variant === 'icon') {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-md ring-2 ring-[#55D0C6]/30 ${ICON_SIZES[size]} ${className}`}
      >
        <StudyNestMark className="w-full h-full" />
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 min-w-0 ${className}`}>
      {bareMark ? (
        <StudyNestEmblem
          surface={surface}
          className={size === 'lg' ? 'w-14 h-11 shrink-0' : 'w-11 h-9 shrink-0'}
        />
      ) : (
        <div
          className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-md ring-2 ring-[#55D0C6]/30 ${ICON_SIZES[size]}`}
        >
          <StudyNestMark className="w-full h-full" />
        </div>
      )}

      <div
        className={`flex flex-col min-w-0 transition-all duration-300 overflow-hidden whitespace-nowrap ${
          collapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-[260px]'
        }`}
      >
        <span
          className={`font-extrabold tracking-tight leading-tight truncate ${
            size === 'lg' ? 'text-3xl sm:text-4xl' : size === 'sm' ? 'text-base' : 'text-lg sm:text-xl'
          }`}
        >
          <span className={firstColor}>Study</span>
          <span className={secondColor}>Nest</span>
        </span>
        {subtitle !== null && (
          <span className={`text-[10px] font-bold tracking-wide truncate leading-tight mt-0.5 ${subtitleColor}`}>
            {subtitle ?? BRAND.shortCategory}
          </span>
        )}
      </div>
    </div>
  );
}

export default StudyNestLogo;
