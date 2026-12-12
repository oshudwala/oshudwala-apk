import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Gift,
  Wallet as WalletIcon,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import Header from '../src/components/common/Header';
import { walletService } from '../src/services/api/walletService';

export default function WalletScreen() {
  const router = useRouter();
  const [balanceData, setBalanceData] = useState({
    balance: 0,
    coins: 0,
    rupeeValue: 0,
    entries: [],
    walletTransactions: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchWallet = useCallback(async () => {
    try {
      const data = await walletService.getBalance();
      setBalanceData(data);
    } catch (err) {
      console.warn('Wallet fetch error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWallet();
  };

  const entries = Array.isArray(balanceData.entries) ? balanceData.entries : [];

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
          />
        }
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.headerRow}>
          <Text style={styles.heading}>Oshud Coins & Wallet</Text>
          <TouchableOpacity
            onPress={() => router.push('/(patient)/refers')}
            style={styles.referPill}
          >
            <Gift size={13} color={colors.forestPrimary} />
            <Text style={styles.referPillText}>Refer & Earn</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loaderText}>Syncing wallet & Oshud Coins...</Text>
          </View>
        ) : (
          <>
            {/* Balance Card */}
            <View style={styles.balanceCard}>
              <View style={styles.balanceRow}>
                <View>
                  <Text style={styles.balanceLabel}>OSHUDS COINS VALUE</Text>
                  <Text style={styles.balanceValue}>
                    â‚¹{Number(balanceData.rupeeValue || 0).toFixed(2)}
                  </Text>
                  <Text style={styles.walletSub}>
                    Wallet Balance: â‚¹{Number(balanceData.balance || 0).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.coinBadge}>
                  <Coins size={16} color="#D97706" />
                  <Text style={styles.coinCount}>
                    {Number(balanceData.coins || 0).toLocaleString('en-IN')} Coins
                  </Text>
                </View>
              </View>

              <View style={styles.rateInfoRow}>
                <Gift size={14} color={colors.forestPrimary} />
                <Text style={styles.rateInfoText}>
                  100 Oshud Coins = â‚¹1.00. Redeem coins at checkout or earn 5,000 Coins per referral!
                </Text>
              </View>
            </View>

            {/* Transaction History */}
            <View style={styles.transactionsSection}>
              <Text style={styles.sectionTitle}>Coin Ledger & Transactions</Text>

              {entries.length === 0 ? (
                <View style={styles.emptyBox}>
                  <WalletIcon size={32} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No transactions yet</Text>
                  <Text style={styles.emptySub}>
                    Place medicine orders above â‚¹299 or refer friends to earn Oshud Coins.
                  </Text>
                </View>
              ) : (
                entries.map((entry) => {
                  const isCredit = Number(entry.amount) > 0;
                  const dateStr = entry.createdAt
                    ? new Date(entry.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  return (
                    <View key={entry.id} style={styles.txItem}>
                      <View style={isCredit ? styles.txIconCredit : styles.txIconDebit}>
                        {isCredit ? (
                          <ArrowDownLeft size={16} color="#16875B" />
                        ) : (
                          <ArrowUpRight size={16} color="#EF4444" />
                        )}
                      </View>
                      <View style={styles.txInfo}>
                        <Text style={styles.txTitle}>
                          {String(entry.type || 'COIN_TRANSACTION').replace(/_/g, ' ')}
                        </Text>
                        <Text style={styles.txDate}>{dateStr}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={isCredit ? styles.txAmountCredit : styles.txAmountDebit}>
                          {isCredit ? `+${entry.amount}` : entry.amount} Coins
                        </Text>
                        <Text style={styles.txRupee}>
                          (â‚¹{(Math.abs(Number(entry.amount)) / 100).toFixed(2)})
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
    backgroundColor: colors.surfaceBg,
    flexGrow: 1,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  backBtnText: { fontSize: 13, fontWeight: '700', color: colors.forestPrimary },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: { fontSize: 21, fontWeight: '800', color: colors.forestDeep },
  referPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  referPillText: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  loaderBox: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 12, color: colors.textSecondary },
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
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  balanceLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  balanceValue: { fontSize: 28, fontWeight: '900', color: colors.forestDeep, marginTop: 2 },
  walletSub: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginTop: 2 },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  coinCount: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  rateInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.mintSoft,
    padding: 10,
    borderRadius: 12,
  },
  rateInfoText: { fontSize: 11, color: colors.forestDark, flex: 1, lineHeight: 16 },
  transactionsSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDeep, marginBottom: 12 },
  emptyBox: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: colors.forestDark },
  emptySub: { fontSize: 11.5, color: colors.textSecondary, textAlign: 'center', lineHeight: 16 },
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
  txInfo: { flex: 1 },
  txTitle: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  txDate: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
  txAmountCredit: { fontSize: 13, fontWeight: '800', color: '#16875B' },
  txAmountDebit: { fontSize: 13, fontWeight: '800', color: '#EF4444' },
  txRupee: { fontSize: 10, color: colors.textSecondary },
});

