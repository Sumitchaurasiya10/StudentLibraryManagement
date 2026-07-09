'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Library,
  LogOut,
  Armchair,
  CalendarRange,
  Clock,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Clock3,
  CalendarDays,
  Sparkles,
  CreditCard,
  Building,
  Bell,
  MessageSquare,
  AlertTriangle,
  Download,
  PlusCircle,
  X,
  User,
  ShieldAlert,
  FileText,
  Check,
  Calendar,
  ChevronLeft,
  ChevronRight,
  QrCode,
  KeyRound,
  FileDown,
  Printer,
  Trash2,
  BarChart4,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Maximize2,
  Menu,
  Flame,
  Award,
  Sun,
  Moon,
  Volume2,
  Settings
} from 'lucide-react';
import { useTheme, useNotifications } from '../../providers';
import { StudentPortalProvider, useStudentPortal } from './StudentPortalContext';

function PortalLayoutContent({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const { notifications, unreadCount, unreadCountsByCategory, markRead, markAllRead, deleteNotification, bulkAction } = useNotifications();
  const [showNotificationsDropdown, setShowNotificationsDropdown] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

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
    else if (pathname === '/student/subscription') categoryToMark = 'payments';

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
    if (href === '/student/subscription') return unreadCountsByCategory.payments || 0;
    return 0;
  };

  const {
    student,
    sidebarOpen,
    setSidebarOpen,
    uiError,
    uiSuccess,
    showRenewalModal,
    setShowRenewalModal,
    renewalForm,
    setRenewalForm,
    plans,
    seatTypes,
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
    return pathname === path;
  };

  // Helper to get active header title
  const getHeaderTitle = () => {
    switch (pathname) {
      case '/student/dashboard':
        return 'Dashboard Overview';
      case '/student/card':
        return 'Digital Library Card';
      case '/student/attendance':
        return 'Attendance Registry';
      case '/student/layout':
        return 'Interactive Layout';
      case '/student/seats':
        return 'Migration Requests';
      case '/student/subscription':
        return 'Subscriptions & Fees';
      case '/student/receipts':
        return 'Receipt Center';
      case '/student/leaves':
        return 'Leaves & Absence';
      case '/student/complaints':
        return 'Complaints Helpdesk';
      case '/student/timeline':
        return 'Activity History';
      case '/student/notifications':
        return 'Announcements';
      case '/student/profile':
        return 'Student Profile Settings';
      default:
        return 'Student Portal';
    }
  };

  const navItems = [
    { href: '/student/dashboard', label: 'Dashboard Overview', icon: Building },
    { href: '/student/card', label: 'Digital Library Card', icon: QrCode },
    { href: '/student/attendance', label: 'Attendance Registry', icon: Calendar },
    { href: '/student/layout', label: 'Seat Seating Layout', icon: Armchair },
    { href: '/student/seats', label: 'Migration Requests', icon: RefreshCw },
    { href: '/student/subscription', label: 'Subscriptions & Fees', icon: CreditCard },
    { href: '/student/receipts', label: 'Receipt Center', icon: FileText },
    { href: '/student/leaves', label: 'Leaves & Absence', icon: CalendarDays },
    { href: '/student/complaints', label: 'Complaints Helpdesk', icon: MessageSquare },
    { href: '/student/timeline', label: 'Activity History', icon: Clock3 },
    { href: '/student/notifications', label: 'Announcements', icon: Bell }
  ];

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* 1. Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* 2. Sidebar Navigation */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 lg:bg-slate-900/60 backdrop-blur-xl border-r border-slate-800 flex flex-col justify-between transform transition-transform duration-300 lg:translate-x-0 lg:static lg:h-screen lg:flex-shrink-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div>
          {/* Sidebar Brand Logo */}
          <div className="h-16 px-6 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-primary to-accent-pink flex items-center justify-center border border-slate-800 shadow-[0_0_12px_rgba(168,85,247,0.3)]">
                <Library className="w-4.5 h-4.5 text-white" />
              </div>
              <span className="font-extrabold text-base tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent truncate max-w-[150px]">
                {student?.branch_name || 'LibrarySaaS'}
              </span>
            </div>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-850 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-12rem)] scrollbar-thin">
            {navItems.map(item => {
              const active = isActive(item.href);
              const Icon = item.icon;
              const badgeCount = getMenuItemCount(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer ${
                    active 
                      ? 'bg-gradient-to-r from-primary/25 to-accent-pink/5 border border-primary/20 text-white shadow-[0_4px_20px_rgba(168,85,247,0.08)]' 
                      : 'text-slate-400 hover:bg-slate-850 hover:text-slate-200 border border-transparent hover:translate-x-0.5'
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-primary' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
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
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={handleLogout}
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
        <header className="h-16 px-6 bg-slate-950/20 border-b border-slate-800 flex items-center justify-between shrink-0 sticky top-0 backdrop-blur-md z-30">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-850 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-sm font-bold tracking-tight text-white hidden sm:block">
              {getHeaderTitle()}
            </h2>
            <span className="font-extrabold text-sm tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent sm:hidden">
              {student?.branch_name || 'LibrarySaaS'}
            </span>
          </div>

          <div className="flex items-center gap-3">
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
                          attendance: <Calendar className="w-3.5 h-3.5 text-indigo-400" />,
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
                        href="/student/notifications"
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
              href="/student/profile"
              className={`w-9 h-9 rounded-xl bg-slate-900 border flex items-center justify-center transition-all cursor-pointer ${
                isActive('/student/profile')
                  ? 'border-primary text-primary shadow-[0_0_10px_rgba(168,85,247,0.3)] bg-primary/5'
                  : 'border-slate-800 text-slate-400 hover:bg-slate-850 hover:text-slate-200'
              }`}
              title="View Profile Settings"
            >
              <User className="w-4.5 h-4.5" />
            </Link>
          </div>
        </header>

        {/* Scrollable Page Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
          {(uiError || uiSuccess) && (
            <div className="space-y-2">
              {uiError && (
                <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/20 text-red-200 text-sm flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                  <span>{uiError}</span>
                </div>
              )}
              {uiSuccess && (
                <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/20 text-emerald-200 text-sm flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-slate-900 border border-white/5 p-6 rounded-3xl space-y-4 relative text-xs">
            <button onClick={() => setShowRenewalModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            
            <h3 className="font-extrabold text-base text-white">Renew Membership</h3>
            <p className="text-xs text-slate-400">Renew subscription or clear pending dues online instantly.</p>

            <form onSubmit={handleRenew} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1.5">Select Catalog Plan</label>
                <select
                  value={renewalForm.planId}
                  onChange={(e) => setRenewalForm((prev: any) => ({ ...prev, planId: e.target.value }))}
                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
                >
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>{p.name} - ₹{Number(p.price).toLocaleString()} / {p.duration_months} mo</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1.5">Select Seat Type</label>
                <select
                  value={renewalForm.seatTypeId}
                  onChange={(e) => setRenewalForm((prev: any) => ({ ...prev, seatTypeId: e.target.value }))}
                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
                >
                  <option value="">-- Keep Current Seat Type --</option>
                  {seatTypes.map(st => (
                    <option key={st.id} value={st.id}>{st.name} - ₹{Number(st.base_price).toLocaleString()}/mo</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1.5">Select Payment Mode</label>
                <select
                  value={renewalForm.paymentMode}
                  onChange={(e) => setRenewalForm((prev: any) => ({ ...prev, paymentMode: e.target.value as any }))}
                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
                >
                  <option value="upi">UPI (GPay, PhonePe)</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="net_banking">Net Banking</option>
                </select>
              </div>

              <button type="submit" className="w-full py-2.5 mt-2 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl hover:opacity-90 shadow-md transition-all cursor-pointer">
                Process Secure Checkout
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-slate-900 border border-white/5 p-6 rounded-3xl space-y-4 relative text-xs">
            <button onClick={() => setShowComplaintModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            
            <h3 className="font-extrabold text-base text-white">Raise Ticket</h3>
            <p className="text-xs text-slate-400">File cleanliness, seat, locker, or internet support tickets.</p>
            
            {complaintError && <p className="text-xs text-red-400">{complaintError}</p>}

            <form onSubmit={handleRaiseComplaint} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1.5">Ticket Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. WiFi not connecting / Cleanliness at Ground floor..."
                  value={complaintForm.title}
                  onChange={(e) => setComplaintForm((prev: any) => ({ ...prev, title: e.target.value }))}
                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1.5">Description details</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Elaborate details for support desk..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm((prev: any) => ({ ...prev, description: e.target.value }))}
                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-slate-300 focus:outline-none"
                />
              </div>

              <button type="submit" className="w-full py-2.5 mt-2 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl hover:opacity-90 shadow-md transition-all cursor-pointer">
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
