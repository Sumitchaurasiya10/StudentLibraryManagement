'use client';

import React from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';

/**
 * Ambient layered mint-green waves, atmospheric lighting,
 * and subtle floating open-book silhouettes behind the login card.
 */
export function LoginBackgroundWaves() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Soft atmospheric radial lighting */}
      <div className="absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[760px] h-[580px] rounded-full bg-[#55D0C6]/20 dark:bg-[#168B89]/20 blur-[120px]" />
      <div className="absolute -top-24 -left-24 w-[440px] h-[440px] rounded-full bg-[#B9EAE2]/45 dark:bg-[#124F52]/30 blur-[110px]" />
      <div className="absolute top-[20%] right-[6%] w-[380px] h-[380px] rounded-full bg-[#55D0C6]/18 dark:bg-[#55D0C6]/10 blur-[110px]" />

      {/* Top-left layered curved shapes */}
      <svg
        viewBox="0 0 1440 240"
        fill="none"
        preserveAspectRatio="none"
        className="absolute top-0 left-0 w-full h-32 sm:h-40 lg:h-48"
      >
        <path
          d="M0 0H1440V55C1220 118 980 28 730 80C490 130 270 198 0 142V0Z"
          className="fill-[#CBECE5]/55 dark:fill-[#143037]/65"
        />
        <path
          d="M0 0H980C760 68 520 26 320 76C175 112 75 118 0 92V0Z"
          className="fill-[#B7E5DD]/45 dark:fill-[#1B4048]/45"
        />
      </svg>

      {/* Bottom sweeping mint horizon waves supporting building, books, and student */}
      <svg
        viewBox="0 0 1440 300"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-44 sm:h-52 lg:h-60"
      >
        {/* Distant atmospheric hill curve sweeping right */}
        <path
          d="M0 170C240 132 430 198 710 185C990 172 1210 52 1440 88V300H0V170Z"
          className="fill-[#D7F0EA]/80 dark:fill-[#132B32]/85"
        />
        {/* Midground soft mint wave */}
        <path
          d="M0 212C290 160 580 245 920 202C1165 170 1325 135 1440 150V300H0V212Z"
          className="fill-[#C4EAE2]/70 dark:fill-[#0F2329]/90"
        />
        {/* Foreground ground base behind footer */}
        <path
          d="M0 248C380 226 760 258 1440 228V300H0V248Z"
          className="fill-[#E7F5F1]/90 dark:fill-[#0B1B20]/95"
        />
      </svg>

      {/* Subtle architectural campus silhouette on upper-left behind library */}
      <svg
        viewBox="0 0 360 140"
        fill="none"
        className="hidden lg:block absolute left-8 top-[24%] w-64 opacity-30 dark:opacity-15"
      >
        <path
          d="M15 135V72H68V135M86 135V45H158V135M176 135V82H235V135M255 135V64H320V135"
          className="stroke-[#7EC4BC] dark:stroke-[#386C71]"
          strokeWidth="1.5"
        />
      </svg>

      {/* Subtle floating open-book accents on right side matching reference */}
      <motion.svg
        animate={{ y: [0, -8, 0], rotate: [-3, 2, -3] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        viewBox="0 0 90 60"
        fill="none"
        className="hidden md:block absolute top-[18%] right-[9%] lg:right-[11%] w-14 lg:w-16 opacity-55 dark:opacity-35"
      >
        <path
          d="M8 28C22 18 37 19 45 26C53 19 68 18 82 28L75 48C62 41 51 41 45 47C39 41 28 41 15 48Z"
          fill="#8CE0D7"
          fillOpacity="0.65"
        />
        <path
          d="M45 26V47"
          stroke="#168B89"
          strokeOpacity="0.45"
          strokeWidth="1.6"
        />
      </motion.svg>

      <motion.svg
        animate={{ y: [0, 7, 0], rotate: [4, -2, 4] }}
        transition={{ duration: 7.2, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        viewBox="0 0 76 52"
        fill="none"
        className="hidden lg:block absolute top-[35%] right-[21%] w-12 opacity-45 dark:opacity-28"
      >
        <path
          d="M6 24C18 16 31 16 38 22C45 16 58 16 70 24L64 41C53 35 43 35 38 40C33 35 23 35 12 41Z"
          fill="#A7E8E1"
          fillOpacity="0.65"
        />
      </motion.svg>
    </div>
  );
}

/**
 * Left-side 3D educational scene:
 * Modern library building with reflective glass & trees + foreground stack of books & open book.
 */
export function LibraryBuildingIllustration() {
  return (
    <div
      className="hidden md:block absolute left-0 bottom-10 lg:bottom-11 w-[265px] lg:w-[360px] xl:w-[430px] 2xl:w-[475px] pointer-events-none select-none z-0"
      aria-hidden="true"
    >
      {/* Warm sunlight glow behind library pavilion */}
      <div className="absolute -top-6 left-6 w-56 h-44 rounded-full bg-white/55 dark:bg-[#55D0C6]/12 blur-2xl" />

      {/* Modern 3D Library Building */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        className="relative"
      >
        <Image
          src="/images/login/library-building.webp"
          alt=""
          width={900}
          height={454}
          priority
          className="w-full h-auto object-contain drop-shadow-[0_14px_28px_rgba(18,79,82,0.12)] dark:brightness-90 dark:contrast-105"
        />
      </motion.div>

      {/* Foreground 3D Stack of Books & Open Book */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.12, ease: 'easeOut' }}
        className="relative -mt-14 lg:-mt-20 ml-2 lg:ml-4 w-[160px] lg:w-[210px] xl:w-[245px] z-[1]"
      >
        <Image
          src="/images/login/books-stack.webp"
          alt=""
          width={700}
          height={448}
          priority
          className="w-full h-auto object-contain drop-shadow-[0_14px_24px_rgba(18,79,82,0.18)]"
        />
      </motion.div>
    </div>
  );
}

/**
 * Right-side 3D educational scene:
 * Atmospheric tall modern library bookshelf + comfortably seated student reading a book.
 */
export function ReadingStudentIllustration() {
  return (
    <div
      className="hidden md:block absolute right-0 bottom-10 lg:bottom-11 w-[250px] lg:w-[345px] xl:w-[410px] 2xl:w-[450px] pointer-events-none select-none z-0"
      aria-hidden="true"
    >
      {/* Atmospheric Modern Bookshelf */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="ml-auto w-[195px] lg:w-[265px] xl:w-[310px] translate-x-3 lg:translate-x-2 opacity-70 dark:opacity-38"
      >
        <Image
          src="/images/login/library-bookshelf.webp"
          alt=""
          width={831}
          height={850}
          priority
          className="w-full h-auto object-contain drop-shadow-[0_10px_24px_rgba(22,139,137,0.1)]"
        />
      </motion.div>

      {/* Seated 3D Reading Student with Backpack */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, delay: 0.14, ease: 'easeOut' }}
        className="relative -mt-28 lg:-mt-40 mr-auto ml-1 lg:ml-3 w-[135px] lg:w-[180px] xl:w-[210px] z-[1]"
      >
        <Image
          src="/images/login/reading-student.webp"
          alt=""
          width={700}
          height={629}
          priority
          className="w-full h-auto object-contain drop-shadow-[0_14px_24px_rgba(18,79,82,0.16)] dark:brightness-95"
        />
      </motion.div>
    </div>
  );
}
