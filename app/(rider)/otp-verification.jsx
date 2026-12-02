import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Banknote,
  AlertCircle,
  Check,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';

export default function RiderOtpVerificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeDelivery, updateDeliveryStatus } = useRiderStore();

  const [otp, setOtp] = useState('');
  const [cashCollected, setCashCollected] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const orderAmount = activeDelivery?.orderAmount || 435;
  const expectedOtp = activeDelivery?.requiredOtp || '4892';

  const handleVerifyOtp = async () => {
    if (otp.length < 4) {
      Alert.alert('Incomplete OTP', 'Please enter the 4-digit code provided by the customer.');
      return;
    }

    if (!cashCollected) {
      Alert.alert('Cash Collection', 'Please confirm cash collection before completing delivery.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    try {
      const res = await riderService.verifyDeliveryOtp(otp, activeDelivery?.id || 'RD-9021');
      if (res.verified) {
        setVerificationSuccess(true);
        if (activeDelivery) {
          updateDeliveryStatus(activeDelivery.id, 'DELIVERED');
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Verification failed. Please re-check OTP with customer.');
    } finally {
      setIsVerifying(false);
    }
  };

  if (verificationSuccess) {
    return (
      <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 24) }]}>
        <StatusBar style="dark" />
        <View style={[styles.successContainer, { paddingBottom: 24 + insets.bottom }]}>
          <View style={styles.successCircle}>
            <CheckCircle2 size={54} color="#16875B" />
          </View>
          <Text style={styles.successTitle}>Delivery Completed!</Text>
          <Text style={styles.successSub}>
            Order #{activeDelivery?.orderNumber || 'OSH-2026-7821'} verified. Cash of ₹{orderAmount} recorded to your shift COD deposit balance.
          </Text>

          <View style={styles.earningsRewardCard}>
            <Text style={styles.earningRewardLabel}>RIDER COMMISSION EARNED</Text>
            <Text style={styles.earningRewardVal}>+₹{activeDelivery?.riderEarnings || 65}</Text>
            <Text style={styles.earningRewardSub}>Credited to your Oshud Wala Rider Wallet</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace('/(rider)/home')}
            style={styles.doneBtn}
          >
            <Text style={styles.doneBtnText}>Back to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 24) }]}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 30 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back to Navigation</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Delivery Confirmation</Text>
        <Text style={styles.subheading}>
          Verify the 4-digit OTP provided by the customer to confirm hand-off and complete the delivery.
        </Text>

        {/* Order & Recipient Info */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeader}>Order & Recipient</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Order Number</Text>
            <Text style={styles.infoVal}>{activeDelivery?.orderNumber || 'OSH-2026-7821'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Recipient Name</Text>
            <Text style={styles.infoVal}>{activeDelivery?.customerName || 'Customer'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Pharmacy Source</Text>
            <Text style={styles.infoVal}>{activeDelivery?.pickupPharmacy || 'MedPlus Pharmacy'}</Text>
          </View>
        </View>

        {/* Cash Collection Confirmation */}
        <View style={styles.cashCard}>
          <View style={styles.cashHeader}>
            <Banknote size={20} color="#B45309" />
            <Text style={styles.cashTitle}>Cash to Collect (COD)</Text>
          </View>
          <Text style={styles.cashAmount}>₹{orderAmount}</Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setCashCollected(!cashCollected)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkbox, cashCollected && styles.checkboxActive]}>
              {cashCollected && <Check size={14} color="#FFFFFF" />}
            </View>
            <Text style={styles.checkboxLabel}>
              I confirm receiving ₹{orderAmount} cash in hand from the customer.
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4-Digit OTP Input */}
        <View style={styles.otpCard}>
          <Text style={styles.otpLabel}>ENTER CUSTOMER 4-DIGIT CODE</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="••••"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
            value={otp}
            onChangeText={(val) => {
              setOtp(val);
              if (errorMessage) setErrorMessage(null);
            }}
          />

          <View style={styles.hintBox}>
            <Text style={styles.hintText}>
              Hint for dev testing: Expected Customer OTP is <Text style={{ fontWeight: '800' }}>{expectedOtp}</Text>
            </Text>
          </View>

          {errorMessage && (
            <View style={styles.errorRow}>
              <AlertCircle size={14} color="#EF4444" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleVerifyOtp}
          disabled={isVerifying}
          style={styles.verifyBtn}
        >
          {isVerifying ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <CheckCircle2 size={18} color="#FFFFFF" />
              <Text style={styles.verifyBtnText}>Verify OTP & Complete Delivery</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: '#F8FAFC',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 16,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  cardHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  infoVal: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  cashCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    marginBottom: 14,
  },
  cashHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  cashTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  cashAmount: {
    fontSize: 28,
    fontWeight: '900',
    color: '#92400E',
    marginBottom: 12,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#D97706',
  },
  checkboxLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
    flex: 1,
    lineHeight: 15,
  },
  otpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginBottom: 18,
  },
  otpLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  otpInput: {
    width: 170,
    height: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.forestPrimary,
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    color: colors.forestDark,
    letterSpacing: 10,
    backgroundColor: colors.mintSoft,
    marginBottom: 10,
  },
  hintBox: {
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 4,
  },
  hintText: {
    fontSize: 11,
    color: colors.forestPrimary,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '600',
  },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    height: 50,
    gap: 8,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  successContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 8,
  },
  successSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  earningsRewardCard: {
    backgroundColor: colors.mintSoft,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: colors.mintLight,
    marginBottom: 24,
  },
  earningRewardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.5,
  },
  earningRewardVal: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.forestDeep,
    marginVertical: 4,
  },
  earningRewardSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  doneBtn: {
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
