'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { useTheme } from '../../app/providers';

export interface RememberMeProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  surface?: 'auto' | 'dark';
}

export function RememberMe({
  id = 'remember-me',
  checked,
  onChange,
  surface = 'auto',
}: RememberMeProps) {
  const { theme } = useTheme();
  const isDark = surface === 'dark' || theme === 'dark';

  return (
    <label
      htmlFor={id}
      className="inline-flex items-center gap-2 cursor-pointer select-none group"
    >
      <span className="relative flex items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#55D0C6] ${
            checked
              ? isDark
                ? 'bg-[#55D0C6] border-[#55D0C6]'
                : 'bg-[#168B89] border-[#168B89]'
              : surface === 'dark'
              ? 'bg-[#08151C] border-[#29555F] group-hover:border-[#55D0C6]'
              : 'bg-white dark:bg-[#101F25] border-[#B6CFCB] dark:border-[#3D6169] group-hover:border-[#168B89]'
          }`}
        >
          {checked && (
            <Check
              className="w-3 h-3 stroke-[3]"
              color={isDark ? '#07151C' : '#FFFFFF'}
            />
          )}
        </span>
      </span>
      <span
        className={`text-xs font-semibold transition-colors ${
          surface === 'dark'
            ? 'text-[#A8CFD2] group-hover:text-white'
            : 'text-[#526A6D] dark:text-[#B4CAC7] group-hover:text-[#172D35] dark:group-hover:text-white'
        }`}
      >
        Remember Me
      </span>
    </label>
  );
}
