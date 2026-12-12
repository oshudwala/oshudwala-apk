import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Alert } from 'react-native';
import { MapPin, Store, Navigation, QrCode, CheckCircle2, Phone, Flag } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useRiderStore from '../../store/useRiderStore';
import { riderService } from '../../services/api/riderService';

export const AssignedOrderCard = ({ delivery }) => {
  const router = useRouter();
  const { setActiveDelivery, loadDeliveries } = useRiderStore();

  const handleAction = (route) => {
    setActiveDelivery(delivery);
    router.push(route);
  };

  const handleMarkArrived = async () => {
    try {
      await riderService.markArrived(delivery.deliveryId || delivery.id);
      await loadDeliveries();
      Alert.alert('Status Updated', 'Customer notified that you have arrived at dropoff!');
    } catch (err) {
      Alert.alert('Notice', err?.message || 'Could not update arrival status.');
    }
  };

  const isPendingPickup =
    delivery.deliveryStatus === 'ASSIGNED' || delivery.pickupStatus === 'PENDING_PICKUP';
  const isInTransit = delivery.deliveryStatus === 'IN_TRANSIT';
  const isDelivered = delivery.deliveryStatus === 'DELIVERED';

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => handleAction('/(rider)/order-details')}
      style={styles.card}
    >
      {/* Top Meta Header */}
      <View style={styles.topMeta}>
        <View style={styles.orderIdGroup}>
          <Text style={styles.orderId}>{delivery.orderNumber}</Text>
          <View style={styles.amountBadge}>
            <Text style={styles.amountText}>
              ₹{delivery.orderAmount} {delivery.paymentMethod || 'COD'}
            </Text>
          </View>
        </View>

        <View style={styles.earningBadge}>
          <Text style={styles.earningText}>+₹{delivery.riderEarnings || 30}</Text>
        </View>
      </View>

      {/* Route Timeline */}
      <View style={styles.routeSection}>
        <View style={styles.stopRow}>
          <View style={styles.stopIconCircle}>
            <Store size={14} color={colors.forestPrimary} />
          </View>
          <View style={styles.stopContent}>
            <Text style={styles.stopLabel}>PICKUP PHARMACY</Text>
            <Text style={styles.stopName}>{delivery.pickupPharmacy}</Text>
            <Text style={styles.stopAddress} numberOfLines={1}>
              {delivery.pickupAddress || 'Partner Pharmacy Hub'}
            </Text>
          </View>
          {delivery.pickupPhone ? (
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${delivery.pickupPhone}`)}
              style={styles.callMiniBtn}
            >
              <Phone size={13} color={colors.forestPrimary} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.connectingLine} />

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
          {delivery.customerPhone ? (
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${delivery.customerPhone}`)}
              style={styles.callMiniBtn}
            >
              <Phone size={13} color="#D97706" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Action Buttons Row */}
      <View style={styles.actionsRow}>
        {isPendingPickup && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setActiveDelivery(delivery);
              router.push({
                pathname: '/rider-pickup-qr',
                params: {
                  deliveryId: delivery.deliveryId || delivery.id,
                  orderId: delivery.orderId || '',
                  orderNumber: delivery.orderNumber || '',
                },
              });
            }}
            style={[styles.btn, styles.primaryBtn]}
          >
            <QrCode size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Scan Pickup QR</Text>
          </TouchableOpacity>
        )}

        {isInTransit && (
          <>
            {delivery.rawDeliveryStatus !== 'ARRIVED' ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleMarkArrived}
                style={[styles.btn, styles.secondaryBtn]}
              >
                <Flag size={14} color={colors.forestPrimary} />
                <Text style={styles.secondaryBtnText}>Arrived</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleAction('/(rider)/navigation')}
                style={[styles.btn, styles.secondaryBtn]}
              >
                <Navigation size={14} color={colors.forestPrimary} />
                <Text style={styles.secondaryBtnText}>Navigate</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleAction('/(rider)/otp-verification')}
              style={[styles.btn, styles.primaryBtn]}
            >
              <CheckCircle2 size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Complete (OTP)</Text>
            </TouchableOpacity>
          </>
        )}

        {isDelivered && (
          <View style={styles.deliveredTag}>
            <CheckCircle2 size={16} color={colors.forestPrimary} />
            <Text style={styles.deliveredTagText}>Delivered & Verified</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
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
  orderIdGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orderId: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  amountBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  amountText: { fontSize: 10.5, fontWeight: '800', color: '#92400E' },
  earningBadge: {
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  earningText: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  routeSection: { marginBottom: 14 },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stopIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropoffIconCircle: { backgroundColor: '#FEF3C7' },
  stopContent: { flex: 1 },
  stopLabel: { fontSize: 9.5, fontWeight: '800', color: colors.textMuted, letterSpacing: 0.4 },
  stopName: { fontSize: 13, fontWeight: '800', color: colors.forestDeep },
  stopAddress: { fontSize: 11.5, color: colors.textSecondary },
  callMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  connectingLine: {
    width: 2,
    height: 16,
    backgroundColor: '#E2E8F0',
    marginLeft: 14,
    marginVertical: 2,
  },
  actionsRow: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtn: { backgroundColor: colors.forestPrimary },
  primaryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: '#F0F8F2',
    borderWidth: 1,
    borderColor: '#C6E7D4',
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.forestPrimary },
  deliveredTag: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingVertical: 9,
    borderRadius: 10,
  },
  deliveredTagText: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
});

export default AssignedOrderCard;
