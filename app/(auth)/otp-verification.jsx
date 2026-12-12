import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import colors from '../../src/theme/colors';

export default function OtpVerificationScreen() {
  const router = useRouter();
  const [otp, setOtp] = useState('');

  const handleVerify = () => {
    if (otp.length < 6) {
      Alert.alert('Invalid OTP', 'Please enter a valid 6-digit verification code.');
      return;
    }
    Alert.alert('Verified', 'Verification code confirmed. You may now set a new password.', [
      { text: 'Continue to Sign In', onPress: () => router.replace('/(auth)/login') },
    ]);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <ArrowLeft size={20} color={colors.forestPrimary} />
        <Text style={styles.backBtnText}>Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Enter OTP Code</Text>
      <Text style={styles.subtitle}>We have sent a 6-digit code to your registered contact.</Text>

      <View style={styles.otpInputContainer}>
        <TextInput
          style={styles.otpInput}
          placeholder="••••••"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          maxLength={6}
          value={otp}
          onChangeText={setOtp}
          autoFocus
        />
      </View>

      <TouchableOpacity onPress={handleVerify} style={styles.verifyBtn}>
        <CheckCircle2 size={18} color="#FFFFFF" />
        <Text style={styles.verifyBtnText}>Verify & Proceed</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFCFA',
    padding: 24,
    paddingTop: 60,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 24,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 24,
    lineHeight: 18,
  },
  otpInputContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  otpInput: {
    width: 160,
    height: 54,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    borderRadius: 16,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    color: colors.forestDeep,
    letterSpacing: 10,
  },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    height: 48,
    gap: 8,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
