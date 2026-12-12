'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useNotifications } from '../providers';
import { ThemeToggle } from '../../components/ThemeToggle';
import {
  LayoutDashboard,
  Grid,
  Users,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Library,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Building,
  Building2,
  Plus,
  User,
  Contact,
  Coins,
  UserCheck,
  Bell,
  RefreshCw,
  MessageSquare,
  Volume2,
  Trash2,
  Check,
  Calendar,
  Search,
  ArrowRight,
  Briefcase,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { apiClient } from '../../lib/api-client';
import SearchableSelect from '../../components/SearchableSelect';
import { BRAND } from '../../config/brand';
import { StudyNestMark } from '../../components/brand/StudyNestLogo';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, tenantSubdomain } = useAuth();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tooltip, setTooltip] = useState<{ text: string; top: number; count?: number } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('admin_sidebar_collapsed');
      if (saved !== null) {
        setSidebarCollapsed(saved === 'true');
      }
    } catch (e) {}
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('admin_sidebar_collapsed', String(next));
      } catch (e) {}
      return next;
    });
  };

  // Keyboard shortcut Ctrl+B / Cmd+B to toggle sidebar, Escape to collapse
  useEffect(() => {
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
  }, [sidebarCollapsed]);
  const { notifications, unreadCount, unreadCountsByCategory, markRead, markAllRead, deleteNotification, bulkAction } = useNotifications();
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const sidebarRef = React.useRef<HTMLElement>(null);

  // Auto-close sidebar when clicking any other place outside the sidebar
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        if (!sidebarCollapsed) {
          setSidebarCollapsed(true);
          try {
            localStorage.setItem('admin_sidebar_collapsed', 'true');
          } catch (e) {}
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

  useEffect(() => {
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

  useEffect(() => {
    let categoryToMark: string | null = null;
    if (pathname === '/admin/spaces') categoryToMark = 'requests';
    else if (pathname === '/admin/settings') categoryToMark = 'complaints';
    else if (pathname === '/admin/attendance') categoryToMark = 'attendance';
    else if (pathname === '/admin/billing') categoryToMark = 'payments';
    else if (pathname === '/admin/payroll') categoryToMark = 'payroll';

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

  const getMenuItemCount = (itemName: string) => {
    if (itemName === 'Spaces & Seats') return unreadCountsByCategory.requests || 0;
    if (itemName === 'Settings & Control') return unreadCountsByCategory.complaints || 0;
    if (itemName === 'Attendance & QR Scanner') return unreadCountsByCategory.attendance || 0;
    if (itemName === 'Billing & Plans') return unreadCountsByCategory.payments || 0;
    return 0;
  };
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = '/login';
    } else if (!loading && user && user.role === 'student') {
      window.location.href = '/student/dashboard';
    }
  }, [user, loading]);

  useEffect(() => {
    if (user && user.role !== 'student') {
      apiClient.get('/admin/branches')
        .then(res => {
          if (res.data.success) {
            setBranches(res.data.branches);
          }
        })
        .catch(err => console.error('Failed to load branches in layout', err));
    }
  }, [user]);

  const menuItems = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard, permission: 'student:read' },
    { name: 'Branches', href: '/admin/branches', icon: Building, permission: 'admin:all' },
    { name: 'Spaces & Seats', href: '/admin/spaces', icon: Grid, permission: 'seat:read' },
    { name: 'Students', href: '/admin/students', icon: Users, permission: 'student:read' },
    { name: 'Attendance & QR Scanner', href: '/admin/attendance', icon: UserCheck, permission: 'student:read' },
    { name: 'Employees', href: '/admin/employees', icon: Contact, permission: 'employee:read' },
    { name: 'Payroll & HRMS', href: '/admin/payroll', icon: Coins, permission: 'student:read' },
    { name: 'Billing & Plans', href: '/admin/billing', icon: CreditCard, permission: 'billing:read' },
    { name: 'Settings & Control', href: '/admin/settings', icon: Settings, permission: 'employee:write' },
  ];

  // Helper check for menu item permission
  const canAccess = (itemPerm: string) => {
    if (!user || !Array.isArray(user.permissions)) return false;
    return user.permissions.includes('admin:all') || user.permissions.includes(itemPerm);
  };

  if (loading || !user || user.role === 'student') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2F9F6] dark:bg-[#101F25] text-[#172D35] dark:text-[#EDF7F5] font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-md ring-2 ring-[#55D0C6]/30 animate-pulse">
            <StudyNestMark className="w-full h-full" />
          </div>
          <span className="text-xs text-[#526A6D] dark:text-[#B4CAC7] font-semibold tracking-wider animate-pulse">
            Loading {BRAND.name} Workspace...
          </span>
        </div>
      </div>
    );
  }

  if (pathname.includes('/payroll/payslip/')) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex bg-[#F4F8F5] dark:bg-[#101F25] text-[#172C30] dark:text-[#EDF7F5] font-sans">
      {/* Mobile Backdrop when expanded on small screens */}
      {!sidebarCollapsed && (
        <div 
          onClick={() => setSidebarCollapsed(true)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs sm:hidden transition-opacity"
        />
      )}

      {/* 2. Persistent Sidebar Navigation (Unified Mobile, Tablet & Desktop) */}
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
          <div className="h-20 flex items-center justify-between px-3 sm:px-4 shrink-0 border-b border-[#DCE8E5] dark:border-white/5 overflow-hidden">
            <Link 
              href="/admin" 
              onClick={(e) => {
                if (sidebarCollapsed) {
                  e.preventDefault();
                  toggleSidebarCollapsed();
                }
              }}
              onMouseEnter={(e) => {
                if (sidebarCollapsed) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltip({ text: `${BRAND.name} — ${BRAND.shortCategory}`, top: rect.top + rect.height / 2 });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              className="flex items-center gap-3 overflow-hidden min-w-0 flex-1 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl overflow-hidden shadow-md ring-2 ring-[#55D0C6]/30 shrink-0 hover:scale-105 transition-transform">
                <StudyNestMark className="w-full h-full" />
              </div>
              <div className={`flex flex-col min-w-0 sidebar-content-animated overflow-hidden whitespace-nowrap ${
                sidebarCollapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-[180px]'
              }`}>
                <span className="font-extrabold text-lg sm:text-xl tracking-tight text-[#172D35] dark:text-[#EDF7F5] truncate leading-tight">
                  {BRAND.name}
                </span>
                <span className="text-[10px] font-bold text-[#168B89] dark:text-[#55D0C6] truncate leading-tight">
                  {BRAND.shortCategory}
                </span>
              </div>
            </Link>

            {/* Mobile close button (only when expanded on small mobile screens) */}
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
            {menuItems.map((item) => {
              if (!canAccess(item.permission)) return null;
              const Icon = item.icon;
              const active = pathname === item.href;
              const badgeCount = getMenuItemCount(item.name);
              return (
                <Link
                  key={item.name}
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
                        text: item.name,
                        top: rect.top + rect.height / 2,
                        count: badgeCount > 0 ? badgeCount : undefined
                      });
                    }
                  }}
                  onMouseLeave={() => setTooltip(null)}
                  className={`flex items-center h-11 rounded-2xl sidebar-content-animated relative group overflow-hidden px-1.5 sm:px-2 ${
                    active
                      ? 'bg-[#D8F0EC] text-[#123D43] shadow-xs dark:bg-gradient-to-r dark:from-[#53D6D0] dark:to-[#38B9B1] dark:text-[#123D43] dark:shadow-[0_4px_20px_rgba(83,214,208,0.25)] font-bold'
                      : 'text-[#526A6D] dark:text-[#B4CAC7] hover:text-[#172C30] dark:hover:text-white hover:bg-[#EDF4F2] dark:hover:bg-white/10 font-medium'
                  }`}
                >
                  {/* Fixed-position icon container */}
                  <div className="w-10 h-10 flex items-center justify-center shrink-0">
                    <Icon className={`w-5 h-5 shrink-0 transition-colors ${
                      active ? 'text-[#123D43] stroke-[2.5]' : 'text-[#526A6D] dark:text-[#B4CAC7] group-hover:text-[#172C30] dark:group-hover:text-white'
                    }`} />
                  </div>

                  {/* Badge dot for collapsed state */}
                  {badgeCount > 0 && !active && (
                    <span className={`absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#C65353] ring-2 ring-white dark:ring-[#0B1B20] sidebar-content-animated ${
                      sidebarCollapsed ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`} />
                  )}

                  {/* Label & right accessories - smoothly animated without unmounting */}
                  <div className={`flex items-center justify-between flex-1 min-w-0 ml-2.5 sidebar-content-animated overflow-hidden whitespace-nowrap ${
                    sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[170px]'
                  }`}>
                    <span className="truncate text-xs font-semibold">
                      {item.name}
                    </span>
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
          {user && (
            <Link
              href="/admin/profile"
              onMouseEnter={(e) => {
                if (sidebarCollapsed) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltip({ text: `${user.name} (${user.role})`, top: rect.top + rect.height / 2 });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
              className="flex items-center h-12 rounded-2xl bg-[#EDF4F2] dark:bg-[#14282E]/90 hover:bg-[#D8F0EC] dark:hover:bg-[#193138] border border-[#DCE8E5] dark:border-white/10 sidebar-content-animated cursor-pointer shadow-xs overflow-hidden px-1.5 sm:px-2"
              title="View Profile Details"
            >
              {/* Perfectly aligned avatar slot (40px wide to match nav icons above) */}
              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                <div className="w-9 h-9 rounded-full bg-[#53D6D0] text-[#123D43] ring-2 ring-[#53D6D0]/40 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {user.name.charAt(0)}
                </div>
              </div>
              <div className={`flex flex-col justify-center overflow-hidden min-w-0 ml-2.5 sidebar-content-animated whitespace-nowrap ${
                sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[150px]'
              }`}>
                <p className="text-xs font-bold text-[#172C30] dark:text-[#EDF7F5] truncate leading-tight">{user.name}</p>
                <p className="text-[9px] text-[#187F83] dark:text-[#53D6D0] truncate uppercase tracking-wider font-semibold leading-tight mt-0.5">
                  {user.role}
                </p>
              </div>
            </Link>
          )}

          <button
            onClick={logout}
            onMouseEnter={(e) => {
              if (sidebarCollapsed) {
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltip({ text: 'Sign Out', top: rect.top + rect.height / 2 });
              }
            }}
            onMouseLeave={() => setTooltip(null)}
            className="w-full mt-2 flex items-center h-10 rounded-xl text-xs font-semibold text-[#526A6D] dark:text-[#B4CAC7] hover:text-white bg-[#EDF4F2] dark:bg-[#0B1B20]/80 hover:bg-[#C65353] dark:hover:bg-[#187F83] border border-[#DCE8E5] dark:border-white/10 sidebar-content-animated cursor-pointer overflow-hidden px-1.5 sm:px-2"
          >
            {/* Perfectly aligned logout icon slot (40px wide to match nav icons above) */}
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4 shrink-0 transition-colors" />
            </div>
            <span className={`sidebar-content-animated whitespace-nowrap overflow-hidden ml-2.5 ${
              sidebarCollapsed ? 'opacity-0 max-w-0 ml-0 pointer-events-none' : 'opacity-100 max-w-[120px]'
            }`}>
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
          {/* Subtle Caret Arrow pointing left */}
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
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto overflow-x-hidden bg-[#F4F8F5] dark:bg-[#101F25] relative workspace-animated">
        {/* Layered Organic Curved Wave Header Background */}
        <div className="absolute top-0 left-0 right-0 w-full h-[72px] sm:h-[80px] pointer-events-none overflow-hidden z-0 select-none">
          <svg 
            className="w-full h-full" 
            viewBox="0 0 1440 80" 
            preserveAspectRatio="none" 
            fill="none"
          >
            <defs>
              {/* Arctic Lagoon Light Mode Gradients */}
              <linearGradient id="lightWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#D8F0EC" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#E2F4F0" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#F4F8F5" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="lightWave2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#CBEBE6" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#D8F0EC" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#EDF4F2" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="lightWave3" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#BCE7E1" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#53D6D0" stopOpacity="0.35" />
              </linearGradient>

              {/* Arctic Lagoon Dark Mode Gradients */}
              <linearGradient id="darkWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#14282E" stopOpacity="0.85" />
                <stop offset="60%" stopColor="#101F25" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#0B1B20" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="darkWave2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#193138" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#14282E" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#101F25" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="darkWave3" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#203A41" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#193138" stopOpacity="0.5" />
              </linearGradient>
            </defs>

            {/* LIGHT MODE LAYERS */}
            <g className="dark:hidden">
              <path 
                d="M 320,0 C 480,0 620,52 860,50 C 1100,48 1280,28 1440,24 L 1440,0 Z" 
                fill="url(#lightWave1)" 
              />
              <path 
                d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28 L 1440,0 Z" 
                fill="url(#lightWave2)" 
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
                fill="url(#lightWave3)" 
              />
            </g>

            {/* DARK MODE LAYERS */}
            <g className="hidden dark:inline">
              <path 
                d="M 320,0 C 480,0 620,52 860,50 C 1100,48 1280,28 1440,24 L 1440,0 Z" 
                fill="url(#darkWave1)" 
              />
              <path 
                d="M 560,0 C 720,0 840,60 1040,56 C 1220,52 1340,32 1440,28 L 1440,0 Z" 
                fill="url(#darkWave2)" 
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
                fill="url(#darkWave3)" 
              />
            </g>
          </svg>
        </div>

        {/* Main Header Bar */}
        <header className="h-[72px] sm:h-[80px] px-3 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 sticky top-0 z-30 bg-transparent min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {pathname === '/admin/attendance' ? (
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight leading-tight truncate">
                  Attendance &amp; QR Scanner
                </h1>
                <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] font-medium hidden sm:block leading-normal mt-0.5">
                  Monitor attendance, track seat occupancy and manage library activity in real-time.
                </p>
              </div>
            ) : pathname === '/admin' ? (
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight flex items-center gap-1.5 leading-tight truncate">
                  <span className="truncate">Welcome, {user?.name || 'Amit Sharma'}!</span> <span className="text-base sm:text-xl md:text-2xl select-none shrink-0">👋</span>
                </h1>
                <p className="text-xs sm:text-[13px] font-medium text-[#526A6D] dark:text-[#B4CAC7] hidden sm:block leading-normal mt-0.5">
                  Manage your library system and track overall performance.
                </p>
              </div>
            ) : pathname === '/admin/branches' ? (
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#172C30] dark:text-[#EDF7F5] tracking-tight leading-tight truncate">
                  Branch Management
                </h1>
                <p className="text-xs text-[#526A6D] dark:text-[#B4CAC7] font-medium hidden sm:block leading-normal mt-0.5">
                  Manage and monitor all library branches in one place.
                </p>
              </div>
            ) : pathname.startsWith('/admin/branches/') || pathname === '/admin/attendance' ? null : pathname === '/admin/billing' ? (
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                  Billing
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:block leading-normal mt-0.5">
                  Collect fee and manage payments for students.
                </p>
              </div>
            ) : (
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight capitalize leading-tight truncate">
                  {pathname.split('/')[2]?.replace(/-/g, ' ') || 'Dashboard'}
                </h1>
              </div>
            )}
          </div>

          {/* Quick Header Widgets */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-2">
            {pathname === '/admin/attendance' ? (
              <>
                <div className="w-36 sm:w-52">
                  <SearchableSelect
                    value={selectedBranch || (branches[0]?.id || '')}
                    onChange={(val) => {
                      setSelectedBranch(val);
                      window.dispatchEvent(new CustomEvent('branchChange', { detail: val }));
                    }}
                    options={
                      branches.length > 0
                        ? branches.map((b) => ({ value: b.id, label: b.name }))
                        : [{ value: 'default', label: 'Downtown Library' }]
                    }
                    placeholder="Select Branch"
                    pill={true}
                    icon={<Building className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />}
                  />
                </div>

                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-600/30 text-[#16866B] dark:text-[#50C7A1] text-xs font-bold shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-[#16866B] dark:bg-[#50C7A1] animate-pulse" />
                  <span>Live</span>
                </div>
              </>
            ) : (
              <div className="hidden md:flex px-3.5 py-1.5 rounded-full bg-[#EDF4F2] dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] items-center gap-1.5 text-xs font-bold text-[#123D43] dark:text-[#53D6D0] shadow-sm">
                <Building className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />
                <span className="truncate max-w-[140px] sm:max-w-none">
                  {user.branchId
                    ? (branches.find(b => b.id === user.branchId)?.name || 'Branch Scope')
                    : 'Super Admin Scope'}
                </span>
              </div>
            )}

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
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#C65353] dark:bg-[#F08080] text-white text-[8px] sm:text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-[#101F25]">
                  {unreadCount > 0 ? unreadCount : 3}
                </span>
              </button>

              {showNotificationsDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#193138] border border-[#DCE8E5] dark:border-[#315057] rounded-2xl shadow-2xl p-4 z-50 space-y-3 text-[#172C30] dark:text-[#EDF7F5]">
                    <div className="flex justify-between items-center pb-2 border-b border-[#DCE8E5] dark:border-[#315057]">
                      <h4 className="font-bold text-xs text-[#172C30] dark:text-[#EDF7F5]">Latest Alerts</h4>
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

                    <div className="max-h-64 overflow-y-auto space-y-2 divide-y divide-[#DCE8E5]/60 dark:divide-[#315057]/60 pr-1 scrollbar-thin">
                      {notifications.slice(0, 5).map((n) => {
                        const icons: Record<string, React.ReactNode> = {
                          requests: <RefreshCw className="w-3.5 h-3.5 text-[#327CA6] dark:text-[#72BCE0]" />,
                          complaints: <MessageSquare className="w-3.5 h-3.5 text-[#B77932] dark:text-[#E5B16A]" />,
                          payments: <CreditCard className="w-3.5 h-3.5 text-[#16866B] dark:text-[#50C7A1]" />,
                          attendance: <UserCheck className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />,
                          announcements: <Volume2 className="w-3.5 h-3.5 text-[#187F83] dark:text-[#53D6D0]" />,
                          system: <Settings className="w-3.5 h-3.5 text-[#718589] dark:text-[#91AAA7]" />,
                          payroll: <Check className="w-3.5 h-3.5 text-[#C65353] dark:text-[#F08080]" />
                        };
                        const icon = icons[n.category] || icons.system;

                        return (
                          <div 
                            key={n.id} 
                            className={`pt-2 flex justify-between gap-3 text-[11px] first:pt-0 ${
                              !n.is_read ? 'bg-[#EDF4F2] dark:bg-[#203A41] -mx-2 px-2 py-1.5 rounded-lg' : ''
                            }`}
                          >
                            <div className="flex gap-2 min-w-0">
                              <div className="mt-0.5 shrink-0">
                                {icon}
                              </div>
                              <div className="space-y-0.5 min-w-0">
                                <p className={`font-bold text-[#172C30] dark:text-[#EDF7F5] truncate ${!n.is_read ? 'text-[#187F83] dark:text-[#53D6D0]' : ''}`}>{n.title}</p>
                                <p className="text-[#526A6D] dark:text-[#B4CAC7] line-clamp-2 leading-relaxed font-medium">{n.body}</p>
                                <span className="text-[9px] text-[#718589] dark:text-[#91AAA7] font-semibold block">{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1.5">
                              {!n.is_read && (
                                <button
                                  onClick={() => markRead(n.id)}
                                  className="p-1 hover:bg-[#D8F0EC] dark:hover:bg-[#285A5B] rounded text-[#187F83] dark:text-[#53D6D0] transition-all cursor-pointer"
                                  title="Mark as read"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                onClick={() => deleteNotification(n.id)}
                                className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded text-[#718589] hover:text-[#C65353] dark:hover:text-[#F08080] transition-all cursor-pointer"
                                title="Delete alert"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {notifications.length === 0 && (
                        <p className="text-center py-6 text-[#718589] dark:text-[#91AAA7] text-[11px] font-medium">No new notifications.</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#DCE8E5] dark:border-[#315057] text-center">
                      <Link
                        href="/admin/notifications"
                        onClick={() => setShowNotificationsDropdown(false)}
                        className="text-[10px] text-[#187F83] dark:text-[#53D6D0] hover:underline font-bold transition-colors inline-block"
                      >
                        View All Notifications
                      </Link>
                    </div>
                  </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <ThemeToggle />

            <Link
              href="/admin/profile"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#D8F0EC] dark:bg-[#203A41] text-[#123D43] dark:text-[#53D6D0] border border-[#DCE8E5] dark:border-[#315057] shadow-sm flex items-center justify-center font-bold text-xs hover:bg-[#EDF4F2] dark:hover:bg-[#285A5B] transition-all cursor-pointer"
              title="View Profile Details"
            >
              {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
            </Link>
          </div>
        </header>

        {/* Page Content Viewport */}
        <main className="flex-1 px-3 sm:px-6 lg:px-8 pt-3 pb-8 w-full min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
