import React from 'react';
import { Animated, StyleSheet, TouchableOpacity } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { BORDER_RADIUS } from '../constants/theme';

interface ThemeToggleButtonProps {
  size?: number;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({ size = 38 }) => {
  const { isDark, toggleTheme, themeAnim, animatedColors } = useTheme();

  // Sun fades out and rotates -90 -> 0deg, Moon fades in and scales gently
  const sunOpacity = themeAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 0],
  });
  const sunRotate = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });
  const sunScale = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.6],
  });

  const moonOpacity = themeAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });
  const moonRotate = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-90deg', '0deg'],
  });
  const moonScale = themeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 1],
  });

  return (
    <TouchableOpacity
      onPress={toggleTheme}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <Animated.View
        style={[
          styles.button,
          {
            width: size,
            height: size,
            backgroundColor: animatedColors.surface,
            borderColor: animatedColors.border,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.iconLayer,
            {
              opacity: sunOpacity,
              transform: [{ rotate: sunRotate }, { scale: sunScale }],
            },
          ]}
        >
          <Sun size={18} color="#B77932" />
        </Animated.View>

        <Animated.View
          style={[
            styles.iconLayer,
            {
              opacity: moonOpacity,
              transform: [{ rotate: moonRotate }, { scale: moonScale }],
            },
          ]}
        >
          <Moon size={18} color="#53D6D0" />
        </Animated.View>
      </Animated.View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#124F52',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  iconLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ThemeToggleButton;
