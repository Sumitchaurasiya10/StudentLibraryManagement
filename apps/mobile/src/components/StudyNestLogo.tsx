import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { BRAND } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { fontScale } from '../utils/layout';

export const StudyNestMark: React.FC<{ size?: number }> = ({ size = 44 }) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Defs>
        <LinearGradient id="snBgGrad" x1="6" y1="58" x2="58" y2="6" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#124F52" />
          <Stop offset="55%" stopColor="#168B89" />
          <Stop offset="100%" stopColor="#55D0C6" />
        </LinearGradient>
      </Defs>
      <Rect x="2" y="2" width="60" height="60" rx="16" fill="url(#snBgGrad)" />
      <Rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="#55D0C6"
        strokeOpacity={0.35}
        strokeWidth="1.5"
      />
      <Path d="M32 13L46 19.5L32 25.5L18 19.5L32 13Z" fill="#FFFFFF" />
      <Path d="M23 22V27.2C23 27.2 27 30 32 30C37 30 41 27.2 41 27.2V22L32 26L23 22Z" fill="#D5F4F0" />
      <Path d="M44.5 20.5V27" stroke="#55D0C6" strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M13 31.5C19.5 30 26.5 31.5 32 36V50.5C26.5 47 19.5 46 13 47.5V31.5Z" fill="#FFFFFF" />
      <Path d="M51 31.5C44.5 30 37.5 31.5 32 36V50.5C37.5 47 44.5 46 51 47.5V31.5Z" fill="#DDF7F3" />
      <Path
        d="M16 49.5C21.5 48.2 27.2 49.2 32 52C36.8 49.2 42.5 48.2 48 49.5"
        stroke="#55D0C6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
};

export const StudyNestLogo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string | null;
}> = ({ size = 'md', subtitle = BRAND.tagline }) => {
  const { isDark } = useTheme();
  const markSize = size === 'sm' ? 32 : size === 'lg' ? 52 : 42;
  const wordSize = size === 'sm' ? fontScale(16) : size === 'lg' ? fontScale(24) : fontScale(20);

  return (
    <View style={styles.row}>
      <StudyNestMark size={markSize} />
      <View style={styles.textWrap}>
        <Text style={[styles.wordmark, { fontSize: wordSize, color: isDark ? '#EDF7F5' : '#124F52' }]}>
          Study
          <Text style={{ color: isDark ? '#55D0C6' : '#168B89' }}>Nest</Text>
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: isDark ? '#B4CAC7' : '#526A6D' }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  textWrap: {
    justifyContent: 'center',
  },
  wordmark: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: fontScale(10),
    fontWeight: '600',
    marginTop: 1,
  },
});

export default StudyNestLogo;
