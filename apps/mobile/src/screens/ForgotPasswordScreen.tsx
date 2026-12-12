import React, { useState } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, ShieldCheck } from 'lucide-react-native';
import { apiClient } from '../api/client';
import { BRAND, BORDER_RADIUS, COLORS, SPACING } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { AuthStackParamList } from '../navigation/types';
import { StudyNestLogo } from '../components/StudyNestLogo';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import { fontScale, moderateScale } from '../utils/layout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<AuthStackParamList, 'ForgotPassword'>>();
  const insets = useSafeAreaInsets();
  const { isDark, themeColors, animatedColors } = useTheme();

  const initialVal = route.params?.initialEmail?.includes('@') ? route.params.initialEmail : '';
  const [email, setEmail] = useState(initialVal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await apiClient.post('/auth/forgot-password', { email: trimmed });
      setSuccess(true);
    } catch (err: any) {
      if (err?.code === 'ERR_NETWORK' || !err?.response) {
        setError('Unable to reach server. Please check your connection.');
      } else {
        setSuccess(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: animatedColors.background, paddingTop: insets.top },
      ]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, SPACING.xxl) },
            ]}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {/* Header Bar */}
            <View style={styles.topBar}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={[
                  styles.backBtn,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.border },
                ]}
                activeOpacity={0.8}
              >
                <ArrowLeft size={16} color={themeColors.text} />
                <Text style={[styles.backText, { color: themeColors.text }]}>Back</Text>
              </TouchableOpacity>
              <ThemeToggleButton />
            </View>

            <View style={styles.centerBlock}>
              <StudyNestLogo size="md" subtitle="Account Recovery Center" />

              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: animatedColors.surface,
                    borderColor: animatedColors.border,
                  },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: themeColors.accentSoft,
                        borderColor: themeColors.border,
                      },
                    ]}
                  >
                    <ShieldCheck size={20} color={themeColors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Animated.Text style={[styles.heading, { color: animatedColors.text }]}>
                      Reset Password
                    </Animated.Text>
                    <Animated.Text
                      style={[styles.subheading, { color: animatedColors.textSecondary }]}
                    >
                      Enter your registered email to receive recovery instructions.
                    </Animated.Text>
                  </View>
                </View>

                {error ? (
                  <View
                    style={[
                      styles.alertBox,
                      { backgroundColor: themeColors.dangerBg, borderColor: themeColors.danger },
                    ]}
                  >
                    <AlertCircle size={16} color={themeColors.danger} />
                    <Text style={[styles.alertText, { color: themeColors.danger }]}>{error}</Text>
                  </View>
                ) : null}

                {success ? (
                  <View style={styles.successBlock}>
                    <View
                      style={[
                        styles.successBanner,
                        {
                          backgroundColor: themeColors.successBg,
                          borderColor: themeColors.success,
                        },
                      ]}
                    >
                      <CheckCircle2 size={20} color={themeColors.success} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.successTitle, { color: themeColors.success }]}>
                          Recovery Request Sent
                        </Text>
                        <Text style={[styles.successDesc, { color: themeColors.textSecondary }]}>
                          If an account matches {email.trim()}, recovery instructions have been dispatched.
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={() => navigation.goBack()}
                      style={[styles.submitBtn, { backgroundColor: themeColors.buttonBg }]}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.submitText}>Return to Sign In</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.form}>
                    <View style={styles.inputGroup}>
                      <Text style={[styles.label, { color: themeColors.textSecondary }]}>
                        Registered Email
                      </Text>
                      <View
                        style={[
                          styles.inputWrap,
                          {
                            backgroundColor: isDark ? '#14282E' : '#F4F8F5',
                            borderColor: error ? themeColors.danger : themeColors.border,
                          },
                        ]}
                      >
                        <Mail size={16} color={themeColors.textMuted} />
                        <TextInput
                          value={email}
                          onChangeText={(v) => {
                            setEmail(v);
                            if (error) setError(null);
                          }}
                          placeholder="student@studynest.app"
                          placeholderTextColor={themeColors.textMuted}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoCorrect={false}
                          returnKeyType="done"
                          onSubmitEditing={handleSubmit}
                          style={[styles.input, { color: themeColors.text }]}
                        />
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={handleSubmit}
                      disabled={loading}
                      style={[styles.submitBtn, { backgroundColor: themeColors.buttonBg }]}
                      activeOpacity={0.85}
                    >
                      {loading ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.submitText}>Send Recovery Code</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                <View style={[styles.footerNote, { borderTopColor: themeColors.borderSubtle }]}>
                  <Text style={[styles.footerText, { color: themeColors.textMuted }]}>
                    {BRAND.tagline}
                  </Text>
                </View>
              </Animated.View>
            </View>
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
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  backText: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  centerBlock: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xl,
    paddingVertical: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.lg,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconCircle: {
    width: moderateScale(42),
    height: moderateScale(42),
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontSize: fontScale(18),
    fontWeight: '800',
  },
  subheading: {
    fontSize: fontScale(12),
    fontWeight: '500',
    marginTop: 2,
    lineHeight: fontScale(16),
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  alertText: {
    flex: 1,
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  form: {
    gap: SPACING.lg,
  },
  inputGroup: {
    gap: SPACING.xs,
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
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    height: moderateScale(48),
    paddingHorizontal: SPACING.md,
  },
  input: {
    flex: 1,
    fontSize: fontScale(13),
    height: '100%',
  },
  submitBtn: {
    height: moderateScale(48),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: fontScale(14),
    fontWeight: '800',
  },
  successBlock: {
    gap: SPACING.lg,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
  },
  successTitle: {
    fontSize: fontScale(13),
    fontWeight: '800',
  },
  successDesc: {
    fontSize: fontScale(11),
    marginTop: 2,
    lineHeight: fontScale(16),
  },
  footerNote: {
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    alignItems: 'center',
  },
  footerText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
});

export default ForgotPasswordScreen;
