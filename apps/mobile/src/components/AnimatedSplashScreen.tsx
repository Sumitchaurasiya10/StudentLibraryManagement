import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { BRAND, DARK_THEME, LIGHT_THEME } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { fontScale } from '../utils/layout';
import { StudyNestMark } from './StudyNestLogo';

interface AnimatedSplashScreenProps {
  /** True once auth session check & theme hydration have completed */
  isAppReady: boolean;
  /** Called right before the exit zoom/fade begins so underlying app can be revealed */
  onExitStart?: () => void;
  /** Called once the exit animation finishes and overlay can unmount cleanly */
  onFinish: () => void;
}

const EASE_OUT_CUBIC = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN_OUT = Easing.bezier(0.4, 0, 0.2, 1);

export const AnimatedSplashScreen: React.FC<AnimatedSplashScreenProps> = ({
  isAppReady,
  onExitStart,
  onFinish,
}) => {
  const { isDark, reduceMotion } = useTheme();
  const { width, height } = useWindowDimensions();

  // Stage animation drivers (all GPU-composited via useNativeDriver: true)
  const bgOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.65)).current;

  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoRotateY = useRef(new Animated.Value(0)).current; // 0 -> 1 mapped -28deg .. 6deg .. 0deg
  const logoRotateX = useRef(new Animated.Value(1)).current; // 1 -> 0 mapped 12deg .. 0deg
  const logoElevation = useRef(new Animated.Value(14)).current;

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(16)).current;

  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(10)).current;

  const particleDriftA = useRef(new Animated.Value(0)).current;
  const particleDriftB = useRef(new Animated.Value(0)).current;

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;

  const entranceDoneRef = useRef(false);
  const exitStartedRef = useRef(false);
  const [isExiting, setIsExiting] = useState(false);
  const readyRef = useRef(isAppReady);
  readyRef.current = isAppReady;

  const onExitStartRef = useRef(onExitStart);
  const onFinishRef = useRef(onFinish);
  onExitStartRef.current = onExitStart;
  onFinishRef.current = onFinish;

  const runExitTransition = useRef<() => void>(() => {});
  runExitTransition.current = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    setIsExiting(true);
    onExitStartRef.current?.();

    if (reduceMotion) {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onFinishRef.current();
      });
      return;
    }

    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 280,
        easing: EASE_IN_OUT,
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.05,
        duration: 280,
        easing: EASE_IN_OUT,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) onFinishRef.current();
    });
  };

  // Run Stages 1–4 entrance sequence once on mount
  useEffect(() => {
    if (reduceMotion) {
      bgOpacity.setValue(1);
      glowOpacity.setValue(0.6);
      glowScale.setValue(1);
      logoOpacity.setValue(1);
      logoScale.setValue(1);
      logoRotateY.setValue(1);
      logoRotateX.setValue(0);
      logoElevation.setValue(0);
      titleOpacity.setValue(1);
      titleTranslateY.setValue(0);
      taglineOpacity.setValue(1);
      taglineTranslateY.setValue(0);

      const timer = setTimeout(() => {
        entranceDoneRef.current = true;
        if (readyRef.current) {
          runExitTransition.current();
        }
      }, 450);
      return () => clearTimeout(timer);
    }

    // Gentle floating light motes loop (lightweight native transform)
    const particleLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(particleDriftA, {
            toValue: 1,
            duration: 1800,
            easing: EASE_IN_OUT,
            useNativeDriver: true,
          }),
          Animated.timing(particleDriftA, {
            toValue: 0,
            duration: 1800,
            easing: EASE_IN_OUT,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(particleDriftB, {
            toValue: 1,
            duration: 2100,
            easing: EASE_IN_OUT,
            useNativeDriver: true,
          }),
          Animated.timing(particleDriftB, {
            toValue: 0,
            duration: 2100,
            easing: EASE_IN_OUT,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    particleLoop.start();

    const masterSequence = Animated.sequence([
      // Stage 1: Smooth Background Reveal (~220ms)
      Animated.timing(bgOpacity, {
        toValue: 1,
        duration: 220,
        easing: EASE_OUT_CUBIC,
        useNativeDriver: true,
      }),

      // Stage 2: Turquoise Lighting + 3D Logo Depth, Y-axis Reveal & Scale (~480ms)
      Animated.parallel([
        Animated.timing(glowOpacity, {
          toValue: 0.72,
          duration: 420,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 1.06,
          duration: 480,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 240,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 460,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotateY, {
          toValue: 1,
          duration: 480,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotateX, {
          toValue: 0,
          duration: 460,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
        Animated.timing(logoElevation, {
          toValue: 0,
          duration: 460,
          easing: EASE_OUT_CUBIC,
          useNativeDriver: true,
        }),
      ]),

      // Stage 3 + Stage 4: App Name & Tagline Staggered Reveal (~430ms)
      Animated.stagger(130, [
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 300,
            easing: EASE_OUT_CUBIC,
            useNativeDriver: true,
          }),
          Animated.timing(titleTranslateY, {
            toValue: 0,
            duration: 300,
            easing: EASE_OUT_CUBIC,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 280,
            easing: EASE_OUT_CUBIC,
            useNativeDriver: true,
          }),
          Animated.timing(taglineTranslateY, {
            toValue: 0,
            duration: 280,
            easing: EASE_OUT_CUBIC,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // Brief polished hold (~180ms) before transitioning seamlessly into app
      Animated.delay(180),
    ]);

    masterSequence.start(({ finished }) => {
      if (!finished) return;
      entranceDoneRef.current = true;
      if (readyRef.current) {
        runExitTransition.current();
      }
    });

    return () => {
      particleLoop.stop();
      masterSequence.stop();
    };
  }, [
    bgOpacity,
    glowOpacity,
    glowScale,
    logoElevation,
    logoOpacity,
    logoRotateX,
    logoRotateY,
    logoScale,
    particleDriftA,
    particleDriftB,
    reduceMotion,
    taglineOpacity,
    taglineTranslateY,
    titleOpacity,
    titleTranslateY,
  ]);

  // If auth check finishes slightly after entrance ends, trigger exit right away
  useEffect(() => {
    if (isAppReady && entranceDoneRef.current && !exitStartedRef.current) {
      runExitTransition.current();
    }
  }, [isAppReady]);

  const palette = useMemo(
    () =>
      isDark
        ? {
            bgStart: '#0B1B20',
            bgMid: DARK_THEME.background,
            bgEnd: '#123840',
            waveStroke: '#53D6D0',
            glowCore: '#55D0C6',
            plinthBg: '#16353D',
            plinthRim: '#55D0C6',
            shadowColor: '#040C0E',
            wordStudy: '#EDF7F5',
            wordNest: '#55D0C6',
            taglineColor: '#B4CAC7',
            particleColor: '#55D0C6',
          }
        : {
            bgStart: '#F2F9F6',
            bgMid: LIGHT_THEME.background,
            bgEnd: '#E2F3EE',
            waveStroke: '#55D0C6',
            glowCore: '#55D0C6',
            plinthBg: '#FFFFFF',
            plinthRim: '#A5E5DD',
            shadowColor: '#124F52',
            wordStudy: '#124F52',
            wordNest: '#168B89',
            taglineColor: '#526A6D',
            particleColor: '#168B89',
          },
    [isDark]
  );

  const rotateYDeg = logoRotateY.interpolate({
    inputRange: [0, 0.72, 1],
    outputRange: ['-26deg', '7deg', '0deg'],
  });
  const rotateXDeg = logoRotateX.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '12deg'],
  });
  const driftAY = particleDriftA.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -12],
  });
  const driftBY = particleDriftB.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 10],
  });

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[
        styles.overlay,
        {
          backgroundColor: palette.bgMid,
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      {/* Stage 1: Subtle Gradient Backdrop & Soft Ambient Waves */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: bgOpacity }]} pointerEvents="none">
        <Svg width={width} height={height} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="splashBgGrad" x1="40" y1="0" x2="350" y2="844" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor={palette.bgStart} />
              <Stop offset="52%" stopColor={palette.bgMid} />
              <Stop offset="100%" stopColor={palette.bgEnd} />
            </LinearGradient>
            <RadialGradient id="splashCenterGlow" cx="195" cy="390" r="220" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor={palette.glowCore} stopOpacity={isDark ? 0.24 : 0.22} />
              <Stop offset="55%" stopColor={palette.glowCore} stopOpacity={isDark ? 0.08 : 0.09} />
              <Stop offset="100%" stopColor={palette.glowCore} stopOpacity={0} />
            </RadialGradient>
          </Defs>

          <Rect x="0" y="0" width="390" height="844" fill="url(#splashBgGrad)" />
          <Circle cx="195" cy="390" r="220" fill="url(#splashCenterGlow)" />

          <Path
            d="M-20 140 C95 95 215 175 410 112"
            fill="none"
            stroke={palette.waveStroke}
            strokeOpacity={isDark ? 0.1 : 0.22}
            strokeWidth="1.8"
          />
          <Path
            d="M-20 710 C115 660 265 745 410 682"
            fill="none"
            stroke={palette.waveStroke}
            strokeOpacity={isDark ? 0.1 : 0.22}
            strokeWidth="1.8"
          />
        </Svg>
      </Animated.View>

      {/* Subtle Floating Light Particles (4 restrained low-contrast motes) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View
          style={[
            styles.particle,
            {
              top: '28%',
              left: '22%',
              width: 7,
              height: 7,
              backgroundColor: palette.particleColor,
              opacity: isDark ? 0.22 : 0.18,
              transform: [{ translateY: driftAY }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.particle,
            {
              top: '34%',
              right: '20%',
              width: 5,
              height: 5,
              backgroundColor: palette.glowCore,
              opacity: isDark ? 0.26 : 0.24,
              transform: [{ translateY: driftBY }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.particle,
            {
              bottom: '31%',
              left: '26%',
              width: 5,
              height: 5,
              backgroundColor: palette.glowCore,
              opacity: isDark ? 0.2 : 0.22,
              transform: [{ translateY: driftBY }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.particle,
            {
              bottom: '26%',
              right: '24%',
              width: 8,
              height: 8,
              backgroundColor: palette.particleColor,
              opacity: isDark ? 0.18 : 0.16,
              transform: [{ translateY: driftAY }],
            },
          ]}
        />
      </View>

      {/* Center Stage: Glow Aura + 3D Plinth + StudyNest Logo + Wordmark + Tagline */}
      <View style={styles.centerStage}>
        <View style={styles.logoAnchor}>
          {/* Turquoise Ambient Glow Halo */}
          <Animated.View
            style={[
              styles.glowRing,
              {
                backgroundColor: isDark
                  ? 'rgba(85, 208, 198, 0.14)'
                  : 'rgba(85, 208, 198, 0.22)',
                borderColor: isDark
                  ? 'rgba(85, 208, 198, 0.28)'
                  : 'rgba(22, 139, 137, 0.16)',
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />

          {/* Stage 2: 3D Perspective Card + Existing StudyNestMark */}
          <Animated.View
            style={[
              styles.logo3DWrap,
              {
                backgroundColor: palette.plinthBg,
                borderColor: palette.plinthRim,
                shadowColor: palette.shadowColor,
                opacity: logoOpacity,
                transform: [
                  { perspective: 900 },
                  { translateY: logoElevation },
                  { rotateY: rotateYDeg },
                  { rotateX: rotateXDeg },
                  { scale: logoScale },
                ],
              },
            ]}
          >
            {/* Subtle top bevel highlight for physical 3D glass depth */}
            <View
              style={[
                styles.topBevel,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(255, 255, 255, 0.7)',
                },
              ]}
            />
            <StudyNestMark size={86} />
          </Animated.View>
        </View>

        {/* Stage 3: StudyNest App Name Reveal */}
        <Animated.View
          style={{
            opacity: titleOpacity,
            transform: [{ translateY: titleTranslateY }],
          }}
        >
          <Text style={[styles.appName, { color: palette.wordStudy }]}>
            Study<Text style={{ color: palette.wordNest }}>Nest</Text>
          </Text>
        </Animated.View>

        {/* Stage 4: Brand Tagline Reveal */}
        <Animated.View
          style={{
            opacity: taglineOpacity,
            transform: [{ translateY: taglineTranslateY }],
          }}
        >
          <Text style={[styles.tagline, { color: palette.taglineColor }]}>
            {BRAND.tagline}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
    borderRadius: 999,
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoAnchor: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  glowRing: {
    position: 'absolute',
    width: 146,
    height: 146,
    borderRadius: 44,
    borderWidth: 1,
  },
  logo3DWrap: {
    width: 118,
    height: 118,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 14,
  },
  topBevel: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 2,
    borderRadius: 2,
  },
  appName: {
    fontSize: fontScale(32),
    fontWeight: '900',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  tagline: {
    marginTop: 6,
    fontSize: fontScale(12.5),
    fontWeight: '600',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});

export default AnimatedSplashScreen;
