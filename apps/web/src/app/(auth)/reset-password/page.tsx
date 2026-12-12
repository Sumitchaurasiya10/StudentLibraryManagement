'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, ArrowLeft, CheckCircle, ShieldCheck } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { BRAND } from '../../../config/brand';
import { AuthLayout } from '../../../components/auth/AuthLayout';
import { AuthBranding } from '../../../components/auth/AuthBranding';
import { AuthCard } from '../../../components/auth/AuthCard';
import { AuthInput } from '../../../components/auth/AuthInput';
import { AuthButton } from '../../../components/auth/AuthButton';
import { StudentLoginBackground } from '../../../components/auth/StudentLoginBackground';
import { ManagementLoginBackground } from '../../../components/auth/ManagementLoginBackground';
import { PlatformAdminBackground } from '../../../components/auth/PlatformAdminBackground';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const portal = searchParams.get('portal');

  const isPlatform = portal === 'platform';
  const isStudent = portal === 'student';
  const backHref = isPlatform ? '/platform/login' : isStudent ? '/student/login' : '/login';
  const surface: 'auto' | 'dark' = isPlatform ? 'dark' : 'auto';

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      await apiClient.post('/auth/forgot-password', { email: trimmed });
      setSuccess(true);
    } catch (err: unknown) {
      const networkErr = err as { code?: string };
      if (networkErr?.code === 'ERR_NETWORK') {
        setError('Network Error: Cannot connect to the server.');
      } else {
        setSuccess(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const background = isPlatform ? (
    <PlatformAdminBackground />
  ) : isStudent ? (
    <StudentLoginBackground />
  ) : (
    <ManagementLoginBackground />
  );

  return (
    <AuthLayout
      variant={isPlatform ? 'platform' : isStudent ? 'student' : 'management'}
      background={background}
      showThemeToggle={!isPlatform}
      footerTagline={BRAND.tagline}
    >
      <AuthBranding
        subtitle="Account Recovery Center"
        badge={isPlatform ? 'Platform Administration' : undefined}
        surface={surface}
      />

      <AuthCard
        heading="Reset Password"
        subtitle="Enter your email address to receive recovery instructions."
        icon={<ShieldCheck className="w-5 h-5" />}
        error={error}
        surface={surface}
      >
        {success ? (
          <div className="space-y-5">
            <div
              className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
                isPlatform
                  ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-200'
                  : 'bg-[#E7F5F1] dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/30 text-[#124F52] dark:text-emerald-200'
              }`}
            >
              <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                Check your inbox! If an account exists, recovery details have been dispatched to{' '}
                <strong>{email}</strong>.
              </span>
            </div>
            <Link
              href={backHref}
              className="w-full py-3 px-4 bg-[#124F52] hover:bg-[#168B89] text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Login</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <AuthInput
              id="recovery-email"
              name="email"
              type="email"
              label="Account Email Address"
              icon={<Mail className="w-4.5 h-4.5" />}
              placeholder={isPlatform ? 'admin@studynest.app' : 'you@studynest.app'}
              autoComplete="email"
              value={email}
              surface={surface}
              onChange={(val) => {
                setEmail(val);
                if (error) setError(null);
              }}
            />

            <AuthButton
              label="Send Recovery Email"
              loadingLabel="Sending Recovery..."
              loading={loading}
              surface={surface}
            />

            <div className="text-center pt-1">
              <Link
                href={backHref}
                className={`text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  isPlatform
                    ? 'text-[#55D0C6] hover:text-[#86EAE2]'
                    : 'text-[#168B89] dark:text-[#55D0C6] hover:text-[#124F52] dark:hover:text-white'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </Link>
            </div>
          </form>
        )}
      </AuthCard>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F2F9F6] dark:bg-[#101F25] text-[#172D35] dark:text-[#EDF7F5] text-sm font-semibold">
          Loading {BRAND.name} Recovery...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
