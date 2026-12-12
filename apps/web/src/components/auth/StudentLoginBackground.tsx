'use client';

import React from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Student Portal Background (Top-Left Reference Style):
 * Full-bleed sunlit modern reading room interior with focused student at study desk,
 * stacked books, indoor plants, sunlit windows, and softly blurred background study desks.
 */
export function StudentLoginBackground() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Full-bleed Sunlit Reading Room Illustration Scene */}
      <div className="hidden md:block absolute inset-0">
        <Image
          src="/images/login/student-reading-room-hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-left lg:object-center dark:opacity-35 dark:brightness-75 transition-opacity duration-300"
        />
        {/* Soft mint-white atmospheric fade over the right side so the login card stays ultra-clean */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#F2F9F6]/30 to-[#F2F9F6]/90 dark:from-[#0B1B20]/75 dark:via-[#0B1B20]/70 dark:to-[#0B1B20]/95" />
        {/* Soft top & bottom edge polish */}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#F2F9F6]/70 to-transparent dark:from-[#0B1B20]/80" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#E7F5F1]/85 to-transparent dark:from-[#0B1B20]/90" />
      </div>

      {/* Mobile simplified mint gradient + subtle glow */}
      <div className="md:hidden absolute inset-0 bg-gradient-to-br from-[#E7F5F1] via-[#F2F9F6] to-[#DCF0EB] dark:from-[#0B1B20] dark:via-[#101F25] dark:to-[#132B32]">
        <div className="absolute -top-16 -left-16 w-64 h-64 rounded-full bg-[#55D0C6]/25 blur-[90px]" />
        <div className="absolute -bottom-16 -right-16 w-64 h-64 rounded-full bg-[#168B89]/20 blur-[90px]" />
      </div>

      {/* Subtle Paper Plane Doodle Accent (Top-Right, matching reference image) */}
      <motion.svg
        animate={prefersReduced ? undefined : { y: [0, -6, 0], x: [0, 4, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        viewBox="0 0 80 56"
        fill="none"
        className="hidden lg:block absolute top-[12%] right-[5%] w-16 opacity-60 dark:opacity-45"
      >
        <path
          d="M10 38C22 36 32 32 42 25"
          stroke="#168B89"
          strokeWidth="1.6"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <path
          d="M44 21L68 12L54 34L49 25L44 21Z"
          fill="#E7F5F1"
          stroke="#168B89"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M49 25L68 12" stroke="#168B89" strokeWidth="1.4" />
      </motion.svg>
    </div>
  );
}
