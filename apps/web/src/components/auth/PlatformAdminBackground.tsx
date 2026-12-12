'use client';

import React from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Platform Admin Background (Bottom Enterprise Reference Style):
 * Deep navy & teal dark atmosphere with dotted global matrix, neon turquoise waves,
 * glowing 3D server racks, and floating neon cloud + StudyNest book/cap beacon on the right.
 */
export function PlatformAdminBackground() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Subtle dotted world/network pattern */}
      <div
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: 'radial-gradient(rgba(85, 208, 198, 0.45) 1.2px, transparent 1.2px)',
          backgroundSize: '20px 20px',
          maskImage: 'radial-gradient(ellipse at 70% 42%, black 20%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 70% 42%, black 20%, transparent 72%)',
        }}
      />

      {/* Deep turquoise neon lighting glows */}
      <div className="absolute top-[45%] right-[12%] w-[520px] h-[460px] rounded-full bg-[#168B89]/25 blur-[130px]" />
      <div className="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[460px] rounded-full bg-[#55D0C6]/12 blur-[120px]" />
      <div className="absolute -bottom-24 left-[6%] w-[420px] h-[380px] rounded-full bg-[#124F52]/35 blur-[110px]" />

      {/* Sweeping neon turquoise horizon ribbons at bottom */}
      <svg
        viewBox="0 0 1440 220"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-36 sm:h-44"
      >
        <path
          d="M0 138C310 92 640 184 980 135C1195 104 1335 76 1440 96V220H0V138Z"
          fill="#06222B"
          fillOpacity="0.85"
        />
        <path
          d="M0 162C360 116 700 198 1060 156C1240 135 1355 112 1440 124"
          stroke="#55D0C6"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <path
          d="M0 175C390 132 760 206 1120 168C1280 151 1375 132 1440 142"
          stroke="#168B89"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      </svg>

      {/* Right-Side 3D Glowing Server Infrastructure + Radiant Neon Cloud Emblem */}
      <div className="hidden lg:flex flex-col items-center justify-end absolute right-[1%] xl:right-[3%] bottom-9 w-[330px] xl:w-[410px] 2xl:w-[450px]">
        {/* Neon Cloud + Book/Cap Emblem floating above servers */}
        <motion.div
          animate={prefersReduced ? undefined : { y: [0, -7, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          className="relative -mb-10 z-[2] flex flex-col items-center"
        >
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-[#55D0C6]/35 blur-2xl scale-110" />
            <svg viewBox="0 0 180 120" fill="none" className="w-36 xl:w-44 h-auto relative drop-shadow-[0_0_18px_rgba(85,208,198,0.65)]">
              <path
                d="M44 96H138C154 96 166 84 166 68C166 53 155 41 140 40C134 22 117 10 96 10C72 10 52 27 48 50C32 52 20 65 20 80C20 89 30 96 44 96Z"
                fill="#072833"
                fillOpacity="0.72"
                stroke="#55D0C6"
                strokeWidth="3.2"
              />
              {/* Open book + cap inside neon cloud */}
              <path d="M90 30L106 37L90 44L74 37L90 30Z" fill="#9AF0E8" />
              <path d="M68 49C76 47 84 49 90 54V72C84 68 76 67 68 69V49Z" fill="#55D0C6" />
              <path d="M112 49C104 47 96 49 90 54V72C96 68 104 67 112 69V49Z" fill="#9AF0E8" />
            </svg>
          </div>
          {/* Energy beam connecting cloud to server cluster */}
          <div className="w-0.5 h-12 bg-gradient-to-b from-[#55D0C6] via-[#55D0C6]/60 to-transparent shadow-[0_0_12px_#55D0C6]" />
        </motion.div>

        {/* Server Racks */}
        <motion.div
          initial={prefersReduced ? { opacity: 0.92 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 0.92, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="w-full mix-blend-lighten"
        >
          <Image
            src="/images/login/platform-cloud-infra.webp"
            alt=""
            width={1280}
            height={714}
            priority
            className="w-full h-auto object-contain"
          />
        </motion.div>
      </div>
    </div>
  );
}
