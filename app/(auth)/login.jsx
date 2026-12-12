import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  User,
  Building2,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useAuthStore from '../../src/store/useAuthStore';
import { getRoleDefaultRoute } from '../../src/constants/roles';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sendOtp, verifyLoginOtp, registerWithOtp, login, isLoading } = useAuthStore();

  // Tab: 'patient' | 'staff'
  const [activeTab, setActiveTab] = useState('patient');

  // Patient OTP Login States
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);
  const [otpStep, setOtpStep] = useState('phone'); // 'phone' | 'otp'
  const [resendTimer, setResendTimer] = useState(0);

  // Password Login States (Staff only)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Common States
  const [errorMessage, setErrorMessage] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const otpInputRef = useRef(null);
  const fullNameInputRef = useRef(null);
  const passwordInputRef = useRef(null);

  // Resend Countdown Timer
  useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Handle Requesting OTP
  const handleRequestOtp = async () => {
    setErrorMessage('');
    setSuccessNotice('');

    const cleanPhone = phone.trim().replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }

    try {
      const res = await sendOtp(cleanPhone);
      setIsNewUser(Boolean(res.isNewUser));
      setOtpStep('otp');
      setResendTimer(30);
      setOtp('');
      setTimeout(() => otpInputRef.current?.focus(), 120);
      setSuccessNotice(
        res.message ||
          (res.isNewUser
            ? `Verification OTP sent to +91 ${cleanPhone}. Please enter your name to register.`
            : `Login OTP sent to +91 ${cleanPhone}`)
      );
    } catch (err) {
      const msg = err.message || 'Failed to send verification code. Please check your number and try again.';
      setErrorMessage(msg);
    }
  };

  // Handle Verifying OTP
  const handleVerifyOtp = async () => {
    setErrorMessage('');
    setSuccessNotice('');

    const cleanPhone = phone.trim().replace(/[^0-9]/g, '');
    const cleanOtp = otp.trim();

    if (isNewUser) {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setErrorMessage('Please enter your full name (minimum 2 characters).');
        return;
      }
      if (regPassword && regPassword.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
    }

    if (!cleanOtp || cleanOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit verification OTP received on your mobile.');
      return;
    }

    try {
      if (isNewUser) {
        await registerWithOtp({
          phone: cleanPhone,
          otp: cleanOtp,
          fullName: fullName.trim(),
          email: email.trim() || undefined,
          password: regPassword || undefined,
        });
      } else {
        await verifyLoginOtp({
          phone: cleanPhone,
          otp: cleanOtp,
        });
      }
      setIsRedirecting(true);
      router.replace('/(patient)/home');
    } catch (err) {
      setIsRedirecting(false);
      setErrorMessage(err.message || 'Invalid or expired OTP. Please verify the code and try again.');
    }
  };

  // Handle Email/Password Login (Staff or Rider)
  const handlePasswordLogin = async () => {
    if (isLoading || isRedirecting) return;
    setErrorMessage('');
    setSuccessNotice('');

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setErrorMessage('Please enter your registered staff email address or phone.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    try {
      const res = await login({ identifier: cleanIdentifier, password });
      if (res.success || res.token || res.user) {
        setIsRedirecting(true);
        router.replace(getRoleDefaultRoute(res.user?.role));
      } else {
        setErrorMessage(res.error || 'Sign in failed. Please verify your credentials.');
      }
    } catch (err) {
      setIsRedirecting(false);
      let msg = err.message || 'Sign in failed. Please verify your credentials.';
      if (err.status === 401) {
        msg = err.message?.toLowerCase().includes('password')
          ? err.message
          : 'Invalid phone/email or password. Please verify and try again.';
      } else if (err.status === 403) {
        msg = 'Your account has been deactivated or suspended. Please contact support.';
      }
      setErrorMessage(msg);
    }
  };

  const busy = isLoading || isRedirecting;

  const handleSkipToHome = () => {
    router.replace('/(patient)/home');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboardContainer}
    >
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 32 : 16) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Header */}
        <View style={styles.brandHeader}>
          <Image
            source={require('../../assets/images/emblem-dark.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>Welcome to Oshud Wala</Text>
          <Text style={styles.brandSubtitle}>
            {activeTab === 'patient'
              ? 'Fast OTP login for patient orders, appointments, and prescriptions'
              : 'Secure authentication for healthcare providers, riders, and platform operations'}
          </Text>
        </View>

        {/* Card Container */}
        <View style={styles.cardContainer}>
          {/* Tab Switcher: Patient vs Staff */}
          <View style={styles.tabSwitcher}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setActiveTab('patient');
                setErrorMessage('');
                setSuccessNotice('');
              }}
              style={[styles.tabButton, activeTab === 'patient' && styles.tabButtonActive]}
            >
              <User size={14} color={activeTab === 'patient' ? '#FFFFFF' : colors.textSecondary} />
              <Text
                style={[styles.tabButtonText, activeTab === 'patient' && styles.tabButtonTextActive]}
              >
                Patient (OTP Login)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setActiveTab('staff');
                setErrorMessage('');
                setSuccessNotice('');
              }}
              style={[styles.tabButton, activeTab === 'staff' && styles.tabButtonActive]}
            >
              <Building2 size={14} color={activeTab === 'staff' ? '#FFFFFF' : colors.textSecondary} />
              <Text
                style={[styles.tabButtonText, activeTab === 'staff' && styles.tabButtonTextActive]}
              >
                Staff & Workspace
              </Text>
            </TouchableOpacity>
          </View>

          {/* Success Notice Box */}
          {successNotice ? (
            <View style={styles.noticeBoxSuccess}>
              <CheckCircle2 size={15} color="#16875B" style={{ marginTop: 2 }} />
              <Text style={styles.noticeTextSuccess}>{successNotice}</Text>
            </View>
          ) : null}

          {/* Error Notice Box */}
          {errorMessage ? (
            <View style={styles.noticeBoxError}>
              <AlertCircle size={15} color="#DC2626" style={{ marginTop: 2 }} />
              <Text style={styles.noticeTextError}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* ============================================================== */}
          {/* PATIENT LOGIN SECTION (OTP-BASED FLOW)                         */}
          {/* ============================================================== */}
          {activeTab === 'patient' && (
            <View style={styles.formSection}>
              {otpStep === 'phone' ? (
                /* Step 1: Mobile Number Input */
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mobile Number</Text>
                  <View
                    style={[
                      styles.phoneInputRow,
                      focusedField === 'phone' && styles.inputRowFocused,
                    ]}
                  >
                    <View style={styles.countryCodeBadge}>
                      <Text style={styles.countryCodeText}>+91</Text>
                    </View>
                    <TextInput
                      style={styles.phoneInput}
                      placeholder="Enter 10-digit mobile number"
                      placeholderTextColor="#94A3B8"
                      keyboardType="phone-pad"
                      returnKeyType="go"
                      maxLength={10}
                      value={phone}
                      onFocus={() => setFocusedField('phone')}
                      onBlur={() => setFocusedField(null)}
                      onSubmitEditing={() => {
                        if (phone.length === 10 && !busy) handleRequestOtp();
                      }}
                      onChangeText={(val) => {
                        setPhone(val.replace(/[^0-9]/g, ''));
                        if (errorMessage) setErrorMessage('');
                      }}
                      editable={!busy}
                    />
                  </View>
                  <Text style={styles.helperText}>
                    We will send a 6-digit OTP code to verify your phone.
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleRequestOtp}
                    disabled={busy || phone.length < 10}
                    style={[
                      styles.primarySubmitBtn,
                      (busy || phone.length < 10) && styles.submitBtnDisabled,
                    ]}
                  >
                    {busy ? (
                      <View style={styles.loadingBtnContent}>
                        <ActivityIndicator color="#FFFFFF" size="small" />
                        <Text style={styles.primarySubmitBtnText}>Sending OTP...</Text>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.primarySubmitBtnText}>Get OTP</Text>
                        <ArrowRight size={16} color="#FFFFFF" />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                /* Step 2: 6-Digit OTP & Profile Info */
                <View style={styles.inputGroup}>
                  <View style={styles.phoneHeaderRow}>
                    <Text style={styles.inputLabel}>Enter 6-Digit OTP</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setOtpStep('phone');
                        setErrorMessage('');
                      }}
                      style={styles.changePhoneBtn}
                    >
                      <RotateCcw size={12} color={colors.forestPrimary} />
                      <Text style={styles.changePhoneText}>Change Number</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    ref={otpInputRef}
                    style={[
                      styles.otpInput,
                      focusedField === 'otp' && styles.inputRowFocused,
                    ]}
                    placeholder="• • • • • •"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    returnKeyType={isNewUser ? 'next' : 'done'}
                    textContentType="oneTimeCode"
                    autoComplete="sms-otp"
                    maxLength={6}
                    value={otp}
                    onFocus={() => setFocusedField('otp')}
                    onBlur={() => setFocusedField(null)}
                    onSubmitEditing={() => {
                      if (isNewUser) {
                        fullNameInputRef.current?.focus();
                      } else if (otp.length === 6 && !busy) {
                        handleVerifyOtp();
                      }
                    }}
                    onChangeText={(val) => {
                      setOtp(val.replace(/[^0-9]/g, ''));
                      if (errorMessage) setErrorMessage('');
                    }}
                    editable={!busy}
                    textAlign="center"
                  />

                  {/* If first-time patient, ask for Full Name, Email, and Password */}
                  {isNewUser && (
                    <View style={styles.newUserFields}>
                      <View style={styles.newUserFieldWrap}>
                        <Text style={styles.inputLabel}>Your Full Name *</Text>
                        <TextInput
                          ref={fullNameInputRef}
                          style={styles.standardInput}
                          placeholder="e.g. Rahul Sharma"
                          placeholderTextColor="#94A3B8"
                          returnKeyType="next"
                          value={fullName}
                          onChangeText={setFullName}
                          editable={!busy}
                        />
                      </View>

                      <View style={styles.newUserFieldWrap}>
                        <Text style={styles.inputLabel}>Email Address (Optional)</Text>
                        <TextInput
                          style={styles.standardInput}
                          placeholder="rahul@example.com"
                          placeholderTextColor="#94A3B8"
                          keyboardType="email-address"
                          autoCapitalize="none"
                          value={email}
                          onChangeText={setEmail}
                          editable={!isLoading}
                        />
                      </View>

                      <View style={styles.newUserFieldWrap}>
                        <Text style={styles.inputLabel}>Create Password (Optional, min 6 chars)</Text>
                        <View style={styles.passwordInputWrap}>
                          <TextInput
                            style={styles.passwordInput}
                            placeholder="Set account password"
                            placeholderTextColor="#94A3B8"
                            secureTextEntry={!showRegPassword}
                            value={regPassword}
                            onChangeText={setRegPassword}
                            editable={!isLoading}
                          />
                          <TouchableOpacity
                            onPress={() => setShowRegPassword(!showRegPassword)}
                            style={styles.eyeToggleBtn}
                          >
                            {showRegPassword ? (
                              <EyeOff size={16} color="#64748B" />
                            ) : (
                              <Eye size={16} color="#64748B" />
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  )}

                  {/* Resend OTP Row */}
                  <View style={styles.resendRow}>
                    {resendTimer > 0 ? (
                      <Text style={styles.resendTimerText}>
                        Resend code in <Text style={styles.timerBold}>{resendTimer}s</Text>
                      </Text>
                    ) : (
                      <TouchableOpacity onPress={handleRequestOtp} disabled={isLoading}>
                        <Text style={styles.resendActionText}>Resend OTP Code</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleVerifyOtp}
                    disabled={busy || otp.length < 6}
                    style={[
                      styles.primarySubmitBtn,
                      (busy || otp.length < 6) && styles.submitBtnDisabled,
                    ]}
                  >
                    {busy ? (
                      <View style={styles.loadingBtnContent}>
                        <ActivityIndicator color="#FFFFFF" size="small" />
                        <Text style={styles.primarySubmitBtnText}>
                          {isRedirecting
                            ? 'Opening App...'
                            : isNewUser
                              ? 'Creating Account...'
                              : 'Verifying OTP...'}
                        </Text>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.primarySubmitBtnText}>
                          {isNewUser ? 'Register & Sign In' : 'Verify & Sign In'}
                        </Text>
                        <ArrowRight size={16} color="#FFFFFF" />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* ============================================================== */}
          {/* STAFF & WORKSPACE SECTION (EMAIL & PASSWORD)                   */}
          {/* ============================================================== */}
          {activeTab === 'staff' && (
            <View style={styles.formSection}>
              <View style={styles.staffRolesStrip}>
                {['Doctor', 'Clinic', 'Pharmacy', 'Rider', 'Admin'].map((r) => (
                  <View key={r} style={styles.staffRoleChip}>
                    <Text style={styles.staffRoleChipText}>{r}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Staff Email or Phone</Text>
                <View
                  style={[
                    styles.inputIconRow,
                    focusedField === 'identifier' && styles.inputRowFocused,
                  ]}
                >
                  <Mail size={16} color="#94A3B8" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.iconInput}
                    placeholder="doctor@oshudwala.com or phone"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="next"
                    value={identifier}
                    onFocus={() => setFocusedField('identifier')}
                    onBlur={() => setFocusedField(null)}
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    onChangeText={(val) => {
                      setIdentifier(val);
                      if (errorMessage) setErrorMessage('');
                    }}
                    editable={!busy}
                  />
                </View>
              </View>

              <View style={styles.inputWrapper}>
                <View style={styles.passwordLabelRow}>
                  <Text style={styles.passwordLabelText}>Account Password</Text>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => router.push('/(auth)/forgot-password')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    disabled={busy}
                  >
                    <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                  </TouchableOpacity>
                </View>
                <View
                  style={[
                    styles.inputIconRow,
                    focusedField === 'password' && styles.inputRowFocused,
                  ]}
                >
                  <Lock size={16} color="#94A3B8" style={styles.fieldIcon} />
                  <TextInput
                    ref={passwordInputRef}
                    style={styles.iconInput}
                    placeholder="Enter account password"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    returnKeyType="go"
                    value={password}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    onSubmitEditing={handlePasswordLogin}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (errorMessage) setErrorMessage('');
                    }}
                    editable={!busy}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeToggleBtn}
                    disabled={busy}
                  >
                    {showPassword ? (
                      <EyeOff size={16} color="#64748B" />
                    ) : (
                      <Eye size={16} color="#64748B" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handlePasswordLogin}
                disabled={busy}
                style={[styles.primarySubmitBtn, busy && styles.submitBtnDisabled]}
              >
                {busy ? (
                  <View style={styles.loadingBtnContent}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.primarySubmitBtnText}>
                      {isRedirecting ? 'Opening Workspace...' : 'Signing In...'}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.primarySubmitBtnText}>Sign In to Workspace</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.trustRow}>
          <ShieldCheck size={13} color={colors.forestPrimary} />
          <Text style={styles.trustText}>Encrypted Session • Instant Role Verification</Text>
        </View>

        {/* Footer Navigation Link: Register */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>New patient without account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
            <Text style={styles.footerLink}>Create Account</Text>
          </TouchableOpacity>
        </View>

        {/* Skip for now / Browse as Guest Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleSkipToHome}
          style={styles.skipGuestBtn}
        >
          <Text style={styles.skipGuestText}>Skip for now (Browse as Guest)</Text>
          <ArrowRight size={14} color="#64748B" />
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#FAFCFA',
  },
  scrollContent: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoImage: {
    width: 64,
    height: 64,
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#06432F',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    maxWidth: 320,
  },
  cardContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#EEF4F0',
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tabButtonActive: {
    backgroundColor: '#06432F',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  noticeBoxSuccess: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  noticeTextSuccess: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
    lineHeight: 16,
  },
  noticeBoxError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  noticeTextError: {
    flex: 1,
    fontSize: 12,
    color: '#DC2626',
    lineHeight: 16,
  },
  formSection: {
    width: '100%',
  },
  inputGroup: {
    width: '100%',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
    overflow: 'hidden',
  },
  countryCodeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#E7F4EB',
    borderRightWidth: 1,
    borderRightColor: '#D4EFE1',
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#06432F',
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '600',
  },
  helperText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 16,
  },
  phoneHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  changePhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  changePhoneText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#06432F',
  },
  otpInput: {
    borderWidth: 1.5,
    borderColor: '#06432F',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
    paddingVertical: 14,
    fontSize: 22,
    fontWeight: '800',
    color: '#06432F',
    letterSpacing: 8,
    marginBottom: 14,
  },
  newUserFields: {
    marginTop: 4,
    marginBottom: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  newUserFieldWrap: {
    width: '100%',
  },
  standardInput: {
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  passwordInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  resendRow: {
    alignItems: 'center',
    marginBottom: 14,
  },
  resendTimerText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  timerBold: {
    fontWeight: '700',
    color: '#06432F',
  },
  resendActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#06432F',
    textDecorationLine: 'underline',
  },
  inputWrapper: {
    marginBottom: 12,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  passwordLabelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  forgotPasswordText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  inputIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    backgroundColor: '#FAFCFA',
    paddingHorizontal: 10,
  },
  fieldIcon: {
    marginRight: 6,
  },
  iconInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13,
    color: '#0F172A',
  },
  eyeToggleBtn: {
    padding: 6,
  },
  primarySubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#06432F',
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 6,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBtnDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  primarySubmitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  inputRowFocused: {
    borderColor: '#06432F',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
  },
  staffRolesStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  staffRoleChip: {
    backgroundColor: '#EEF7F1',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  staffRoleChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#06432F',
  },
  loadingBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 16,
  },
  trustText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  footerText: {
    fontSize: 12.5,
    color: '#64748B',
  },
  footerLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#06432F',
  },
  skipGuestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  skipGuestText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
});
