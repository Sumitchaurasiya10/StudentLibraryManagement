'use client';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { io as socketIo, Socket } from 'socket.io-client';
import { apiClient, getAuthStorageItem } from '../../lib/api-client';
import { useAuth } from '../providers';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter, usePathname } from 'next/navigation';
import { 
  Bell, 
  CheckCircle, 
  Info, 
  AlertTriangle, 
  AlertOctagon, 
  Volume2, 
  X,
  FileText,
  ExternalLink,
  Navigation
} from 'lucide-react';

export interface Notification {
  id: string;
  student_id?: string | null;
  user_id?: string | null;
  title: string;
  body: string;
  type: 'success' | 'info' | 'warning' | 'important' | 'announcement';
  category: 'requests' | 'complaints' | 'payments' | 'attendance' | 'announcements' | 'system' | 'payroll';
  channel: 'push' | 'email' | 'sms' | 'whatsapp';
  status: string;
  is_read: boolean;
  is_archived: boolean;
  priority: 'critical' | 'high' | 'medium' | 'low';
  destination_page?: string | null;
  image_url?: string | null;
  pdf_url?: string | null;
  external_link?: string | null;
  action_button_text?: string | null;
  is_pinned: boolean;
  delivered_at?: string | null;
  read_at?: string | null;
  archived_at?: string | null;
  expires_at?: string | null;
  created_at: string;
}

export interface ToastItem {
  id: string;
  title: string;
  body: string;
  type: 'success' | 'info' | 'warning' | 'important' | 'announcement';
  priority?: 'critical' | 'high' | 'medium' | 'low';
  destination_page?: string | null;
}

export interface NotificationSettings {
  id?: string;
  complaints: boolean;
  seat_requests: boolean;
  attendance: boolean;
  payments: boolean;
  announcements: boolean;
  payroll: boolean;
  chat_messages: boolean;
  system_updates: boolean;
  sound_enabled: boolean;
  browser_enabled: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  unreadCountsByCategory: Record<string, number>;
  loading: boolean;
  toasts: ToastItem[];
  settings: NotificationSettings | null;
  fetchNotifications: (
    page?: number,
    limit?: number,
    category?: string,
    status?: string,
    search?: string,
    priority?: string,
    dateRange?: string
  ) => Promise<{ notifications: Notification[]; totalPages: number; totalItems: number }>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  archiveNotification: (id: string) => Promise<void>;
  restoreNotification: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  bulkAction: (ids: string[], action: 'read' | 'unread' | 'archive' | 'restore' | 'delete') => Promise<void>;
  fetchSettings: () => Promise<void>;
  updateSettings: (data: Partial<NotificationSettings>) => Promise<void>;
  addToast: (title: string, body: string, type: any, priority?: any, dest?: any) => void;
  removeToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Synthesize double audio chime tone using Web Audio API (to avoid external sound file loading issues)
const playAlertChime = () => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.1); // A5
    
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
  } catch (err) {
    console.warn('Alert chime synthesis failed:', err);
  }
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadCountsByCategory, setUnreadCountsByCategory] = useState<Record<string, number>>({
    requests: 0,
    complaints: 0,
    announcements: 0,
    attendance: 0,
    payments: 0,
    system: 0,
    payroll: 0
  });
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const isAuthPage = () => {
    if (!pathname) return false;
    return (
      pathname === '/login' ||
      pathname.startsWith('/login') ||
      pathname === '/reset-password' ||
      pathname.startsWith('/reset-password')
    );
  };

  const getApiPrefix = () => {
    return user?.role === 'student' ? '/student-portal' : '/admin';
  };

  const addToast = useCallback((title: string, body: string, type: any, priority?: any, dest?: any) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setToasts(prev => [...prev, { id, title, body, type, priority, destination_page: dest }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const fetchSettings = async () => {
    if (!user || isAuthPage()) return;
    const token = getAuthStorageItem('access_token');
    if (!token) return;
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.get(`${prefix}/notifications/settings`);
      if (res.data.success) {
        setSettings(res.data.settings);
        // Request native notification permission if toggled or needed
        if (
          res.data.settings.browser_enabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'default'
        ) {
          Notification.requestPermission();
        }
      }
    } catch (err: any) {
      if (err?.code === 'ERR_NETWORK' || !err?.response) {
        // API server is warming up or temporarily unreachable
        return;
      }
      console.error('Failed to sync notification settings:', err);
    }
  };

  const updateSettings = async (data: Partial<NotificationSettings>) => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.put(`${prefix}/notifications/settings`, data);
      if (res.data.success) {
        setSettings(res.data.settings);
        // Request permission if enabled just now
        if (
          data.browser_enabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'default'
        ) {
          Notification.requestPermission();
        }
      }
    } catch (err) {
      console.error('Failed to update notification settings:', err);
    }
  };

  const fetchUnreadStats = async () => {
    if (!user || isAuthPage()) return;
    const token = getAuthStorageItem('access_token');
    if (!token) return;
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.get(`${prefix}/notifications?status=unread&limit=100`);
      if (res.data.success) {
        const unreads: Notification[] = res.data.notifications;
        setUnreadCount(unreads.length);
        
        const counts: Record<string, number> = {
          requests: 0,
          complaints: 0,
          announcements: 0,
          attendance: 0,
          payments: 0,
          system: 0,
          payroll: 0
        };
        
        unreads.forEach(n => {
          if (counts[n.category] !== undefined) {
            counts[n.category]++;
          }
        });
        
        setUnreadCountsByCategory(counts);
        
        setNotifications(prev => {
          const readOnes = prev.filter(p => p.is_read || p.is_archived);
          const merged = [...unreads, ...readOnes];
          const unique = merged.filter((item, index, self) => 
            self.findIndex(t => t.id === item.id) === index
          );
          return unique.sort((a, b) => {
            // Pinned first, then priority CASE, then created_at
            if (a.is_pinned && !b.is_pinned) return -1;
            if (!a.is_pinned && b.is_pinned) return 1;
            
            const pMap = { critical: 1, high: 2, medium: 3, low: 4 };
            const ap = pMap[a.priority || 'medium'];
            const bp = pMap[b.priority || 'medium'];
            if (ap !== bp) return ap - bp;
            
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
        });
      }
    } catch (err: any) {
      if (err?.code === 'ERR_NETWORK' || !err?.response) {
        // API server is warming up or temporarily unreachable
        return;
      }
      console.error('Failed to sync notification counts:', err);
    }
  };

  // Connect Socket.io
  useEffect(() => {
    if (!user || isAuthPage()) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      if (isAuthPage()) {
        setNotifications([]);
        setUnreadCount(0);
        setSettings(null);
      }
      return;
    }

    const token = getAuthStorageItem('access_token');
    if (!token) return;

    fetchUnreadStats();
    fetchSettings();

    try {
      const apiHost = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const socketUrl = new URL(apiHost).origin;

      const socket = socketIo(socketUrl, {
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });

      socket.on('connect', () => {
        console.log('[NotificationSocket] Connected.');
      });

      socket.on('notification', (payload: any) => {
        console.log('[NotificationSocket] New live alert:', payload);
        
        const newNotify: Notification = {
          id: payload.id || `ws-${Date.now()}`,
          title: payload.title,
          body: payload.body,
          type: payload.type || 'info',
          category: payload.category || 'system',
          channel: payload.channel || 'push',
          status: 'sent',
          is_read: false,
          is_archived: false,
          priority: payload.priority || 'medium',
          destination_page: payload.destination_page || null,
          image_url: payload.image_url || null,
          pdf_url: payload.pdf_url || null,
          external_link: payload.external_link || null,
          action_button_text: payload.action_button_text || null,
          is_pinned: payload.is_pinned || false,
          created_at: payload.created_at || new Date().toISOString()
        };

        // Update states
        setNotifications(prev => {
          const merged = [newNotify, ...prev];
          return merged.sort((a, b) => {
            if (a.is_pinned && !b.is_pinned) return -1;
            if (!a.is_pinned && b.is_pinned) return 1;
            
            const pMap = { critical: 1, high: 2, medium: 3, low: 4 };
            const ap = pMap[a.priority || 'medium'];
            const bp = pMap[b.priority || 'medium'];
            if (ap !== bp) return ap - bp;
            
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
        });
        setUnreadCount(c => c + 1);
        setUnreadCountsByCategory(prev => ({
          ...prev,
          [newNotify.category]: (prev[newNotify.category] || 0) + 1
        }));

        // Access current settings state inside event listener
        setSettings(currSettings => {
          // Play synth chime tone if sound enabled
          if (currSettings?.sound_enabled !== false) {
            playAlertChime();
          }

          // Trigger native browser notification if app is in background
          if (
            currSettings?.browser_enabled &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted' &&
            !document.hasFocus()
          ) {
            new Notification(payload.title, {
              body: payload.body,
              icon: '/logo.png' // fallback icon
            });
          }
          return currSettings;
        });

        // Trigger floating toast
        addToast(payload.title, payload.body, payload.type || 'info', payload.priority || 'medium', payload.destination_page || null);
      });

      socket.on('disconnect', () => {
        console.log('[NotificationSocket] Disconnected.');
      });

      socketRef.current = socket;
    } catch (err) {
      console.warn('[NotificationSocket] Setup failed:', err);
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [user?.id, isAuthPage()]);

  const fetchNotifications = async (
    page = 1,
    limit = 10,
    category = 'all',
    status = 'all',
    search = '',
    priority = 'all',
    dateRange = 'all'
  ) => {
    setLoading(true);
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.get(
        `${prefix}/notifications?page=${page}&limit=${limit}&category=${category}&status=${status}&search=${search}&priority=${priority}&dateRange=${dateRange}`
      );
      if (res.data.success) {
        if (page === 1 && category === 'all' && status === 'all' && search === '' && priority === 'all' && dateRange === 'all') {
          setNotifications(res.data.notifications);
        }
        return {
          notifications: res.data.notifications,
          totalPages: res.data.pagination.totalPages,
          totalItems: res.data.pagination.totalItems
        };
      }
      throw new Error('Failed to load notifications');
    } catch (err) {
      console.error('Fetch notifications error:', err);
      return { notifications: [], totalPages: 0, totalItems: 0 };
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (id: string) => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.put(`${prefix}/notifications/${id}/read`);
      if (res.data.success) {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n)
        );
        fetchUnreadStats();
      }
    } catch (err) {
      console.error('Mark read failed:', err);
    }
  };

  const markAllRead = async () => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.put(`${prefix}/notifications/read-all`);
      if (res.data.success) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true, read_at: new Date().toISOString() })));
        setUnreadCount(0);
        setUnreadCountsByCategory({
          requests: 0,
          complaints: 0,
          announcements: 0,
          attendance: 0,
          payments: 0,
          system: 0,
          payroll: 0
        });
      }
    } catch (err) {
      console.error('Mark all read failed:', err);
    }
  };

  const archiveNotification = async (id: string) => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.put(`${prefix}/notifications/${id}/archive`);
      if (res.data.success) {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, is_archived: true, archived_at: new Date().toISOString() } : n)
        );
        fetchUnreadStats();
      }
    } catch (err) {
      console.error('Archive notification failed:', err);
    }
  };

  const restoreNotification = async (id: string) => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.put(`${prefix}/notifications/${id}/restore`);
      if (res.data.success) {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, is_archived: false, archived_at: null } : n)
        );
        fetchUnreadStats();
      }
    } catch (err) {
      console.error('Restore notification failed:', err);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.delete(`${prefix}/notifications/${id}`);
      if (res.data.success) {
        setNotifications(prev => prev.filter(n => n.id !== id));
        fetchUnreadStats();
      }
    } catch (err) {
      console.error('Delete notification failed:', err);
    }
  };

  const bulkAction = async (ids: string[], action: 'read' | 'unread' | 'archive' | 'restore' | 'delete') => {
    try {
      const prefix = getApiPrefix();
      const res = await apiClient.post(`${prefix}/notifications/bulk`, { ids, action });
      if (res.data.success) {
        if (action === 'read') {
          setNotifications(prev => prev.map(n => ids.includes(n.id) ? { ...n, is_read: true, read_at: new Date().toISOString() } : n));
        } else if (action === 'unread') {
          setNotifications(prev => prev.map(n => ids.includes(n.id) ? { ...n, is_read: false, read_at: null } : n));
        } else if (action === 'archive') {
          setNotifications(prev => prev.map(n => ids.includes(n.id) ? { ...n, is_archived: true, archived_at: new Date().toISOString() } : n));
        } else if (action === 'restore') {
          setNotifications(prev => prev.map(n => ids.includes(n.id) ? { ...n, is_archived: false, archived_at: null } : n));
        } else if (action === 'delete') {
          setNotifications(prev => prev.filter(n => !(ids.includes(n.id) && n.is_archived)));
        }
        fetchUnreadStats();
      }
    } catch (err) {
      console.error(`Bulk action ${action} failed:`, err);
    }
  };

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      unreadCountsByCategory,
      loading,
      toasts,
      settings,
      fetchNotifications,
      markRead,
      markAllRead,
      archiveNotification,
      restoreNotification,
      deleteNotification,
      bulkAction,
      fetchSettings,
      updateSettings,
      addToast,
      removeToast
    }}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} router={router} />
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

// Toast Container & Alert components
const ToastContainer: React.FC<{ toasts: ToastItem[]; removeToast: (id: string) => void; router: any }> = ({
  toasts,
  removeToast,
  router
}) => {
  return (
    <div className="fixed bottom-5 right-5 z-[99999] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map(toast => (
          <ToastCard key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} router={router} />
        ))}
      </AnimatePresence>
    </div>
  );
};

const ToastCard: React.FC<{ toast: ToastItem; onClose: () => void; router: any }> = ({ toast, onClose, router }) => {
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const progressInterval = useRef<any>(null);
  const onCloseRef = useRef(onClose);
  const totalDuration = 5000; // 5 seconds
  const stepTime = 50; // 50ms interval updates
  const decrement = (stepTime / totalDuration) * 100;

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Safely trigger toast dismissal asynchronously outside React's render phase
  useEffect(() => {
    if (progress <= 0) {
      const timer = setTimeout(() => {
        onCloseRef.current();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [progress]);

  useEffect(() => {
    if (!paused) {
      progressInterval.current = setInterval(() => {
        setProgress(prev => {
          if (prev <= 0) {
            if (progressInterval.current) clearInterval(progressInterval.current);
            return 0;
          }
          return Math.max(0, prev - decrement);
        });
      }, stepTime);
    } else {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    }

    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    };
  }, [paused, decrement]);

  const handleCardClick = (e: React.MouseEvent) => {
    // Avoid executing routing if user clicked the close 'X' button
    const target = e.target as HTMLElement;
    if (target.closest('.close-btn-toast')) return;

    if (toast.destination_page) {
      router.push(toast.destination_page);
      onClose();
    }
  };

  const icons = {
    success: <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />,
    info: <Info className="w-5 h-5 text-sky-400 shrink-0" />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
    important: <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />,
    announcement: <Volume2 className="w-5 h-5 text-purple-400 shrink-0" />
  };

  const borders = {
    success: 'border-emerald-500/20 bg-slate-950/95 text-slate-100',
    info: 'border-sky-500/20 bg-slate-950/95 text-slate-100',
    warning: 'border-amber-500/20 bg-slate-950/95 text-slate-100',
    important: 'border-rose-500/20 bg-slate-950/95 text-slate-100',
    announcement: 'border-purple-500/20 bg-slate-950/95 text-slate-100'
  };

  const priorities = {
    critical: 'ring-2 ring-rose-500/80 animate-pulse',
    high: 'ring-1 ring-orange-500/50',
    medium: '',
    low: 'opacity-90'
  };

  const progressColors = {
    success: 'bg-emerald-500',
    info: 'bg-sky-500',
    warning: 'bg-amber-500',
    important: 'bg-rose-500',
    announcement: 'bg-purple-500'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={handleCardClick}
      className={`p-4 rounded-2xl border backdrop-blur-xl shadow-2xl pointer-events-auto flex items-start gap-3 w-full relative overflow-hidden cursor-pointer hover:border-white/10 transition-colors ${borders[toast.type]} ${priorities[toast.priority || 'medium']}`}
    >
      {icons[toast.type]}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-1.5">
          <h4 className="font-bold text-xs text-white leading-normal">{toast.title}</h4>
          {toast.priority === 'critical' && (
            <span className="px-1.5 py-0.2 bg-rose-500 text-[8px] font-extrabold uppercase rounded text-white tracking-wide">
              CRITICAL
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-350 leading-relaxed font-medium">{toast.body}</p>
        
        {toast.destination_page && (
          <div className="flex items-center gap-1 text-[9px] text-slate-400 font-semibold pt-1">
            <Navigation className="w-2.5 h-2.5" />
            <span>Click to navigate details</span>
          </div>
        )}
      </div>
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="close-btn-toast p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Timer Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-900">
        <div 
          className={`h-full transition-all duration-75 ${progressColors[toast.type]}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </motion.div>
  );
};
