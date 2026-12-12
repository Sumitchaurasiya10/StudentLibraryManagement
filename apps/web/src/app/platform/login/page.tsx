'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Mail, LockKeyhole, Building2, BarChart3, Server } from 'lucide-react';
import apiClient, { clearAuthStorage } from '../../../lib/api-client';
import { BRAND } from '../../../config/brand';
import { StudyNestLogo } from '../../../components/brand/StudyNestLogo';
import { AuthLayout } from '../../../components/auth/AuthLayout';
import { AuthCard } from '../../../components/auth/AuthCard';
import { AuthInput } from '../../../components/auth/AuthInput';
import { PasswordInput } from '../../../components/auth/PasswordInput';
import { RememberMe } from '../../../components/auth/RememberMe';
import { ForgotPassword } from '../../../components/auth/ForgotPassword';
import { AuthButton } from '../../../components/auth/AuthButton';
import { PlatformAdminBackground } from '../../../components/auth/PlatformAdminBackground';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLATFORM_REMEMBER_EMAIL_KEY = 'studynest_platform_remembered_email';
const PLATFORM_REMEMBER_PREF_KEY = 'studynest_platform_remember_pref';

export default function PlatformLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const submittingRef = useRef(false);

  // Restore non-sensitive remembered admin email preference (never stores passwords)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedPref = localStorage.getItem(PLATFORM_REMEMBER_PREF_KEY);
        const savedEmail = localStorage.getItem(PLATFORM_REMEMBER_EMAIL_KEY);
        if (savedPref === 'false') {
          setRememberMe(false);
        } else if (savedEmail) {
          setEmail(savedEmail);
          setRememberMe(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const validateForm = (): boolean => {
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Official admin email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid official email address.';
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
      const response = await apiClient.post('/auth/login', {
        email: email.trim(),
        password,
        rememberMe,
        portal: 'platform',
      });

      if (response.data?.success) {
        const { accessToken, refreshToken, user } = response.data;

        if (user?.role !== 'Platform Admin' && !user?.permissions?.includes('platform:manage')) {
          setError('Access Denied: Only authorized Platform Super Admin accounts are permitted.');
          setLoading(false);
          submittingRef.current = false;
          return;
        }

        clearAuthStorage();
        const targetStorage = rememberMe ? localStorage : sessionStorage;
        targetStorage.setItem('access_token', accessToken);
        if (rememberMe && refreshToken) {
          targetStorage.setItem('refresh_token', refreshToken);
        }
        targetStorage.setItem('user_payload', JSON.stringify(user));

        try {
          localStorage.setItem(PLATFORM_REMEMBER_PREF_KEY, String(rememberMe));
          if (rememberMe) {
            localStorage.setItem(PLATFORM_REMEMBER_EMAIL_KEY, email.trim());
          } else {
            localStorage.removeItem(PLATFORM_REMEMBER_EMAIL_KEY);
          }
        } catch {
          // Ignore storage errors
        }

        router.push('/platform/dashboard');
      } else {
        setError(response.data?.message || 'Platform authentication failed.');
        setLoading(false);
        submittingRef.current = false;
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
          'Invalid Platform Super Admin credentials.'
      );
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const enterprisePillars = [
    { icon: Building2, label: 'Multi-Branch Management' },
    { icon: BarChart3, label: 'Advanced Analytics' },
    { icon: ShieldCheck, label: 'Enterprise Security' },
  ];

  return (
    <AuthLayout
      variant="platform"
      background={<PlatformAdminBackground />}
      showThemeToggle={false}
      maxWidthClass="max-w-7xl"
      footerTagline="One Platform. Every Branch. Complete Control."
      footerLeft={
        <div className="flex items-center gap-4 text-[#9AC2C6] font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#0D2A33] border border-[#55D0C6]/30 flex items-center justify-center text-[#55D0C6]">
              <ShieldCheck className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Enterprise Security</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#0D2A33] border border-[#55D0C6]/30 flex items-center justify-center text-[#55D0C6]">
              <Server className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Platform Administration</span>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-6">
        {/* Left Zone: Enterprise StudyNest Branding & Platform Pillars */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left">
          <StudyNestLogo
            bareMark
            surface="dark"
            size="lg"
            subtitle={BRAND.tagline}
          />

          <div className="mt-6">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Platform Administration
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#A4CFD3] mt-2">
              One Platform. Every Branch. Complete Control.
            </p>
          </div>

          <div className="hidden sm:grid grid-cols-3 gap-2.5 mt-6 w-full max-w-[460px]">
            {enterprisePillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.label}
                  className="p-3 rounded-xl bg-[#092029]/80 border border-[#55D0C6]/25 backdrop-blur-md flex items-center gap-2 text-left shadow-[0_0_24px_rgba(85,208,198,0.08)]"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#103843] border border-[#55D0C6]/35 flex items-center justify-center text-[#55D0C6] shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-bold text-[#D9F3F1] leading-tight">
                    {pillar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Zone: Glowing Dark Glass Platform Admin Login Card */}
        <div className="lg:col-span-4 flex justify-center">
          <AuthCard
            heading="Platform Admin Login"
            subtitle="Sign in to manage the entire platform."
            icon={<ShieldCheck className="w-5 h-5" />}
            error={error}
            surface="dark"
            footer={
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#8BB4B9]">
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="w-3.5 h-3.5 text-[#55D0C6]" />
                  <span>Secure &amp; Encrypted Login</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#0E2A33] border border-[#55D0C6]/25 text-[#55D0C6] text-[10px] font-bold uppercase tracking-wider">
                  Enterprise Security
                </span>
              </div>
            }
          >
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <AuthInput
                id="platform-email"
                name="email"
                type="email"
                label="Official Admin Email"
                icon={<Mail className="w-4.5 h-4.5" />}
                placeholder="Enter your admin email"
                autoComplete="email"
                value={email}
                error={fieldErrors.email}
                surface="dark"
                onChange={(val) => {
                  setEmail(val);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (error) setError(null);
                }}
              />

              <PasswordInput
                id="platform-password"
                value={password}
                error={fieldErrors.password}
                surface="dark"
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
                  id="platform-remember-me"
                  checked={rememberMe}
                  onChange={setRememberMe}
                  surface="dark"
                />
                <ForgotPassword href="/reset-password?portal=platform" surface="dark" />
              </div>

              <AuthButton
                label="Secure Sign In"
                loadingLabel="Verifying Super Admin..."
                loading={loading}
                icon={<ShieldCheck className="w-4.5 h-4.5" color="#FFFFFF" />}
                surface="dark"
              />
            </form>
          </AuthCard>
        </div>

        {/* Right Zone: Open space for glowing Cloud + Server Infrastructure Illustration */}
        <div className="hidden lg:block lg:col-span-3" aria-hidden="true" />
      </div>
    </AuthLayout>
  );
}
