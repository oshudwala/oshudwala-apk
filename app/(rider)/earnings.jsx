import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  Wallet,
  TrendingUp,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  CheckCircle2,
  Building2,
  DollarSign,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';
import { MOCK_RIDER_STATS } from '../../src/services/mock/mockData';

export default function RiderEarningsScreen() {
  const router = useRouter();
  const { stats } = useRiderStore();

  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('1000');
  const [bankName, setBankName] = useState('bKash Merchant / Personal');
  const [accountNumber, setAccountNumber] = useState('01812345678');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableBalance = stats?.walletBalance || 1820;

  const handleWithdraw = async () => {
    const num = Number(withdrawAmount);
    if (isNaN(num) || num <= 0 || num > availableBalance) {
      Alert.alert('Invalid Amount', `Please enter a valid amount up to ₹${availableBalance}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await riderService.requestWithdrawal(num, { bankName, accountNumber });
      setIsSubmitting(false);
      setWithdrawModalVisible(false);
      Alert.alert(
        'Payout Requested',
        `Your withdrawal request of ₹${num} to ${accountNumber} has been received. Payout will be processed to your account within 24 hours.`
      );
    } catch (e) {
      setIsSubmitting(false);
      Alert.alert('Request Failed', 'Could not submit withdrawal request.');
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="light" backgroundColor={colors.forestDark} />
      <RiderHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>Rider Earnings & Wallet</Text>

        {/* Big Balance Banner */}
        <View style={styles.walletHeroCard}>
          <Text style={styles.walletHeroLabel}>AVAILABLE FOR WITHDRAWAL</Text>
          <Text style={styles.walletHeroVal}>₹{availableBalance}</Text>

          <View style={styles.heroActionRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setWithdrawModalVisible(true)}
              style={styles.withdrawActionBtn}
            >
              <ArrowUpRight size={16} color="#FFFFFF" />
              <Text style={styles.withdrawActionText}>Request Payout</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/(rider)/delivery-history')}
              style={styles.historyActionBtn}
            >
              <Text style={styles.historyActionText}>Trip History</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3 Metric Cards */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <Text style={styles.mLabel}>TODAY</Text>
            <Text style={styles.mVal}>₹{stats?.todayEarnings || 455}</Text>
            <Text style={styles.mSub}>{stats?.todayDeliveries || 7} Deliveries</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.mLabel}>THIS WEEK</Text>
            <Text style={styles.mVal}>₹{stats?.weeklyEarnings || 4120}</Text>
            <Text style={styles.mSub}>Last 7 Days</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.mLabel}>COD IN HAND</Text>
            <Text style={[styles.mVal, { color: '#B45309' }]}>
              ₹{stats?.pendingCodCash || 1240}
            </Text>
            <Text style={styles.mSub}>To Deposit</Text>
          </View>
        </View>

        {/* Recent Transactions List */}
        <View style={styles.txSection}>
          <Text style={styles.txHeading}>Recent Earnings & Deposits</Text>

          {MOCK_RIDER_STATS.recentTransactions.map((tx) => {
            const isEarning = tx.type === 'EARNING';
            return (
              <View key={tx.id} style={styles.txRow}>
                <View style={[styles.txIconCircle, isEarning ? styles.earningBg : styles.debitBg]}>
                  {isEarning ? (
                    <ArrowDownLeft size={16} color="#16875B" />
                  ) : (
                    <ArrowUpRight size={16} color="#B45309" />
                  )}
                </View>
                <View style={styles.txDetails}>
                  <Text style={styles.txTitle}>
                    {isEarning ? `Delivery Fee — ${tx.orderNumber}` : tx.note}
                  </Text>
                  <Text style={styles.txDate}>{tx.date}</Text>
                </View>
                <Text style={[styles.txAmount, isEarning ? styles.txGreen : styles.txAmber]}>
                  {isEarning ? `+₹${tx.amount}` : `₹${tx.amount}`}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Withdrawal Request Modal */}
      <Modal
        visible={withdrawModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWithdrawModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Withdraw Earnings</Text>
              <TouchableOpacity onPress={() => setWithdrawModalVisible(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.availText}>
              Available Balance: <Text style={{ fontWeight: '800' }}>₹{availableBalance}</Text>
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Withdrawal Amount (INR)</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Payout Channel</Text>
              <TextInput
                style={styles.textInput}
                value={bankName}
                onChangeText={setBankName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Account / Mobile Number</Text>
              <TextInput
                style={styles.textInput}
                keyboardType="phone-pad"
                value={accountNumber}
                onChangeText={setAccountNumber}
              />
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleWithdraw}
              disabled={isSubmitting}
              style={styles.confirmWithdrawBtn}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmWithdrawText}>Submit Payout Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDark,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: '#F8FAFC',
    minHeight: '100%',
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 14,
  },
  walletHeroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  walletHeroLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A7C4B8',
    letterSpacing: 0.5,
  },
  walletHeroVal: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  heroActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  withdrawActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestSecondary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  withdrawActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  historyActionBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    justifyContent: 'center',
  },
  historyActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  mLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  mVal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  mSub: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  txSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  txIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  earningBg: {
    backgroundColor: colors.mintLight,
  },
  debitBg: {
    backgroundColor: '#FEF3C7',
  },
  txDetails: {
    flex: 1,
  },
  txTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  txDate: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  txGreen: {
    color: '#16875B',
  },
  txAmber: {
    color: '#B45309',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  availText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 6,
  },
  amountInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestPrimary,
    borderWidth: 1,
    borderColor: '#D8EBDD',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  confirmWithdrawBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  confirmWithdrawText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
