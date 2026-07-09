import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { AttendanceScreen } from '../screens/AttendanceScreen';
import { SeatLayoutScreen } from '../screens/SeatLayoutScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { AuthStackParamList, AppTabParamList } from './types';
import { COLORS } from '../constants/theme';
import { Home, Calendar, Armchair, Bell, User, Sun, Moon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

const HeaderRightButtons: React.FC<{ isDark: boolean; toggleTheme: () => void; textColor: string }> = ({
  isDark,
  toggleTheme,
  textColor,
}) => {
  const navigation = useNavigation<any>();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16, gap: 14 }}>
      <TouchableOpacity onPress={toggleTheme} style={{ padding: 4 }}>
        {isDark ? (
          <Sun size={20} color={textColor} />
        ) : (
          <Moon size={20} color={textColor} />
        )}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={{ padding: 4 }}>
        <User size={20} color={textColor} />
      </TouchableOpacity>
    </View>
  );
};

interface AppNavigatorProps {
  isDark: boolean;
  toggleTheme: () => void;
}

export const AppNavigator: React.FC<AppNavigatorProps> = ({ isDark, toggleTheme }) => {
  const { isAuthenticated } = useAuth();
  const themeColors = isDark ? COLORS.dark : COLORS.light;
  const insets = useSafeAreaInsets();

  if (!isAuthenticated) {
    return (
      <AuthStack.Navigator screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="Login">
          {() => <LoginScreen isDark={isDark} toggleTheme={toggleTheme} />}
        </AuthStack.Screen>
      </AuthStack.Navigator>
    );
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: themeColors.surface,
          borderBottomWidth: 1,
          borderBottomColor: themeColors.border,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTitleStyle: {
          color: themeColors.text,
          fontSize: 16,
          fontWeight: '800',
        },
        headerRight: () => (
          <HeaderRightButtons isDark={isDark} toggleTheme={toggleTheme} textColor={themeColors.text} />
        ),
        tabBarStyle: {
          backgroundColor: themeColors.surface,
          borderTopWidth: 1,
          borderTopColor: themeColors.border,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: themeColors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const iconSize = size - 2;
          switch (route.name) {
            case 'Home':
              return <Home size={iconSize} color={color} />;
            case 'Attendance':
              return <Calendar size={iconSize} color={color} />;
            case 'SeatLayout':
              return <Armchair size={iconSize} color={color} />;
            case 'Notifications':
              return <Bell size={iconSize} color={color} />;
            case 'Profile':
              return <User size={iconSize} color={color} />;
            default:
              return null;
          }
        },
      })}
    >
      <Tab.Screen name="Home" options={{ headerTitle: 'Downtown Library' }}>
        {() => <HomeScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen name="Attendance" options={{ headerTitle: 'Attendance Logs' }}>
        {() => <AttendanceScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen name="SeatLayout" options={{ headerTitle: 'Library Layout' }}>
        {() => <SeatLayoutScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen name="Notifications" options={{ headerTitle: 'Announcements' }}>
        {() => <NotificationsScreen isDark={isDark} />}
      </Tab.Screen>
      <Tab.Screen
        name="Profile"
        options={{
          headerTitle: 'My Account',
          tabBarButton: () => null,
        }}
      >
        {() => <ProfileScreen isDark={isDark} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
};
export default AppNavigator;
