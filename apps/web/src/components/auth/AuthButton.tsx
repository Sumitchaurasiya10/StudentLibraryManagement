'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2, LogIn } from 'lucide-react';

export interface AuthButtonProps {
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  icon?: React.ReactNode;
  surface?: 'auto' | 'dark';
  disabled?: boolean;
}

export function AuthButton({
  label,
  loadingLabel = 'Signing in...',
  loading = false,
  icon,
  surface = 'auto',
  disabled = false,
}: AuthButtonProps) {
  const prefersReduced = useReducedMotion();
  const isDisabled = loading || disabled;
  const isDark = surface === 'dark';

  return (
    <motion.button
      whileHover={isDisabled || prefersReduced ? undefined : { scale: 1.01 }}
      whileTap={isDisabled || prefersReduced ? undefined : { scale: 0.99 }}
      suppressHydrationWarning={true}
      type="submit"
      disabled={isDisabled}
      className={`w-full py-3 px-4 font-bold text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-[#55D0C6]/60 disabled:opacity-65 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
        isDark
          ? 'bg-[#168B89] bg-gradient-to-r from-[#124F52] via-[#168B89] to-[#34C6BC] hover:from-[#166064] hover:via-[#1CA19E] hover:to-[#55D0C6] text-white shadow-[0_8px_26px_rgba(85,208,198,0.28)] hover:shadow-[0_10px_32px_rgba(85,208,198,0.38)]'
          : 'bg-[#168B89] bg-gradient-to-r from-[#124F52] via-[#168B89] to-[#27B8AE] hover:from-[#14595C] hover:via-[#199794] hover:to-[#32C8BD] text-white shadow-[0_8px_22px_rgba(22,139,137,0.3)] hover:shadow-[0_10px_28px_rgba(22,139,137,0.4)]'
      }`}
    >
      {loading ? (
        <>
          <Loader2 className="w-4.5 h-4.5 animate-spin" color="#FFFFFF" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          {icon ?? <LogIn className="w-4.5 h-4.5" color="#FFFFFF" />}
          <span>{label}</span>
        </>
      )}
    </motion.button>
  );
}
