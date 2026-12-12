import React, { useState, useEffect } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { useTheme } from '../context/ThemeContext';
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

export const NotificationsScreen: React.FC<{ isDark?: boolean }> = () => {
  const { themeColors, animatedColors } = useTheme();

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
      <Animated.View style={[styles.center, { backgroundColor: animatedColors.background }]}>
        <ActivityIndicator size="large" color={themeColors.primary} />
      </Animated.View>
    );
  }

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
      {/* Header Utilities */}
      <Animated.View style={[styles.headerActions, { borderBottomColor: animatedColors.border }]}>
        <Animated.Text style={[styles.unreadLabel, { color: animatedColors.textSecondary }]}>
          {unreadCount > 0 ? `${unreadCount} Unread Alerts` : 'All caught up!'}
        </Animated.Text>
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
            <CheckSquare size={14} color={themeColors.primary} />
            <Text style={[styles.markAllText, { color: themeColors.primary }]}>Mark All Read</Text>
          </TouchableOpacity>
        ) : null}
      </Animated.View>

      {/* Notifications List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={themeColors.primary}
            colors={[themeColors.primary]}
          />
        }
      >
        {notifications.length > 0 ? (
          notifications.map(item => {
            const isUnread = !item.is_read;

            // Priority Styling
            let priorityLabel = '';
            let priorityColor = themeColors.textMuted;
            let priorityBg = themeColors.surfaceLight;
            if (item.priority === 'critical') {
              priorityLabel = 'CRITICAL';
              priorityColor = themeColors.danger;
              priorityBg = themeColors.dangerBg;
            } else if (item.priority === 'high') {
              priorityLabel = 'HIGH';
              priorityColor = themeColors.warning;
              priorityBg = themeColors.warningBg;
            }

            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => isUnread && handleMarkAsRead(item.id)}
                activeOpacity={isUnread ? 0.75 : 1}
              >
                <Animated.View
                  style={[
                    styles.notificationCard,
                    {
                      backgroundColor: animatedColors.surface,
                      borderColor: isUnread ? themeColors.primary : animatedColors.border,
                      opacity: isUnread ? 1 : 0.72,
                    }
                  ]}
                >
                  {/* Header indicators */}
                  <View style={styles.cardHeader}>
                    <View style={styles.badgeRow}>
                      {item.is_pinned && (
                        <View style={[styles.pinBadge, { backgroundColor: themeColors.accentSoft }]}>
                          <Pin size={10} color={themeColors.primary} />
                          <Text style={[styles.pinText, { color: themeColors.primary }]}>PINNED</Text>
                        </View>
                      )}
                      {priorityLabel ? (
                        <View style={[styles.priorityBadge, { backgroundColor: priorityBg }]}>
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
                    {isUnread && <View style={[styles.unreadDot, { backgroundColor: themeColors.primary }]} />}
                  </View>

                  {/* Body Content */}
                  <View style={styles.cardBody}>
                    <Animated.Text style={[styles.cardTitle, { color: animatedColors.text }]}>{item.title}</Animated.Text>
                    <Animated.Text style={[styles.cardMessage, { color: animatedColors.textSecondary }]}>{item.body}</Animated.Text>
                  </View>

                  {/* Footer time info */}
                  <View style={styles.cardFooter}>
                    <Calendar size={10} color={themeColors.textMuted} />
                    <Text style={[styles.cardTime, { color: themeColors.textMuted }]}>
                      {new Date(item.created_at).toLocaleDateString()} at{' '}
                      {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </Animated.View>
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
    </Animated.View>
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
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
    gap: 2,
  },
  pinText: {
    fontSize: fontScale(8),
    fontWeight: '800',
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
