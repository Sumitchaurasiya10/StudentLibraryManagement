import React from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Armchair, Bell, CalendarCheck, Home, User } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LoginScreen } from '../screens/LoginScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { AttendanceScreen } from '../screens/AttendanceScreen';
import { SeatLayoutScreen } from '../screens/SeatLayoutScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { AccountSectionScreen } from '../screens/AccountSectionScreen';
import { RenewMembershipScreen } from '../screens/RenewMembershipScreen';
import { AuthStackParamList, AppStackParamList, AppTabParamList } from './types';
import { BORDER_RADIUS } from '../constants/theme';
import { StudyNestMark } from '../components/StudyNestLogo';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { fontScale } from '../utils/layout';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

const HeaderLeftBrand: React.FC<{ title: string }> = ({ title }) => {
  const { animatedColors } = useTheme();
  return (
    <View style={styles.headerBrandRow}>
      <StudyNestMark size={30} />
      <View>
        <Animated.Text style={[styles.headerBrandTitle, { color: animatedColors.text }]}>
          {title}
        </Animated.Text>
      </View>
    </View>
  );
};

const HeaderRightButtons: React.FC<{ showNotices?: boolean; showProfile?: boolean }> = ({
  showNotices = true,
  showProfile = true,
}) => {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { themeColors } = useTheme();
  const initial = user?.name ? String(user.name).charAt(0).toUpperCase() : null;

  return (
    <View style={styles.headerRight}>
      {showNotices ? (
        <TouchableOpacity
          onPress={() => navigation.navigate('Notifications')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open Notifications"
          style={[
            styles.avatarBtn,
            {
              backgroundColor: themeColors.secondaryBg,
              borderColor: themeColors.border,
            },
          ]}
        >
          <Bell size={16} color={themeColors.text} />
        </TouchableOpacity>
      ) : null}

      <ThemeToggleButton size={34} />

      {showProfile ? (
        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open Profile"
          style={[
            styles.avatarBtn,
            {
              backgroundColor: themeColors.accentSoft,
              borderColor: themeColors.border,
            },
          ]}
        >
          {initial ? (
            <Text style={[styles.avatarInitial, { color: themeColors.tabActiveTint }]}>
              {initial}
            </Text>
          ) : (
            <User size={16} color={themeColors.tabActiveTint} />
          )}
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

interface AppNavigatorProps {
  isDark?: boolean;
  toggleTheme?: () => void;
}

const MainTabs: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const { themeColors, animatedColors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitle: () => {
          const titleMap: Record<keyof AppTabParamList, string> = {
            Home: 'StudyNest',
            Attendance: 'Attendance & QR',
            SeatLayout: 'Workspace Seats',
          };
          return <HeaderLeftBrand title={titleMap[route.name]} />;
        },
        headerTitleAlign: 'left',
        headerStyle: {
          backgroundColor: themeColors.headerBg,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerBackground: () => (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: animatedColors.headerBg,
                borderBottomWidth: 1,
                borderBottomColor: animatedColors.border,
              },
            ]}
          />
        ),
        headerRight: () => <HeaderRightButtons />,
        tabBarStyle: {
          backgroundColor: themeColors.tabBarBg,
          borderTopWidth: 1,
          borderTopColor: themeColors.border,
          height: 62 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 6,
          elevation: 8,
          shadowColor: '#124F52',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: isDark ? 0.25 : 0.06,
          shadowRadius: 10,
        },
        tabBarBackground: () => (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: animatedColors.tabBarBg,
                borderTopWidth: 1,
                borderTopColor: animatedColors.border,
              },
            ]}
          />
        ),
        tabBarActiveTintColor: themeColors.tabActiveTint,
        tabBarInactiveTintColor: themeColors.tabInactiveTint,
        tabBarLabelStyle: {
          fontSize: fontScale(10),
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarIcon: ({ color, focused }) => {
          const iconSize = 19;
          let icon: React.ReactNode = null;
          switch (route.name) {
            case 'Home':
              icon = <Home size={iconSize} color={color} />;
              break;
            case 'Attendance':
              icon = <CalendarCheck size={iconSize} color={color} />;
              break;
            case 'SeatLayout':
              icon = <Armchair size={iconSize} color={color} />;
              break;
          }

          return (
            <View
              style={[
                styles.tabIconPill,
                focused && { backgroundColor: themeColors.tabActiveBg },
              ]}
            >
              {icon}
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Home"
        options={{ tabBarLabel: 'Dashboard', headerShown: false }}
      >
        {() => <HomeScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen name="Attendance" options={{ tabBarLabel: 'Attendance' }}>
        {() => <AttendanceScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen name="SeatLayout" options={{ tabBarLabel: 'Seats' }}>
        {() => <SeatLayoutScreen isDark={isDark} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC<AppNavigatorProps> = () => {
  const { isAuthenticated } = useAuth();
  const { isDark, themeColors, toggleTheme } = useTheme();

  if (!isAuthenticated) {
    return (
      <AuthStack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <AuthStack.Screen name="Login" component={LoginScreen} />
        <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      </AuthStack.Navigator>
    );
  }

  return (
    <AppStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: themeColors.headerBg },
        headerTintColor: themeColors.text,
        headerShadowVisible: false,
        animation: 'slide_from_right',
      }}
    >
      <AppStack.Screen name="MainTabs" options={{ headerShown: false }}>
        {() => <MainTabs isDark={isDark} />}
      </AppStack.Screen>
      <AppStack.Screen
        name="Notifications"
        options={{
          title: 'Announcements',
          headerRight: () => <HeaderRightButtons showNotices={false} showProfile={true} />,
        }}
      >
        {() => <NotificationsScreen isDark={isDark} />}
      </AppStack.Screen>
      <AppStack.Screen
        name="Profile"
        options={{
          title: 'My Account',
          headerRight: () => <HeaderRightButtons showNotices={true} showProfile={false} />,
        }}
      >
        {() => <ProfileScreen isDark={isDark} toggleTheme={toggleTheme} />}
      </AppStack.Screen>
      <AppStack.Screen
        name="AccountSection"
        options={({ route }) => ({
          title: route.params?.title || 'Account Details',
          headerRight: () => <HeaderRightButtons showNotices={true} showProfile={false} />,
        })}
      >
        {() => <AccountSectionScreen />}
      </AppStack.Screen>
      <AppStack.Screen
        name="RenewMembership"
        options={{ headerShown: false }}
      >
        {() => <RenewMembershipScreen />}
      </AppStack.Screen>
    </AppStack.Navigator>
  );
};

const styles = StyleSheet.create({
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerBrandTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 14,
    gap: 10,
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  tabIconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AppNavigator;
