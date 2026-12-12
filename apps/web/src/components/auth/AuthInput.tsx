'use client';

import React from 'react';

export interface AuthInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  id: string;
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  surface?: 'auto' | 'dark';
}

export function AuthInput({
  id,
  label,
  icon,
  value,
  onChange,
  error,
  surface = 'auto',
  className = '',
  ...rest
}: AuthInputProps) {
  const isDark = surface === 'dark';
  const errorId = `${id}-error`;

  return (
    <div>
      <label
        htmlFor={id}
        className={`block text-xs font-bold mb-1.5 ${
          isDark ? 'text-[#D6ECEE]' : 'text-[#172D35] dark:text-[#EDF7F5]'
        }`}
      >
        {label}
      </label>
      <div className="relative">
        <div
          className={`absolute inset-y-0 left-0 w-11 flex items-center justify-center border-r pointer-events-none ${
            isDark
              ? 'border-[#1B3E47] text-[#6CA6AD]'
              : 'border-[#E4EFEA] dark:border-[#2A474F] text-[#526A6D] dark:text-[#8AA4A1]'
          }`}
        >
          {icon}
        </div>
        <input
          id={id}
          suppressHydrationWarning={true}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`block w-full pl-14 pr-4 py-2.5 h-11 rounded-xl border text-sm font-medium transition-all duration-200 ${
            isDark
              ? '!bg-[#08151C] !border-[#1E444D] !text-[#EDF7F5] placeholder:!text-[#60848A] focus:!border-[#55D0C6] focus:!shadow-[0_0_0_2px_rgba(85,208,198,0.2)]'
              : ''
          } ${
            error
              ? '!border-rose-400 dark:!border-rose-500/70 focus:!shadow-[0_0_0_2px_rgba(244,63,94,0.2)]'
              : ''
          } ${className}`}
          {...rest}
        />
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
