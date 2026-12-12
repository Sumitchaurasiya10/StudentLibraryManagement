'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../app/providers';

interface ThemeToggleProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { button: string; icon: string }> = {
  sm: { button: 'w-8 h-8', icon: 'w-3.5 h-3.5' },
  md: { button: 'w-8 h-8 sm:w-9 sm:h-9', icon: 'w-4 h-4' },
  lg: { button: 'w-10 h-10', icon: 'w-4.5 h-4.5' },
};

/**
 * Unified StudyNest Theme Toggle Button.
 * Uses CSS `.dark` visibility classes so initial paint stays flash-free
 * and switches modes immediately without delayed color animations.
 */
export function ThemeToggle({ size = 'md', className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const dimensions = SIZE_CLASSES[size];

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`rounded-full bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] flex items-center justify-center cursor-pointer ${dimensions.button} ${className}`}
    >
      <Sun className={`${dimensions.icon} text-[#B77932] block dark:hidden`} />
      <Moon className={`${dimensions.icon} text-[#53D6D0] hidden dark:block`} />
    </button>
  );
}
