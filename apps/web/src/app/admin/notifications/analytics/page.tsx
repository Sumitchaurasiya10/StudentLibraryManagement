'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '../../../../lib/api-client';
import { 
  Bell, 
  ChevronLeft,
  PieChart as ChartIcon,
  TrendingUp,
  MailOpen,
  Mail,
  RefreshCw,
  Sliders,
  Send,
  Building,
  AlertTriangle
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { motion } from 'framer-motion';

export default function NotificationAnalyticsPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin/notifications/analytics');
      if (res.data.success) {
        setAnalytics(res.data.analytics);
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchAnalytics();
  }, []);

  if (!mounted) return null;

  const COLORS = {
    // Categories
    requests: '#38bdf8', // sky-400
    complaints: '#fbbf24', // amber-400
    payments: '#34d399', // emerald-400
    attendance: '#818cf8', // indigo-400
    announcements: '#c084fc', // purple-400
    system: '#94a3b8', // slate-400
    payroll: '#f87171', // red-400
    
    // Priorities
    critical: '#ef4444', // rose-500
    high: '#f97316', // orange-500
    medium: '#a855f7', // purple-500
    low: '#64748b' // slate-500
  };

  const getPriorityColor = (name: string) => {
    return COLORS[name.toLowerCase() as keyof typeof COLORS] || '#a855f7';
  };

  const getCategoryColor = (name: string) => {
    return COLORS[name.toLowerCase() as keyof typeof COLORS] || '#94a3b8';
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2.5">
            <ChartIcon className="w-5 h-5 text-primary" />
            <span>Notification Analytics</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">Real-time analysis on notification read rate and distribution statistics</p>
        </div>

        <button
          onClick={() => router.push('/admin/notifications')}
          className="px-3.5 py-1.5 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-300 hover:text-white text-xs font-semibold rounded-xl cursor-pointer flex items-center gap-1.5 transition-all w-fit"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>
      </div>

      {loading ? (
        <p className="text-center py-24 text-slate-500 text-xs font-semibold animate-pulse">Analyzing stats...</p>
      ) : !analytics ? (
        <div className="text-center py-24 rounded-3xl bg-slate-900/10 border border-dashed border-white/5">
          <AlertTriangle className="w-12 h-12 text-slate-650 mx-auto opacity-50" />
          <p className="text-slate-500 text-xs mt-3 font-semibold">Failed to aggregate notification analytics.</p>
        </div>
      ) : (
        <div className="space-y-6 text-xs text-slate-300">
          {/* Counters row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'Total Dispatched',
                value: analytics.totalSent,
                desc: 'Alert logs across all scopes',
                icon: <Send className="w-5 h-5 text-primary" />,
                bg: 'bg-primary/5 border-primary/20'
              },
              {
                title: 'Read Rate',
                value: `${analytics.readRate}%`,
                desc: 'Interaction conversion rate',
                icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
                bg: 'bg-emerald-500/5 border-emerald-500/20'
              },
              {
                title: 'Unread alerts',
                value: analytics.unreadCount,
                desc: 'Active unread inbox flags',
                icon: <Mail className="w-5 h-5 text-amber-400" />,
                bg: 'bg-amber-500/5 border-amber-500/20'
              },
              {
                title: 'Read logs',
                value: analytics.readCount,
                desc: 'Opened and read alerts',
                icon: <MailOpen className="w-5 h-5 text-sky-400" />,
                bg: 'bg-sky-500/5 border-sky-500/20'
              }
            ].map((card, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                key={idx}
                className={`p-5 rounded-3xl border flex items-center justify-between shadow-lg ${card.bg}`}
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{card.title}</span>
                  <h3 className="text-2xl font-black text-white leading-normal">{card.value}</h3>
                  <p className="text-[10px] text-slate-500 font-semibold">{card.desc}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/2 border border-white/5 shadow-inner">
                  {card.icon}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Charts grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Category Breakdown (Pie Chart) */}
            <div className="p-5 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
              <div>
                <h4 className="font-bold text-sm text-white">Alert Category Distribution</h4>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Volume comparison by alerts category</p>
              </div>

              <div className="h-[280px] w-full flex items-center justify-center">
                {analytics.categories.length === 0 ? (
                  <span className="text-slate-500 font-bold">No categorised logs available</span>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.categories}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {analytics.categories.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={getCategoryColor(entry.name)} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                        itemStyle={{ color: '#fff', fontSize: '11px' }}
                      />
                      <Legend 
                        formatter={(value) => <span className="text-[10px] font-bold text-slate-400 capitalize">{value}</span>}
                        iconSize={8}
                        iconType="circle"
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Priorities Breakdown (Bar Chart) */}
            <div className="p-5 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4">
              <div>
                <h4 className="font-bold text-sm text-white">Priority distribution</h4>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Volume grouped by critical/high/medium levels</p>
              </div>

              <div className="h-[280px] w-full">
                {analytics.priorities.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 font-bold">No prioritized logs available</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.priorities} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <XAxis 
                        dataKey="name" 
                        stroke="#475569" 
                        fontSize={10} 
                        fontWeight="bold"
                        tickFormatter={(value) => value.toUpperCase()}
                      />
                      <YAxis stroke="#475569" fontSize={10} fontWeight="bold" />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                        itemStyle={{ fontSize: '11px' }}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {analytics.priorities.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={getPriorityColor(entry.name)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Branch Activity (Bar Chart Horizontal) */}
            <div className="p-5 rounded-3xl bg-slate-900/40 border border-white/5 shadow-xl space-y-4 lg:col-span-2">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-primary" />
                <div>
                  <h4 className="font-bold text-sm text-white">Most Active branches</h4>
                  <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Top 5 branches by notification dispatch counts</p>
                </div>
              </div>

              <div className="h-[250px] w-full">
                {analytics.branches.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-500 font-bold">No branch activity recorded</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart 
                      layout="vertical" 
                      data={analytics.branches} 
                      margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                    >
                      <XAxis type="number" stroke="#475569" fontSize={10} fontWeight="bold" />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        stroke="#475569" 
                        fontSize={10} 
                        fontWeight="bold"
                        width={100}
                      />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                        itemStyle={{ color: '#fff', fontSize: '11px' }}
                      />
                      <Bar dataKey="value" fill="#a855f7" radius={[0, 8, 8, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
