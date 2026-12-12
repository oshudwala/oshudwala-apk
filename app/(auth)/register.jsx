import React, { useState, useEffect } from 'react';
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
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useAuthStore from '../../src/store/useAuthStore';
import { resetStackAndNavigate } from '../../src/utils/roleSecurity';

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sendOtp, verifyOtp, registerWithOtp, verifyLoginOtp, isLoading } = useAuthStore();

  const [step, setStep] = useState('phone'); // 'phone' | 'verify'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isNewUser, setIsNewUser] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [resendTimer, setResendTimer] = useState(0);

  const [errorMessage, setErrorMessage] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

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

  // Step 1: Send OTP to mobile
  const handleRequestOtp = async () => {
    setErrorMessage('');
    setSuccessNotice('');

    const cleanPhone = phone.trim().replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length !== 10) {
      setErrorMessage('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    try {
      const res = await sendOtp(cleanPhone);
      const newUserFlag = Boolean(res.isNewUser);
      setIsNewUser(newUserFlag);
      setStep('verify');
      setResendTimer(30);
      setOtp('');
      if (newUserFlag) {
        setSuccessNotice(
          res.message || `Verification OTP sent to +91 ${cleanPhone}. Please enter your details to register.`
        );
      } else {
        setSuccessNotice(`Account already exists for +91 ${cleanPhone}. Login OTP sent!`);
      }
    } catch (err) {
      const msg = err.message || 'Failed to send verification code. Please check your number and try again.';
      setErrorMessage(msg);
    }
  };

  // Step 2: Verify OTP and Register
  const handleVerifyAndRegister = async () => {
    setErrorMessage('');
    setSuccessNotice('');

    const cleanPhone = phone.trim().replace(/[^0-9]/g, '');
    const cleanOtp = otp.trim();
    const cleanName = fullName.trim();

    if (isNewUser) {
      if (!cleanName || cleanName.length < 2) {
        setErrorMessage('Please enter your full name (minimum 2 characters).');
        return;
      }

      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMessage('Please enter a valid email address or leave it blank.');
        return;
      }

      if (password && password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }

      if (!agreeTerms) {
        setErrorMessage('You must agree to the Terms of Service & Privacy Policy.');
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
          fullName: cleanName,
          email: email.trim() || undefined,
          password: password || undefined,
        });
      } else {
        await verifyLoginOtp({
          phone: cleanPhone,
          otp: cleanOtp,
        });
      }
      resetStackAndNavigate(router, '/(patient)/home');
    } catch (err) {
      const msg = err.message || 'Invalid or expired OTP. Please verify and try again.';
      setErrorMessage(msg);
    }
  };

  const handleSkipToHome = () => {
    resetStackAndNavigate(router, '/(patient)/home');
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
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Header */}
        <View style={styles.brandHeader}>
          <Image
            source={require('../../assets/images/emblem-dark.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>Create Patient Account</Text>
          <Text style={styles.brandSubtitle}>
            Join Oshud Wala for fast medicine deliveries, verified doctors, and digital prescriptions
          </Text>
        </View>

        {/* Card Container */}
        <View style={styles.cardContainer}>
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

          {step === 'phone' ? (
            /* Step 1: Phone input */
            <View style={styles.formGroup}>
              <Text style={styles.inputLabel}>Mobile Number</Text>
              <View style={styles.phoneInputRow}>
                <View style={styles.countryCodeBadge}>
                  <Text style={styles.countryCodeText}>+91</Text>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Enter 10-digit mobile number"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={(val) => {
                    setPhone(val.replace(/[^0-9]/g, ''));
                    if (errorMessage) setErrorMessage('');
                  }}
                  editable={!isLoading}
                />
              </View>
              <Text style={styles.helperText}>
                We will send an SMS with a 6-digit verification code.
              </Text>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleRequestOtp}
                disabled={isLoading || phone.length < 10}
                style={[
                  styles.primarySubmitBtn,
                  (isLoading || phone.length < 10) && styles.submitBtnDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Text style={styles.primarySubmitBtnText}>Send Verification OTP</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            /* Step 2: Verification and Profile Info */
            <View style={styles.formGroup}>
              <View style={styles.phoneHeaderRow}>
                <Text style={styles.inputLabel}>Enter 6-Digit OTP</Text>
                <TouchableOpacity
                  onPress={() => {
                    setStep('phone');
                    setErrorMessage('');
                  }}
                  style={styles.changePhoneBtn}
                >
                  <RotateCcw size={12} color={colors.forestPrimary} />
                  <Text style={styles.changePhoneText}>Change Number</Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.otpInput}
                placeholder="• • • • • •"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={(val) => {
                  setOtp(val.replace(/[^0-9]/g, ''));
                  if (errorMessage) setErrorMessage('');
                }}
                editable={!isLoading}
                textAlign="center"
              />

              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Full Name *</Text>
                <TextInput
                  style={styles.standardInput}
                  placeholder="Enter your full name"
                  placeholderTextColor="#94A3B8"
                  value={fullName}
                  onChangeText={setFullName}
                  editable={!isLoading}
                />
              </View>

              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Email Address (Optional)</Text>
                <TextInput
                  style={styles.standardInput}
                  placeholder="your.email@example.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  editable={!isLoading}
                />
              </View>

              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Create Password (Optional, min 6 chars)</Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter account password"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    editable={!isLoading}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeToggleBtn}
                  >
                    {showPassword ? (
                      <EyeOff size={16} color="#64748B" />
                    ) : (
                      <Eye size={16} color="#64748B" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Terms Checkbox */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setAgreeTerms(!agreeTerms)}
                style={styles.termsRow}
              >
                <View style={[styles.checkbox, agreeTerms && styles.checkboxActive]}>
                  {agreeTerms && <CheckCircle2 size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.termsText}>
                  I agree to the <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
                  <Text style={styles.termsLink}>Privacy Policy</Text>
                </Text>
              </TouchableOpacity>

              {/* Resend Timer */}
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
                onPress={handleVerifyAndRegister}
                disabled={isLoading || otp.length < 6 || !fullName.trim()}
                style={[
                  styles.primarySubmitBtn,
                  (isLoading || otp.length < 6 || !fullName.trim()) && styles.submitBtnDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Text style={styles.primarySubmitBtnText}>Complete Registration</Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Footer Navigation Link: Login */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already registered? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
            <Text style={styles.footerLink}>Sign In</Text>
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
  formGroup: {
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
  inputWrapper: {
    marginBottom: 12,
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
  eyeToggleBtn: {
    padding: 10,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#06432F',
    borderColor: '#06432F',
  },
  termsText: {
    flex: 1,
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
  termsLink: {
    color: '#06432F',
    fontWeight: '700',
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
