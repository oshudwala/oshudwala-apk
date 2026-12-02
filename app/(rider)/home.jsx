import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  Bike,
  QrCode,
  Navigation,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import EarningSummaryCard from '../../src/components/rider/EarningSummaryCard';
import AssignedOrderCard from '../../src/components/rider/AssignedOrderCard';
import useRiderStore from '../../src/store/useRiderStore';

export default function RiderHomeScreen() {
  const router = useRouter();
  const { isOnline, deliveries, stats, loadDeliveries, isLoading } = useRiderStore();

  useEffect(() => {
    loadDeliveries();
  }, []);

  const activeDeliveries = deliveries.filter((d) => d.deliveryStatus !== 'DELIVERED');

  return (
    <View style={styles.safeArea}>
      <StatusBar style="light" backgroundColor={colors.forestDark} />
      <RiderHeader />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Offline Warning Banner */}
        {!isOnline && (
          <View style={styles.offlineBanner}>
            <AlertCircle size={18} color="#9A3412" />
            <Text style={styles.offlineBannerText}>
              You are currently OFFLINE. Switch status to Online in header to receive new medicine delivery requests.
            </Text>
          </View>
        )}

        {/* Shift Performance Summary */}
        <EarningSummaryCard stats={stats} />

        {/* Quick Operational Shortcuts */}
        <View style={styles.shortcutsRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(rider)/qr-scanner')}
            style={styles.shortcutBtn}
          >
            <View style={styles.shortcutIcon}>
              <QrCode size={20} color={colors.forestPrimary} />
            </View>
            <Text style={styles.shortcutLabel}>Scan QR</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(rider)/navigation')}
            style={styles.shortcutBtn}
          >
            <View style={styles.shortcutIcon}>
              <Navigation size={20} color={colors.forestPrimary} />
            </View>
            <Text style={styles.shortcutLabel}>Live Map</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(rider)/otp-verification')}
            style={styles.shortcutBtn}
          >
            <View style={styles.shortcutIcon}>
              <CheckCircle2 size={20} color={colors.forestPrimary} />
            </View>
            <Text style={styles.shortcutLabel}>Verify OTP</Text>
          </TouchableOpacity>
        </View>

        {/* Active Assigned Deliveries */}
        <View style={styles.deliveriesSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderLeft}>
              <Bike size={18} color={colors.forestPrimary} />
              <Text style={styles.sectionTitle}>
                Active Deliveries ({activeDeliveries.length})
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(rider)/assigned-orders')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {activeDeliveries.length === 0 ? (
            <View style={styles.emptyCard}>
              <Clock size={36} color="#94A3B8" />
              <Text style={styles.emptyTitle}>No Pending Deliveries</Text>
              <Text style={styles.emptySub}>
                Keep your status Online. New dispatch assignments in Durgapur central hub will alert you immediately.
              </Text>
            </View>
          ) : (
            activeDeliveries.map((delivery) => (
              <AssignedOrderCard key={delivery.id} delivery={delivery} />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDark,
  },
  scrollContent: {
    backgroundColor: '#F8FAFC',
    paddingBottom: 30,
    minHeight: '100%',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFEDD5',
    margin: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  offlineBannerText: {
    fontSize: 12,
    color: '#9A3412',
    flex: 1,
    fontWeight: '600',
    lineHeight: 16,
  },
  shortcutsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 16,
  },
  shortcutBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  shortcutIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  shortcutLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  deliveriesSection: {
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forestDark,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
});
