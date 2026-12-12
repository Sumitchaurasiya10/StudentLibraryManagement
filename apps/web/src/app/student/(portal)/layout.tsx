'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Library,
  LogOut,
  Armchair,
  Clock3,
  CalendarDays,
  CreditCard,
  Building,
  Bell,
  MessageSquare,
  X,
  Calendar,
  RefreshCw,
  Volume2,
  Settings,
  Check,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Smartphone,
  Building2,
  ShieldCheck,
  Crown,
  ExternalLink,
  Info,
  Receipt,
  Clock,
  ArrowRight
} from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import { useNotifications } from '../../providers';
import { ThemeToggle } from '../../../components/ThemeToggle';
import { StudentPortalProvider, useStudentPortal } from './StudentPortalContext';
import { BRAND } from '../../../config/brand';
import { StudyNestMark } from '../../../components/brand/StudyNestLogo';

function PortalLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { notifications, unreadCount, unreadCountsByCategory, markRead, markAllRead, deleteNotification, bulkAction } = useNotifications();
  const [showNotificationsDropdown, setShowNotificationsDropdown] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [tooltip, setTooltip] = React.useState<{ text: string; top: number; count?: number } | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const sidebarRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem('student_sidebar_collapsed');
        if (saved !== null) {
          setSidebarCollapsed(saved === 'true');
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleSidebarCollapsed = React.useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('student_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Keyboard shortcut Ctrl+B / Cmd+B to toggle sidebar, Escape to collapse
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebarCollapsed();
      } else if (e.key === 'Escape' && !sidebarCollapsed) {
        setSidebarCollapsed(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarCollapsed, toggleSidebarCollapsed]);

  // Auto-close sidebar when clicking any other place outside the sidebar (matching Admin Portal)
  React.useEffect(() => {
    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        if (!sidebarCollapsed) {
          setSidebarCollapsed(true);
          try {
            localStorage.setItem('student_sidebar_collapsed', 'true');
          } catch {
            // Ignore storage errors
          }
        }
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [sidebarCollapsed]);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotificationsDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  React.useEffect(() => {
    let categoryToMark: string | null = null;
    if (pathname === '/student/seats') categoryToMark = 'requests';
    else if (pathname === '/student/complaints') categoryToMark = 'complaints';
    else if (pathname === '/student/notifications') categoryToMark = 'announcements';
    else if (pathname === '/student/attendance') categoryToMark = 'attendance';
    else if (pathname === '/student/payments' || pathname === '/student/subscription') categoryToMark = 'payments';

    if (categoryToMark) {
      const unreadIds = notifications
        .filter(n => n.category === categoryToMark && !n.is_read)
        .map(n => n.id);

      if (unreadIds.length > 0) {
        bulkAction(unreadIds, 'read').catch(err => {
          console.error(`Failed to mark category ${categoryToMark} notifications as read:`, err);
        });
      }
    }
  }, [pathname, notifications, bulkAction]);

  const getMenuItemCount = (href: string) => {
    if (href === '/student/seats') return unreadCountsByCategory.requests || 0;
    if (href === '/student/complaints') return unreadCountsByCategory.complaints || 0;
    if (href === '/student/notifications') return unreadCountsByCategory.announcements || 0;
    if (href === '/student/attendance') return unreadCountsByCategory.attendance || 0;
    if (href === '/student/payments') return unreadCountsByCategory.payments || 0;
    return 0;
  };

  const {
    student,
    uiError,
    uiSuccess,
    showRenewalModal,
    setShowRenewalModal,
    renewalForm,
    setRenewalForm,
    renewalLoading,
    renewalError,
    renewalSuccess,
    plans,
    seatTypes,
    activeSubscription,
    subscriptions,
    handleRenew,
    showComplaintModal,
    setShowComplaintModal,
    complaintForm,
    setComplaintForm,
    complaintError,
    handleRaiseComplaint,
    handleLogout
  } = useStudentPortal();

  // Helper to check if a tab is active based on path
  const isActive = (path: string) => {
    if (path === '/student/payments' && (pathname === '/student/payments' || pathname === '/student/subscription' || pathname === '/student/receipts')) {
      return true;
    }
    return pathname === path;
  };

  // Helper to get active header title
  const getHeaderTitle = () => {
    switch (pathname) {
      case '/student/dashboard':
        return 'Dashboard';
      case '/student/card':
        return 'Student Profile';
      case '/student/attendance':
        return 'Attendance';
      case '/student/layout':
        return 'Seating Layout';
      case '/student/seats':
        return 'Seat Migration';
      case '/student/payments':
      case '/student/subscription':
      case '/student/receipts':
        return 'Payments';
      case '/student/leaves':
        return 'Leave Requests';
      case '/student/complaints':
        return 'Helpdesk';
      case '/student/timeline':
        return 'Activity';
      case '/student/notifications':
        return 'Announcements';
      case '/student/profile':
        return 'Student Profile';
      default:
        return 'Student Portal';
    }
  };

  const navItems = [
    { href: '/student/dashboard', label: 'Dashboard', icon: Building },
    { href: '/student/attendance', label: 'Attendance', icon: Calendar },
    { href: '/student/layout', label: 'Seating Layout', icon: Armchair },
    { href: '/student/seats', label: 'Seat Migration', icon: RefreshCw },
    { href: '/student/payments', label: 'Payments', icon: CreditCard },
    { href: '/student/leaves', label: 'Leave Requests', icon: CalendarDays },
    { href: '/student/complaints', label: 'Helpdesk', icon: MessageSquare },
    { href: '/student/timeline', label: 'Activity', icon: Clock3 },
    { href: '/student/notifications', label: 'Announcements', icon: Bell }
  ];

  // Dynamic Renewal Summary calculations
  const selectedPlan = plans.find(p => p.id === renewalForm.planId) || plans[0];
  const selectedSeatType = seatTypes.find(st => st.id === renewalForm.seatTypeId);
  
  const planBasePrice = Number(selectedPlan?.price || 0);
  const planDurationMonths = Number(selectedPlan?.duration_months || 1);
  const seatTypeMonthlyPrice = selectedSeatType ? Number(selectedSeatType.base_price || 0) : 0;
  
  const membershipFee = planBasePrice + (seatTypeMonthlyPrice * planDurationMonths);
  const outstandingDues = Number(activeSubscription?.due_amount || 0);
  const totalPayable = membershipFee + outstandingDues;

  const getExpiryPreview = () => {
    if (!selectedPlan) return 'N/A';
    const now = new Date();
    let startDate = now;
    if (activeSubscription?.end_date) {
      const currentEnd = new Date(activeSubscription.end_date);
      if (currentEnd > now) {
        startDate = currentEnd;
      }
    }
    const newEnd = new Date(startDate);
    newEnd.setMonth(newEnd.getMonth() + planDurationMonths);
    return newEnd.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  // Sync autofill plan and seat type from previous/active details when renewal modal opens
  React.useEffect(() => {
    if (showRenewalModal && plans.length > 0) {
      const prevSub = activeSubscription || (subscriptions && subscriptions.length > 0 ? subscriptions[0] : null);
      if (prevSub) {
        const foundPlan = plans.find(p => p.id === prevSub.plan_id || p.name === prevSub.plan_name);
        setRenewalForm((prev: any) => ({
          ...prev,
          planId: prev.planId || foundPlan?.id || plans[0].id,
          seatTypeId: prev.seatTypeId !== undefined && prev.seatTypeId !== '' ? prev.seatTypeId : (prevSub.seat_type_id || ''),
        }));
      }
    }
  }, [showRenewalModal, plans, activeSubscription, subscriptions]);

  return (
    <div className="min-h-screen flex bg-[#F4F8F5] dark:bg-[#101F25] text-[#172C30] dark:text-[#EDF7F5] font-sans">
      {/* 1. Mobile Backdrop when expanded on small screens */}
      {!sidebarCollapsed && (
        <div
          onClick={() => setSidebarCollapsed(true)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs sm:hidden transition-opacity"
        />
      )}

      {/* 2. Persistent Sidebar Navigation (Unified Mobile, Tablet & Desktop, matching Admin Portal) */}
      <aside
        ref={sidebarRef}
        className={`h-screen sticky top-0 bg-white dark:bg-[#0B1B20] text-[#172C30] dark:text-[#EDF7F5] border-r border-[#DCE8E5] dark:border-[#315057]/40 flex flex-col justify-between shadow-lg dark:shadow-2xl overflow-hidden select-none sidebar-animated shrink-0 z-40 ${
          sidebarCollapsed
            ? 'w-[64px] sm:w-[76px]'
            : 'w-64 max-sm:fixed max-sm:inset-y-0 max-sm:left-0 max-sm:z-50 max-sm:shadow-2xl'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0 relative z-10">
          {/* Sidebar Brand Logo & Controls */}
          <div className="h-[72px] sm:h-20 flex items-center justify-between px-3 sm:px-4 shrink-0 border-b border-[#DCE8E5] dark:border-white/5 overflow-hidden">
            <Link
              href="/student/dashboard"
              onClick={(e) => {
                if (sidebarCollapsed) {
                  e.preventDefault();
                  toggleSidebarCollapsed();
                } else if (typeof window !== 'undefined' && window.innerWidth < 640) {
                  setSidebarCollapsed(true);
                }
              }}
              onMouseEnter={(e) => {
                if (sidebarCollapsed) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltip({
                    text: `${student?.branch_name || BRAND.name} — ${BRAND.name} Student Portal`,
                    top: rect.top + rect.height / 2,
                  });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              className="flex items-center gap-3 overflow-hidden min-w-0 flex-1 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl overflow-hidden shadow-md ring-2 ring-[#55D0C6]/30 shrink-0 hover:scale-105 transition-transform">
                <StudyNestMark className="w-full h-full" />
              </div>
              <div
                className={`flex flex-col min-w-0 sidebar-content-animated overflow-hidden whitespace-nowrap ${
                  sidebarCollapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-[170px]'
                }`}
              >
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-[#172D35] dark:text-[#EDF7F5] truncate leading-tight">
                  {student?.branch_name || BRAND.name}
                </span>
                <span className="text-[10px] font-bold text-[#168B89] dark:text-[#55D0C6] truncate leading-tight">
                  {BRAND.name} Student Portal
                </span>
              </div>
            </Link>

            {!sidebarCollapsed && (
              <button
                onClick={() => setSidebarCollapsed(true)}
                className="sm:hidden p-2 rounded-xl text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white hover:bg-[#EDF4F2] dark:hover:bg-white/10 transition-colors shrink-0 ml-2 cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <nav
            className="px-2 sm:px-2.5 py-3 space-y-1.5 flex-1 overflow-y-auto scrollbar-none"
            onScroll={() => setTooltip(null)}
          >
            {navItems.map(item => {
              const active = isActive(item.href);
              const Icon = item.icon;
              const badgeCount = getMenuItemCount(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (!sidebarCollapsed && typeof window !== 'undefined' && window.innerWidth < 640) {
                      setSidebarCollapsed(true);
                    }
                  }}
                  onMouseEnter={(e) => {
                    if (sidebarCollapsed) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltip({
                        text: item.label,
                        top: rect.top + rect.height / 2,
                        count: badgeCount > 0 ? badgeCount : undefined,
                      });
                    }
                  }}
                  onMouseLeave={() => setTooltip(null)}
                  className={`flex items-center h-11 rounded-2xl sidebar-content-animated relative group overflow-hidden px-1.5 sm:px-2 cursor-pointer ${
                    active
                      ? 'bg-[#D8F0EC] text-[#123D43] shadow-xs dark:bg-gradient-to-r dark:from-[#53D6D0] dark:to-[#38B9B1] dark:text-[#123D43] dark:shadow-[0_4px_20px_rgba(83,214,208,0.25)] font-bold'
                      : 'text-[#526A6D] dark:text-[#B4CAC7] hover:bg-[#EDF4F2] dark:hover:bg-white/10 hover:text-[#172C30] dark:hover:text-white font-medium'
                  }`}
                >
                  {/* Fixed-position icon container */}
                  <div className="w-10 h-10 flex items-center justify-center shrink-0">
                    <Icon
                      className={`w-5 h-5 shrink-0 transition-colors ${
                        active
                          ? 'text-[#123D43] stroke-[2.5]'
                          : 'text-[#526A6D] dark:text-[#B4CAC7] group-hover:text-[#172C30] dark:group-hover:text-white'
                      }`}
                    />
                  </div>

                  {/* Badge dot for collapsed state */}
                  {badgeCount > 0 && !active && (
                    <span
                      className={`absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#C65353] ring-2 ring-white dark:ring-[#0B1B20] sidebar-content-animated ${
                        sidebarCollapsed ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    />
                  )}

                  {/* Label & right arrow / badge - smoothly animated without unmounting */}
                  <div
                    className={`flex items-center justify-between flex-1 min-w-0 ml-2.5 sidebar-content-animated overflow-hidden whitespace-nowrap ${
                      sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[170px]'
                    }`}
                  >
                    <span className="truncate text-xs font-semibold">{item.label}</span>
                    {active ? (
                      <ArrowRight className="w-4 h-4 text-[#123D43] stroke-[2.6] shrink-0 ml-2" />
                    ) : badgeCount > 0 ? (
                      <span className="ml-2 shrink-0 px-2 py-0.5 text-[9px] font-extrabold bg-[#C65353] text-white rounded-full">
                        {badgeCount}
                      </span>
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User context footer */}
        <div className="p-2 sm:p-2.5 relative shrink-0 z-10 border-t border-[#DCE8E5] dark:border-white/5 overflow-hidden">
          {student && (
            <Link
              href="/student/profile"
              onClick={() => {
                if (!sidebarCollapsed && typeof window !== 'undefined' && window.innerWidth < 640) {
                  setSidebarCollapsed(true);
                }
              }}
              onMouseEnter={(e) => {
                if (sidebarCollapsed) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltip({
                    text: `${student.name} (${student.student_code || 'Student'})`,
                    top: rect.top + rect.height / 2,
                  });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              className="flex items-center h-12 rounded-2xl bg-[#EDF4F2] dark:bg-[#14282E]/90 hover:bg-[#D8F0EC] dark:hover:bg-[#193138] border border-[#DCE8E5] dark:border-white/10 sidebar-content-animated cursor-pointer shadow-xs overflow-hidden px-1.5 sm:px-2"
              title="View Profile Details"
            >
              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                <div className="w-9 h-9 rounded-full bg-[#53D6D0] text-[#123D43] ring-2 ring-[#53D6D0]/40 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {student.name?.charAt(0)?.toUpperCase() || 'S'}
                </div>
              </div>
              <div
                className={`flex flex-col justify-center overflow-hidden min-w-0 ml-2.5 sidebar-content-animated whitespace-nowrap ${
                  sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[150px]'
                }`}
              >
                <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] truncate leading-tight">
                  {student.name}
                </p>
                <p className="text-[9px] text-[#187F83] dark:text-[#53D6D0] truncate uppercase tracking-wider font-semibold leading-tight mt-0.5">
                  {student.student_code || 'Student'}
                </p>
              </div>
            </Link>
          )}
          <button
            onClick={handleLogout}
            onMouseEnter={(e) => {
              if (sidebarCollapsed) {
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltip({ text: 'Sign Out', top: rect.top + rect.height / 2 });
              }
            }}
            onMouseLeave={() => setTooltip(null)}
            className="w-full mt-2 flex items-center h-10 rounded-xl text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] hover:text-white bg-[#EDF4F2] dark:bg-[#0B1B20]/80 hover:bg-[#C65353] dark:hover:bg-[#187F83] border border-[#DCE8E5] dark:border-white/10 sidebar-content-animated cursor-pointer overflow-hidden px-1.5 sm:px-2"
          >
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 shrink-0 transition-colors" />
            </div>
            <span
              className={`sidebar-content-animated whitespace-nowrap overflow-hidden ml-2.5 ${
                sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[120px]'
              }`}
            >
              Sign Out
            </span>
          </button>
        </div>
      </aside>

      {/* Sleek Custom Floating Tooltip (Visible on hover when sidebar is collapsed) */}
      {sidebarCollapsed && tooltip && (
        <div
          style={{ top: tooltip.top }}
          className="fixed left-[72px] sm:left-[84px] -translate-y-1/2 z-50 pointer-events-none flex items-center animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="w-0 h-0 border-y-[5px] border-y-transparent border-r-[6px] border-r-[#123D43] dark:border-r-[#193138] shrink-0" />
          <div className="px-3 py-1.5 rounded-xl bg-[#123D43] text-white dark:bg-[#193138] dark:text-[#EDF7F5] border border-white/10 dark:border-[#315057] shadow-xl text-xs font-semibold tracking-wide whitespace-nowrap flex items-center gap-2">
            <span>{tooltip.text}</span>
            {tooltip.count !== undefined && tooltip.count > 0 && (
              <span className="px-1.5 py-0.2 text-[9px] font-extrabold bg-[#C65353] text-white rounded-full">
                {tooltip.count}
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3. Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto overflow-x-hidden scroll-smooth bg-[#F4F8F5] dark:bg-[#101F25] relative workspace-animated">
        {/* Main Header Bar (sticky with frosted surface + organic wave layer so scrolled content never overlaps) */}
        <header className="h-[72px] sm:h-[80px] px-3 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 sticky top-0 z-30 bg-[#F4F8F5]/95 dark:bg-[#101F25]/95 backdrop-blur-md border-b border-[#DCE8E5]/60 dark:border-[#315057]/50 min-w-0 relative">
          {/* Layered Organic Curved Wave Header Background (matching Admin Portal) */}
          <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden -z-10 select-none">
            <svg
              className="w-full h-full"
              viewBox="0 0 1440 80"
              preserveAspectRatio="none"
              fill="none"
            >
              <defs>
                <linearGradient id="studentLightWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#D8F0EC" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#E2F4F0" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#F4F8F5" stopOpacity="0.4" />
                </linearGradient>
                <linearGradient id="studentLightWave2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#CBEBE6" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#D8F0EC" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#EDF4F2" stopOpacity="0.4" />
                </linearGradient>
                <linearGradient id="studentLightWave3" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#BCE7E1" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#53D6D0" stopOpacity="0.35" />
                </linearGradient>

                <linearGradient id="studentDarkWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14282E" stopOpacity="0.9" />
                  <stop offset="60%" stopColor="#101F25" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#0B1B20" stopOpacity="0.45" />
                </linearGradient>
                <linearGradient id="studentDarkWave2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#193138" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#14282E" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#101F25" stopOpacity="0.45" />
                </linearGradient>
                <linearGradient id="studentDarkWave3" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#203A41" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#193138" stopOpacity="0.55" />
                </linearGradient>
              </defs>

              {/* LIGHT MODE LAYERS */}
              <g className="dark:hidden">
                <path
                  d="M 320,0 C 480,0 620,52 860,50 C 1100,48 1280,28 1440,24 L 1440,0 Z"
                  fill="url(#studentLightWave1)"
                />
                <path
                  d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28 L 1440,0 Z"
                  fill="url(#studentLightWave2)"
                />
                <path
                  d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28"
                  stroke="#53D6D0"
                  strokeWidth="1.2"
                  strokeOpacity="0.35"
                  fill="none"
                />
                <path
                  d="M 860,0 C 1000,0 1100,52 1240,44 C 1340,38 1400,18 1440,15 L 1440,0 Z"
                  fill="url(#studentLightWave3)"
                />
              </g>

              {/* DARK MODE LAYERS */}
              <g className="hidden dark:inline">
                <path
                  d="M 320,0 C 480,0 620,52 860,50 C 1100,48 1280,28 1440,24 L 1440,0 Z"
                  fill="url(#studentDarkWave1)"
                />
                <path
                  d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28 L 1440,0 Z"
                  fill="url(#studentDarkWave2)"
                />
                <path
                  d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28"
                  stroke="#38B9B1"
                  strokeWidth="1.2"
                  strokeOpacity="0.3"
                  fill="none"
                />
                <path
                  d="M 860,0 C 1000,0 1100,52 1240,44 C 1340,38 1400,18 1440,15 L 1440,0 Z"
                  fill="url(#studentDarkWave3)"
                />
              </g>
            </svg>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {pathname === '/student/profile' ? (
              <div className="hidden sm:flex flex-col justify-center min-w-0">
                <h2 className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-[#172C30] dark:text-[#EDF7F5] leading-tight truncate">
                  Student Profile
                </h2>
                <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] font-medium leading-normal mt-0.5 truncate">
                  Manage your personal information, library card, membership, and account security.
                </p>
              </div>
            ) : pathname === '/student/dashboard' ? (
              <div className="hidden sm:flex flex-col justify-center min-w-0">
                <h2 className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 leading-tight truncate">
                  <span className="truncate">Welcome, {student?.name || 'Student'}!</span>
                </h2>
                <p className="text-xs sm:text-[13px] font-medium text-[#526A6D] dark:text-[#B4CAC7] leading-normal mt-0.5 truncate">
                  Track your study space, attendance streaks, and membership status.
                </p>
              </div>
            ) : (
              <h2 className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-[#172C30] dark:text-[#EDF7F5] hidden sm:block leading-tight truncate">
                {getHeaderTitle()}
              </h2>
            )}
            <span className="font-extrabold text-sm tracking-tight text-[#172D35] dark:text-[#EDF7F5] sm:hidden truncate">
              {student?.branch_name || BRAND.name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-2">
            {/* Branch / Student Scope Pill */}
            <div className="hidden md:flex px-3.5 py-1.5 rounded-full bg-[#EDF4F2] dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] items-center gap-1.5 text-xs font-bold text-[#123D43] dark:text-[#53D6D0] shadow-sm">
              <Building className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
              <span className="truncate max-w-[160px] sm:max-w-none">
                {student?.branch_name || 'Student Scope'}
              </span>
            </div>

            {/* Notification Bell */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex items-center justify-center text-[#123D43] dark:text-[#EDF7F5] hover:bg-[#EDF4F2] dark:hover:bg-[#203A41] transition-all cursor-pointer relative ${
                  showNotificationsDropdown ? 'border-[#187F83] dark:border-[#53D6D0] bg-[#EDF4F2] dark:bg-[#203A41]' : ''
                }`}
                title="View Notifications"
              >
                <Bell className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${unreadCount > 0 ? 'animate-[wiggle_1s_infinite]' : ''}`} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#C65353] dark:bg-[#F08080] text-white text-[8px] sm:text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-[#101F25]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotificationsDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-xl p-4 z-50 space-y-3 text-[#172C30] dark:text-[#EDF7F5]">
                  <div className="flex justify-between items-center pb-2 border-b border-[#DCE8E5] dark:border-[#315057]">
                    <h4 className="font-bold text-xs">Latest Alerts</h4>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => {
                          markAllRead();
                          setShowNotificationsDropdown(false);
                        }}
                        className="text-[10px] text-[#187F83] dark:text-[#53D6D0] hover:underline font-bold cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 divide-y divide-[#DCE8E5] dark:divide-[#315057] pr-1 scrollbar-thin">
                    {notifications.slice(0, 5).map((n) => {
                      const icons: Record<string, React.ReactNode> = {
                        requests: <RefreshCw className="w-3.5 h-3.5 text-sky-500" />,
                        complaints: <MessageSquare className="w-3.5 h-3.5 text-amber-500" />,
                        payments: <CreditCard className="w-3.5 h-3.5 text-emerald-500" />,
                        attendance: <Calendar className="w-3.5 h-3.5 text-indigo-500" />,
                        announcements: <Volume2 className="w-3.5 h-3.5 text-purple-500" />,
                        system: <Settings className="w-3.5 h-3.5 text-slate-500" />,
                        payroll: <Check className="w-3.5 h-3.5 text-rose-500" />
                      };
                      const icon = icons[n.category] || icons.system;

                      return (
                        <div 
                          key={n.id} 
                          className={`pt-2 flex justify-between gap-3 text-[11px] first:pt-0 ${
                            !n.is_read ? 'bg-[#D8F0EC]/20 dark:bg-[#187F83]/10 -mx-2 px-2 py-1.5 rounded-lg' : ''
                          }`}
                        >
                          <div className="flex gap-2 min-w-0">
                            <div className="mt-0.5 shrink-0">
                              {icon}
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <p className={`font-bold truncate ${!n.is_read ? 'text-[#187F83] dark:text-[#53D6D0]' : 'text-[#172C30] dark:text-[#EDF7F5]'}`}>{n.title}</p>
                              <p className="text-[#526A6D] dark:text-[#B4CAC7] line-clamp-2 leading-relaxed font-medium">{n.body}</p>
                              <span className="text-[9px] text-[#718589] dark:text-[#8AA4A1] font-semibold block">{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </div>
                          <div className="shrink-0 flex flex-col items-end gap-1.5">
                            {!n.is_read && (
                              <button
                                onClick={() => markRead(n.id)}
                                className="p-1 hover:bg-[#EDF4F2] dark:hover:bg-white/5 rounded text-[#187F83] dark:text-[#53D6D0] transition-all cursor-pointer"
                                title="Mark as read"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              onClick={() => deleteNotification(n.id)}
                              className="p-1 hover:bg-rose-500/10 rounded text-[#718589] hover:text-rose-600 transition-all cursor-pointer"
                              title="Delete alert"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {notifications.length === 0 && (
                      <p className="text-center py-6 text-[#718589] dark:text-[#8AA4A1] text-[11px] font-medium">No new notifications.</p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#DCE8E5] dark:border-[#315057] text-center">
                    <Link
                      href="/student/notifications"
                      onClick={() => setShowNotificationsDropdown(false)}
                      className="text-[10px] text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#187F83] dark:hover:text-[#53D6D0] font-bold transition-colors inline-block"
                    >
                      View All Notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <ThemeToggle />

            {/* User Profile Link */}
            <Link
              href="/student/profile"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border shadow-sm flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                isActive('/student/profile')
                  ? 'bg-[#53D6D0] text-[#123D43] border-[#187F83] dark:border-[#53D6D0]'
                  : 'bg-[#D8F0EC] dark:bg-[#203A41] text-[#123D43] dark:text-[#53D6D0] border-[#DCE8E5] dark:border-[#315057] hover:bg-[#EDF4F2] dark:hover:bg-[#285A5B]'
              }`}
              title="View Profile Settings"
            >
              {student?.name ? student.name.charAt(0).toUpperCase() : 'S'}
            </Link>
          </div>
        </header>

        {/* Scrollable Page Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-10 space-y-6 relative z-10">
          {(uiError || uiSuccess) && (
            <div className="space-y-2">
              {uiError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-sm flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                  <span>{uiError}</span>
                </div>
              )}
              {uiSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span>{uiSuccess}</span>
                </div>
              )}
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Renewal Modal */}
      {showRenewalModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-6 rounded-3xl space-y-4 relative text-xs shadow-2xl text-[#172C30] dark:text-[#EDF7F5]">
            <button 
              onClick={() => {
                if (!renewalLoading) setShowRenewalModal(false);
              }} 
              disabled={renewalLoading}
              className="absolute top-5 right-5 text-[#718589] hover:text-[#172C30] dark:hover:text-white cursor-pointer disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
            
            {/* Modal Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#D8F0EC] dark:bg-[#187F83]/25 flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5 text-[#187F83] dark:text-[#53D6D0]" />
              </div>
              <div className="flex-1 pr-6">
                <h3 className="font-extrabold text-base text-[#172C30] dark:text-[#EDF7F5]">Renew Membership</h3>
                <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] mt-0.5">Renew your subscription and continue using your library seat.</p>
              </div>
            </div>

            {renewalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{renewalError}</span>
              </div>
            )}

            {renewalSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{renewalSuccess}</span>
              </div>
            )}

            <form onSubmit={handleRenew} className="space-y-4 text-xs">
              {/* Select Membership Plan (Preserved full selection dropdown + autofilled) */}
              <div>
                <label className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 mb-1.5">
                  <CreditCard className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  Select Membership Plan
                </label>
                <SearchableSelect
                  value={renewalForm.planId}
                  onChange={(val) => setRenewalForm((prev: any) => ({ ...prev, planId: val }))}
                  options={plans.map(p => ({
                    value: p.id,
                    label: `${p.name} - ₹${Number(p.price).toLocaleString()} (${p.duration_months} mo)`
                  }))}
                  placeholder="Select Membership Plan"
                  className="w-full"
                />
              </div>

              {/* Select Seat Type (Autofilled by previous details) */}
              <div>
                <label className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 mb-1.5">
                  <Armchair className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  Select Seat Type
                </label>
                <SearchableSelect
                  value={renewalForm.seatTypeId}
                  onChange={(val) => setRenewalForm((prev: any) => ({ ...prev, seatTypeId: val }))}
                  options={[
                    { 
                      value: '', 
                      label: activeSubscription?.seat_type_name ? `Keep Current Seat Type (${activeSubscription.seat_type_name})` : 'Keep Current Seat Type' 
                    },
                    ...seatTypes.map(st => ({
                      value: st.id,
                      label: `${st.name} (₹${Number(st.base_price).toLocaleString()}/mo)`
                    }))
                  ]}
                  placeholder="Keep Current Seat Type"
                  className="w-full"
                />
              </div>

              {/* Payment Method */}
              <div>
                <label className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] flex items-center gap-1.5 mb-1.5">
                  <CreditCard className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  Payment Method
                </label>
                <SearchableSelect
                  value={renewalForm.paymentMode}
                  onChange={(val) => setRenewalForm((prev: any) => ({ ...prev, paymentMode: val as any }))}
                  options={[
                    { value: 'upi', label: 'UPI (GPay, PhonePe)' },
                    { value: 'card', label: 'Debit / Credit Card' },
                    { value: 'net_banking', label: 'Net Banking' },
                  ]}
                  placeholder="Select Payment Method"
                  className="w-full"
                />
              </div>

              {/* Dynamic Payment Summary */}
              <div className="p-4 rounded-2xl bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057]/60 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] pb-1.5 border-b border-[#DCE8E5] dark:border-[#315057]/40">
                  <Receipt className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                  <span>Payment Summary</span>
                </div>
                
                <div className="flex justify-between items-center text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                  <span>Membership Fee</span>
                  <span className="font-mono font-bold text-[#172C30] dark:text-[#EDF7F5]">₹{membershipFee.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center text-xs text-[#526A6D] dark:text-[#B4CAC7]">
                  <span>Outstanding Dues</span>
                  <span className="font-mono font-bold text-[#172C30] dark:text-[#EDF7F5]">₹{outstandingDues.toLocaleString()}</span>
                </div>

                <div className="pt-2 border-t border-[#DCE8E5] dark:border-[#315057]/40 flex justify-between items-center">
                  <span className="font-extrabold text-xs text-[#172C30] dark:text-[#EDF7F5]">Total Payable</span>
                  <span className="text-base font-black font-mono text-[#187F83] dark:text-[#53D6D0]">
                    ₹{totalPayable.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Expiry preview */}
              <div className="py-2.5 px-3 rounded-xl bg-[#D8F0EC]/60 dark:bg-[#187F83]/20 border border-[#187F83]/20 text-[#123D43] dark:text-[#53D6D0] text-xs font-semibold flex items-center justify-center gap-1.5">
                <Clock className="w-4 h-4 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Membership will be valid till {getExpiryPreview()}</span>
              </div>

              {/* Submit button */}
              <button 
                type="submit" 
                disabled={renewalLoading}
                className="w-full py-3 bg-[#123D43] hover:bg-[#187F83] disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 text-xs"
              >
                {renewalLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#53D6D0]" />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    <span>Continue to Payment</span>
                  </>
                )}
              </button>

              {/* Confirmation Footnote */}
              <div className="text-[11px] text-[#718589] dark:text-[#8AA4A1] text-center flex items-center justify-center gap-1.5 pt-0.5">
                <Info className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span>Payment confirmation will appear after successful payment.</span>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] p-6 rounded-3xl space-y-4 relative text-xs shadow-2xl text-[#172C30] dark:text-[#EDF7F5]">
            <button onClick={() => setShowComplaintModal(false)} className="absolute top-4 right-4 text-[#718589] hover:text-[#172C30] dark:hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            
            <h3 className="font-extrabold text-base text-[#172C30] dark:text-[#EDF7F5]">Raise Ticket</h3>
            <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7]">File cleanliness, seat, locker, or internet support tickets.</p>
            
            {complaintError && <p className="text-xs text-rose-500 font-bold">{complaintError}</p>}

            <form onSubmit={handleRaiseComplaint} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#526A6D] dark:text-[#B4CAC7] font-bold mb-1.5">Ticket Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WiFi not connecting / Cleanliness at Ground floor..."
                  value={complaintForm.title}
                  onChange={(e) => setComplaintForm((prev: any) => ({ ...prev, title: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <div>
                <label className="block text-[#526A6D] dark:text-[#B4CAC7] font-bold mb-1.5">Description details</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Elaborate details for support desk..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm((prev: any) => ({ ...prev, description: e.target.value }))}
                  className="w-full p-2.5 bg-[#F4F8F5] dark:bg-[#122429] border border-[#DCE8E5] dark:border-[#315057] rounded-xl text-[#172C30] dark:text-[#EDF7F5] focus:outline-none focus:border-[#187F83]"
                />
              </div>

              <button type="submit" className="w-full py-2.5 mt-2 bg-[#123D43] hover:bg-[#187F83] text-white font-bold rounded-xl shadow-md transition-all cursor-pointer">
                Submit Support Ticket
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPortalProvider>
      <PortalLayoutContent>{children}</PortalLayoutContent>
    </StudentPortalProvider>
  );
}
