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
  Smartphone,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';

export default function RiderOtpVerificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeDelivery, loadDeliveries } = useRiderStore();

  const [otp, setOtp] = useState('');
  const [paymentMode, setPaymentMode] = useState('COD'); // 'COD' | 'UPI'
  const [cashConfirmed, setCashConfirmed] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const deliveryId = activeDelivery?.deliveryId || activeDelivery?.id;
  const orderAmount = Number(activeDelivery?.orderAmount || 0);

  const handleVerifyOtp = async () => {
    if (!deliveryId) {
      Alert.alert('No Delivery Selected', 'Please select an active delivery first.');
      return;
    }

    const cleanOtp = otp.trim();
    if (!/^[0-9]{4,6}$/.test(cleanOtp)) {
      Alert.alert('Invalid OTP', 'Please enter the 4 to 6 digit OTP provided by the customer.');
      return;
    }

    if (paymentMode === 'COD' && !cashConfirmed) {
      Alert.alert('Cash Collection', 'Please confirm receiving COD cash before completing delivery.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    try {
      await riderService.completeDelivery(deliveryId, cleanOtp, paymentMode);
      await loadDeliveries();
      setVerificationSuccess(true);
    } catch (err) {
      setErrorMessage(
        err?.message || 'OTP verification failed. Please confirm the code with the customer.'
      );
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
            Order #{activeDelivery?.orderNumber || ''} verified via customer OTP.
            {paymentMode === 'COD'
              ? ` Cash of ₹${orderAmount.toFixed(2)} recorded to your COD cash-in-hand ledger.`
              : ' Marked paid via UPI.'}
          </Text>

          <View style={styles.earningsRewardCard}>
            <Text style={styles.earningRewardLabel}>RIDER FEE CREDITED</Text>
            <Text style={styles.earningRewardVal}>+₹{activeDelivery?.riderEarnings || 30}</Text>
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
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Delivery Handover OTP</Text>
        <Text style={styles.subheading}>
          Ask the customer for their delivery verification OTP shown in their Oshud Wala app.
        </Text>

        {/* Order Info */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeader}>Order & Recipient</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Order Number</Text>
            <Text style={styles.infoVal}>{activeDelivery?.orderNumber || 'Not selected'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Recipient Name</Text>
            <Text style={styles.infoVal}>{activeDelivery?.customerName || 'Customer'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Pharmacy Source</Text>
            <Text style={styles.infoVal}>{activeDelivery?.pickupPharmacy || 'Partner Pharmacy'}</Text>
          </View>
        </View>

        {/* Payment Collection Mode */}
        <View style={styles.cashCard}>
          <Text style={styles.cashTitle}>Payment Collection (₹{orderAmount.toFixed(2)})</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              onPress={() => setPaymentMode('COD')}
              style={[styles.modeBtn, paymentMode === 'COD' && styles.modeBtnActive]}
            >
              <Banknote size={15} color={paymentMode === 'COD' ? '#FFFFFF' : '#B45309'} />
              <Text style={[styles.modeText, paymentMode === 'COD' && { color: '#FFFFFF' }]}>
                Cash (COD)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setPaymentMode('UPI')}
              style={[styles.modeBtn, paymentMode === 'UPI' && styles.modeBtnActive]}
            >
              <Smartphone size={15} color={paymentMode === 'UPI' ? '#FFFFFF' : colors.forestPrimary} />
              <Text style={[styles.modeText, paymentMode === 'UPI' && { color: '#FFFFFF' }]}>
                UPI Scan
              </Text>
            </TouchableOpacity>
          </View>

          {paymentMode === 'COD' && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setCashConfirmed(!cashConfirmed)}
              style={styles.checkboxRow}
            >
              <View style={[styles.checkbox, cashConfirmed && styles.checkboxActive]}>
                {cashConfirmed && <Check size={14} color="#FFFFFF" />}
              </View>
              <Text style={styles.checkboxLabel}>
                I confirm collecting ₹{orderAmount.toFixed(2)} physical cash from customer.
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* OTP Input */}
        <View style={styles.otpCard}>
          <Text style={styles.otpLabel}>ENTER CUSTOMER DELIVERY OTP</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="••••"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={(txt) => {
              setOtp(txt.replace(/[^0-9]/g, ''));
              if (errorMessage) setErrorMessage(null);
            }}
            textAlign="center"
          />

          {errorMessage ? (
            <View style={styles.errorRow}>
              <AlertCircle size={15} color="#DC2626" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleVerifyOtp}
            disabled={isVerifying || otp.length < 4}
            style={[
              styles.verifyBtn,
              (isVerifying || otp.length < 4) && { backgroundColor: '#94A3B8' },
            ]}
          >
            {isVerifying ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <ShieldCheck size={18} color="#FFFFFF" />
                <Text style={styles.verifyBtnText}>Verify OTP & Complete Delivery</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FAFCFA' },
  scrollContent: { padding: 16 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  backBtnText: { fontSize: 13, fontWeight: '700', color: colors.forestPrimary },
  heading: { fontSize: 21, fontWeight: '800', color: colors.forestDeep },
  subheading: { fontSize: 12, color: colors.textSecondary, marginTop: 4, marginBottom: 16 },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  cardHeader: { fontSize: 13.5, fontWeight: '800', color: colors.forestDeep, marginBottom: 10 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  infoLabel: { fontSize: 12, color: colors.textSecondary },
  infoVal: { fontSize: 12.5, fontWeight: '700', color: colors.forestDeep },
  cashCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 14,
  },
  cashTitle: { fontSize: 14, fontWeight: '800', color: '#92400E', marginBottom: 10 },
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  modeBtnActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  modeText: { fontSize: 12.5, fontWeight: '800', color: '#78350F' },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#B45309',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: '#16875B', borderColor: '#16875B' },
  checkboxLabel: { flex: 1, fontSize: 12, color: '#78350F', fontWeight: '600' },
  otpCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  otpLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    textAlign: 'center',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  otpInput: {
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    borderRadius: 14,
    paddingVertical: 14,
    fontSize: 26,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: 10,
    backgroundColor: '#FAFCFA',
    marginBottom: 12,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: { flex: 1, fontSize: 12, color: '#DC2626', fontWeight: '600' },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    borderRadius: 14,
  },
  verifyBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  successContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  successCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successTitle: { fontSize: 22, fontWeight: '800', color: colors.forestDeep },
  successSub: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 18 },
  earningsRewardCard: {
    width: '100%',
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginVertical: 20,
  },
  earningRewardLabel: { fontSize: 10.5, fontWeight: '800', color: '#047857' },
  earningRewardVal: { fontSize: 28, fontWeight: '900', color: colors.forestDeep, marginTop: 4 },
  earningRewardSub: { fontSize: 11, color: '#065F46', marginTop: 2 },
  doneBtn: {
    width: '100%',
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  doneBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
