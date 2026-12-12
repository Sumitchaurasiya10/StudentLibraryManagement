'use client';

import React, { useState, useRef, useEffect } from 'react';
import { GraduationCap, Mail, BookOpen, QrCode, CalendarCheck } from 'lucide-react';
import { apiClient, clearAuthStorage } from '../../../lib/api-client';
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
import { StudentLoginBackground } from '../../../components/auth/StudentLoginBackground';

const STUDENT_REMEMBER_ID_KEY = 'studynest_student_remembered_id';
const STUDENT_REMEMBER_PREF_KEY = 'studynest_student_remember_pref';

export default function StudentLoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});

  const submittingRef = useRef(false);

  // Restore non-sensitive remembered Student ID / email (never stores passwords)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedPref = localStorage.getItem(STUDENT_REMEMBER_PREF_KEY);
        const savedId = localStorage.getItem(STUDENT_REMEMBER_ID_KEY);
        if (savedPref === 'false') {
          setRememberMe(false);
        } else if (savedId) {
          setIdentifier(savedId);
          setRememberMe(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const validateForm = (): boolean => {
    const nextErrors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Student ID or Email is required.';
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
      const res = await apiClient.post('/auth/student/login', {
        email: identifier.trim(),
        password,
        rememberMe,
      });

      if (res.data?.success && res.data?.student) {
        const token = res.data.accessToken || res.data.token;
        const refreshToken = res.data.refreshToken;
        const studentPayload = {
          ...res.data.student,
          role: 'student',
        };

        if (!token) {
          setError('Authentication token missing from server response.');
          setLoading(false);
          submittingRef.current = false;
          return;
        }

        clearAuthStorage();
        const targetStorage = rememberMe ? localStorage : sessionStorage;

        targetStorage.setItem('access_token', token);
        if (rememberMe && refreshToken) {
          targetStorage.setItem('refresh_token', refreshToken);
        }
        targetStorage.setItem('user_payload', JSON.stringify(studentPayload));
        targetStorage.setItem('student_token', token);
        targetStorage.setItem('student_session', JSON.stringify(studentPayload));

        if (studentPayload.tenantId) {
          targetStorage.setItem('tenant_id', studentPayload.tenantId);
        }
        if (studentPayload.tenantSubdomain) {
          targetStorage.setItem('tenant_subdomain', studentPayload.tenantSubdomain);
        }

        try {
          localStorage.setItem(STUDENT_REMEMBER_PREF_KEY, String(rememberMe));
          if (rememberMe) {
            localStorage.setItem(STUDENT_REMEMBER_ID_KEY, identifier.trim());
          } else {
            localStorage.removeItem(STUDENT_REMEMBER_ID_KEY);
          }
        } catch {
          // Ignore storage errors
        }

        window.location.href = '/student/dashboard';
      } else {
        setError(res.data?.message || 'Student authentication failed.');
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
          'Invalid Student ID / Email or password.'
      );
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <AuthLayout
      variant="student"
      background={<StudentLoginBackground />}
      maxWidthClass="max-w-6xl"
      footerTagline={BRAND.tagline}
      footerLeft={
        <div className="flex items-center gap-4 lg:gap-5 text-[#172D35] dark:text-[#B4CAC7] font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <BookOpen className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Dedicated Study Desk</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <QrCode className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">QR Check-In Pass</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-[#E7F5F1] dark:bg-[#168B89]/25 flex items-center justify-center text-[#168B89] dark:text-[#55D0C6]">
              <CalendarCheck className="w-3.5 h-3.5" />
            </span>
            <span className="text-[11px]">Attendance &amp; Renewal</span>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8">
        {/* Left Visual Callout Zone over Sunlit Reading Room */}
        <div className="hidden lg:flex lg:col-span-6 flex-col items-start justify-start min-h-[360px] pt-2 pl-4">
          <div className="inline-flex flex-col items-center -rotate-3 ml-16 mt-2">
            <p className="font-display text-2xl font-extrabold text-[#124F52] dark:text-[#EDF7F5] leading-snug drop-shadow-xs">
              Study Smart...
              <span className="block text-[#168B89] dark:text-[#55D0C6] pl-4">
                Achieve More....
              </span>
            </p>
            <svg viewBox="0 0 110 42" fill="none" className="w-24 h-9 mt-1 ml-12 text-[#168B89] dark:text-[#55D0C6]">
              <path
                d="M6 8C34 24 68 30 98 22"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
              <path
                d="M90 16L101 21L93 30"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Right Column: Horizontal StudyNest Logo + Student Portal Card */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center">
          <div className="mb-4 flex justify-center">
            <StudyNestLogo
              bareMark
              size="lg"
              subtitle={BRAND.tagline}
            />
          </div>

          <AuthCard
            badge="Student Portal"
            heading="Welcome Back, Student!"
            subtitle="Your study journey continues here."
            icon={<GraduationCap className="w-5 h-5" />}
            error={error}
            footer={<ContactSupportTrigger audience="student" />}
          >
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <AuthInput
                id="student-identifier"
                name="identifier"
                type="text"
                label="Student ID / Email"
                icon={<Mail className="w-4.5 h-4.5" />}
                placeholder="Enter your student ID or email"
                autoComplete="username"
                value={identifier}
                error={fieldErrors.identifier}
                onChange={(val) => {
                  setIdentifier(val);
                  if (fieldErrors.identifier) {
                    setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                  }
                  if (error) setError(null);
                }}
              />

              <PasswordInput
                id="student-password"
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
                  id="student-remember-me"
                  checked={rememberMe}
                  onChange={setRememberMe}
                />
                <ForgotPassword href="/reset-password?portal=student" />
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
