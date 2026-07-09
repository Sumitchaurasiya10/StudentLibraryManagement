'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useNotifications, Notification, NotificationSettings } from '../providers/NotificationContext';
import { useRouter } from 'next/navigation';
import { 
  Bell, 
  Search, 
  Trash2, 
  Check, 
  CheckCheck, 
  RefreshCw, 
  MessageSquare, 
  CreditCard, 
  Calendar as CalendarIcon, 
  Volume2, 
  Settings,
  ChevronLeft,
  ChevronRight,
  Filter,
  X,
  FileText,
  ExternalLink,
  Navigation,
  Download,
  AlertTriangle,
  Archive,
  RotateCcw,
  Sliders,
  Pin,
  Clock,
  Send,
  PieChart as ChartIcon,
  Eye,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from '../../lib/api-client';

interface NotificationCenterProps {
  isAdmin?: boolean;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ isAdmin = false }) => {
  const router = useRouter();
  const { 
    fetchNotifications, 
    markRead, 
    markAllRead, 
    archiveNotification,
    restoreNotification,
    deleteNotification,
    bulkAction,
    settings,
    updateSettings,
    fetchSettings
  } = useNotifications();

  // Search & Filter state
  const [list, setList] = useState<Notification[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [syncing, setSyncing] = useState(false);

  // Scheduled announcements state (Admins only)
  const [scheduledList, setScheduledList] = useState<any[]>([]);
  const [loadingScheduled, setLoadingScheduled] = useState(false);

  // Bulk select state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Modals & Panels state
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  // Broadcast campaign form state (Admins only)
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'branch' | 'floor' | 'room' | 'shift' | 'employees' | 'premium'>('all');
  const [broadcastBranch, setBroadcastBranch] = useState('');
  const [broadcastFloor, setBroadcastFloor] = useState('');
  const [broadcastRoom, setBroadcastRoom] = useState('');
  const [broadcastShift, setBroadcastShift] = useState('');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastPriority, setBroadcastPriority] = useState<'critical' | 'high' | 'medium' | 'low'>('medium');
  const [broadcastChannel, setBroadcastChannel] = useState<'push' | 'email' | 'sms' | 'whatsapp'>('push');
  const [broadcastScheduledAt, setBroadcastScheduledAt] = useState('');
  const [broadcastImageUrl, setBroadcastImageUrl] = useState('');
  const [broadcastPdfUrl, setBroadcastPdfUrl] = useState('');
  const [broadcastExternalLink, setBroadcastExternalLink] = useState('');
  const [broadcastBtnText, setBroadcastBtnText] = useState('');
  const [broadcastDestPage, setBroadcastDestPage] = useState('');
  const [broadcastIsPinned, setBroadcastIsPinned] = useState(false);
  const [broadcastExpiresAt, setBroadcastExpiresAt] = useState('');
  const [submittingBroadcast, setSubmittingBroadcast] = useState(false);

  // Lists fetch helper
  const syncList = async () => {
    setSyncing(true);
    const data = await fetchNotifications(page, 10, category, status, search, priority, dateRange);
    setList(data.notifications);
    setTotalPages(data.totalPages);
    setTotalItems(data.totalItems);
    setSyncing(false);
  };

  // Scheduled announcements fetch helper (Admins only)
  const syncScheduled = async () => {
    if (!isAdmin) return;
    setLoadingScheduled(true);
    try {
      const res = await apiClient.get('/admin/notifications/scheduled');
      if (res.data.success) {
        setScheduledList(res.data.announcements);
      }
    } catch (err) {
      console.error('Failed to sync scheduled notifications:', err);
    } finally {
      setLoadingScheduled(false);
    }
  };

  useEffect(() => {
    if (status === 'scheduled' && isAdmin) {
      syncScheduled();
    } else {
      syncList();
    }
    // Clear selection on page/filter change
    setSelectedIds([]);
  }, [page, category, status, priority, dateRange]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    syncList();
  };

  // Single handlers
  const handleMarkRead = async (id: string) => {
    await markRead(id);
    syncList();
  };

  const handleArchive = async (id: string) => {
    await archiveNotification(id);
    syncList();
  };

  const handleRestore = async (id: string) => {
    await restoreNotification(id);
    syncList();
  };

  const handleDelete = async (id: string) => {
    await deleteNotification(id);
    syncList();
  };

  // Bulk handlers
  const handleBulkAction = async (action: 'read' | 'unread' | 'archive' | 'restore' | 'delete') => {
    if (selectedIds.length === 0) return;
    await bulkAction(selectedIds, action);
    setSelectedIds([]);
    syncList();
  };

  const handleSelectToggle = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const pageIds = list.map(n => n.id);
    const allSelected = pageIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedIds(prev => [...new Set([...prev, ...pageIds])]);
    }
  };

  // Scheduled campaign cancel
  const handleCancelScheduled = async (id: string) => {
    try {
      const res = await apiClient.delete(`/admin/notifications/scheduled/${id}`);
      if (res.data.success) {
        syncScheduled();
      }
    } catch (err) {
      console.error('Cancel scheduled fail:', err);
    }
  };

  // Export selection parser
  const handleExportSelected = () => {
    if (selectedIds.length === 0) return;
    const selectedNotifs = list.filter(n => selectedIds.includes(n.id));
    
    // Build CSV Content
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Title,Message,Category,Priority,Status,Pinned,Date,Link\r\n';
    
    selectedNotifs.forEach(n => {
      const title = `"${n.title.replace(/"/g, '""')}"`;
      const body = `"${n.body.replace(/"/g, '""')}"`;
      const date = new Date(n.created_at).toLocaleString();
      csvContent += `${title},${body},${n.category},${n.priority},${n.is_read ? 'Read' : 'Unread'},${n.is_pinned ? 'Yes' : 'No'},${date},${n.destination_page || ''}\r\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `notifications_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Form submit helper for dispatching announcements
  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingBroadcast(true);
    try {
      const payload = {
        target: broadcastTarget,
        branchId: broadcastBranch || null,
        floorId: broadcastFloor || null,
        roomId: broadcastRoom || null,
        shiftId: broadcastShift || null,
        title: broadcastTitle,
        body: broadcastBody,
        priority: broadcastPriority,
        channel: broadcastChannel,
        scheduledAt: broadcastScheduledAt || null,
        imageUrl: broadcastImageUrl || null,
        pdfUrl: broadcastPdfUrl || null,
        externalLink: broadcastExternalLink || null,
        actionButtonText: broadcastBtnText || null,
        destinationPage: broadcastDestPage || null,
        isPinned: broadcastIsPinned,
        expiresAt: broadcastExpiresAt || null
      };

      const res = await apiClient.post('/admin/notifications', payload);
      if (res.data.success) {
        setShowBroadcastModal(false);
        // Reset states
        setBroadcastTitle('');
        setBroadcastBody('');
        setBroadcastScheduledAt('');
        setBroadcastImageUrl('');
        setBroadcastPdfUrl('');
        setBroadcastExternalLink('');
        setBroadcastBtnText('');
        setBroadcastDestPage('');
        setBroadcastIsPinned(false);
        setBroadcastExpiresAt('');
        
        if (status === 'scheduled') syncScheduled();
        else syncList();
      }
    } catch (err) {
      console.error('Announcements dispatch failed:', err);
    } finally {
      setSubmittingBroadcast(false);
    }
  };

  const getCategoryIcon = (cat: string) => {
    const icons = {
      requests: <RefreshCw className="w-4 h-4 text-sky-400" />,
      complaints: <MessageSquare className="w-4 h-4 text-amber-400" />,
      payments: <CreditCard className="w-4 h-4 text-emerald-400" />,
      attendance: <CalendarIcon className="w-4 h-4 text-indigo-400" />,
      announcements: <Volume2 className="w-4 h-4 text-purple-400" />,
      system: <Settings className="w-4 h-4 text-slate-400" />,
      payroll: <Check className="w-4 h-4 text-rose-400" />
    };
    return icons[cat as keyof typeof icons] || icons.system;
  };

  const getPriorityStyle = (prio: string) => {
    const styles = {
      critical: 'bg-rose-500/10 text-rose-400 border border-rose-500/20 ring-1 ring-rose-500/10 animate-pulse',
      high: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
      medium: 'bg-purple-500/10 text-purple-400 border border-purple-500/10',
      low: 'bg-slate-500/10 text-slate-400 border border-white/5'
    };
    return styles[prio as keyof typeof styles] || styles.medium;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner and Settings togglers */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-primary" /> 
            <span>Notification Center</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">Review alerts, broad announcements, updates, and schedule notifications</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-2 bg-slate-900 border border-white/5 hover:bg-slate-850 hover:text-white text-slate-400 rounded-xl cursor-pointer transition-colors"
            title="Notification preferences settings"
          >
            <Sliders className="w-4 h-4" />
          </button>
          
          {isAdmin && (
            <>
              <button
                onClick={() => router.push('/admin/notifications/analytics')}
                className="px-3.5 py-1.5 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-300 hover:text-white text-xs font-semibold rounded-xl cursor-pointer flex items-center gap-1.5 transition-all"
              >
                <ChartIcon className="w-4 h-4 text-emerald-400" />
                <span>Analytics</span>
              </button>

              <button
                onClick={() => setShowBroadcastModal(true)}
                className="px-3.5 py-1.5 bg-gradient-to-r from-primary to-accent-pink text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Broadcast Announcement</span>
              </button>
            </>
          )}

          <button
            onClick={markAllRead}
            className="px-3.5 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-semibold rounded-xl cursor-pointer flex items-center gap-1.5 transition-all"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="flex overflow-x-auto gap-2 pb-1 border-b border-white/5 text-xs scrollbar-thin">
        {[
          { id: 'all', label: 'All Alerts' },
          { id: 'unread', label: 'Unread' },
          { id: 'announcements', label: 'Announcements' },
          { id: 'requests', label: 'Requests' },
          { id: 'complaints', label: 'Complaints' },
          { id: 'payments', label: 'Payments' },
          { id: 'attendance', label: 'Attendance' },
          { id: 'archived', label: 'Archived' },
          ...(isAdmin ? [{ id: 'scheduled', label: 'Scheduled Bulletin' }] : [])
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              if (tab.id === 'unread') {
                setStatus('unread');
              } else if (tab.id === 'archived') {
                setStatus('archived');
              } else if (tab.id === 'scheduled') {
                setStatus('scheduled');
              } else {
                setStatus('all');
                setCategory(tab.id === 'all' ? 'all' : tab.id);
              }
              setPage(1);
            }}
            className={`px-4 py-2 font-bold rounded-xl whitespace-nowrap cursor-pointer transition-all ${
              (tab.id === 'unread' && status === 'unread') ||
              (tab.id === 'archived' && status === 'archived') ||
              (tab.id === 'scheduled' && status === 'scheduled') ||
              (tab.id !== 'unread' && tab.id !== 'archived' && tab.id !== 'scheduled' && status !== 'unread' && status !== 'archived' && status !== 'scheduled' && category === tab.id)
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'bg-slate-900/40 text-slate-400 border border-white/5 hover:bg-slate-900 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Advanced Filter Inputs */}
      {status !== 'scheduled' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-900/40 border border-white/5 shadow-lg">
          <form onSubmit={handleSearchSubmit} className="relative md:col-span-2">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="Search by title, body, name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="block w-full pl-9 pr-20 py-2 bg-slate-950 border border-white/5 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            <button
              type="submit"
              className="absolute right-1 top-1 bottom-1 px-3 bg-primary text-white text-[10px] font-bold rounded-lg hover:opacity-90 transition-all cursor-pointer"
            >
              Search
            </button>
          </form>

          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none cursor-pointer"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
          </select>
        </div>
      )}

      {/* Bulk Action floating panel overlay */}
      {selectedIds.length > 0 && (
        <div className="p-3 rounded-2xl bg-primary/20 border border-primary/40 flex flex-wrap items-center justify-between gap-3 shadow-lg backdrop-blur-xl">
          <span className="text-xs text-white font-bold pl-2 flex items-center gap-2">
            <CheckCheck className="w-4 h-4 text-primary" />
            <span>{selectedIds.length} notifications selected</span>
          </span>
          <div className="flex gap-2 text-xs">
            {status !== 'archived' && (
              <>
                <button
                  onClick={() => handleBulkAction('read')}
                  className="px-3 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-lg cursor-pointer"
                >
                  Mark Read
                </button>
                <button
                  onClick={() => handleBulkAction('unread')}
                  className="px-3 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-lg cursor-pointer"
                >
                  Mark Unread
                </button>
                <button
                  onClick={() => handleBulkAction('archive')}
                  className="px-3 py-1.5 bg-slate-950/80 border border-white/5 hover:bg-slate-950 text-white rounded-lg cursor-pointer flex items-center gap-1"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive</span>
                </button>
              </>
            )}
            {status === 'archived' && (
              <button
                onClick={() => handleBulkAction('restore')}
                className="px-3 py-1.5 bg-slate-950/80 border border-white/5 hover:bg-slate-950 text-white rounded-lg cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore</span>
              </button>
            )}
            <button
              onClick={() => handleBulkAction('delete')}
              className="px-3 py-1.5 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 rounded-lg cursor-pointer flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
            <button
              onClick={handleExportSelected}
              className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-400 rounded-lg cursor-pointer flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Layout */}
      {status === 'scheduled' && isAdmin ? (
        /* Scheduled Bulletins UI */
        <div className="space-y-4">
          {loadingScheduled ? (
            <p className="text-center py-20 text-slate-500 text-xs font-semibold animate-pulse">Loading queue...</p>
          ) : scheduledList.length === 0 ? (
            <div className="text-center py-24 rounded-3xl bg-slate-900/10 border border-dashed border-white/5">
              <Clock className="w-12 h-12 text-slate-650 mx-auto opacity-50" />
              <p className="text-slate-500 text-xs mt-3 font-semibold">No scheduled announcements currently pending.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {scheduledList.map(ann => (
                <div key={ann.id} className="p-5 bg-slate-950/60 rounded-3xl border border-white/5 flex flex-col justify-between min-h-[140px]">
                  <div className="space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-extrabold text-sm text-slate-200">{ann.title}</span>
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-bold uppercase text-[9px]">
                        Target: {ann.target}
                      </span>
                    </div>
                    <p className="text-slate-400 leading-relaxed font-medium">{ann.body}</p>
                  </div>

                  <div className="pt-3 border-t border-white/5 flex items-center justify-between mt-3 text-[10px]">
                    <div className="flex items-center gap-1 text-amber-400 font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Publishes: {new Date(ann.scheduled_at).toLocaleString()}</span>
                    </div>
                    <button
                      onClick={() => handleCancelScheduled(ann.id)}
                      className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-lg cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Notifications Feed */
        <div className="space-y-4">
          {syncing && list.length === 0 ? (
            <p className="text-center py-20 text-slate-500 text-xs font-semibold animate-pulse">Syncing feed...</p>
          ) : list.length === 0 ? (
            <div className="text-center py-24 rounded-3xl bg-slate-900/10 border border-dashed border-white/5">
              <Bell className="w-12 h-12 text-slate-650 mx-auto opacity-50" />
              <p className="text-slate-500 text-xs mt-3 font-semibold">No notifications found matching selected criteria.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Checkbox for Select Page */}
              <div className="flex items-center gap-2 pl-3 pb-1">
                <input
                  type="checkbox"
                  checked={list.length > 0 && list.every(n => selectedIds.includes(n.id))}
                  onChange={handleSelectAll}
                  className="rounded border-white/10 text-primary bg-slate-950 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">
                  Select Page alerts
                </span>
              </div>

              <div className="space-y-2.5">
                {list.map(n => (
                  <div
                    key={n.id}
                    onClick={() => setSelectedNotification(n)}
                    className={`p-4 rounded-2xl border flex items-center gap-4 transition-all duration-300 cursor-pointer ${
                      !n.is_read 
                        ? 'bg-slate-900/60 border-primary/25 hover:border-primary/45 shadow-[0_4px_12px_rgba(168,85,247,0.03)]' 
                        : 'bg-white/2 border-white/5 hover:border-white/10 opacity-75'
                    }`}
                  >
                    {/* Multi-select check */}
                    <div className="shrink-0" onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(n.id)}
                        onChange={() => handleSelectToggle(n.id)}
                        className="rounded border-white/10 text-primary bg-slate-950 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer animate-none"
                      />
                    </div>

                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div className={`p-2.5 rounded-xl border shrink-0 ${
                        n.type === 'success' ? 'border-emerald-500/10 bg-emerald-500/5 text-emerald-400' :
                        n.type === 'warning' ? 'border-amber-500/10 bg-amber-500/5 text-amber-400' :
                        n.type === 'important' ? 'border-rose-500/10 bg-rose-500/5 text-rose-400' :
                        n.type === 'announcement' ? 'border-purple-500/10 bg-purple-500/5 text-purple-400' :
                        'border-sky-500/10 bg-sky-500/5 text-sky-400'
                      }`}>
                        {getCategoryIcon(n.category)}
                      </div>

                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {n.is_pinned && (
                            <Pin className="w-3 h-3 text-amber-400 shrink-0 fill-amber-400" />
                          )}
                          <h4 className={`font-bold text-xs text-white truncate ${!n.is_read ? 'text-primary' : ''}`}>
                            {n.title}
                          </h4>
                          <span className={`text-[8px] font-extrabold uppercase px-1.5 py-0.2 rounded ${getPriorityStyle(n.priority || 'medium')}`}>
                            {n.priority}
                          </span>
                          <span className="text-[8px] uppercase font-extrabold px-1.5 py-0.2 rounded bg-white/5 border border-white/10 text-slate-450">
                            {n.category}
                          </span>
                        </div>
                        
                        <p className="text-xs text-slate-350 leading-relaxed font-medium line-clamp-2 max-w-4xl">
                          {n.body}
                        </p>

                        {/* Rich Action components inline display */}
                        {(n.image_url || n.pdf_url || n.external_link || n.action_button_text) && (
                          <div className="flex items-center gap-3 pt-1 flex-wrap">
                            {n.image_url && (
                              <span className="text-[9px] text-sky-400 font-bold bg-sky-500/5 px-2 py-0.5 rounded border border-sky-500/10 flex items-center gap-1">
                                <Eye className="w-2.5 h-2.5" /> Image alert
                              </span>
                            )}
                            {n.pdf_url && (
                              <span className="text-[9px] text-red-400 font-bold bg-red-500/5 px-2 py-0.5 rounded border border-red-500/10 flex items-center gap-1">
                                <FileText className="w-2.5 h-2.5" /> PDF Attached
                              </span>
                            )}
                            {n.external_link && (
                              <span className="text-[9px] text-purple-400 font-bold bg-purple-500/5 px-2 py-0.5 rounded border border-purple-500/10 flex items-center gap-1">
                                <ExternalLink className="w-2.5 h-2.5" /> External Link
                              </span>
                            )}
                            {n.destination_page && (
                              <span className="text-[9px] text-primary font-bold bg-primary/5 px-2 py-0.5 rounded border border-primary/10 flex items-center gap-1">
                                <Navigation className="w-2.5 h-2.5" /> Deep link
                              </span>
                            )}
                          </div>
                        )}
                        
                        <span className="text-[9px] text-slate-500 font-semibold block pt-0.5">
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Quick action buttons */}
                    <div className="shrink-0 flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      {!n.is_read && status !== 'archived' && (
                        <button
                          onClick={() => handleMarkRead(n.id)}
                          className="px-3 py-1.5 bg-primary/10 border border-primary/20 hover:bg-primary/20 text-primary font-bold text-xs rounded-xl cursor-pointer transition-colors"
                          title="Mark as read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {status !== 'archived' ? (
                        <button
                          onClick={() => handleArchive(n.id)}
                          className="p-2 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl cursor-pointer transition-colors"
                          title="Archive notification"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRestore(n.id)}
                          className="p-2 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl cursor-pointer transition-colors"
                          title="Restore notification"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(n.id)}
                        className="p-2 bg-white/2 border border-white/5 hover:bg-red-500/10 hover:border-red-500/20 text-slate-400 hover:text-red-400 rounded-xl cursor-pointer transition-all"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center pt-4 border-t border-white/5">
              <span className="text-xs text-slate-500 font-medium">
                Showing page {page} of {totalPages} ({totalItems} total alerts)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="p-2 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page === totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="p-2 bg-slate-900 border border-white/5 hover:bg-slate-850 text-slate-400 hover:text-white rounded-xl disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Settings Modal ( granular preferences toggle ) */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-primary" />
                <span>Notification Settings</span>
              </h3>
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs max-h-[400px] overflow-y-auto pr-1">
              <p className="text-slate-400 pb-2">Toggle what alerts you wish to receive in-app and as desktop native alerts.</p>
              
              {[
                { key: 'announcements', label: 'Announcements & Bulletins' },
                { key: 'complaints', label: 'Complaints Helpdesk Updates' },
                { key: 'seat_requests', label: 'Seat & Shift Allocations' },
                { key: 'payments', label: 'Payments & Fee Invoices' },
                { key: 'attendance', label: 'Attendance Check-In Alerts' },
                { key: 'payroll', label: 'Payroll & Payslips' },
                { key: 'chat_messages', label: 'Direct Messages / Chat' },
                { key: 'system_updates', label: 'System Alert Logs' }
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-white/5">
                  <span className="font-semibold text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={settings ? !!settings[item.key as keyof NotificationSettings] : true}
                    onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                    className="w-4 h-4 rounded border-white/10 text-primary bg-slate-950 focus:ring-0 cursor-pointer"
                  />
                </div>
              ))}

              <div className="h-px bg-white/5 my-3" />

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-white/5">
                <div>
                  <span className="font-semibold text-slate-200 block">Sound alerts</span>
                  <span className="text-[10px] text-slate-500">Play alert sound chimes on live push alerts</span>
                </div>
                <input
                  type="checkbox"
                  checked={settings ? !!settings.sound_enabled : true}
                  onChange={(e) => updateSettings({ sound_enabled: e.target.checked })}
                  className="w-4 h-4 rounded border-white/10 text-primary bg-slate-950 focus:ring-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-white/5">
                <div>
                  <span className="font-semibold text-slate-200 block">Browser Native notifications</span>
                  <span className="text-[10px] text-slate-500">Dispatch desktop banners when app is hidden</span>
                </div>
                <input
                  type="checkbox"
                  checked={settings ? !!settings.browser_enabled : false}
                  onChange={(e) => updateSettings({ browser_enabled: e.target.checked })}
                  className="w-4 h-4 rounded border-white/10 text-primary bg-slate-950 focus:ring-0 cursor-pointer"
                />
              </div>
            </div>

            <button
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-2.5 bg-slate-950 hover:bg-slate-900 border border-white/5 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Close Preferences
            </button>
          </div>
        </div>
      )}

      {/* Detail Timeline Overlay Modal */}
      {selectedNotification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-6 max-w-lg w-full space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1">
                <span className={`px-2 py-0.5 text-[8px] font-extrabold uppercase rounded ${getPriorityStyle(selectedNotification.priority || 'medium')}`}>
                  {selectedNotification.priority} priority
                </span>
                <h3 className="text-base font-bold text-white leading-normal">{selectedNotification.title}</h3>
              </div>
              <button 
                onClick={() => setSelectedNotification(null)}
                className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Rich Image display */}
            {selectedNotification.image_url && (
              <div className="rounded-2xl overflow-hidden border border-white/5 bg-slate-950/40">
                <img 
                  src={selectedNotification.image_url} 
                  alt="Notification attachment" 
                  className="w-full max-h-[220px] object-cover" 
                />
              </div>
            )}

            <div className="text-xs text-slate-300 leading-relaxed font-medium bg-slate-950/40 p-4 rounded-2xl border border-white/5 whitespace-pre-line">
              {selectedNotification.body}
            </div>

            {/* Actions & attachments section */}
            {(selectedNotification.pdf_url || selectedNotification.external_link || selectedNotification.destination_page) && (
              <div className="flex flex-wrap gap-3 pt-2 text-xs">
                {selectedNotification.pdf_url && (
                  <a 
                    href={selectedNotification.pdf_url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="px-3.5 py-2 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 font-bold rounded-xl cursor-pointer flex items-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    <span>View PDF Document</span>
                  </a>
                )}
                {selectedNotification.external_link && (
                  <a 
                    href={selectedNotification.external_link} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="px-3.5 py-2 bg-purple-500/10 border border-purple-500/20 hover:bg-purple-500/20 text-purple-400 font-bold rounded-xl cursor-pointer flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open External Resource</span>
                  </a>
                )}
                {selectedNotification.destination_page && (
                  <button 
                    onClick={() => {
                      router.push(selectedNotification.destination_page!);
                      setSelectedNotification(null);
                    }}
                    className="px-3.5 py-2 bg-primary/10 border border-primary/20 hover:bg-primary/20 text-primary font-bold rounded-xl cursor-pointer flex items-center gap-1.5 transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>Navigate to Module</span>
                  </button>
                )}
              </div>
            )}

            <div className="h-px bg-white/5 my-4" />

            {/* Vertical Timeline stage logs */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-primary uppercase tracking-wider pl-1">Notification Tracking Timeline</h4>
              
              <div className="relative pl-6 space-y-5 border-l border-white/10 ml-2.5 text-xs text-slate-400 font-medium">
                {/* 1. Created */}
                <div className="relative">
                  <div className="absolute -left-[30px] top-0.5 w-4.5 h-4.5 rounded-full border border-emerald-500 bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-[11px]">Milestone: Created</span>
                    <span className="text-[10px] text-slate-500">{new Date(selectedNotification.created_at).toLocaleString()}</span>
                  </div>
                </div>

                {/* 2. Delivered */}
                <div className="relative">
                  <div className={`absolute -left-[30px] top-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                    selectedNotification.delivered_at ? 'border-sky-500 bg-sky-500/20' : 'border-white/10 bg-slate-900'
                  }`}>
                    {selectedNotification.delivered_at && <div className="w-1.5 h-1.5 rounded-full bg-sky-400" />}
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-[11px]">Milestone: Delivered</span>
                    <span className="text-[10px] text-slate-500">
                      {selectedNotification.delivered_at 
                        ? new Date(selectedNotification.delivered_at).toLocaleString() 
                        : 'Pending delivery sync'}
                    </span>
                  </div>
                </div>

                {/* 3. Read */}
                <div className="relative">
                  <div className={`absolute -left-[30px] top-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                    selectedNotification.is_read ? 'border-purple-500 bg-purple-500/20' : 'border-white/10 bg-slate-900'
                  }`}>
                    {selectedNotification.is_read && <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-[11px]">Milestone: Read</span>
                    <span className="text-[10px] text-slate-500">
                      {selectedNotification.is_read && selectedNotification.read_at
                        ? new Date(selectedNotification.read_at).toLocaleString() 
                        : 'Unread'}
                    </span>
                  </div>
                </div>

                {/* 4. Archived */}
                <div className="relative">
                  <div className={`absolute -left-[30px] top-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                    selectedNotification.is_archived ? 'border-amber-500 bg-amber-500/20' : 'border-white/10 bg-slate-900'
                  }`}>
                    {selectedNotification.is_archived && <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-[11px]">Milestone: Archived</span>
                    <span className="text-[10px] text-slate-500">
                      {selectedNotification.is_archived && selectedNotification.archived_at
                        ? new Date(selectedNotification.archived_at).toLocaleString() 
                        : 'Not Archived'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6 text-xs">
              {!selectedNotification.is_read && (
                <button
                  onClick={() => {
                    handleMarkRead(selectedNotification.id);
                    setSelectedNotification(null);
                  }}
                  className="flex-1 py-2 bg-primary hover:opacity-95 text-white font-bold rounded-xl cursor-pointer"
                >
                  Mark as Read
                </button>
              )}
              <button
                onClick={() => setSelectedNotification(null)}
                className="flex-1 py-2 bg-slate-950 hover:bg-slate-900 border border-white/5 text-slate-400 hover:text-white font-bold rounded-xl cursor-pointer"
              >
                Close Tracking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Compose Campaign Modal (Admins only) */}
      {showBroadcastModal && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-6 max-w-xl w-full space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto scrollbar-thin">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Send className="w-5 h-5 text-primary" />
                <span>Compose Broadcast Campaign</span>
              </h3>
              <button 
                onClick={() => setShowBroadcastModal(false)}
                className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBroadcastSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Target Scope</label>
                  <select
                    value={broadcastTarget}
                    onChange={(e) => setBroadcastTarget(e.target.value as any)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  >
                    <option value="all">All active students</option>
                    <option value="branch">Specific branch</option>
                    <option value="floor">Specific floor</option>
                    <option value="room">Specific room</option>
                    <option value="shift">Specific shift</option>
                    <option value="employees">All staff members</option>
                    <option value="premium">Premium seat subscribers</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Campaign channel</label>
                  <select
                    value={broadcastChannel}
                    onChange={(e) => setBroadcastChannel(e.target.value as any)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  >
                    <option value="push">In-App Push banner</option>
                    <option value="email">Email Campaign</option>
                    <option value="sms">SMS text alert</option>
                    <option value="whatsapp">WhatsApp broadcast</option>
                  </select>
                </div>
              </div>

              {/* Conditional target filters */}
              {broadcastTarget === 'branch' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Select Branch UUID</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter branch UUID..."
                    value={broadcastBranch}
                    onChange={(e) => setBroadcastBranch(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white placeholder-slate-650 focus:outline-none"
                  />
                </div>
              )}
              {broadcastTarget === 'floor' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Select Floor UUID</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter floor UUID..."
                    value={broadcastFloor}
                    onChange={(e) => setBroadcastFloor(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white placeholder-slate-650 focus:outline-none"
                  />
                </div>
              )}
              {broadcastTarget === 'room' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Select Room UUID</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter room UUID..."
                    value={broadcastRoom}
                    onChange={(e) => setBroadcastRoom(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white placeholder-slate-650 focus:outline-none"
                  />
                </div>
              )}
              {broadcastTarget === 'shift' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Select Shift UUID</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter shift UUID..."
                    value={broadcastShift}
                    onChange={(e) => setBroadcastShift(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white placeholder-slate-650 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Alert priority</label>
                  <select
                    value={broadcastPriority}
                    onChange={(e) => setBroadcastPriority(e.target.value as any)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                  >
                    <option value="critical">Critical (Pin + Red color + Pulse)</option>
                    <option value="high">High priority</option>
                    <option value="medium">Medium priority</option>
                    <option value="low">Low priority</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Schedule Publish (Optional)</label>
                  <input
                    type="datetime-local"
                    value={broadcastScheduledAt}
                    onChange={(e) => setBroadcastScheduledAt(e.target.value)}
                    className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Announcement Title</label>
                <input
                  type="text"
                  required
                  placeholder="Library closed tomorrow / wifi issue resolved..."
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Bulletin Message</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Enter detailed message bulletins..."
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none resize-none"
                />
              </div>

              {/* Rich payloads collapsible */}
              <div className="p-4 rounded-2xl bg-slate-950/30 border border-white/5 space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Rich Media & Deep Linking (SaaS payload)</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Image Attachment URL</label>
                    <input
                      type="url"
                      placeholder="https://example.com/notice.jpg"
                      value={broadcastImageUrl}
                      onChange={(e) => setBroadcastImageUrl(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">PDF Notice URL</label>
                    <input
                      type="url"
                      placeholder="https://example.com/notice.pdf"
                      value={broadcastPdfUrl}
                      onChange={(e) => setBroadcastPdfUrl(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">External Link URL</label>
                    <input
                      type="url"
                      placeholder="https://externalsource.com"
                      value={broadcastExternalLink}
                      onChange={(e) => setBroadcastExternalLink(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Deep Link Navigation Destination</label>
                    <select
                      value={broadcastDestPage}
                      onChange={(e) => setBroadcastDestPage(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none cursor-pointer"
                    >
                      <option value="">No redirect linking</option>
                      <option value="/student/complaints">Complaints Details</option>
                      <option value="/student/seats">Seats Allocator</option>
                      <option value="/student/subscription">Subscription billing</option>
                      <option value="/student/attendance">Attendance History</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Action Button Text</label>
                    <input
                      type="text"
                      placeholder="e.g. View Notice"
                      value={broadcastBtnText}
                      onChange={(e) => setBroadcastBtnText(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Auto-expiry Date/Time</label>
                    <input
                      type="datetime-local"
                      value={broadcastExpiresAt}
                      onChange={(e) => setBroadcastExpiresAt(e.target.value)}
                      className="w-full bg-slate-950 border border-white/5 rounded-xl px-3 py-2 text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1.5">
                  <input
                    type="checkbox"
                    id="pin-ann"
                    checked={broadcastIsPinned}
                    onChange={(e) => setBroadcastIsPinned(e.target.checked)}
                    className="w-4 h-4 rounded border-white/10 text-primary bg-slate-950 focus:ring-0 cursor-pointer"
                  />
                  <label htmlFor="pin-ann" className="font-semibold text-slate-350 cursor-pointer select-none">
                    Pin this announcement at the top of feeds
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="submit"
                  disabled={submittingBroadcast}
                  className="flex-1 py-2.5 bg-gradient-to-r from-primary to-accent-pink text-white font-bold rounded-xl text-xs hover:opacity-95 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  {submittingBroadcast ? 'Publishing campaign...' : broadcastScheduledAt ? 'Schedule Announcement' : 'Publish Immediately'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="flex-1 py-2.5 bg-slate-950 border border-white/5 text-slate-400 hover:text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
