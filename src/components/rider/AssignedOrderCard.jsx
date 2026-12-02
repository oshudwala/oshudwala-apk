import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MapPin, Store, Navigation, QrCode, CheckCircle2, Phone } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useRiderStore from '../../store/useRiderStore';

export const AssignedOrderCard = ({ delivery }) => {
  const router = useRouter();
  const { setActiveDelivery } = useRiderStore();

  const handleAction = (route) => {
    setActiveDelivery(delivery);
    router.push(route);
  };

  const isPendingPickup = delivery.deliveryStatus === 'ASSIGNED' || delivery.pickupStatus === 'PENDING_PICKUP';
  const isInTransit = delivery.deliveryStatus === 'IN_TRANSIT';
  const isDelivered = delivery.deliveryStatus === 'DELIVERED';

  return (
    <View style={styles.card}>
      {/* Top Meta Header */}
      <View style={styles.topMeta}>
        <View style={styles.orderIdGroup}>
          <Text style={styles.orderId}>{delivery.orderNumber}</Text>
          <View style={styles.amountBadge}>
            <Text style={styles.amountText}>₹{delivery.orderAmount} COD</Text>
          </View>
        </View>

        <View style={styles.earningBadge}>
          <Text style={styles.earningText}>+₹{delivery.riderEarnings}</Text>
        </View>
      </View>

      {/* Route Timeline: Pickup & Dropoff */}
      <View style={styles.routeSection}>
        {/* Step 1: Pickup Pharmacy */}
        <View style={styles.stopRow}>
          <View style={styles.stopIconCircle}>
            <Store size={14} color={colors.forestPrimary} />
          </View>
          <View style={styles.stopContent}>
            <Text style={styles.stopLabel}>PICKUP PHARMACY</Text>
            <Text style={styles.stopName}>{delivery.pickupPharmacy}</Text>
            <Text style={styles.stopAddress} numberOfLines={1}>
              {delivery.pickupAddress}
            </Text>
          </View>
        </View>

        {/* Connecting Line */}
        <View style={styles.connectingLine} />

        {/* Step 2: Customer Dropoff */}
        <View style={styles.stopRow}>
          <View style={[styles.stopIconCircle, styles.dropoffIconCircle]}>
            <MapPin size={14} color="#D97706" />
          </View>
          <View style={styles.stopContent}>
            <Text style={styles.stopLabel}>CUSTOMER DROPOFF</Text>
            <Text style={styles.stopName}>{delivery.customerName}</Text>
            <Text style={styles.stopAddress} numberOfLines={1}>
              {delivery.dropoffAddress}
            </Text>
          </View>
        </View>
      </View>

      {/* Action Buttons Row */}
      <View style={styles.actionsRow}>
        {isPendingPickup && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleAction('/(rider)/qr-scanner')}
            style={[styles.btn, styles.primaryBtn]}
          >
            <QrCode size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Scan Pickup QR</Text>
          </TouchableOpacity>
        )}

        {isInTransit && (
          <>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleAction('/(rider)/navigation')}
              style={[styles.btn, styles.secondaryBtn]}
            >
              <Navigation size={15} color={colors.forestPrimary} />
              <Text style={styles.secondaryBtnText}>Navigate</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleAction('/(rider)/otp-verification')}
              style={[styles.btn, styles.primaryBtn]}
            >
              <CheckCircle2 size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Complete Delivery (OTP)</Text>
            </TouchableOpacity>
          </>
        )}

        {isDelivered && (
          <View style={styles.deliveredTag}>
            <CheckCircle2 size={16} color={colors.forestPrimary} />
            <Text style={styles.deliveredTagText}>Delivered & Cash Collected</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
    paddingBottom: 10,
  },
  orderIdGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  amountBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  amountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  earningBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  earningText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  routeSection: {
    marginVertical: 4,
    position: 'relative',
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stopIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropoffIconCircle: {
    backgroundColor: '#FEF3C7',
  },
  stopContent: {
    flex: 1,
  },
  stopLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  stopName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMain,
    marginTop: 1,
  },
  stopAddress: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  connectingLine: {
    width: 2,
    height: 16,
    backgroundColor: '#D1E5D8',
    marginLeft: 13,
    marginVertical: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  primaryBtn: {
    backgroundColor: colors.forestPrimary,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  secondaryBtnText: {
    color: colors.forestPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  deliveredTag: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mintSoft,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },
  deliveredTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
});

export default AssignedOrderCard;
