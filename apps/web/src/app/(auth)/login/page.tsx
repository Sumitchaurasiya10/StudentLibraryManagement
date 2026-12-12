'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Settings, Mail, Building2, UserCheck, CreditCard, BarChart3 } from 'lucide-react';
import { useAuth } from '../../providers';
import { BRAND } from '../../../config/brand';
import { StudyNestLogo } from '../../../components/brand/StudyNestLogo';
import { AuthLayout } from '../../../components/auth/AuthLayout';
import { AuthCard } from '../../../components/auth/AuthCard';
import { AuthInput } from '../../../components/auth/AuthInput';
import { PasswordInput } from '../../../components/auth/PasswordInput';
import { RememberMe } from '../../../components/auth/RememberMe';
import { ForgotPassword } from '../../../components/auth/ForgotPassword';
import { AuthButton } from '../../../components/auth/AuthButton';
import { ContactSupportTrigger } from '../../../components/auth/ContactSupportModal';
import { ManagementLoginBackground } from '../../../components/auth/ManagementLoginBackground';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBERED_EMAIL_KEY = 'studynest_remembered_email';
const REMEMBER_PREF_KEY = 'studynest_remember_pref';

export default function ManagementLoginPage() {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const submittingRef = useRef(false);

  // Restore non-sensitive remembered work email and checkbox preference (never stores passwords)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedPref = localStorage.getItem(REMEMBER_PREF_KEY);
        const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
        if (savedPref === 'false') {
          setRememberMe(false);
        } else if (savedEmail) {
          setEmail(savedEmail);
          setRememberMe(true);
        }
      } catch {
        // Ignore storage access errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const validateForm = (): boolean => {
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Work email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid work email address.';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    setError(null);
    if (!validateForm()) return;

    submittingRef.current = true;
    setLoading(true);

    try {
      const authenticatedUser = await login(email.trim(), password, rememberMe, 'management');

      try {
        localStorage.setItem(REMEMBER_PREF_KEY, String(rememberMe));
        if (rememberMe) {
          localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        } else {
          localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      // Redirect according to backend-assigned role
      if (
        authenticatedUser?.role === 'Platform Admin' ||
        authenticatedUser?.permissions?.includes('platform:manage')
      ) {
        window.location.href = '/platform/dashboard';
      } else if (authenticatedUser?.role === 'student') {
        window.location.href = '/student/dashboard';
      } else {
        window.location.href = '/admin';
      }
    } catch (err: unknown) {
      const apiErr = err as {
        response?: { data?: { message?: string; errors?: { message?: string }[] } };
        userFriendlyMessage?: string;
      };
      setError(
        apiErr?.response?.data?.message ||
          apiErr?.response?.data?.errors?.[0]?.message ||
          apiErr?.userFriendlyMessage ||
          'Failed to authenticate. Please verify your work email and password.'
      );
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const operationalHighlights = [
    { icon: Building2, label: 'Manage Branches' },
    { icon: UserCheck, label: 'Track Attendance' },
    { icon: CreditCard, label: 'Manage Students & Billing' },
    { icon: BarChart3, label: 'Billing & Analytics' },
  ];

  return (
    <AuthLayout
      variant="management"
      background={<ManagementLoginBackground />}
      maxWidthClass="max-w-6xl"
      footerTagline="Manage Smarter. Operate Better. Grow Faster."
      footerLeft={
        <div className="flex items-center gap-4 lg:gap-5 text-[#172D35] dark:text-[#B4CAC7] font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <Building2 className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Manage Branches</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <UserCheck className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Track Attendance</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <BarChart3 className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Billing &amp; Analytics</span>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-10">
        {/* Left Zone: StudyNest Logo + Display Tagline + Operational Highlights */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left lg:pb-20">
          <StudyNestLogo
            bareMark
            size="lg"
            subtitle={BRAND.tagline}
          />

          <div className="mt-5 sm:mt-6 max-w-md">
            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-[#172D35] dark:text-[#EDF7F5] leading-[1.15]">
              Manage Smarter.
              <span className="block text-[#168B89] dark:text-[#55D0C6]">
                Operate Better.
              </span>
            </h1>
            <svg viewBox="0 0 220 10" fill="none" className="w-44 h-2.5 mt-1.5 mx-auto lg:mx-0">
              <path
                d="M2 8C72 2 148 2 218 7"
                stroke="#55D0C6"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Operational Highlight List (beside workspace laptop on desktop) */}
          <div className="hidden md:grid grid-cols-2 lg:grid-cols-1 gap-2.5 mt-5 lg:ml-auto lg:mr-6 bg-white/65 dark:bg-[#162C33]/70 backdrop-blur-md border border-[#CBE6E0] dark:border-[#315057] rounded-2xl p-3.5 shadow-sm">
            {operationalHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-2.5 text-xs font-bold text-[#172D35] dark:text-[#EDF7F5]">
                  <span className="w-7 h-7 rounded-full bg-[#E7F5F1] dark:bg-[#168B89]/25 border border-[#C7EAE2] dark:border-[#55D0C6]/30 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6] shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Zone: Management Portal Card */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-end justify-center">
          <AuthCard
            badge="Management Portal"
            heading="Welcome to StudyNest!"
            subtitle="Sign in to manage your study centre."
            icon={<Settings className="w-5 h-5" />}
            error={error}
            footer={<ContactSupportTrigger audience="management" />}
          >
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <AuthInput
                id="management-email"
                name="email"
                type="email"
                label="Work Email Address"
                icon={<Mail className="w-4.5 h-4.5" />}
                placeholder="Enter your work email"
                autoComplete="email"
                value={email}
                error={fieldErrors.email}
                onChange={(val) => {
                  setEmail(val);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (error) setError(null);
                }}
              />

              <PasswordInput
                id="management-password"
                value={password}
                error={fieldErrors.password}
                onChange={(val) => {
                  setPassword(val);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                  if (error) setError(null);
                }}
              />

              <div className="flex items-center justify-between pt-0.5">
                <RememberMe
                  id="management-remember-me"
                  checked={rememberMe}
                  onChange={setRememberMe}
                />
                <ForgotPassword href="/reset-password?portal=management" />
              </div>

              <AuthButton
                label="Sign In"
                loadingLabel="Signing in..."
                loading={loading}
              />
            </form>
          </AuthCard>
        </div>
      </div>
    </AuthLayout>
  );
}
