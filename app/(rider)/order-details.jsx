import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Store,
  MapPin,
  Phone,
  QrCode,
  Navigation,
  CheckCircle2,
  Banknote,
  Clock,
  ShieldCheck,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import useRiderStore from '../../src/store/useRiderStore';

export default function RiderOrderDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeDelivery } = useRiderStore();

  const isPendingPickup =
    activeDelivery?.deliveryStatus === 'ASSIGNED' || activeDelivery?.pickupStatus === 'PENDING_PICKUP';
  const isInTransit = activeDelivery?.deliveryStatus === 'IN_TRANSIT';
  const isDelivered = activeDelivery?.deliveryStatus === 'DELIVERED';

  const handleCall = (phone) => {
    if (phone) Linking.openURL(`tel:${phone}`);
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 30 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.orderHead}>
          <Text style={styles.orderId}>{activeDelivery?.orderNumber || 'Delivery Order'}</Text>
          <View style={styles.statusTag}>
            <Text style={styles.statusText}>{activeDelivery?.deliveryStatus || 'ASSIGNED'}</Text>
          </View>
        </View>

        {/* Pickup Pharmacy Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Store size={18} color={colors.forestPrimary} />
            <Text style={styles.cardTitle}>1. Pickup Pharmacy</Text>
          </View>
          <Text style={styles.pharmacyName}>{activeDelivery?.pickupPharmacy || 'Partner Pharmacy'}</Text>
          <Text style={styles.pharmacyAddress}>{activeDelivery?.pickupAddress || ''}</Text>

          <View style={styles.actionRow}>
            {activeDelivery?.pickupPhone ? (
              <TouchableOpacity
                onPress={() => handleCall(activeDelivery.pickupPhone)}
                style={styles.actionBtnSecondary}
              >
                <Phone size={14} color={colors.forestPrimary} />
                <Text style={styles.actionBtnSecText}>Call Pharmacy</Text>
              </TouchableOpacity>
            ) : null}

            {isPendingPickup && (
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/rider-pickup-qr',
                    params: {
                      deliveryId: activeDelivery?.deliveryId || activeDelivery?.id || '',
                      orderId: activeDelivery?.orderId || '',
                      orderNumber: activeDelivery?.orderNumber || '',
                    },
                  })
                }
                style={styles.actionBtnPrimary}
              >
                <QrCode size={14} color="#FFFFFF" />
                <Text style={styles.actionBtnPrimText}>Scan Pickup QR</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Customer Dropoff Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <MapPin size={18} color="#D97706" />
            <Text style={styles.cardTitle}>2. Customer Dropoff</Text>
          </View>
          <Text style={styles.customerName}>{activeDelivery?.customerName || 'Customer'}</Text>
          <Text style={styles.customerAddress}>{activeDelivery?.dropoffAddress || ''}</Text>

          {activeDelivery?.deliveryInstructions ? (
            <View style={styles.instructionsContainer}>
              <Text style={styles.instructionsLabel}>Dropoff Instructions:</Text>
              <Text style={styles.instructionsText}>"{activeDelivery.deliveryInstructions}"</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {activeDelivery?.customerPhone ? (
              <TouchableOpacity
                onPress={() => handleCall(activeDelivery.customerPhone)}
                style={styles.actionBtnSecondary}
              >
                <Phone size={14} color={colors.forestPrimary} />
                <Text style={styles.actionBtnSecText}>Call Customer</Text>
              </TouchableOpacity>
            ) : null}

            {isInTransit && (
              <TouchableOpacity
                onPress={() => router.push('/(rider)/otp-verification')}
                style={styles.actionBtnPrimary}
              >
                <CheckCircle2 size={14} color="#FFFFFF" />
                <Text style={styles.actionBtnPrimText}>Verify OTP</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Financials & Payout Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Banknote size={18} color="#16875B" />
            <Text style={styles.cardTitle}>Payment & Cash Collection</Text>
          </View>
          <View style={styles.financeLine}>
            <Text style={styles.financeLabel}>Payment Mode</Text>
            <Text style={styles.financeVal}>{activeDelivery?.paymentMethod || 'COD'}</Text>
          </View>
          <View style={styles.financeLine}>
            <Text style={styles.financeLabel}>Amount to Collect</Text>
            <Text style={[styles.financeVal, { color: '#B45309', fontWeight: '800' }]}>
              ₹{Number(activeDelivery?.orderAmount || 0).toFixed(2)}
            </Text>
          </View>
          <View style={styles.financeLine}>
            <Text style={styles.financeLabel}>Your Delivery Commission</Text>
            <Text style={[styles.financeVal, { color: colors.forestPrimary, fontWeight: '800' }]}>
              +₹{activeDelivery?.riderEarnings || 30}
            </Text>
          </View>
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
    padding: 16,
    backgroundColor: '#F8FAFC',
    minHeight: '100%',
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
  orderHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  orderId: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  statusTag: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  pharmacyName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forestDark,
  },
  pharmacyAddress: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forestDark,
  },
  customerAddress: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  instructionsContainer: {
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#FEF3C7',
  },
  instructionsLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  instructionsText: {
    fontSize: 11,
    color: '#92400E',
    marginTop: 2,
    fontStyle: 'italic',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mintSoft,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  actionBtnSecText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  actionBtnPrimText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  financeLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  financeLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  financeVal: {
    fontSize: 12,
    color: colors.textMain,
  },
});
