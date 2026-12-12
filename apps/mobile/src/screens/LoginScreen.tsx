import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BRAND, BORDER_RADIUS, COLORS, SPACING } from '../constants/theme';
import { AuthStackParamList } from '../navigation/types';
import { StudyNestLogo } from '../components/StudyNestLogo';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import {
  StudentLibraryHeroScene,
  StudentLoginBackdrop,
} from '../components/auth/StudentLoginScene';
import { fontScale, moderateScale } from '../utils/layout';

const REMEMBER_ID_KEY = 'studynest_student_remembered_id';
const REMEMBER_PREF_KEY = 'studynest_student_remember_pref';

interface LoginScreenProps {
  isDark?: boolean;
  toggleTheme?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = () => {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { login } = useAuth();
  const { isDark, themeColors, animatedColors } = useTheme();

  const isCompactHeight = height < 720;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

  const [identifierError, setIdentifierError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  // Restore non-sensitive remembered email/ID (never stores passwords)
  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(REMEMBER_PREF_KEY),
      AsyncStorage.getItem(REMEMBER_ID_KEY),
    ])
      .then(([savedPref, savedId]) => {
        if (!mounted) return;
        if (savedPref === 'false') {
          setRememberMe(false);
        } else if (savedId) {
          setIdentifier(savedId);
          setRememberMe(true);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const handleLogin = async () => {
    if (loading) return;
    setIdentifierError('');
    setPasswordError('');
    setServerError('');

    const trimmedId = identifier.trim();
    let hasError = false;

    if (!trimmedId) {
      setIdentifierError('Email address or Student ID is required.');
      hasError = true;
    }
    if (!password) {
      setPasswordError('Password is required.');
      hasError = true;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      hasError = true;
    }

    if (hasError) return;

    try {
      setLoading(true);
      await login({
        email: trimmedId,
        password,
        rememberMe,
      });

      await AsyncStorage.setItem(REMEMBER_PREF_KEY, String(rememberMe));
      if (rememberMe) {
        await AsyncStorage.setItem(REMEMBER_ID_KEY, trimmedId);
      } else {
        await AsyncStorage.removeItem(REMEMBER_ID_KEY);
      }
    } catch (e: any) {
      setServerError(e.message || 'Invalid credentials or connection timeout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: animatedColors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Layered Soft Mint Waves + Floating Open Books Background */}
      <StudentLoginBackdrop />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              isCompactHeight && styles.scrollContentCompact,
              { paddingBottom: Math.max(insets.bottom + SPACING.md, SPACING.xl) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Top Bar: Student Portal Pill + Animated Sun/Moon Theme Toggle */}
            <View style={styles.topRow}>
              <Animated.View
                style={[
                  styles.portalPill,
                  {
                    backgroundColor: animatedColors.tintBg,
                    borderColor: animatedColors.border,
                  },
                ]}
              >
                <GraduationCap size={14} color={themeColors.primary} />
                <Text style={[styles.portalPillText, { color: isDark ? '#53D6D0' : '#124F52' }]}>
                  STUDENT PORTAL
                </Text>
              </Animated.View>

              <ThemeToggleButton size={40} />
            </View>

            {/* StudyNest Logo + Library Scene Illustration */}
            <View style={[styles.brandSection, isCompactHeight && { gap: SPACING.sm }]}>
              <StudyNestLogo size={isCompactHeight ? 'sm' : 'md'} subtitle={BRAND.tagline} />
              <StudentLibraryHeroScene />
            </View>

            {/* Login Surface Card */}
            <Animated.View
              style={[
                styles.card,
                isCompactHeight && styles.cardCompact,
                {
                  backgroundColor: animatedColors.surface,
                  borderColor: animatedColors.border,
                },
              ]}
            >
              {/* Welcome Header */}
              <View style={styles.cardTitleRow}>
                <View
                  style={[
                    styles.cardIconBox,
                    {
                      backgroundColor: themeColors.accentSoft,
                      borderColor: themeColors.border,
                    },
                  ]}
                >
                  <GraduationCap size={20} color={themeColors.primary} />
                </View>
                <View style={styles.flex}>
                  <Animated.Text style={[styles.heading, { color: animatedColors.text }]}>
                    Welcome Back!
                  </Animated.Text>
                  <Animated.Text
                    style={[styles.subheading, { color: animatedColors.textSecondary }]}
                  >
                    Sign in to access your study space.
                  </Animated.Text>
                </View>
              </View>

              {/* Auth Error Alert */}
              {serverError ? (
                <View
                  style={[
                    styles.alertBox,
                    {
                      backgroundColor: themeColors.dangerBg,
                      borderColor: themeColors.danger,
                    },
                  ]}
                >
                  <AlertCircle size={16} color={themeColors.danger} style={{ marginTop: 1 }} />
                  <Text style={[styles.alertText, { color: themeColors.danger }]}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Email Address Input */}
              <View style={styles.inputGroup}>
                <Animated.Text style={[styles.label, { color: animatedColors.textSecondary }]}>
                  Email Address
                </Animated.Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: isDark ? '#14282E' : '#F4F8F5',
                      borderColor: identifierError
                        ? themeColors.danger
                        : focusedField === 'email'
                          ? themeColors.borderActive
                          : themeColors.border,
                    },
                  ]}
                >
                  <Mail
                    size={16}
                    color={focusedField === 'email' ? themeColors.primary : themeColors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={identifier}
                    onChangeText={(val) => {
                      setIdentifier(val);
                      if (identifierError) setIdentifierError('');
                      if (serverError) setServerError('');
                    }}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField((prev) => (prev === 'email' ? null : prev))}
                    placeholder="student@studynest.app"
                    placeholderTextColor={themeColors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    style={[styles.textInput, { color: themeColors.text }]}
                  />
                </View>
                {identifierError ? (
                  <Text style={[styles.errorText, { color: themeColors.danger }]}>
                    {identifierError}
                  </Text>
                ) : null}
              </View>

              {/* Password Input */}
              <View style={styles.inputGroup}>
                <Animated.Text style={[styles.label, { color: animatedColors.textSecondary }]}>
                  Password
                </Animated.Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: isDark ? '#14282E' : '#F4F8F5',
                      borderColor: passwordError
                        ? themeColors.danger
                        : focusedField === 'password'
                          ? themeColors.borderActive
                          : themeColors.border,
                    },
                  ]}
                >
                  <Lock
                    size={16}
                    color={focusedField === 'password' ? themeColors.primary : themeColors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (passwordError) setPasswordError('');
                      if (serverError) setServerError('');
                    }}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField((prev) => (prev === 'password' ? null : prev))}
                    placeholder="Enter your password"
                    placeholderTextColor={themeColors.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    style={[styles.textInput, { color: themeColors.text }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={themeColors.primary} />
                    ) : (
                      <Eye size={18} color={themeColors.textMuted} />
                    )}
                  </TouchableOpacity>
                </View>
                {passwordError ? (
                  <Text style={[styles.errorText, { color: themeColors.danger }]}>
                    {passwordError}
                  </Text>
                ) : null}
              </View>

              {/* Remember Me + Forgot Password */}
              <View style={styles.optionsRow}>
                <TouchableOpacity
                  onPress={() => setRememberMe((prev) => !prev)}
                  style={styles.rememberWrap}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rememberMe }}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: rememberMe
                          ? themeColors.buttonBg
                          : isDark
                            ? '#14282E'
                            : '#FFFFFF',
                        borderColor: rememberMe ? themeColors.buttonBg : themeColors.border,
                      },
                    ]}
                  >
                    {rememberMe ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
                  </View>
                  <Animated.Text style={[styles.rememberText, { color: animatedColors.textSecondary }]}>
                    Remember Me
                  </Animated.Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('ForgotPassword', { initialEmail: identifier.trim() })
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.forgotText, { color: themeColors.primary }]}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Teal Gradient Sign In Button */}
              <TouchableOpacity
                onPress={handleLogin}
                disabled={loading}
                style={[styles.signInBtn, { shadowColor: COLORS.primaryDark }]}
                activeOpacity={0.86}
              >
                <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="signInTealGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <Stop offset="0%" stopColor="#124F52" />
                      <Stop offset="55%" stopColor="#168B89" />
                      <Stop offset="100%" stopColor="#22A8A3" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="100%" rx="14" fill="url(#signInTealGrad)" />
                </Svg>
                {loading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.signInBtnText}>Signing in...</Text>
                  </View>
                ) : (
                  <Text style={styles.signInBtnText}>Sign In</Text>
                )}
              </TouchableOpacity>

              {/* Secure Login Footer Indicator */}
              <View style={[styles.secureFooter, { borderTopColor: themeColors.borderSubtle }]}>
                <ShieldCheck size={14} color={themeColors.success} />
                <Text style={[styles.secureText, { color: themeColors.textMuted }]}>
                  Secure Login • Encrypted StudyNest Session
                </Text>
              </View>
            </Animated.View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    justifyContent: 'center',
    gap: SPACING.md,
  },
  scrollContentCompact: {
    gap: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  portalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  portalPillText: {
    fontSize: fontScale(10),
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  brandSection: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    alignItems: 'center',
    gap: SPACING.md,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 5,
  },
  cardCompact: {
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: 2,
  },
  cardIconBox: {
    width: moderateScale(42),
    height: moderateScale(42),
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontSize: fontScale(19),
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: fontScale(12),
    fontWeight: '500',
    marginTop: 1,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  alertText: {
    flex: 1,
    fontSize: fontScale(11),
    fontWeight: '600',
    lineHeight: fontScale(15),
  },
  inputGroup: {
    gap: 5,
  },
  label: {
    fontSize: fontScale(11),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.25,
    borderRadius: BORDER_RADIUS.lg,
    height: moderateScale(46),
    paddingHorizontal: SPACING.md,
  },
  inputIcon: {
    marginRight: SPACING.sm,
  },
  textInput: {
    flex: 1,
    fontSize: fontScale(13),
    height: '100%',
  },
  eyeButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: SPACING.xs,
  },
  errorText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  rememberWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 32,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    fontSize: fontScale(12),
    fontWeight: '600',
  },
  forgotText: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  signInBtn: {
    height: moderateScale(48),
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
    marginTop: 2,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontSize: fontScale(14),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  secureFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    marginTop: 2,
  },
  secureText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
});

export default LoginScreen;
