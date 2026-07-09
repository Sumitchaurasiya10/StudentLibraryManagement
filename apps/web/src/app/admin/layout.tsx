'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useTheme, useNotifications } from '../providers';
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
  ChevronDown,
  Building,
  User,
  Contact,
  Coins,
  UserCheck,
  Sun,
  Moon,
  Bell,
  RefreshCw,
  MessageSquare,
  Volume2,
  Trash2,
  Check,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { apiClient } from '../../lib/api-client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, tenantSubdomain } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { notifications, unreadCount, unreadCountsByCategory, markRead, markAllRead, deleteNotification, bulkAction } = useNotifications();
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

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
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const fetchProfileDetails = async () => {
    try {
      setLoadingProfile(true);
      const res = await apiClient.get('/auth/profile');
      if (res.data.success) {
        setProfileData(res.data.profile);
        setShowProfileModal(true);
      }
    } catch (err) {
      console.error('Failed to load profile details', err);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      window.location.href = '/login';
    }
  }, [user, loading]);

  useEffect(() => {
    if (user) {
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
    if (!user) return false;
    return user.permissions.includes('admin:all') || user.permissions.includes(itemPerm);
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center animate-spin">
            <Library className="w-5 h-5 text-white" />
          </div>
          <span className="text-xs text-slate-400 font-medium tracking-wider animate-pulse">Loading Workspace...</span>
        </div>
      </div>
    );
  }

  if (pathname.includes('/payroll/payslip/')) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100 font-sans">
      {/* 1. Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* 2. Sidebar Navigation */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900/60 backdrop-blur-xl border-r border-white/5 flex flex-col justify-between transform transition-transform duration-300 lg:translate-x-0 lg:static lg:h-screen lg:flex-shrink-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div>
          {/* Sidebar Brand Logo */}
          <div className="h-16 px-6 border-b border-white/5 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center border border-white/10 shadow-[0_0_12px_rgba(168,85,247,0.3)]">
                <Library className="w-4.5 h-4.5 text-white" />
              </div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
                LibrarySaaS
              </span>
            </Link>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-850 text-slate-400 hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>



          {/* Navigation Links */}
          <nav className="p-4 space-y-1">
            {menuItems.map((item) => {
              if (!canAccess(item.permission)) return null;
              const Icon = item.icon;
              const active = pathname === item.href;
              const badgeCount = getMenuItemCount(item.name);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    active 
                      ? 'bg-gradient-to-r from-primary/25 to-accent-pink/5 border border-primary/20 text-white shadow-[0_4px_20px_rgba(168,85,247,0.08)]' 
                      : 'text-slate-400 hover:bg-slate-850 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-primary' : 'text-slate-400'}`} />
                  <span className="truncate">{item.name}</span>
                  {badgeCount > 0 && (
                    <span className="ml-auto shrink-0 px-2 py-0.5 text-[10px] font-extrabold bg-gradient-to-r from-primary to-accent-pink text-white rounded-full">
                      {badgeCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User context footer */}
        <div className="p-4 border-t border-white/5 space-y-2">
          {user && (
            <div
              onClick={fetchProfileDetails}
              className="flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-850 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 transition-all duration-200 cursor-pointer"
              title="Click to view full user profile details"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center text-primary border border-slate-700 font-semibold shrink-0 font-mono">
                  {user.name.charAt(0)}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-slate-200 truncate">{user.name}</p>
                  <p className="text-[10px] text-slate-500 truncate uppercase tracking-wider font-semibold">{user.role}</p>
                </div>
              </div>
            </div>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium text-slate-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:bg-red-950/20 dark:hover:text-red-400 border border-transparent transition-all duration-200 cursor-pointer"
          >
            <LogOut className="w-5 h-5 text-slate-400 group-hover:text-red-300" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* 3. Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        {/* Main Header Bar */}
        <header className="h-16 px-6 bg-slate-950/20 border-b border-white/5 flex items-center justify-between shrink-0 sticky top-0 backdrop-blur-md z-30">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-850 text-slate-400 hover:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold tracking-tight text-white hidden sm:block">
              {pathname === '/admin' && (
                user.role === 'Super Admin'
                  ? 'Enterprise Administration'
                  : user.role === 'Branch Admin'
                  ? 'Branch Control Panel'
                  : 'Staff Workspace'
              )}
              {pathname === '/admin/branches' && 'Multi-Branch Scopes & Operations'}
              {pathname === '/admin/spaces' && 'Spaces Layout configuration'}
              {pathname === '/admin/students' && 'Student Registry'}
              {pathname === '/admin/attendance' && 'Attendance, QR Gate & Occupancy Analytics'}
              {pathname === '/admin/employees' && 'Employee Registry & Staff'}
              {pathname.startsWith('/admin/payroll') && 'Payroll & Employee Salary Management'}
              {pathname === '/admin/billing' && 'Billing Ledger & Invoices'}
              {pathname === '/admin/settings' && 'System Configuration & RBAC'}
              {pathname === '/admin/profile' && 'User Profile Settings'}
            </h2>
          </div>

          {/* Quick Header Widgets */}
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2 text-xs font-medium text-slate-400">
              <Building className="w-4 h-4 text-primary" />
              <span>
                {user.branchId
                  ? (branches.find(b => b.id === user.branchId)?.name || 'Loading Branch...')
                  : 'Super Admin Scope'}
              </span>
            </div>

            {/* Notification Bell */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowNotificationsDropdown(!showNotificationsDropdown)}
                className={`w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:bg-slate-850 hover:text-slate-200 transition-all cursor-pointer relative group ${
                  showNotificationsDropdown ? 'border-primary text-primary bg-primary/5' : ''
                }`}
                title="View Notifications"
              >
                <Bell className={`w-4.5 h-4.5 ${unreadCount > 0 ? 'animate-[wiggle_1s_infinite]' : ''}`} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center border-2 border-slate-950">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotificationsDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-4 z-50 space-y-3 text-slate-200">
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                      <h4 className="font-bold text-xs">Latest Alerts</h4>
                      {unreadCount > 0 && (
                        <button
                          onClick={() => {
                            markAllRead();
                            setShowNotificationsDropdown(false);
                          }}
                          className="text-[10px] text-primary hover:underline font-bold cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-2 divide-y divide-white/5 pr-1 scrollbar-thin">
                      {notifications.slice(0, 5).map((n) => {
                        const icons: Record<string, React.ReactNode> = {
                          requests: <RefreshCw className="w-3.5 h-3.5 text-sky-400" />,
                          complaints: <MessageSquare className="w-3.5 h-3.5 text-amber-400" />,
                          payments: <CreditCard className="w-3.5 h-3.5 text-emerald-400" />,
                          attendance: <UserCheck className="w-3.5 h-3.5 text-indigo-400" />,
                          announcements: <Volume2 className="w-3.5 h-3.5 text-purple-400" />,
                          system: <Settings className="w-3.5 h-3.5 text-slate-400" />,
                          payroll: <Check className="w-3.5 h-3.5 text-rose-400" />
                        };
                        const icon = icons[n.category] || icons.system;

                        return (
                          <div 
                            key={n.id} 
                            className={`pt-2 flex justify-between gap-3 text-[11px] first:pt-0 ${
                              !n.is_read ? 'bg-primary/5 -mx-2 px-2 py-1.5 rounded-lg' : ''
                            }`}
                          >
                            <div className="flex gap-2 min-w-0">
                              <div className="mt-0.5 shrink-0">
                                {icon}
                              </div>
                              <div className="space-y-0.5 min-w-0">
                                <p className={`font-bold text-white truncate ${!n.is_read ? 'text-primary' : ''}`}>{n.title}</p>
                                <p className="text-slate-450 line-clamp-2 leading-relaxed font-medium">{n.body}</p>
                                <span className="text-[9px] text-slate-500 font-semibold block">{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1.5">
                              {!n.is_read && (
                                <button
                                  onClick={() => markRead(n.id)}
                                  className="p-1 hover:bg-white/5 rounded text-primary transition-all cursor-pointer"
                                  title="Mark as read"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                onClick={() => deleteNotification(n.id)}
                                className="p-1 hover:bg-red-500/10 rounded text-slate-500 hover:text-red-400 transition-all cursor-pointer"
                                title="Delete alert"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {notifications.length === 0 && (
                        <p className="text-center py-6 text-slate-500 text-[11px] font-medium">No new notifications.</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-white/5 text-center">
                      <Link
                        href="/admin/notifications"
                        onClick={() => setShowNotificationsDropdown(false)}
                        className="text-[10px] text-slate-400 hover:text-white font-bold transition-colors inline-block"
                      >
                        View All Notifications
                      </Link>
                    </div>
                  </div>
              )}
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:bg-slate-850 hover:text-slate-200 transition-all cursor-pointer relative group"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4.5 h-4.5 text-amber-400 transition-transform duration-500 rotate-0 hover:rotate-90" />
              ) : (
                <Moon className="w-4.5 h-4.5 text-blue-400 transition-transform duration-500 rotate-0 hover:-rotate-12" />
              )}
            </button>

            <Link
              href="/admin/profile"
              className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:bg-slate-850 hover:text-slate-200 transition-all cursor-pointer"
              title="View Profile Settings"
            >
              <User className="w-4.5 h-4.5" />
            </Link>
          </div>
        </header>

        {/* Page Content Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {showProfileModal && profileData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowProfileModal(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <User className="w-5 h-5 text-primary" /> Active Session Profile
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                profileData.is_active 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
              }`}>
                {profileData.is_active ? 'Active Account' : 'Disabled'}
              </span>
            </div>
            
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-4 pb-4 border-b border-white/5">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-lg font-mono font-semibold shrink-0">
                  {profileData.name.charAt(0)}
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">{profileData.name}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{profileData.role_name}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Email Address</p>
                  <p className="text-white mt-1 font-medium truncate" title={profileData.email}>{profileData.email}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Mobile Number</p>
                  <p className="text-white mt-1 font-medium">{profileData.mobile || 'N/A'}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Assigned Scope</p>
                  <p className="text-white mt-1 font-medium truncate" title={profileData.branch_name || 'Global Enterprise'}>
                    {profileData.branch_name || 'Global (Super Admin)'}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Created Date</p>
                  <p className="text-white mt-1 font-medium">
                    {new Date(profileData.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl transition-all cursor-pointer"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
