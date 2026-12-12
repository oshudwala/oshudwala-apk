import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Bike,
  Package,
  TrendingUp,
  Coins,
  Wallet,
  Building2,
  MapPin,
  Phone,
  QrCode,
  KeyRound,
  ChevronRight,
  Clock,
  Receipt,
  CheckCircle2,
  RefreshCw,
  XCircle,
  Edit3,
  Navigation,
  IndianRupee,
  X,
  User,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import useRiderStore from '../../src/store/useRiderStore';
import useAuthStore from '../../src/store/useAuthStore';
import riderService from '../../src/services/api/riderService';

const RIDER_CANCEL_REASONS = [
  'Customer unreachable / phone switched off',
  'Customer refused delivery at doorstep',
  'Incorrect or incomplete address',
  'Pharmacy did not hand over sealed parcel',
  'Vehicle breakdown / weather emergency',
  'Other',
];

export default function RiderDashboardScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    isOnline,
    toggleOnlineStatus,
    deliveries,
    stats,
    loadDeliveries,
    setActiveDelivery,
    isLoading,
  } = useRiderStore();

  const [cancelOrder, setCancelOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState(RIDER_CANCEL_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadDeliveries();
    }, [loadDeliveries])
  );

  const activeDeliveries = useMemo(
    () =>
      deliveries.filter(
        (d) =>
          d.deliveryStatus !== 'DELIVERED' &&
          d.status !== 'DELIVERED' &&
          d.status !== 'CANCELLED'
      ),
    [deliveries]
  );

  const riderAvatar = user?.avatar || user?.avatarUrl || '';
  const vehicleNumber = user?.riderProfile?.vehicleNumber || 'Vehicle Pending';
  const vehicleType = user?.riderProfile?.vehicleType || 'Fleet Courier';
  const operatingZone = user?.zone || 'Central Hub';

  const handleOpenAction = (delivery, route) => {
    setActiveDelivery(delivery);
    router.push(route);
  };

  const handleConfirmCancel = async () => {
    if (!cancelOrder || isCancelling) return;
    const targetId = cancelOrder.orderId || cancelOrder.id;
    const finalReason =
      cancelReason === 'Other'
        ? customCancelReason.trim() || 'Cancelled by delivery rider'
        : cancelReason;

    setIsCancelling(true);
    try {
      await riderService.cancelOrder(targetId, finalReason);
      setCancelOrder(null);
      setCustomCancelReason('');
      Alert.alert('Order Cancelled', 'Pharmacy, admin & customer have been notified.');
      await loadDeliveries();
    } catch (err) {
      Alert.alert(
        'Cancellation Failed',
        err?.response?.data?.message || err?.message || 'Unable to cancel this order.'
      );
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* 1. Web-Parity Rider Status & Duty Banner */}
        <View style={styles.dutyBannerCard}>
          <View style={styles.bannerGlow} />
          <View style={styles.bannerTopRow}>
            <View style={styles.avatarWrap}>
              {riderAvatar ? (
                <Image source={{ uri: riderAvatar }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarFallback}>
                  <User size={24} color="#6EE7B7" />
                </View>
              )}
              <View
                style={[
                  styles.onlineDot,
                  { backgroundColor: isOnline ? '#34D399' : '#94A3B8' },
                ]}
              />
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.nameBadgeRow}>
                <Text style={styles.riderName} numberOfLines={1}>
                  {user?.fullName || user?.name || 'Delivery Partner'}
                </Text>
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedPillTxt}>VERIFIED FLEET</Text>
                </View>
              </View>
              <Text style={styles.riderMeta} numberOfLines={2}>
                {vehicleNumber} ({vehicleType.split('(')[0].trim()}) • Zone: {operatingZone}
              </Text>
            </View>
          </View>

          <View style={styles.bannerActionsRow}>
            <TouchableOpacity
              style={styles.syncIconBtn}
              onPress={loadDeliveries}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <RefreshCw size={15} color="#A7F3D0" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={() => router.push('/(rider)/profile')}
              activeOpacity={0.85}
            >
              <Edit3 size={13} color="#FFFFFF" />
              <Text style={styles.editProfileTxt}>Edit Profile</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.dutyBtn,
                isOnline ? styles.dutyBtnOnline : styles.dutyBtnOffline,
              ]}
              onPress={toggleOnlineStatus}
              activeOpacity={0.85}
            >
              <View
                style={[
                  styles.dutyBtnDot,
                  { backgroundColor: isOnline ? colors.forestDark : '#475569' },
                ]}
              />
              <Text
                style={[
                  styles.dutyBtnTxt,
                  !isOnline && { color: '#334155' },
                ]}
              >
                {isOnline ? 'Duty: ONLINE' : 'Duty: OFFLINE'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Web-Parity 4 Main Metric Cards (2x2 Colorful Grid) */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { borderColor: '#A7F3D0', backgroundColor: '#F0FDF4' }]}>
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconWrap, { backgroundColor: '#D1FAE5' }]}>
                <Bike size={17} color="#047857" />
              </View>
              <Text style={[styles.kpiVal, { color: '#065F46' }]}>
                {stats.todayDeliveries} Orders
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Completed (Today)</Text>
            <Text style={[styles.kpiSub, { color: '#047857' }]}>Real-time dispatch sync</Text>
          </View>

          <View style={[styles.kpiCard, { borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' }]}>
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconWrap, { backgroundColor: '#DBEAFE' }]}>
                <IndianRupee size={17} color="#1D4ED8" />
              </View>
              <Text style={[styles.kpiVal, { color: '#1E3A8A' }]} numberOfLines={1}>
                ₹{Number(stats.totalAmountDeliveredToday || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Delivered Value</Text>
            <Text style={[styles.kpiSub, { color: '#1D4ED8' }]}>Gross package GMV</Text>
          </View>
        </View>

        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { borderColor: '#BBF7D0', backgroundColor: '#ECFDF5' }]}>
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconWrap, { backgroundColor: '#A7F3D0' }]}>
                <TrendingUp size={17} color="#065F46" />
              </View>
              <Text style={[styles.kpiVal, { color: colors.forestDark }]}>
                ₹{Number(stats.todayEarnings || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Earnings (Today)</Text>
            <Text style={[styles.kpiSub, { color: colors.forestPrimary }]}>
              {stats.todayDeliveries} orders × ₹30.00
            </Text>
          </View>

          <View style={[styles.kpiCard, { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' }]}>
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <Package size={17} color="#B45309" />
              </View>
              <Text style={[styles.kpiVal, { color: '#92400E' }]}>
                {activeDeliveries.length} Pending
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Active Queue</Text>
            <Text style={[styles.kpiSub, { color: '#B45309' }]}>Ready or out on trip</Text>
          </View>
        </View>

        {/* 3. Web-Parity Quick Balance & COD Strip */}
        <View style={styles.financeStripCardAmber}>
          <View style={styles.finLeft}>
            <View style={styles.finIconAmber}>
              <Coins size={20} color="#B45309" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.finOverlineAmber}>PHYSICAL CASH IN HAND (COD)</Text>
              <Text style={styles.finValAmber}>
                ₹{Number(stats.pendingCodCash || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </Text>
              <Text style={styles.finSubAmber}>Hub deposit required before end-of-day</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.finBtnAmber}
            onPress={() => router.push('/(rider)/cash')}
          >
            <Text style={styles.finBtnTxt}>Deposit</Text>
            <ChevronRight size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.financeStripCardEmerald}>
          <View style={styles.finLeft}>
            <View style={styles.finIconEmerald}>
              <Wallet size={20} color="#047857" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.finOverlineEmerald}>TOTAL WITHDRAWABLE BALANCE</Text>
              <Text style={styles.finValEmerald}>
                ₹{Number(stats.walletBalance || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </Text>
              <Text style={styles.finSubEmerald}>Instant UPI / Bank payout available</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.finBtnEmerald}
            onPress={() => router.push('/(rider)/earnings')}
          >
            <Text style={styles.finBtnTxt}>Withdraw</Text>
            <ChevronRight size={13} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* 4. Web-Parity Active Deliveries Section */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Bike size={18} color={colors.forestPrimary} />
              <Text style={styles.sectionTitle}>
                Active Deliveries ({activeDeliveries.length})
              </Text>
            </View>
            <TouchableOpacity
              style={styles.fullQueueLink}
              onPress={() => router.push('/(rider)/assigned-orders')}
            >
              <Text style={styles.fullQueueTxt}>Full Queue View</Text>
              <ChevronRight size={14} color={colors.forestPrimary} />
            </TouchableOpacity>
          </View>

          {activeDeliveries.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Clock size={28} color={colors.forestPrimary} />
              </View>
              <Text style={styles.emptyTitle}>No Active Deliveries Right Now</Text>
              <Text style={styles.emptySub}>
                Keep your duty status ONLINE. Assigned orders will appear here with QR pickup and OTP handover controls.
              </Text>
            </View>
          ) : (
            activeDeliveries.map((order) => {
              const isReadyForPickup =
                order.deliveryStatus === 'ASSIGNED' ||
                order.pickupStatus === 'PENDING_PICKUP';
              const isOutForDelivery = order.deliveryStatus === 'IN_TRANSIT';

              return (
                <View key={order.id} style={styles.orderCard}>
                  {/* Header Information */}
                  <View style={styles.orderTopStrip}>
                    <View style={styles.orderIdRow}>
                      <View style={styles.orderNumChip}>
                        <Text style={styles.orderNumTxt}>{order.orderNumber}</Text>
                      </View>
                      <StatusBadge status={order.status} />
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.orderTotal}>
                        ₹{Number(order.orderAmount || 0).toFixed(2)}
                      </Text>
                      <Text
                        style={[
                          styles.payModeTxt,
                          {
                            color:
                              order.paymentMethod === 'COD' ? '#B45309' : '#047857',
                          },
                        ]}
                      >
                        {order.paymentMethod === 'COD'
                          ? '• Cash on Delivery (COD)'
                          : '• Paid Online'}
                      </Text>
                    </View>
                  </View>

                  {/* Stage 1: Pharmacy Pickup & Package Verification */}
                  <View
                    style={[
                      styles.stageBox,
                      isReadyForPickup ? styles.stageBoxPurple : styles.stageBoxMuted,
                    ]}
                  >
                    <View style={styles.stageTop}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={styles.stageTitleRow}>
                          <Building2 size={14} color="#6D28D9" />
                          <Text style={styles.stageTitle}>
                            Pharmacy Pickup & Package Verification
                          </Text>
                        </View>
                        <Text style={styles.stageEntity}>{order.pickupPharmacy}</Text>
                        <Text style={styles.stageAddr}>
                          {order.pickupAddress || 'Partner Dispensary Hub'}
                        </Text>
                      </View>
                      {!!order.pickupPhone && (
                        <TouchableOpacity
                          style={styles.callPurpleBtn}
                          onPress={() => Linking.openURL(`tel:${order.pickupPhone}`)}
                        >
                          <Phone size={13} color="#6D28D9" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {isReadyForPickup ? (
                      <View style={styles.stageFooterPurple}>
                        <Text style={styles.stageHintPurple}>
                          Scan sealed bag QR to verify
                        </Text>
                        <TouchableOpacity
                          style={styles.verifyPickupBtn}
                          onPress={() => {
                            setActiveDelivery(order);
                            router.push({
                              pathname: '/rider-pickup-qr',
                              params: {
                                deliveryId: order.deliveryId || order.id,
                                orderId: order.orderId || '',
                                orderNumber: order.orderNumber || '',
                              },
                            });
                          }}
                        >
                          <QrCode size={13} color="#FFFFFF" />
                          <Text style={styles.stageBtnTxt}>Verify Pickup</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.pickedBadgeRow}>
                        <CheckCircle2 size={13} color="#047857" />
                        <Text style={styles.pickedTxt}>Picked up & Verified</Text>
                      </View>
                    )}
                  </View>

                  {/* Stage 2: Patient Handover & Verification */}
                  <View
                    style={[
                      styles.stageBox,
                      isOutForDelivery ? styles.stageBoxEmerald : styles.stageBoxMuted,
                    ]}
                  >
                    <View style={styles.stageTop}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={styles.stageTitleRow}>
                          <MapPin size={14} color="#047857" />
                          <Text style={styles.stageTitle}>
                            Patient Handover & Verification
                          </Text>
                        </View>
                        <Text style={styles.stageEntity}>{order.customerName}</Text>
                        <Text style={styles.stageAddr}>{order.dropoffAddress}</Text>
                        {!!order.deliveryInstructions && (
                          <Text style={styles.landmarkTxt}>
                            Landmark: {order.deliveryInstructions}
                          </Text>
                        )}
                      </View>
                      {!!order.customerPhone && (
                        <TouchableOpacity
                          style={styles.callEmeraldBtn}
                          onPress={() => Linking.openURL(`tel:${order.customerPhone}`)}
                        >
                          <Phone size={13} color="#047857" />
                        </TouchableOpacity>
                      )}
                    </View>

                    {isOutForDelivery && (
                      <View style={styles.stageFooterEmerald}>
                        <TouchableOpacity
                          style={styles.mapBtn}
                          onPress={() => handleOpenAction(order, '/(rider)/navigation')}
                        >
                          <Navigation size={12} color={colors.forestDark} />
                          <Text style={styles.mapBtnTxt}>Route</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.otpBtn}
                          onPress={() =>
                            handleOpenAction(order, '/(rider)/otp-verification')
                          }
                        >
                          <KeyRound size={13} color="#FFFFFF" />
                          <Text style={styles.stageBtnTxt}>Enter Customer OTP</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  {/* Medicine Contents List */}
                  <View style={styles.itemsBox}>
                    <View style={styles.itemsHeader}>
                      <View style={styles.stageTitleRow}>
                        <Receipt size={13} color={colors.forestPrimary} />
                        <Text style={styles.itemsTitle}>
                          {isOutForDelivery
                            ? 'Verified Package Medicines'
                            : 'Assigned Package Contents'}{' '}
                          ({order.items?.length || 0})
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.cancelChipBtn}
                        onPress={() => setCancelOrder(order)}
                      >
                        <XCircle size={12} color="#DC2626" />
                        <Text style={styles.cancelChipTxt}>Cancel Order</Text>
                      </TouchableOpacity>
                    </View>

                    {order.items && order.items.length > 0 ? (
                      order.items.map((it, idx) => (
                        <View key={it.id || idx} style={styles.itemRow}>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {it.name} × {it.quantity || 1}
                          </Text>
                          <Text style={styles.itemPrice}>
                            ₹{((Number(it.price || 0)) * (Number(it.quantity || 1))).toFixed(2)}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.itemFallbackTxt}>
                        Package contents verified by fulfillment pharmacist.
                      </Text>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Cancel Order Modal */}
      <Modal
        visible={Boolean(cancelOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Cancel {cancelOrder?.orderNumber || 'Order'}
              </Text>
              <TouchableOpacity onPress={() => setCancelOrder(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Select cancellation reason. Pharmacy, Admin, and Patient will be notified immediately.
            </Text>

            <View style={{ gap: 7, marginVertical: 10 }}>
              {RIDER_CANCEL_REASONS.map((r) => {
                const active = cancelReason === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.reasonOpt, active && styles.reasonOptActive]}
                    onPress={() => setCancelReason(r)}
                  >
                    <Text
                      style={[
                        styles.reasonOptTxt,
                        active && { color: colors.forestDark, fontWeight: '800' },
                      ]}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {cancelReason === 'Other' && (
              <TextInput
                style={styles.reasonInput}
                value={customCancelReason}
                onChangeText={setCustomCancelReason}
                placeholder="Enter reason..."
                placeholderTextColor={colors.textMuted}
              />
            )}

            <View style={styles.modalFoot}>
              <TouchableOpacity
                style={styles.modalGhostBtn}
                onPress={() => setCancelOrder(null)}
              >
                <Text style={styles.modalGhostTxt}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDangerBtn, isCancelling && { opacity: 0.6 }]}
                disabled={isCancelling}
                onPress={handleConfirmCancel}
              >
                {isCancelling ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDangerTxt}>Confirm Cancel</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 15, paddingBottom: 34, gap: 12 },
  dutyBannerCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 16,
    overflow: 'hidden',
    position: 'relative',
    gap: 14,
  },
  bannerGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#075C40',
    opacity: 0.36,
    top: -55,
    right: -40,
  },
  bannerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { position: 'relative' },
  avatarImg: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#6EE7B7',
  },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 2,
    borderColor: '#6EE7B7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.forestDark,
  },
  nameBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  riderName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  verifiedPill: {
    backgroundColor: 'rgba(110, 231, 183, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  verifiedPillTxt: { fontSize: 9, fontWeight: '800', color: '#6EE7B7', letterSpacing: 0.5 },
  riderMeta: { fontSize: 11.5, color: '#D1FAE5', marginTop: 3 },
  bannerActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  syncIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  editProfileTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  dutyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  dutyBtnOnline: { backgroundColor: '#6EE7B7' },
  dutyBtnOffline: { backgroundColor: '#E2E8F0' },
  dutyBtnDot: { width: 8, height: 8, borderRadius: 4 },
  dutyBtnTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 6,
  },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiVal: { fontSize: 16.5, fontWeight: '900', flexShrink: 1, textAlign: 'right' },
  kpiTitle: { fontSize: 12.5, fontWeight: '800', color: colors.textMain },
  kpiSub: { fontSize: 10.5, fontWeight: '600' },
  financeStripCardAmber: {
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  financeStripCardEmerald: {
    backgroundColor: '#ECFDF5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  finLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  finIconAmber: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finIconEmerald: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finOverlineAmber: { fontSize: 9.5, fontWeight: '800', color: '#B45309', letterSpacing: 0.5 },
  finValAmber: { fontSize: 18, fontWeight: '900', color: '#78350F', marginTop: 1 },
  finSubAmber: { fontSize: 10.5, color: '#B45309', fontWeight: '600' },
  finOverlineEmerald: { fontSize: 9.5, fontWeight: '800', color: '#047857', letterSpacing: 0.5 },
  finValEmerald: { fontSize: 18, fontWeight: '900', color: '#064E3B', marginTop: 1 },
  finSubEmerald: { fontSize: 10.5, color: '#047857', fontWeight: '600' },
  finBtnAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  finBtnEmerald: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#047857',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  finBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  sectionBlock: { gap: 10, marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.textMain },
  fullQueueLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  fullQueueTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  emptyCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.textMain },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  orderCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 11,
  },
  orderTopStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  orderNumChip: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  orderNumTxt: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  orderTotal: { fontSize: 16, fontWeight: '900', color: colors.textMain },
  payModeTxt: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  stageBox: {
    borderRadius: 15,
    padding: 12,
    borderWidth: 1,
    gap: 9,
  },
  stageBoxPurple: {
    backgroundColor: '#FAF5FF',
    borderColor: '#D8B4FE',
  },
  stageBoxEmerald: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  stageBoxMuted: {
    backgroundColor: colors.surfaceWarm,
    borderColor: colors.borderSubtle,
  },
  stageTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stageTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stageTitle: { fontSize: 11.5, fontWeight: '800', color: colors.textMain },
  stageEntity: { fontSize: 13, fontWeight: '800', color: colors.forestDark, marginTop: 2 },
  stageAddr: { fontSize: 11.5, color: colors.textSecondary },
  landmarkTxt: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  callPurpleBtn: {
    backgroundColor: '#F3E8FF',
    padding: 9,
    borderRadius: 11,
  },
  callEmeraldBtn: {
    backgroundColor: '#D1FAE5',
    padding: 9,
    borderRadius: 11,
  },
  stageFooterPurple: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E9D5FF',
  },
  stageHintPurple: { fontSize: 11, fontWeight: '700', color: '#6D28D9' },
  verifyPickupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#7E22CE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pickedBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pickedTxt: { fontSize: 11.5, fontWeight: '800', color: '#047857' },
  stageFooterEmerald: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#A7F3D0',
  },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  mapBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },
  otpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#047857',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  stageBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  itemsBox: {
    backgroundColor: '#F4FAF6',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    gap: 7,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  itemsTitle: { fontSize: 11, fontWeight: '800', color: colors.forestDark },
  cancelChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cancelChipTxt: { fontSize: 10.5, fontWeight: '800', color: '#DC2626' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  itemName: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.textMain },
  itemPrice: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  itemFallbackTxt: { fontSize: 11.5, color: colors.textMuted },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.52)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 22,
    padding: 18,
    gap: 8,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.textMain },
  modalSub: { fontSize: 12, color: colors.textMuted },
  reasonOpt: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
  },
  reasonOptActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: colors.mintLight,
  },
  reasonOptTxt: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  reasonInput: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
  },
  modalFoot: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalGhostBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  modalGhostTxt: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  modalDangerBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
  },
  modalDangerTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
