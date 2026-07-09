import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { studentLoginSchema } from 'shared-contract';
import { Mail, Lock, Eye, EyeOff, AlertCircle, BookOpen } from 'lucide-react-native';

interface LoginScreenProps {
  isDark: boolean;
  toggleTheme: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ isDark, toggleTheme }) => {
  const { login } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Validation States
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const themeColors = isDark ? COLORS.dark : COLORS.light;

  const handleLogin = async () => {
    console.log('Login button pressed! Email:', email, 'Password length:', password.length);
    // Reset errors
    setEmailError('');
    setPasswordError('');
    setServerError('');

    // Client-side Validation using Zod Contract
    const validationResult = studentLoginSchema.safeParse({ email, password });
    console.log('Validation result:', validationResult.success);
    
    if (!validationResult.success) {
      const fieldErrors = validationResult.error.format();
      console.log('Field errors:', fieldErrors);
      if (fieldErrors.email?._errors?.[0]) {
        setEmailError(fieldErrors.email._errors[0]);
      }
      if (fieldErrors.password?._errors?.[0]) {
        setPasswordError(fieldErrors.password._errors[0]);
      }
      return;
    }

    try {
      console.log('Calling login function from AuthContext...');
      setLoading(true);
      await login({ email, password });
      console.log('Login function completed successfully!');
    } catch (e: any) {
      console.error('Login error caught in component:', e);
      setServerError(e.message || 'Incorrect credentials or connection timeout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: themeColors.background }]}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.inner}>
          {/* Header Theme Switcher */}
          <View style={styles.header}>
            <TouchableOpacity 
              onPress={toggleTheme}
              style={[styles.themeBtn, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.themeBtnText, { color: themeColors.textSecondary }]}>
                {isDark ? '☀️ Light' : '🌙 Dark'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.formContainer}>
            {/* Logo */}
            <View style={[styles.logoIcon, { shadowColor: COLORS.primary }]}>
              <BookOpen size={fontScale(34)} color={COLORS.primaryLight} />
            </View>

            {/* Intro text */}
            <View style={styles.titleWrapper}>
              <Text style={[styles.title, { color: themeColors.text }]}>Downtown Library</Text>
              <Text style={[styles.subtitle, { color: themeColors.textSecondary }]}>
                Enter your student credentials to log in
              </Text>
            </View>

            {/* Server Error Alerts */}
            {serverError ? (
              <View style={[styles.alertContainer, { backgroundColor: COLORS.dangerBg, borderColor: 'rgba(239, 68, 68, 0.2)' }]}>
                <AlertCircle size={16} color={COLORS.danger} style={styles.alertIcon} />
                <Text style={[styles.alertText, { color: COLORS.danger }]}>{serverError}</Text>
              </View>
            ) : null}

            {/* Email Input */}
            <View style={styles.inputWrapper}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Email Address</Text>
              <View style={[
                styles.inputContainer,
                { backgroundColor: themeColors.surface, borderColor: emailError ? COLORS.danger : themeColors.border }
              ]}>
                <Mail size={16} color={themeColors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="student@mylibrary.com"
                  placeholderTextColor={themeColors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.textInput, { color: themeColors.text }]}
                />
              </View>
              {emailError ? (
                <Text style={styles.errorText}>{emailError}</Text>
              ) : null}
            </View>

            {/* Password Input */}
            <View style={styles.inputWrapper}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Password</Text>
              <View style={[
                styles.inputContainer,
                { backgroundColor: themeColors.surface, borderColor: passwordError ? COLORS.danger : themeColors.border }
              ]}>
                <Lock size={16} color={themeColors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={themeColors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.textInput, { color: themeColors.text }]}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  {showPassword ? (
                    <EyeOff size={16} color={themeColors.textMuted} />
                  ) : (
                    <Eye size={16} color={themeColors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
              {passwordError ? (
                <Text style={styles.errorText}>{passwordError}</Text>
              ) : null}
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              style={[styles.button, { backgroundColor: COLORS.primary }]}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.buttonText}>Log In to Account</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: SPACING.xxl,
    justifyContent: 'space-between',
    paddingBottom: SPACING.xxxl,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: SPACING.md,
  },
  themeBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  themeBtnText: {
    fontSize: fontScale(11),
    fontWeight: '700',
  },
  formContainer: {
    flex: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    gap: SPACING.xl,
  },
  logoIcon: {
    width: moderateScale(68),
    height: moderateScale(68),
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: 'rgba(124, 58, 237, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.25)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    alignSelf: 'center',
  },
  titleWrapper: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  title: {
    fontSize: fontScale(22),
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: fontScale(12),
    fontWeight: '500',
    textAlign: 'center',
  },
  inputWrapper: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: fontScale(11),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    height: moderateScale(45),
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
  eyeIcon: {
    padding: SPACING.xs,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: fontScale(10),
    fontWeight: '600',
    marginTop: 2,
  },
  alertContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  alertIcon: {
    marginRight: SPACING.sm,
  },
  alertText: {
    fontSize: fontScale(11),
    fontWeight: '600',
    flex: 1,
  },
  button: {
    width: '100%',
    height: moderateScale(46),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: SPACING.sm,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: fontScale(13),
    fontWeight: '700',
  },
});
