'use client';

import React, { useState } from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';

export interface PasswordInputProps {
  id: string;
  name?: string;
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  surface?: 'auto' | 'dark';
  autoComplete?: string;
}

export function PasswordInput({
  id,
  name = 'password',
  label = 'Password',
  placeholder = 'Enter your password',
  value,
  onChange,
  error,
  surface = 'auto',
  autoComplete = 'current-password',
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);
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
          <Lock className="w-4.5 h-4.5" />
        </div>
        <input
          id={id}
          name={name}
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete}
          suppressHydrationWarning={true}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`block w-full pl-14 pr-11 py-2.5 h-11 rounded-xl border text-sm font-medium transition-all duration-200 ${
            isDark
              ? '!bg-[#08151C] !border-[#1E444D] !text-[#EDF7F5] placeholder:!text-[#60848A] focus:!border-[#55D0C6] focus:!shadow-[0_0_0_2px_rgba(85,208,198,0.2)]'
              : ''
          } ${
            error
              ? '!border-rose-400 dark:!border-rose-500/70 focus:!shadow-[0_0_0_2px_rgba(244,63,94,0.2)]'
              : ''
          }`}
        />
        <button
          type="button"
          suppressHydrationWarning={true}
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          title={showPassword ? 'Hide password' : 'Show password'}
          className={`absolute inset-y-0 right-0 px-3.5 flex items-center justify-center transition-colors cursor-pointer ${
            isDark
              ? 'text-[#6CA6AD] hover:text-[#55D0C6]'
              : 'text-[#718589] dark:text-[#8AA4A1] hover:text-[#124F52] dark:hover:text-[#55D0C6]'
          }`}
        >
          {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
        </button>
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
