import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Wallet, TrendingUp, DollarSign, ArrowUpRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';

export const EarningSummaryCard = ({ stats }) => {
  const router = useRouter();

  return (
    <View style={styles.card}>
      {/* Top Banner */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <TrendingUp size={16} color={colors.forestPrimary} />
          <Text style={styles.headerTitle}>Shift Performance</Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.push('/(rider)/earnings')}
          style={styles.detailsBtn}
        >
          <Text style={styles.detailsBtnText}>View Earnings</Text>
          <ArrowUpRight size={13} color={colors.forestPrimary} />
        </TouchableOpacity>
      </View>

      {/* 2x2 Grid of Key Metrics */}
      <View style={styles.grid}>
        {/* Metric 1: Today Earnings */}
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>TODAY'S EARNINGS</Text>
          <Text style={styles.metricValue}>₹{stats?.todayEarnings || 0}</Text>
          <Text style={styles.metricSub}>{stats?.todayDeliveries || 0} Deliveries</Text>
        </View>

        {/* Metric 2: Wallet Balance */}
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>AVAILABLE BALANCE</Text>
          <Text style={[styles.metricValue, { color: colors.forestPrimary }]}>
            ₹{stats?.walletBalance || 0}
          </Text>
          <Text style={styles.metricSub}>Ready for payout</Text>
        </View>

        {/* Metric 3: Pending COD Cash */}
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>CASH IN HAND (COD)</Text>
          <Text style={[styles.metricValue, { color: '#B45309' }]}>
            ₹{stats?.pendingCodCash || 0}
          </Text>
          <Text style={styles.metricSub}>Deposit at hub</Text>
        </View>

        {/* Metric 4: Rider Rating */}
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>SERVICE RATING</Text>
          <Text style={styles.metricValue}>★ {stats?.rating || 4.9}</Text>
          <Text style={styles.metricSub}>Top 5% Rider</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
    paddingBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.2,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
  },
  metricItem: {
    width: '50%',
    paddingRight: 8,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
  },
  metricSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
});

export default EarningSummaryCard;
