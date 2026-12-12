import React from 'react';
import { StyleSheet, View, Animated, Easing } from 'react-native';
import { SPACING, BORDER_RADIUS } from '../constants/theme';
import { moderateScale } from '../utils/layout';
import { useTheme } from '../context/ThemeContext';

export const SkeletonLoader: React.FC<{ isDark?: boolean }> = () => {
  const { themeColors, animatedColors, reduceMotion } = useTheme();
  const animatedValue = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (reduceMotion) {
      animatedValue.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: 1000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animatedValue, reduceMotion]);

  const opacity = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.75],
  });

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.skeletonCard,
          {
            backgroundColor: animatedColors.surface,
            borderColor: animatedColors.border,
          },
        ]}
      >
        <Animated.View style={{ opacity, gap: SPACING.md }}>
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: themeColors.surfaceLight }]} />
            <View style={styles.textGroup}>
              <View style={[styles.lineLong, { backgroundColor: themeColors.surfaceLight }]} />
              <View style={[styles.lineShort, { backgroundColor: themeColors.surfaceLight }]} />
            </View>
          </View>
          <View style={[styles.bodyBlock, { backgroundColor: themeColors.surfaceLight }]} />
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    padding: SPACING.md,
  },
  skeletonCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatar: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.lg,
  },
  textGroup: {
    flex: 1,
    gap: SPACING.xs,
  },
  lineLong: {
    height: 12,
    width: '75%',
    borderRadius: 4,
  },
  lineShort: {
    height: 8,
    width: '45%',
    borderRadius: 4,
  },
  bodyBlock: {
    height: 60,
    width: '100%',
    borderRadius: BORDER_RADIUS.md,
  },
});
export default SkeletonLoader;
