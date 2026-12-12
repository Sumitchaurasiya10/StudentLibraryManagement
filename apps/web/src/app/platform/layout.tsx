'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getAuthStorageItem, clearAuthStorage } from '../../lib/api-client';
import { ThemeToggle } from '../../components/ThemeToggle';
import {
  Building2,
  LayoutDashboard,
  ShieldCheck,
  FileText,
  Settings,
  LogOut,
  Users,
  ChevronRight,
  Bell,
  Search,
} from 'lucide-react';

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (pathname === '/platform/login') return;

    const storedUser = getAuthStorageItem('user_payload');
    const token = getAuthStorageItem('access_token');

    if (!token || !storedUser) {
      router.push('/platform/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      if (parsedUser.role !== 'Platform Admin' && !parsedUser.permissions?.includes('platform:manage')) {
        router.push('/platform/login');
        return;
      }
      setUser(parsedUser);
    } catch (e) {
      router.push('/platform/login');
    }
  }, [pathname, router]);

  const handleLogout = () => {
    clearAuthStorage();
    router.push('/platform/login');
  };

  if (pathname === '/platform/login') {
    return <>{children}</>;
  }

  if (!mounted || !user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <span className="text-xs font-mono">Loading Platform Console...</span>
        </div>
      </div>
    );
  }

  const navItems = [
    { name: 'Dashboard', href: '/platform/dashboard', icon: LayoutDashboard },
    { name: 'Organizations', href: '/platform/organizations', icon: Building2 },
    { name: 'Audit Logs', href: '/platform/audit-logs', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900/80 border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-6 border-b border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600/20 border border-indigo-500/30 rounded-xl flex items-center justify-center text-indigo-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-[#172C30] dark:text-white leading-tight">StudyNest Control</h2>
              <span className="text-[10px] text-[#187F83] dark:text-[#55D0C6] font-mono tracking-wider uppercase">Platform Admin</span>
            </div>
          </div>

          <nav className="p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#D8F0EC] text-[#123D43] dark:bg-indigo-600 dark:text-white shadow-xs dark:shadow-lg dark:shadow-indigo-600/20 font-bold'
                      : 'text-[#526A6D] dark:text-slate-400 hover:text-[#172C30] dark:hover:text-slate-200 hover:bg-[#EDF4F2] dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#DCE8E5] dark:border-slate-800">
          <div className="flex items-center gap-3 p-3 bg-[#EDF4F2] dark:bg-slate-950/60 rounded-xl border border-[#DCE8E5] dark:border-slate-800/80 mb-3">
            <div className="w-8 h-8 rounded-full bg-[#D8F0EC] dark:bg-indigo-500/20 text-[#123D43] dark:text-indigo-400 font-semibold text-xs flex items-center justify-center border border-[#80D5CB]/40 dark:border-indigo-500/30">
              PA
            </div>
            <div className="truncate flex-1">
              <p className="text-xs font-semibold text-[#172C30] dark:text-white truncate">{user.name}</p>
              <p className="text-[10px] text-[#526A6D] dark:text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="h-16 bg-white/90 dark:bg-slate-900/50 border-b border-[#DCE8E5] dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between shrink-0 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Platform</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
            <span className="text-[#172C30] dark:text-slate-200 capitalize font-medium">
              {pathname.split('/')[2] || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              <span>Multi-Tenant Engine Online</span>
            </div>
            <ThemeToggle />
          </div>
        </header>

        {/* Dynamic Page Component */}
        <main className="flex-1 p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
