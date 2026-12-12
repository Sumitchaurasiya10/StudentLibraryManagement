'use client';

import React from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Management Portal Background (Top-Right Reference Style):
 * Bright modern glass office / study-centre environment featuring an executive
 * laptop analytics workspace desk on bottom-left and subtle upward analytics monitor on right.
 */
export function ManagementLoginBackground() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Bright Modern Office Glass Lighting Backdrop */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#DFEFEA] via-[#EDF7F4] to-[#DCEEE9] dark:from-[#0A191E] dark:via-[#102127] dark:to-[#132B32]" />
      <div className="absolute -top-24 left-[18%] w-[520px] h-[420px] rounded-full bg-white/75 dark:bg-[#168B89]/18 blur-[120px]" />
      <div className="absolute top-[42%] right-[12%] w-[460px] h-[420px] rounded-full bg-[#55D0C6]/22 dark:bg-[#55D0C6]/10 blur-[120px]" />

      {/* Subtle Modern Glass Office Architectural Panes */}
      <svg
        viewBox="0 0 1440 800"
        fill="none"
        preserveAspectRatio="none"
        className="hidden md:block absolute inset-0 w-full h-full opacity-45 dark:opacity-20"
      >
        <path d="M0 0H520V800H0V0Z" className="fill-[#CFE7E2]/55 dark:fill-[#132E36]" />
        <line x1="260" y1="0" x2="260" y2="800" stroke="#FFFFFF" strokeWidth="4" strokeOpacity="0.6" />
        <line x1="520" y1="0" x2="520" y2="800" stroke="#FFFFFF" strokeWidth="6" strokeOpacity="0.7" />
        <path
          d="M0 595L1440 535V800H0V595Z"
          className="fill-[#B7D7D2]/50 dark:fill-[#0B1D23]/80"
        />
      </svg>

      {/* Subtle Far-Right Wall Analytics Growth Screen (matching reference top-right edge) */}
      <motion.div
        initial={prefersReduced ? { opacity: 0.75 } : { opacity: 0, x: 20 }}
        animate={{ opacity: 0.75, x: 0 }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
        className="hidden lg:block absolute right-0 top-[20%] w-[210px] xl:w-[260px] translate-x-6 opacity-75 dark:opacity-35"
      >
        <div className="rounded-l-2xl bg-[#124F52] p-3 border-l-4 border-y-4 border-[#1E6A6E] shadow-2xl">
          <div className="rounded-xl bg-gradient-to-br from-[#0F4347] to-[#168B89] p-4">
            <svg viewBox="0 0 180 105" fill="none" className="w-full h-auto">
              <path d="M10 92H170" stroke="#55D0C6" strokeOpacity="0.3" strokeWidth="1.5" />
              <path d="M10 65H170" stroke="#55D0C6" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="3 3" />
              <path d="M10 38H170" stroke="#55D0C6" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="3 3" />
              <path
                d="M16 84L48 64L80 70L116 40L156 16"
                stroke="#55D0C6"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M142 15L158 14L155 30"
                stroke="#9AF0E8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </motion.div>

      {/* Bottom-Left 3D Management Workspace Desk (Laptop + Mug + Plant + Tablet) */}
      <motion.div
        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="hidden md:block absolute left-0 lg:left-[2%] xl:left-[4%] bottom-7 lg:bottom-8 w-[265px] lg:w-[375px] xl:w-[440px]"
      >
        <Image
          src="/images/login/management-workspace.webp"
          alt=""
          width={820}
          height={683}
          priority
          className="w-full h-auto object-contain drop-shadow-[0_18px_34px_rgba(18,79,82,0.18)] dark:brightness-90"
        />
      </motion.div>
    </div>
  );
}
