import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Wallet, Coins, ArrowUpRight, ArrowDownLeft, Gift } from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { walletService } from '../../../src/services/api/walletService';

export default function WalletScreen() {
  const router = useRouter();
  const [balanceData, setBalanceData] = useState({ balance: 1820, coins: 350 });

  useEffect(() => {
    walletService.getBalance().then(setBalanceData);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Oshud Wala Wallet</Text>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceRow}>
            <View>
              <Text style={styles.balanceLabel}>TOTAL BALANCE</Text>
              <Text style={styles.balanceValue}>₹{balanceData.balance}</Text>
            </View>
            <View style={styles.coinBadge}>
              <Coins size={16} color="#D97706" />
              <Text style={styles.coinCount}>{balanceData.coins} Coins</Text>
            </View>
          </View>

          <View style={styles.rateInfoRow}>
            <Gift size={14} color={colors.forestPrimary} />
            <Text style={styles.rateInfoText}>
              10 Coins = ₹1. Use coins to discount medicine deliveries at checkout.
            </Text>
          </View>
        </View>

        {/* Transaction History */}
        <View style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>Transaction History</Text>

          <View style={styles.txItem}>
            <View style={styles.txIconCredit}>
              <ArrowDownLeft size={16} color="#16875B" />
            </View>
            <View style={styles.txInfo}>
              <Text style={styles.txTitle}>Referral Reward Bonus</Text>
              <Text style={styles.txDate}>15 Nov 2026, 04:30 PM</Text>
            </View>
            <Text style={styles.txAmountCredit}>+50 Coins</Text>
          </View>

          <View style={styles.txItem}>
            <View style={styles.txIconDebit}>
              <ArrowUpRight size={16} color="#EF4444" />
            </View>
            <View style={styles.txInfo}>
              <Text style={styles.txTitle}>Order Checkout Discount</Text>
              <Text style={styles.txDate}>12 Nov 2026, 01:15 PM</Text>
            </View>
            <Text style={styles.txAmountDebit}>-₹15</Text>
          </View>

          <View style={styles.txItem}>
            <View style={styles.txIconCredit}>
              <ArrowDownLeft size={16} color="#16875B" />
            </View>
            <View style={styles.txInfo}>
              <Text style={styles.txTitle}>Welcome Onboarding Bonus</Text>
              <Text style={styles.txDate}>10 Nov 2026, 10:00 AM</Text>
            </View>
            <Text style={styles.txAmountCredit}>+100 Coins</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    backgroundColor: colors.surfaceBg,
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
    marginBottom: 14,
  },
  balanceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 16,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  balanceLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  balanceValue: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  coinCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  rateInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.mintSoft,
    padding: 10,
    borderRadius: 12,
  },
  rateInfoText: {
    fontSize: 11,
    color: colors.forestDark,
    flex: 1,
  },
  transactionsSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  txIconCredit: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txIconDebit: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txInfo: {
    flex: 1,
  },
  txTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  txDate: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 2,
  },
  txAmountCredit: {
    fontSize: 13,
    fontWeight: '800',
    color: '#16875B',
  },
  txAmountDebit: {
    fontSize: 13,
    fontWeight: '800',
    color: '#EF4444',
  },
});
