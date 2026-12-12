'use client';

import React, { useState, useEffect, Suspense } from 'react';
import QRCode from 'qrcode';
import { useStudentPortal } from '../StudentPortalContext';
import { apiClient } from '../../../../lib/api-client';
import {
  User,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  Info,
  Lock,
  Home,
  Armchair,
  Clock,
  BookOpen,
  Printer,
  Download,
  RefreshCw,
  Calendar,
  Pencil,
  Check,
  X,
  Loader2,
  CheckCircle2,
  RotateCcw,
  CreditCard,
  Gem,
  Eye,
  EyeOff
} from 'lucide-react';

function StudentProfileContent() {
  const {
    student,
    fetchStudentData,
    qrCardData,
    fetchQRCard,
    activeSubscription,
    setShowRenewalModal
  } = useStudentPortal();

  // Modals state
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({ mobile: '', email: '' });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsForm, setDetailsForm] = useState({ emergencyContact: '', address: '' });
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Sync initial student details
  useEffect(() => {
    if (student) {
      setContactForm({
        mobile: student.mobile || '',
        email: student.email || ''
      });
      setDetailsForm({
        emergencyContact: student.emergency_contact || '',
        address: student.address || ''
      });
    }
  }, [student]);

  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

  // Keep QR code updated and generated locally as base64
  useEffect(() => {
    fetchQRCard();
    const interval = setInterval(fetchQRCard, 30000);
    return () => clearInterval(interval);
  }, []);

  const qrData = qrCardData?.qrData || `STUDENT:${student?.id}:${student?.student_id_card}`;

  useEffect(() => {
    if (!qrData) return;
    QRCode.toDataURL(qrData, {
      width: 240,
      margin: 1,
      color: {
        dark: '#123D43',
        light: '#FFFFFF'
      }
    })
      .then((url: string) => setQrCodeUrl(url))
      .catch((err: unknown) => {
        console.error('Failed to generate QR data URL:', err);
        setQrCodeUrl(`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrData)}`);
      });
  }, [qrData]);

  const handlePrintCard = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const printableQr = qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrData)}`;
    const avatarUrl = student?.photo_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(student?.name || 'Student')}`;
    const branchName = student?.branch_name ? student.branch_name.toUpperCase() : 'DOWNTOWN LIBRARY';
    const studentName = student?.name || 'Student';
    const studentId = student?.student_id_card || 'STU-ID';
    const seatNumber = student?.seat_number || 'N/A';
    const shiftName = student?.shift_name || 'Regular Shift';
    const validityDate = membershipStatus.formattedExpiry || 'N/A';
    const statusLabel = membershipStatus.label.toUpperCase();

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <title>StudyNest ID Card - ${studentName}</title>
          <style>
            @page {
              size: 85.6mm 54mm;
              margin: 0;
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              background-color: #e5eceb;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              color: #172C30;
              padding: 20px;
            }

            /* Standard Wallet ID: 85.6mm x 54mm (approx 324px x 204px @ 96dpi, 1011px x 638px @ 300dpi) */
            .id-card {
              width: 85.6mm;
              height: 54mm;
              background: #ffffff;
              border-radius: 3.2mm;
              border: 0.35mm solid #187F83;
              overflow: hidden;
              position: relative;
              box-shadow: 0 8px 24px rgba(18, 61, 67, 0.16);
              display: flex;
              flex-direction: column;
              page-break-inside: avoid;
            }

            /* Card Header */
            .card-header {
              background: linear-gradient(135deg, #123D43 0%, #155359 60%, #187F83 100%) !important;
              color: #ffffff;
              padding: 2.2mm 3.2mm;
              display: flex;
              align-items: center;
              justify-content: space-between;
              border-bottom: 0.4mm solid #53D6D0;
            }
            .header-left {
              display: flex;
              align-items: center;
              gap: 1.8mm;
            }
            .logo-icon {
              width: 4.5mm;
              height: 4.5mm;
              fill: none;
              stroke: #53D6D0;
              stroke-width: 2.5;
              stroke-linecap: round;
              stroke-linejoin: round;
            }
            .library-info {
              display: flex;
              flex-direction: column;
              line-height: 1.15;
            }
            .library-name {
              font-size: 2.7mm;
              font-weight: 900;
              letter-spacing: 0.2mm;
              text-transform: uppercase;
              color: #ffffff;
            }
            .card-type-tag {
              font-size: 1.6mm;
              color: #53D6D0;
              font-weight: 700;
              letter-spacing: 0.15mm;
              text-transform: uppercase;
            }
            .status-pill {
              font-size: 1.6mm;
              font-weight: 800;
              background: #059669 !important;
              color: #ffffff !important;
              padding: 0.6mm 2.2mm;
              border-radius: 9999px;
              letter-spacing: 0.15mm;
              display: inline-flex;
              align-items: center;
              box-shadow: 0 1px 3px rgba(0,0,0,0.2);
            }

            /* Main Card Body */
            .card-body {
              flex: 1;
              padding: 2.2mm 3.2mm 1.8mm;
              display: flex;
              align-items: stretch;
              gap: 3mm;
              background: linear-gradient(180deg, #FFFFFF 0%, #F9FBFA 100%);
            }

            /* Left: Avatar Column */
            .avatar-col {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              width: 17mm;
              flex-shrink: 0;
            }
            .avatar-container {
              width: 16.5mm;
              height: 16.5mm;
              border-radius: 50%;
              overflow: hidden;
              border: 0.5mm solid #187F83;
              background: #D8F0EC;
              box-shadow: 0 1.5mm 3mm rgba(18, 61, 67, 0.12);
            }
            .avatar-img {
              width: 100%;
              height: 100%;
              object-fit: cover;
              display: block;
            }
            .role-badge {
              margin-top: 1.2mm;
              font-size: 1.4mm;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.1mm;
              color: #123D43;
              background: #D8F0EC !important;
              padding: 0.4mm 1.5mm;
              border-radius: 9999px;
              border: 0.2mm solid #187F83;
            }

            /* Center: Details Grid */
            .info-col {
              flex: 1;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              min-width: 0;
            }
            .student-header {
              line-height: 1.2;
              border-bottom: 0.25mm solid #DCE8E5;
              padding-bottom: 1.2mm;
            }
            .student-name {
              font-size: 3.3mm;
              font-weight: 900;
              color: #123D43;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              text-transform: capitalize;
            }
            .student-id {
              font-family: "Courier New", Courier, monospace;
              font-size: 2mm;
              font-weight: 800;
              color: #187F83;
              letter-spacing: 0.1mm;
            }

            .meta-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 1.2mm 2mm;
              margin-top: 1.2mm;
            }
            .meta-item {
              background: #F4F8F5;
              border: 0.2mm solid #DCE8E5;
              border-radius: 1.2mm;
              padding: 0.8mm 1.4mm;
              display: flex;
              flex-direction: column;
            }
            .meta-label {
              font-size: 1.3mm;
              text-transform: uppercase;
              font-weight: 800;
              color: #718589;
              letter-spacing: 0.05mm;
            }
            .meta-val {
              font-size: 2mm;
              font-weight: 800;
              color: #172C30;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .meta-val.seat {
              font-family: monospace;
              color: #D97706;
              font-weight: 900;
            }

            /* Right: QR Code Column */
            .qr-col {
              width: 18mm;
              flex-shrink: 0;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              background: #F4F8F5;
              border: 0.25mm solid #DCE8E5;
              border-radius: 2mm;
              padding: 1.2mm;
            }
            .qr-box {
              width: 15.5mm;
              height: 15.5mm;
              background: #ffffff;
              padding: 0.5mm;
              border-radius: 1mm;
              border: 0.2mm solid #DCE8E5;
            }
            .qr-box img {
              width: 100%;
              height: 100%;
              display: block;
            }
            .qr-hint {
              font-size: 1.3mm;
              font-weight: 800;
              color: #123D43;
              text-transform: uppercase;
              margin-top: 0.8mm;
              letter-spacing: 0.08mm;
              text-align: center;
            }

            /* Bottom Footer Bar */
            .card-footer {
              background: #123D43 !important;
              color: #ffffff;
              padding: 1.2mm 3.2mm;
              display: flex;
              align-items: center;
              justify-content: space-between;
              font-size: 1.6mm;
            }
            .validity-text {
              font-weight: 700;
              color: #EDF7F5;
            }
            .validity-text span {
              color: #53D6D0;
              font-weight: 800;
            }
            .notice-text {
              font-size: 1.4mm;
              color: #B4CAC7;
              letter-spacing: 0.05mm;
            }

            /* Print overrides */
            @media print {
              html, body {
                background: none !important;
                padding: 0 !important;
                margin: 0 !important;
                min-height: auto !important;
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
              }
              .id-card {
                box-shadow: none !important;
                border: 0.3mm solid #187F83 !important;
                margin: 0 !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="id-card">
            <!-- Top Header -->
            <div class="card-header">
              <div class="header-left">
                <svg class="logo-icon" viewBox="0 0 24 24">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path>
                  <path d="M6 6h10"></path>
                  <path d="M6 10h10"></path>
                </svg>
                <div class="library-info">
                  <div class="library-name">${branchName}</div>
                  <div class="card-type-tag">StudyNest Membership Card</div>
                </div>
              </div>
              <div class="status-pill">${statusLabel}</div>
            </div>

            <!-- Main Card Content -->
            <div class="card-body">
              <!-- Avatar Column -->
              <div class="avatar-col">
                <div class="avatar-container">
                  <img class="avatar-img" src="${avatarUrl}" alt="Student" />
                </div>
                <div class="role-badge">Student</div>
              </div>

              <!-- Information Column -->
              <div class="info-col">
                <div class="student-header">
                  <div class="student-name">${studentName}</div>
                  <div class="student-id">ID: ${studentId}</div>
                </div>

                <div class="meta-grid">
                  <div class="meta-item">
                    <span class="meta-label">Seat No</span>
                    <span class="meta-val seat">${seatNumber}</span>
                  </div>
                  <div class="meta-item">
                    <span class="meta-label">Shift</span>
                    <span class="meta-val">${shiftName}</span>
                  </div>
                  <div class="meta-item" style="grid-column: span 2;">
                    <span class="meta-label">Library</span>
                    <span class="meta-val">${student?.branch_name || 'Downtown Library'}</span>
                  </div>
                </div>
              </div>

              <!-- QR Entry Column -->
              <div class="qr-col">
                <div class="qr-box">
                  <img id="printQrImg" src="${printableQr}" alt="Scan for Entry" />
                </div>
                <div class="qr-hint">Scan For Entry</div>
              </div>
            </div>

            <!-- Card Footer -->
            <div class="card-footer">
              <div class="validity-text">
                Valid Till: <span>${validityDate}</span>
              </div>
              <div class="notice-text">
                Authorized StudyNest Pass
              </div>
            </div>
          </div>

          <script>
            window.addEventListener('load', function() {
              const qr = document.getElementById('printQrImg');
              if (qr && !qr.complete) {
                qr.onload = function() {
                  window.print();
                };
              } else {
                setTimeout(function() {
                  window.print();
                }, 150);
              }
            });
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Handlers
  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    try {
      setContactLoading(true);
      await apiClient.put('/student-portal/profile', {
        mobile: contactForm.mobile,
        email: contactForm.email
      });
      setShowContactModal(false);
      await fetchStudentData();
    } catch (err: any) {
      setContactError(err.response?.data?.message || 'Failed to update contact.');
    } finally {
      setContactLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    try {
      setPasswordLoading(true);
      await apiClient.put('/student-portal/profile', {
        oldPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setPasswordSuccess('Password updated successfully!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => {
        setShowPasswordModal(false);
        setPasswordSuccess(null);
      }, 1500);
    } catch (err: any) {
      setPasswordError(err.response?.data?.message || 'Current password is incorrect.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setDetailsLoading(true);
      await apiClient.put('/student-portal/profile', {
        emergencyContact: detailsForm.emergencyContact,
        address: detailsForm.address
      });
      setShowDetailsModal(false);
      await fetchStudentData();
    } catch (err) {
      console.error('Failed to update details:', err);
    } finally {
      setDetailsLoading(false);
    }
  };

  // Dynamic Membership Status Calculation
  const calculateMembershipStatus = () => {
    if (!activeSubscription || !activeSubscription.end_date) {
      return {
        status: 'INACTIVE',
        label: 'Inactive',
        badgeClass: 'bg-slate-500/10 text-slate-500 border-slate-500/20',
        dotClass: 'bg-slate-400',
        daysLeft: 0,
        progressPercent: 0,
        formattedExpiry: 'N/A'
      };
    }

    const now = new Date();
    const endDate = new Date(activeSubscription.end_date);
    const startDate = activeSubscription.start_date
      ? new Date(activeSubscription.start_date)
      : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const diffMs = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    const totalDuration = Math.max(1, endDate.getTime() - startDate.getTime());
    const elapsedDuration = Math.max(0, now.getTime() - startDate.getTime());
    // Progress calculation: show remaining % or elapsed % (at least 15% so bar is visible and working)
    const rawProgress = Math.round((elapsedDuration / totalDuration) * 100);
    const progressPercent = Math.min(100, Math.max(15, rawProgress));

    const formattedExpiry = endDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    if (diffDays <= 0) {
      return {
        status: 'EXPIRED',
        label: 'Expired',
        badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
        dotClass: 'bg-rose-500',
        daysLeft: 0,
        progressPercent: 100,
        formattedExpiry
      };
    }

    if (diffDays <= 7) {
      return {
        status: 'EXPIRING_SOON',
        label: `Expiring Soon (${diffDays}d)`,
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        dotClass: 'bg-amber-500',
        daysLeft: diffDays,
        progressPercent,
        formattedExpiry
      };
    }

    return {
      status: 'ACTIVE',
      label: 'Active',
      badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      dotClass: 'bg-emerald-500',
      daysLeft: diffDays,
      progressPercent,
      formattedExpiry
    };
  };

  const membershipStatus = calculateMembershipStatus();
  const membershipFee = Number(activeSubscription?.plan_price ?? activeSubscription?.price ?? 0);
  const pendingDues = Number(activeSubscription?.due_amount || 0);

  return (
    <div className="space-y-6 animate-fade-in text-[#172C30] dark:text-[#EDF7F5]">
      {/* 1. TOP HERO CARD (Banner) */}
      <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs relative overflow-hidden">
        {/* Soft mint/cyan background glow & stacked books illustration */}
        <div className="absolute inset-0 bg-gradient-to-r from-white via-[#D8F0EC]/20 to-[#D8F0EC]/50 dark:from-[#193138] dark:via-[#193138] dark:to-[#187F83]/15 pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Left: Avatar + Name + ID Capsule + Assignment Details */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            {/* Avatar with Status indicator */}
            <div className="relative shrink-0">
              <div className="w-24 h-24 rounded-full bg-[#D8F0EC] dark:bg-[#187F83]/20 p-1 flex items-center justify-center border-2 border-white dark:border-[#193138] shadow-sm">
                <img
                  src={student?.photo_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(student?.name || 'Vivek')}`}
                  alt="Student Avatar"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-[#193138] shadow-xs" />
            </div>

            {/* Name & ID */}
            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] capitalize">
                {student?.name || 'vivek'}
              </h2>
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#D8F0EC] dark:bg-[#187F83]/25 text-[#123D43] dark:text-[#53D6D0] border border-[#187F83]/20">
                  <CreditCard className="w-3 h-3 text-[#187F83] dark:text-[#53D6D0]" />
                  <span>{student?.student_id_card || 'STU-2026-0002'}</span>
                </span>
              </div>
            </div>

            {/* Vertical Separator */}
            <div className="hidden lg:block h-16 w-px bg-[#DCE8E5] dark:bg-[#315057] mx-2" />

            {/* Library Assignment info stack */}
            <div className="space-y-2 text-xs text-[#526A6D] dark:text-[#B4CAC7] sm:pl-2">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                <span className="font-semibold text-[#172C30] dark:text-[#EDF7F5]">
                  {student?.branch_name || 'Downtown Library'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Armchair className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                <span>
                  Seat: <strong className="font-mono text-[#172C30] dark:text-[#EDF7F5]">{student?.seat_number || 'GF001'}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
                <span>
                  Shift: <strong className="text-[#172C30] dark:text-[#EDF7F5]">{student?.shift_name || 'Morning Shift'}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Active status pill + Stacked Books graphic */}
          <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-4">
            <span className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold border shadow-2xs ${membershipStatus.badgeClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${membershipStatus.dotClass}`} />
              <span>{membershipStatus.label}</span>
            </span>

            {/* Stacked books illustration */}
            <div className="hidden sm:block">
              <svg className="w-36 h-20" viewBox="0 0 160 90" fill="none" xmlns="http://www.w3.org/2000/svg">
                <ellipse cx="120" cy="50" rx="35" ry="30" fill="#53D6D0" fillOpacity="0.25" />
                <rect x="52" y="24" width="85" height="18" rx="4" fill="#D8F0EC" stroke="#187F83" strokeWidth="2.5" />
                <path d="M58 33 H132" stroke="#187F83" strokeWidth="1.5" strokeDasharray="3 3" />
                <rect x="47" y="26" width="7" height="14" rx="2" fill="#187F83" />
                <rect x="36" y="46" width="105" height="22" rx="4" fill="#187F83" stroke="#123D43" strokeWidth="2.5" />
                <path d="M44 57 H136" stroke="#53D6D0" strokeWidth="2" />
                <rect x="31" y="49" width="8" height="16" rx="2" fill="#53D6D0" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* 2. MIDDLE ROW (Digital Library Card & Membership Details) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Digital Library Card */}
        <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">
            <CreditCard className="w-4.5 h-4.5 text-[#187F83] dark:text-[#53D6D0]" />
            <span>Digital Library Card</span>
          </div>

          {/* Card Physical Representation */}
          <div className="rounded-2xl overflow-hidden border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#101F25] shadow-xs">
            {/* Top gradient banner */}
            <div className="bg-[#123D43] py-2.5 px-4 text-center">
              <span className="text-[12px] font-black tracking-widest uppercase block text-white drop-shadow-sm">
                {student?.branch_name ? student.branch_name.toUpperCase() : 'DOWNTOWN LIBRARY'}
              </span>
              <span className="text-[10px] text-[#53D6D0] font-bold block mt-0.5 tracking-wide">
                StudyNest Membership Card
              </span>
            </div>

            {/* Card inner body */}
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-[#D8F0EC] p-0.5 shrink-0">
                  <img
                    src={student?.photo_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(student?.name || 'Vivek')}`}
                    alt="Student Card Photo"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-[#172C30] dark:text-[#EDF7F5] capitalize">
                    {student?.name || 'vivek'}
                  </h4>
                  <p className="font-mono text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                    {student?.student_id_card || 'STU-2026-0002'}
                  </p>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 border ${membershipStatus.badgeClass}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${membershipStatus.dotClass}`} />
                    {membershipStatus.label}
                  </span>
                </div>
              </div>

              {/* QR Code */}
              <div className="w-20 h-20 rounded-xl bg-white p-1 border border-[#DCE8E5] dark:border-[#315057] shrink-0 flex items-center justify-center">
                <img src={qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrData)}`} alt="Library Card QR" className="w-full h-full object-contain" />
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handlePrintCard}
              className="flex-1 py-2 px-3 rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#F4F8F5] dark:hover:bg-white/5 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span>Print Card</span>
            </button>

            <a
              href={qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(qrData)}`}
              download="membership-card-qr.png"
              target="_blank"
              rel="noreferrer"
              className="flex-1 py-2 px-3 rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#F4F8F5] dark:hover:bg-white/5 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span>Download QR</span>
            </a>

            <button
              onClick={fetchQRCard}
              className="flex-1 py-2 px-3 rounded-xl border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#F4F8F5] dark:hover:bg-white/5 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span>Refresh QR</span>
            </button>
          </div>

          {/* Expiry footer */}
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#526A6D] dark:text-[#B4CAC7] pt-1 border-t border-[#DCE8E5]/60 dark:border-[#315057]/40">
            <Calendar className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
            <span>Valid till: {membershipStatus.formattedExpiry}</span>
            <Info className="w-3.5 h-3.5 text-[#718589]" />
          </div>
        </div>

        {/* Right: Membership Details */}
        <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#172C30] dark:text-[#EDF7F5]">
              <ShieldCheck className="w-4.5 h-4.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span>Membership Details</span>
            </div>
            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${membershipStatus.badgeClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${membershipStatus.dotClass}`} />
              {membershipStatus.label}
            </span>
          </div>

          {/* Diamond Icon + Plan Name + Validity */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#D8F0EC] dark:bg-[#187F83]/20 flex items-center justify-center text-[#187F83] dark:text-[#53D6D0] shrink-0">
              <Gem className="w-7 h-7" />
            </div>
            <div>
              <h4 className="font-extrabold text-base text-[#172C30] dark:text-[#EDF7F5]">
                {activeSubscription?.plan_name || 'No Active Plan'}
              </h4>
              <p className="text-xs text-[#718589] dark:text-[#8AA4A1]">
                Valid until: {membershipStatus.formattedExpiry}
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-[#DCE8E5] dark:bg-[#315057] h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                membershipStatus.status === 'EXPIRED'
                  ? 'bg-rose-500'
                  : membershipStatus.status === 'EXPIRING_SOON'
                  ? 'bg-amber-500'
                  : 'bg-[#187F83] dark:bg-[#53D6D0]'
              }`}
              style={{ width: `${membershipStatus.progressPercent}%` }}
            />
          </div>

          {/* Fee & Pending Dues */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="space-y-0.5">
              <span className="text-[11px] text-[#718589] dark:text-[#8AA4A1] block font-medium">
                Membership Fee
              </span>
              <span className="text-base font-black text-[#172C30] dark:text-[#EDF7F5] font-mono">
                ₹{membershipFee.toLocaleString()}
              </span>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] text-[#718589] dark:text-[#8AA4A1] block font-medium">
                Pending Dues
              </span>
              <span className={`text-base font-black font-mono ${pendingDues > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#172C30] dark:text-[#EDF7F5]'}`}>
                ₹{pendingDues.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Renew button */}
          <button
            onClick={() => setShowRenewalModal(true)}
            className="w-full py-2.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Renew Membership</span>
          </button>

          {/* Info pill box at bottom */}
          <div className="p-3 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 flex items-start gap-2.5 text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
            <div className="w-4 h-4 rounded-full bg-[#187F83] dark:bg-[#53D6D0] flex items-center justify-center text-white dark:text-[#101F25] shrink-0 mt-0.5">
              <Info className="w-2.5 h-2.5" />
            </div>
            <div>
              {membershipStatus.status === 'EXPIRED' ? (
                <>
                  <p className="font-semibold text-rose-600 dark:text-rose-400">Your membership has expired.</p>
                  <p className="text-[10px] text-[#718589] dark:text-[#8AA4A1]">Renew your membership now to continue using library services and retain your seat.</p>
                </>
              ) : membershipStatus.status === 'EXPIRING_SOON' ? (
                <>
                  <p className="font-semibold text-amber-600 dark:text-amber-400">Your membership expires soon ({membershipStatus.daysLeft} days remaining).</p>
                  <p className="text-[10px] text-[#718589] dark:text-[#8AA4A1]">Renew today to avoid any interruption to your seat allocation.</p>
                </>
              ) : pendingDues > 0 ? (
                <>
                  <p className="font-semibold text-amber-600 dark:text-amber-400">You have outstanding dues of ₹{pendingDues.toLocaleString()}.</p>
                  <p className="text-[10px] text-[#718589] dark:text-[#8AA4A1]">Please clear your pending dues or renew your membership to stay active.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#172C30] dark:text-[#EDF7F5]">Enjoy uninterrupted access to our resources.</p>
                  <p className="text-[10px] text-[#718589] dark:text-[#8AA4A1]">Renew your membership before expiry to continue using library services.</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. BOTTOM ROW (Contact Information, Security Settings, Additional Details) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Contact Information */}
        <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[#187F83] dark:bg-[#53D6D0] flex items-center justify-center text-white dark:text-[#101F25]">
                  <Info className="w-3 h-3" />
                </div>
                <h4 className="font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                  Contact Information
                </h4>
              </div>

              <button
                onClick={() => setShowContactModal(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#F4F8F5] dark:hover:bg-white/5 transition cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-[#718589] dark:text-[#8AA4A1]" />
                <span>Edit</span>
              </button>
            </div>
            <p className="text-[11px] text-[#718589] dark:text-[#8AA4A1] pl-7">
              Keep your contact details up to date
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#718589] dark:text-[#8AA4A1]">
                <Phone className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Mobile Number</span>
              </div>
              <p className="font-bold text-xs text-[#172C30] dark:text-[#EDF7F5] pl-5">
                {student?.mobile || '12345678999'}
              </p>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#718589] dark:text-[#8AA4A1]">
                <Mail className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Email Address</span>
              </div>
              <p className="font-bold text-xs text-[#172C30] dark:text-[#EDF7F5] pl-5 truncate" title={student?.email}>
                {student?.email || 'vivek@gmail.com'}
              </p>
            </div>
          </div>

          <div className="py-2 px-3 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 flex items-center gap-2 text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
            <span>Used for SMS alerts and library notices.</span>
          </div>
        </div>

        {/* Card 2: Security Settings */}
        <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-[#187F83] dark:bg-[#53D6D0] flex items-center justify-center text-white dark:text-[#101F25]">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <h4 className="font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                Security Settings
              </h4>
            </div>
            <p className="text-[11px] text-[#718589] dark:text-[#8AA4A1] pl-7">
              Change your password for better security
            </p>
          </div>

          <button
            onClick={() => setShowPasswordModal(true)}
            className="w-full py-2.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#122429] hover:bg-[#F4F8F5] dark:hover:bg-white/5 text-[#172C30] dark:text-[#EDF7F5] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-2xs transition"
          >
            <Lock className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
            <span>Change Password</span>
          </button>

          <div className="py-2 px-3 rounded-xl bg-[#D8F0EC]/60 dark:bg-[#187F83]/20 border border-[#187F83]/20 flex items-center gap-2 text-[11px] text-[#123D43] dark:text-[#53D6D0] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
            <span>Keep your account secure with a strong password.</span>
          </div>
        </div>

        {/* Card 3: Additional Details */}
        <div className="rounded-3xl border border-[#DCE8E5] dark:border-[#315057] bg-white dark:bg-[#193138] p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[#187F83] dark:bg-[#53D6D0] flex items-center justify-center text-white dark:text-[#101F25]">
                  <Info className="w-3 h-3" />
                </div>
                <h4 className="font-bold text-sm text-[#172C30] dark:text-[#EDF7F5]">
                  Additional Details
                </h4>
              </div>

              <button
                onClick={() => setShowDetailsModal(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#DCE8E5] dark:border-[#315057] hover:border-[#187F83] text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] hover:bg-[#F4F8F5] dark:hover:bg-white/5 transition cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-[#718589] dark:text-[#8AA4A1]" />
                <span>Edit</span>
              </button>
            </div>
            <p className="text-[11px] text-[#718589] dark:text-[#8AA4A1] pl-7">
              Your emergency contact & residential address
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#718589] dark:text-[#8AA4A1]">
                <Phone className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Emergency Contact</span>
              </div>
              <p className="font-bold text-xs text-[#172C30] dark:text-[#EDF7F5] pl-5">
                {student?.emergency_contact || 'Not Registered'}
              </p>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#718589] dark:text-[#8AA4A1]">
                <Home className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Home Address</span>
              </div>
              <p className="font-bold text-xs text-[#172C30] dark:text-[#EDF7F5] pl-5 truncate" title={student?.address}>
                {student?.address || 'Parasvihar, Gwalior'}
              </p>
            </div>
          </div>

          <div className="py-2 px-3 rounded-xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 flex items-center gap-2 text-[11px] text-[#526A6D] dark:text-[#B4CAC7]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0] shrink-0" />
            <span>Used for postal communications and verification.</span>
          </div>
        </div>
      </div>

      {/* MODAL 1: Edit Contact */}
      {showContactModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-6 rounded-3xl space-y-4 shadow-2xl text-xs text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm">Edit Contact Information</h4>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="text-[#718589] hover:text-[#172C30] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {contactError && <p className="text-xs text-rose-500 font-bold">{contactError}</p>}

            <form onSubmit={handleSaveContact} className="space-y-3.5">
              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.mobile}
                  onChange={(e) => setContactForm(prev => ({ ...prev, mobile: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-xs font-bold text-[#718589] hover:bg-[#F4F8F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contactLoading}
                  className="px-4 py-1.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {contactLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Change Password */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-6 rounded-3xl space-y-4 shadow-2xl text-xs text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm">Change Account Password</h4>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="text-[#718589] hover:text-[#172C30] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {passwordError && <p className="text-xs text-rose-500 font-bold">{passwordError}</p>}
            {passwordSuccess && <p className="text-xs text-emerald-500 font-bold">{passwordSuccess}</p>}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                    className="w-full p-2.5 pr-8 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718589] cursor-pointer"
                  >
                    {showCurrentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    placeholder="Min 6 characters"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                    className="w-full p-2.5 pr-8 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718589] cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="w-full p-2.5 pr-8 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718589] cursor-pointer"
                  >
                    {showConfirmPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-xs font-bold text-[#718589] hover:bg-[#F4F8F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-4 py-1.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {passwordLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Edit Details (Emergency Contact & Address) */}
      {showDetailsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-6 rounded-3xl space-y-4 shadow-2xl text-xs text-[#172C30] dark:text-[#EDF7F5]">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm">Edit Additional Details</h4>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="text-[#718589] hover:text-[#172C30] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDetails} className="space-y-3.5">
              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  placeholder="Enter emergency mobile number"
                  value={detailsForm.emergencyContact}
                  onChange={(e) => setDetailsForm(prev => ({ ...prev, emergencyContact: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#526A6D] dark:text-[#B4CAC7] block mb-1">
                  Home Address
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter full residential address"
                  value={detailsForm.address}
                  onChange={(e) => setDetailsForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#101F25] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-xs text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#DCE8E5] dark:border-[#315057] text-xs font-bold text-[#718589] hover:bg-[#F4F8F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={detailsLoading}
                  className="px-4 py-1.5 rounded-xl bg-[#123D43] hover:bg-[#187F83] text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {detailsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Details</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#526A6D] dark:text-[#B4CAC7]">Loading Student Profile...</div>}>
      <StudentProfileContent />
    </Suspense>
  );
}
