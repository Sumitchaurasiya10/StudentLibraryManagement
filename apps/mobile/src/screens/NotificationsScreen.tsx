import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { Bell, CheckSquare, Pin, AlertTriangle, Calendar } from 'lucide-react-native';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'error' | 'success';
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  is_read: boolean;
  is_pinned: boolean;
  created_at: string;
}

export const NotificationsScreen: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const themeColors = isDark ? COLORS.dark : COLORS.light;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {

      const response = await apiClient.get('/student-portal/notifications', {
        params: { status: 'all', limit: 30 }
      });
      if (response.data && response.data.success) {
        setNotifications(response.data.notifications || []);
      }
    } catch (e) {
      console.warn('Failed to load announcements:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      // Optimitic local update
      setNotifications(prev =>
        prev.map(item => (item.id === id ? { ...item, is_read: true } : item))
      );
      await apiClient.put(`/student-portal/notifications/${id}/read`);
    } catch (e) {
      console.warn('Failed to mark notification as read:', e);
      fetchNotifications(); // Rollback to actual state
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setNotifications(prev => prev.map(item => ({ ...item, is_read: true })));
      await apiClient.put('/student-portal/notifications/read-all');
    } catch (e) {
      console.warn('Failed to mark all as read:', e);
      fetchNotifications();
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.center, { backgroundColor: themeColors.background }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* Header Utilities */}
      <View style={[styles.headerActions, { borderBottomColor: themeColors.border }]}>
        <Text style={[styles.unreadLabel, { color: themeColors.textSecondary }]}>
          {unreadCount > 0 ? `${unreadCount} Unread Alerts` : 'All caught up!'}
        </Text>
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
            <CheckSquare size={14} color={COLORS.primary} />
            <Text style={[styles.markAllText, { color: COLORS.primary }]}>Mark All Read</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Notifications List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {notifications.length > 0 ? (
          notifications.map(item => {
            const isUnread = !item.is_read;
            
            // Priority Styling
            let priorityLabel = '';
            let priorityColor = themeColors.textMuted;
            if (item.priority === 'critical') {
              priorityLabel = 'CRITICAL';
              priorityColor = COLORS.danger;
            } else if (item.priority === 'high') {
              priorityLabel = 'HIGH';
              priorityColor = COLORS.warning;
            }

            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => isUnread && handleMarkAsRead(item.id)}
                activeOpacity={isUnread ? 0.75 : 1}
                style={[
                  styles.notificationCard,
                  {
                    backgroundColor: themeColors.surface,
                    borderColor: isUnread ? COLORS.primaryLight : themeColors.border,
                    opacity: isUnread ? 1 : 0.65,
                  }
                ]}
              >
                {/* Header indicators */}
                <View style={styles.cardHeader}>
                  <View style={styles.badgeRow}>
                    {item.is_pinned && (
                      <View style={styles.pinBadge}>
                        <Pin size={10} color={COLORS.primary} />
                        <Text style={styles.pinText}>PINNED</Text>
                      </View>
                    )}
                    {priorityLabel ? (
                      <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '15' }]}>
                        <AlertTriangle size={9} color={priorityColor} />
                        <Text style={[styles.priorityText, { color: priorityColor }]}>
                          {priorityLabel}
                        </Text>
                      </View>
                    ) : null}
                    <Text style={[styles.categoryBadge, { backgroundColor: themeColors.surfaceLight, color: themeColors.textSecondary }]}>
                      {item.category?.toUpperCase() || 'GENERAL'}
                    </Text>
                  </View>

                  {/* Unread circle dot */}
                  {isUnread && <View style={[styles.unreadDot, { backgroundColor: COLORS.primary }]} />}
                </View>

                {/* Body Content */}
                <View style={styles.cardBody}>
                  <Text style={[styles.cardTitle, { color: themeColors.text }]}>{item.title}</Text>
                  <Text style={[styles.cardMessage, { color: themeColors.textSecondary }]}>{item.body}</Text>
                </View>

                {/* Footer time info */}
                <View style={styles.cardFooter}>
                  <Calendar size={10} color={themeColors.textMuted} />
                  <Text style={[styles.cardTime, { color: themeColors.textMuted }]}>
                    {new Date(item.created_at).toLocaleDateString()} at{' '}
                    {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        ) : (
          <View style={styles.emptyContainer}>
            <Bell size={moderateScale(38)} color={themeColors.textMuted} />
            <Text style={[styles.emptyText, { color: themeColors.textSecondary }]}>
              No announcements received.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  unreadLabel: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  markAllText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xxxl,
  },
  notificationCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  pinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(124, 58, 237, 0.12)',
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
    gap: 2,
  },
  pinText: {
    fontSize: fontScale(8),
    fontWeight: '800',
    color: COLORS.primary,
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
    gap: 2,
  },
  priorityText: {
    fontSize: fontScale(8),
    fontWeight: '800',
  },
  categoryBadge: {
    fontSize: fontScale(8),
    fontWeight: '700',
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardBody: {
    gap: 2,
  },
  cardTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  cardMessage: {
    fontSize: fontScale(11),
    lineHeight: fontScale(15),
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  cardTime: {
    fontSize: fontScale(9),
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxxl,
    gap: SPACING.md,
  },
  emptyText: {
    fontSize: fontScale(12),
    fontWeight: '500',
  },
});
export default NotificationsScreen;
