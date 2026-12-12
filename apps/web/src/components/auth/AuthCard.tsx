'use client';

import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

export interface AuthCardProps {
  heading: string;
  subtitle: string;
  badge?: string;
  icon: React.ReactNode;
  error?: string | null;
  surface?: 'auto' | 'dark';
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function AuthCard({
  heading,
  subtitle,
  badge,
  icon,
  error,
  surface = 'auto',
  children,
  footer,
  className = '',
}: AuthCardProps) {
  const prefersReduced = useReducedMotion();
  const isDark = surface === 'dark';

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.06, ease: 'easeOut' }}
      className={`w-full max-w-[420px] backdrop-blur-xl rounded-[24px] p-5 sm:p-6.5 border ${
        isDark
          ? 'bg-[#071D26]/82 border-[#55D0C6]/35 shadow-[0_24px_65px_rgba(0,0,0,0.6),0_0_45px_rgba(85,208,198,0.16)]'
          : 'bg-white/95 dark:bg-[#162C33]/94 border-[#CBE6E0] dark:border-[#315057] shadow-[0_22px_55px_rgba(22,139,137,0.14)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.48)]'
      } ${className}`}
    >
      {/* Optional Portal Pill */}
      {badge && (
        <div className="mb-3">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
              isDark
                ? 'bg-[#0D323D] border-[#55D0C6]/35 text-[#55D0C6]'
                : 'bg-[#E7F5F1] dark:bg-[#168B89]/25 border-[#CBE6E0] dark:border-[#315057] text-[#124F52] dark:text-[#55D0C6]'
            }`}
          >
            {badge}
          </span>
        </div>
      )}

      {/* Card Heading */}
      <div className="flex items-center gap-3.5 mb-4.5">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
            isDark
              ? 'bg-[#103843] border-[#55D0C6]/40 text-[#55D0C6] shadow-[0_0_20px_rgba(85,208,198,0.22)]'
              : 'bg-[#E7F5F1] dark:bg-[#168B89]/25 border-[#C7EAE2] dark:border-[#55D0C6]/25 text-[#168B89] dark:text-[#55D0C6]'
          }`}
        >
          {icon}
        </div>
        <div>
          <h2
            className={`text-lg sm:text-xl font-extrabold leading-tight ${
              isDark ? 'text-[#EDF7F5]' : 'text-[#172D35] dark:text-[#EDF7F5]'
            }`}
          >
            {heading}
          </h2>
          <p
            className={`text-xs sm:text-[13px] font-medium mt-0.5 ${
              isDark ? 'text-[#9BC3C7]' : 'text-[#526A6D] dark:text-[#B4CAC7]'
            }`}
          >
            {subtitle}
          </p>
        </div>
      </div>

      {/* API / Auth Error Banner */}
      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 14 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.2 }}
            role="alert"
            className="overflow-hidden"
          >
            <div
              className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 font-medium ${
                isDark
                  ? 'bg-rose-950/55 border-rose-500/40 text-rose-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-200'
              }`}
            >
              <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {children}

      {footer && (
        <div
          className={`mt-4 pt-3.5 border-t ${
            isDark ? 'border-[#1B3D46]' : 'border-[#E6F1EE] dark:border-[#29444B]'
          }`}
        >
          {footer}
        </div>
      )}
    </motion.div>
  );
}
