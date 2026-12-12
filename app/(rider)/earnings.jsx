import React, { useState, useEffect } from 'react';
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
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Wallet,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import useRiderStore from '../../src/store/useRiderStore';
import useAuthStore from '../../src/store/useAuthStore';
import { riderService } from '../../src/services/api/riderService';
import { StatusBadge } from '../../src/components/workspace';

export default function RiderEarningsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { stats, wallet, withdrawals, loadDeliveries, isLoading } = useRiderStore();

  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('UPI'); // 'UPI' | 'OFFLINE_CASH'
  const [upiId, setUpiId] = useState(
    user?.phone ? `${String(user.phone).replace(/[^0-9]/g, '').slice(-10)}@upi` : ''
  );
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadDeliveries();
  }, []);

  const availableBalance = Number(stats?.walletBalance || 0);
  const transactions = Array.isArray(wallet?.transactions) ? wallet.transactions : [];

  const handleWithdraw = async () => {
    const num = Number(withdrawAmount);
    if (isNaN(num) || num < 1 || num > availableBalance) {
      Alert.alert(
        'Invalid Amount',
        `Please enter a valid amount between ₹1 and ₹${availableBalance.toFixed(2)}.`
      );
      return;
    }

    if (payoutMethod === 'UPI' && !upiId.trim()) {
      Alert.alert('UPI ID Required', 'Please provide your UPI ID for payout.');
      return;
    }

    setIsSubmitting(true);
    try {
      await riderService.requestWithdrawal({
        amount: num,
        method: payoutMethod,
        upiId: payoutMethod === 'UPI' ? upiId : undefined,
        note: note || `Rider withdrawal via ${payoutMethod}`,
      });
      await loadDeliveries();
      setWithdrawModalVisible(false);
      setWithdrawAmount('');
      setNote('');
      Alert.alert(
        'Payout Requested',
        `Your withdrawal request for ₹${num.toFixed(2)} (${payoutMethod}) has been submitted for Admin approval.`
      );
    } catch (e) {
      Alert.alert('Request Failed', e?.message || 'Could not submit withdrawal request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
          />
        }
      >
        <Text style={styles.heading}>Rider Earnings & Wallet</Text>

        {/* Big Balance Banner */}
        <View style={styles.walletHeroCard}>
          <Text style={styles.walletHeroLabel}>AVAILABLE FOR WITHDRAWAL</Text>
          <Text style={styles.walletHeroVal}>₹{availableBalance.toFixed(2)}</Text>
          {stats?.heldBalance > 0 && (
            <Text style={styles.heldText}>
              Pending Admin Verification: ₹{Number(stats.heldBalance).toFixed(2)}
            </Text>
          )}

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
            <Text style={styles.mVal}>₹{stats?.todayEarnings || 0}</Text>
            <Text style={styles.mSub}>{stats?.todayDeliveries || 0} Deliveries</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.mLabel}>THIS MONTH</Text>
            <Text style={styles.mVal}>₹{stats?.monthlyEarnings || 0}</Text>
            <Text style={styles.mSub}>{stats?.monthlyDeliveries || 0} Trips</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.mLabel}>COD IN HAND</Text>
            <Text style={[styles.mVal, { color: '#B45309' }]}>
              ₹{Number(stats?.pendingCodCash || 0).toFixed(0)}
            </Text>
            <Text style={styles.mSub}>To Deposit</Text>
          </View>
        </View>

        {/* Withdrawal Requests */}
        {withdrawals.length > 0 && (
          <View style={styles.txSection}>
            <Text style={styles.txHeading}>Withdrawal Requests ({withdrawals.length})</Text>
            {withdrawals.map((w) => (
              <View key={w.id} style={styles.txRow}>
                <View style={styles.txDetails}>
                  <Text style={styles.txTitle}>
                    {w.payoutDetails?.method || 'PAYOUT'} •{' '}
                    {w.payoutDetails?.upiId || 'Hub Cash'}
                  </Text>
                  <Text style={styles.txDate}>
                    {w.requestedAt ? new Date(w.requestedAt).toLocaleDateString('en-IN') : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.txAmount}>
                    ₹{((w.amountPaise || 0) / 100).toFixed(2)}
                  </Text>
                  <StatusBadge status={w.status} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Wallet Ledger Transactions */}
        <View style={[styles.txSection, { marginTop: 14 }]}>
          <Text style={styles.txHeading}>Wallet Transactions</Text>
          {transactions.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 20, gap: 6 }}>
              <Wallet size={28} color="#94A3B8" />
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Complete deliveries (₹30/order) to view wallet earnings here.
              </Text>
            </View>
          ) : (
            transactions.map((tx) => {
              const isCredit = Number(tx.amountPaise || 0) > 0;
              return (
                <View key={tx.id} style={styles.txRow}>
                  <View style={[styles.txIconCircle, isCredit ? styles.earningBg : styles.debitBg]}>
                    {isCredit ? (
                      <ArrowDownLeft size={16} color="#16875B" />
                    ) : (
                      <ArrowUpRight size={16} color="#B45309" />
                    )}
                  </View>
                  <View style={styles.txDetails}>
                    <Text style={styles.txTitle}>
                      {tx.description || String(tx.type || 'WALLET_TX').replace(/_/g, ' ')}
                    </Text>
                    <Text style={styles.txDate}>
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-IN') : ''}
                    </Text>
                  </View>
                  <Text style={[styles.txAmount, isCredit ? styles.txGreen : styles.txAmber]}>
                    {isCredit ? '+' : '-'}₹{(Math.abs(Number(tx.amountPaise || 0)) / 100).toFixed(2)}
                  </Text>
                </View>
              );
            })
          )}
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
              <Text style={styles.modalTitle}>Request Payout Withdrawal</Text>
              <TouchableOpacity onPress={() => setWithdrawModalVisible(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Payout Method</Text>
            <View style={styles.methodRow}>
              {[
                { id: 'UPI', label: 'UPI Transfer' },
                { id: 'OFFLINE_CASH', label: 'Offline Hub Cash' },
              ].map((m) => (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => setPayoutMethod(m.id)}
                  style={[styles.methodBtn, payoutMethod === m.id && styles.methodBtnActive]}
                >
                  <Text
                    style={[
                      styles.methodBtnText,
                      payoutMethod === m.id && { color: '#FFFFFF' },
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>
              Withdrawal Amount (Max ₹{availableBalance.toFixed(2)})
            </Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder="e.g. 150"
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
            />

            {payoutMethod === 'UPI' && (
              <>
                <Text style={styles.fieldLabel}>UPI ID</Text>
                <TextInput
                  style={styles.input}
                  placeholder="yourname@upi"
                  autoCapitalize="none"
                  value={upiId}
                  onChangeText={setUpiId}
                />
              </>
            )}

            <Text style={styles.fieldLabel}>Note (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Weekly payout"
              value={note}
              onChangeText={setNote}
            />

            <TouchableOpacity
              onPress={handleWithdraw}
              disabled={isSubmitting}
              style={styles.submitWithdrawBtn}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitWithdrawText}>Submit Payout Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.forestDark },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: '#F8FAFC',
    minHeight: '100%',
  },
  heading: { fontSize: 20, fontWeight: '800', color: colors.forestDeep, marginBottom: 14 },
  walletHeroCard: {
    backgroundColor: colors.forestDeep,
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
  },
  walletHeroLabel: { fontSize: 10.5, fontWeight: '800', color: '#A7F3D0', letterSpacing: 0.5 },
  walletHeroVal: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginTop: 4 },
  heldText: { fontSize: 11, color: '#FDE68A', marginTop: 4, fontWeight: '600' },
  heroActionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  withdrawActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16875B',
    paddingVertical: 11,
    borderRadius: 12,
  },
  withdrawActionText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  historyActionBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 12,
  },
  historyActionText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  metricsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  mLabel: { fontSize: 9.5, fontWeight: '800', color: colors.textMuted },
  mVal: { fontSize: 17, fontWeight: '900', color: colors.forestDeep, marginTop: 4 },
  mSub: { fontSize: 10.5, color: colors.textSecondary, marginTop: 2 },
  txSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  txHeading: { fontSize: 14, fontWeight: '800', color: colors.forestDeep, marginBottom: 10 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  txIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earningBg: { backgroundColor: '#DCFCE7' },
  debitBg: { backgroundColor: '#FEF3C7' },
  txDetails: { flex: 1 },
  txTitle: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  txDate: { fontSize: 10.5, color: colors.textSecondary, marginTop: 1 },
  txAmount: { fontSize: 13, fontWeight: '800', color: colors.forestDeep },
  txGreen: { color: '#16875B' },
  txAmber: { color: '#B45309' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDeep },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMain, marginTop: 10, marginBottom: 5 },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  methodBtnActive: { backgroundColor: colors.forestPrimary },
  methodBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  input: {
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  submitWithdrawBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 16,
  },
  submitWithdrawText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
