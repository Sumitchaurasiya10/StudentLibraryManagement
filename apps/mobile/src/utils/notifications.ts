import Constants, { ExecutionEnvironment } from 'expo-constants';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: typeof import('expo-notifications') | null = null;

if (!isExpoGo) {
  try {
    Notifications = require('expo-notifications');
  } catch (e) {
    console.warn('[Notifications] Could not load expo-notifications module:', e);
  }
}

export const setupNotificationHandler = () => {
  if (!isExpoGo && Notifications?.setNotificationHandler) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
    } catch (e) {
      console.warn('[Notifications] Failed to set notification handler:', e);
    }
  }
};

export const scheduleLocalNotification = async (title: string, body: string, data?: any) => {
  if (!isExpoGo && Notifications?.scheduleNotificationAsync) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: title || 'Library Notification',
          body: body || '',
          data: data ? { data } : undefined,
        },
        trigger: null, // Trigger immediately
      });
    } catch (e) {
      console.error('[Notifications] Failed to schedule local push alert:', e);
    }
  }
};

export { Notifications, isExpoGo };
