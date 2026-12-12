import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Animated, LogBox, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { setupNotificationHandler } from './src/utils/notifications';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AnimatedSplashScreen } from './src/components/AnimatedSplashScreen';
import { DARK_THEME, LIGHT_THEME } from './src/constants/theme';

LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
]);

setupNotificationHandler();

function AppContent() {
  const { isLoading } = useAuth();
  const { isDark, isThemeReady, themeColors, animatedColors, toggleTheme } = useTheme();
  const [splashFinished, setSplashFinished] = useState(false);

  const navTheme = React.useMemo(
    () =>
      isDark
        ? {
            ...DarkTheme,
            colors: {
              ...DarkTheme.colors,
              primary: DARK_THEME.primary,
              background: DARK_THEME.background,
              card: DARK_THEME.surface,
              text: DARK_THEME.text,
              border: DARK_THEME.border,
              notification: DARK_THEME.primary,
            },
          }
        : {
            ...DefaultTheme,
            colors: {
              ...DefaultTheme.colors,
              primary: LIGHT_THEME.primary,
              background: LIGHT_THEME.background,
              card: LIGHT_THEME.surface,
              text: LIGHT_THEME.text,
              border: LIGHT_THEME.border,
              notification: LIGHT_THEME.primary,
            },
          },
    [isDark]
  );

  // Brief blank match until persisted Light/Dark preference loads (avoids color flash)
  if (!isThemeReady) {
    return (
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Mount app navigator only after auth check finishes so Login never flashes before Dashboard */}
      {!isLoading ? (
        <NavigationContainer theme={navTheme}>
          <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
            <AppNavigator isDark={isDark} toggleTheme={toggleTheme} />
          </Animated.View>
        </NavigationContainer>
      ) : null}

      {/* Play 3D animated launch splash once on cold start without blocking auth initialization */}
      {!splashFinished ? (
        <AnimatedSplashScreen
          isAppReady={!isLoading && isThemeReady}
          onFinish={() => setSplashFinished(true)}
        />
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
