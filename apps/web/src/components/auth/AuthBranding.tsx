'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BRAND } from '../../config/brand';
import { StudyNestMark } from '../brand/StudyNestLogo';

export interface AuthBrandingProps {
  subtitle: string;
  tagline?: string;
  badge?: string;
  surface?: 'auto' | 'dark';
}

export function AuthBranding({
  subtitle,
  tagline,
  badge,
  surface = 'auto',
}: AuthBrandingProps) {
  const prefersReduced = useReducedMotion();
  const isDark = surface === 'dark';

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="flex flex-col items-center text-center mb-3.5 sm:mb-4"
    >
      <div
        className={`w-12 h-12 sm:w-[54px] sm:h-[54px] rounded-2xl overflow-hidden mb-2.5 ${
          isDark
            ? 'shadow-[0_0_30px_rgba(85,208,198,0.35)] ring-2 ring-[#55D0C6]/45'
            : 'shadow-[0_10px_26px_rgba(22,139,137,0.3)] ring-4 ring-[#55D0C6]/25'
        }`}
      >
        <StudyNestMark className="w-full h-full" />
      </div>

      <h1
        className={`text-2xl sm:text-[32px] font-extrabold tracking-tight leading-none ${
          isDark ? 'text-[#EDF7F5]' : 'text-[#172D35] dark:text-[#EDF7F5]'
        }`}
      >
        {BRAND.name}
      </h1>

      <div className="flex items-center gap-3 mt-1.5">
        <span
          className={`hidden sm:block w-10 h-px ${
            isDark ? 'bg-[#1F4A53]' : 'bg-[#B7DCD6] dark:bg-[#315057]'
          }`}
        />
        <p
          className={`text-xs sm:text-[13px] font-semibold tracking-wide ${
            isDark ? 'text-[#A8CFD2]' : 'text-[#526A6D] dark:text-[#B4CAC7]'
          }`}
        >
          {subtitle}
        </p>
        <span
          className={`hidden sm:block w-10 h-px ${
            isDark ? 'bg-[#1F4A53]' : 'bg-[#B7DCD6] dark:bg-[#315057]'
          }`}
        />
      </div>

      {badge && (
        <span
          className={`mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
            isDark
              ? 'bg-[#0E2B34]/90 border-[#55D0C6]/35 text-[#55D0C6]'
              : 'bg-[#E7F5F1] dark:bg-[#168B89]/25 border-[#CBE6E0] dark:border-[#315057] text-[#124F52] dark:text-[#55D0C6]'
          }`}
        >
          {badge}
        </span>
      )}

      {tagline && (
        <p
          className={`text-[11px] font-bold tracking-wide mt-1 ${
            isDark ? 'text-[#55D0C6]' : 'text-[#168B89] dark:text-[#55D0C6]'
          }`}
        >
          {tagline}
        </p>
      )}
    </motion.div>
  );
}
