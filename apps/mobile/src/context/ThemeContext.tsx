import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DARK_THEME, LIGHT_THEME, ThemePalette } from '../constants/theme';

const THEME_STORAGE_KEY = 'studynest_theme_preference';
const THEME_TRANSITION_MS = 350;

export type ThemeMode = 'light' | 'dark';

export interface AnimatedThemeColors {
  background: Animated.AnimatedInterpolation<string>;
  secondaryBg: Animated.AnimatedInterpolation<string>;
  surface: Animated.AnimatedInterpolation<string>;
  surfaceLight: Animated.AnimatedInterpolation<string>;
  border: Animated.AnimatedInterpolation<string>;
  borderSubtle: Animated.AnimatedInterpolation<string>;
  text: Animated.AnimatedInterpolation<string>;
  textSecondary: Animated.AnimatedInterpolation<string>;
  textMuted: Animated.AnimatedInterpolation<string>;
  primary: Animated.AnimatedInterpolation<string>;
  tintBg: Animated.AnimatedInterpolation<string>;
  headerBg: Animated.AnimatedInterpolation<string>;
  tabBarBg: Animated.AnimatedInterpolation<string>;
}

interface ThemeContextValue {
  themeMode: ThemeMode;
  isDark: boolean;
  isThemeReady: boolean;
  reduceMotion: boolean;
  themeColors: ThemePalette;
  themeAnim: Animated.Value;
  animatedColors: AnimatedThemeColors;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const initialMode: ThemeMode = systemScheme === 'light' ? 'light' : 'dark';

  const [themeMode, setThemeModeState] = useState<ThemeMode>(initialMode);
  const [isThemeReady, setIsThemeReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const themeAnim = useRef(new Animated.Value(initialMode === 'dark' ? 1 : 0)).current;

  // Detect OS reduced motion setting & listen for changes
  useEffect(() => {
    let isMounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isMounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    return () => {
      isMounted = false;
      sub.remove();
    };
  }, []);

  // Load persisted theme preference once before initial UI paint
  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!isMounted) return;
        if (saved === 'light' || saved === 'dark') {
          setThemeModeState(saved);
          themeAnim.setValue(saved === 'dark' ? 1 : 0);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsThemeReady(true);
      });

    return () => {
      isMounted = false;
    };
  }, [themeAnim]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      setThemeModeState(nextMode);
      AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch(() => {});

      const targetVal = nextMode === 'dark' ? 1 : 0;
      if (reduceMotion) {
        themeAnim.setValue(targetVal);
        return;
      }

      Animated.timing(themeAnim, {
        toValue: targetVal,
        duration: THEME_TRANSITION_MS,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
        useNativeDriver: false,
      }).start();
    },
    [reduceMotion, themeAnim]
  );

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [setThemeMode, themeMode]);

  const isDark = themeMode === 'dark';
  const themeColors = isDark ? DARK_THEME : LIGHT_THEME;

  const animatedColors = useMemo<AnimatedThemeColors>(
    () => ({
      background: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.background, DARK_THEME.background],
      }),
      secondaryBg: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.secondaryBg, DARK_THEME.secondaryBg],
      }),
      surface: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.surface, DARK_THEME.surface],
      }),
      surfaceLight: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.surfaceLight, DARK_THEME.surfaceLight],
      }),
      border: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.border, DARK_THEME.border],
      }),
      borderSubtle: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.borderSubtle, DARK_THEME.borderSubtle],
      }),
      text: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.text, DARK_THEME.text],
      }),
      textSecondary: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.textSecondary, DARK_THEME.textSecondary],
      }),
      textMuted: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.textMuted, DARK_THEME.textMuted],
      }),
      primary: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.primaryDeep, DARK_THEME.primary],
      }),
      tintBg: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.accentSoft, DARK_THEME.accentSoft],
      }),
      headerBg: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.headerBg, DARK_THEME.headerBg],
      }),
      tabBarBg: themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [LIGHT_THEME.tabBarBg, DARK_THEME.tabBarBg],
      }),
    }),
    [themeAnim]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeMode,
      isDark,
      isThemeReady,
      reduceMotion,
      themeColors,
      themeAnim,
      animatedColors,
      toggleTheme,
      setThemeMode,
    }),
    [themeMode, isDark, isThemeReady, reduceMotion, themeColors, themeAnim, animatedColors, toggleTheme, setThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
