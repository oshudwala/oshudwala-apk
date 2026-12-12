import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Bike,
  Building2,
  MapPin,
  Phone,
  QrCode,
  KeyRound,
  CheckCircle2,
  Receipt,
  RefreshCw,
  History,
  XCircle,
  Search,
  Coins,
  Navigation,
  User,
  X,
  Calendar,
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

const toLocalDateKey = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export default function RiderDeliveriesScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    isOnline,
    toggleOnlineStatus,
    deliveries,
    loadDeliveries,
    setActiveDelivery,
    isLoading,
  } = useRiderStore();

  // 2 Top-Level Tabs matching Webapp: Active Deliveries | Completed Deliveries
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'completed'

  // Completed Deliveries filters (Web RiderHistoryPage parity)
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'custom'
  const [customDate, setCustomDate] = useState(() => toLocalDateKey(new Date()));
  const [searchQuery, setSearchQuery] = useState('');
  const [receiptOrder, setReceiptOrder] = useState(null);

  // Cancel Order Modal state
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

  const completedDeliveries = useMemo(
    () =>
      deliveries
        .filter((d) => d.deliveryStatus === 'DELIVERED' || d.status === 'DELIVERED')
        .sort(
          (a, b) =>
            new Date(b.deliveredAt || 0).getTime() -
            new Date(a.deliveredAt || 0).getTime()
        ),
    [deliveries]
  );

  const todayKey = toLocalDateKey(new Date());
  const yesterdayKey = (() => {
    const dt = new Date();
    dt.setDate(dt.getDate() - 1);
    return toLocalDateKey(dt);
  })();

  const dateFilteredCompleted = useMemo(() => {
    return completedDeliveries.filter((item) => {
      if (dateFilter === 'all') return true;
      const key = toLocalDateKey(item.deliveredAt);
      if (dateFilter === 'today') return key === todayKey;
      if (dateFilter === 'yesterday') return key === yesterdayKey;
      if (dateFilter === 'custom') return key === customDate.trim();
      return true;
    });
  }, [completedDeliveries, dateFilter, todayKey, yesterdayKey, customDate]);

  const filteredCompleted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dateFilteredCompleted;
    return dateFilteredCompleted.filter(
      (item) =>
        String(item.orderNumber || '').toLowerCase().includes(q) ||
        String(item.customerName || '').toLowerCase().includes(q) ||
        String(item.customerPhone || '').includes(q) ||
        String(item.pickupPharmacy || '').toLowerCase().includes(q) ||
        String(item.area || '').toLowerCase().includes(q)
    );
  }, [dateFilteredCompleted, searchQuery]);

  const completedTotalCollected = useMemo(
    () =>
      dateFilteredCompleted.reduce(
        (sum, item) => sum + Number(item.orderAmount || 0),
        0
      ),
    [dateFilteredCompleted]
  );

  const completedTotalEarnings = useMemo(
    () =>
      dateFilteredCompleted.reduce(
        (sum, item) => sum + Number(item.riderEarnings || 30),
        0
      ),
    [dateFilteredCompleted]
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
      Alert.alert('Order Cancelled', 'Pharmacy, admin & customer notified.');
      await loadDeliveries();
    } catch (err) {
      Alert.alert(
        'Cancellation Failed',
        err?.response?.data?.message || err?.message || 'Unable to cancel order.'
      );
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />

      {/* Top Segmented 2-Tab Bar (Non-Scrolling): Active Deliveries | Completed Deliveries */}
      <View style={styles.topTabBand}>
        <View style={styles.segmentedBar}>
          <TouchableOpacity
            style={[
              styles.segTab,
              activeTab === 'active' && styles.segTabActive,
            ]}
            onPress={() => setActiveTab('active')}
            activeOpacity={0.85}
          >
            <Bike
              size={15}
              color={activeTab === 'active' ? '#FFFFFF' : colors.forestDark}
            />
            <Text
              style={[
                styles.segTabTxt,
                activeTab === 'active' && styles.segTabTxtActive,
              ]}
            >
              Active ({activeDeliveries.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segTab,
              activeTab === 'completed' && styles.segTabActive,
            ]}
            onPress={() => setActiveTab('completed')}
            activeOpacity={0.85}
          >
            <CheckCircle2
              size={15}
              color={activeTab === 'completed' ? '#FFFFFF' : colors.forestDark}
            />
            <Text
              style={[
                styles.segTabTxt,
                activeTab === 'completed' && styles.segTabTxtActive,
              ]}
            >
              Completed ({completedDeliveries.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {activeTab === 'active' ? (
          /* ================= TAB 1: ACTIVE DELIVERIES (WEB RIDER DELIVERIES PARITY) ================= */
          <>
            {/* Compact Rider Status Strip */}
            <View style={styles.statusStrip}>
              <View style={styles.stripLeft}>
                {riderAvatar ? (
                  <Image source={{ uri: riderAvatar }} style={styles.stripAvatar} />
                ) : (
                  <View style={styles.stripAvatarFallback}>
                    <User size={18} color={colors.forestPrimary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.stripTitleRow}>
                    <Text style={styles.stripName} numberOfLines={1}>
                      {user?.fullName || user?.name || 'Courier'}
                    </Text>
                    <View style={styles.vehBadge}>
                      <Text style={styles.vehBadgeTxt}>
                        {vehicleType.split(' ')[0] || 'FLEET'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.stripSub} numberOfLines={1}>
                    {operatingZone} • {vehicleNumber}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.dutyPill,
                  isOnline ? styles.dutyPillOnline : styles.dutyPillOffline,
                ]}
                onPress={toggleOnlineStatus}
              >
                <View
                  style={[
                    styles.dutyDot,
                    { backgroundColor: isOnline ? '#FFFFFF' : '#475569' },
                  ]}
                />
                <Text
                  style={[
                    styles.dutyPillTxt,
                    !isOnline && { color: '#334155' },
                  ]}
                >
                  {isOnline ? 'Online' : 'Offline'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Active Queue Header */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Bike size={18} color={colors.forestPrimary} />
                <Text style={styles.sectionTitle}>
                  Active Delivery Queue ({activeDeliveries.length})
                </Text>
              </View>
              <TouchableOpacity
                style={styles.syncBtn}
                onPress={loadDeliveries}
                disabled={isLoading}
              >
                <RefreshCw size={13} color={colors.forestPrimary} />
                <Text style={styles.syncBtnTxt}>Sync</Text>
              </TouchableOpacity>
            </View>

            {activeDeliveries.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Bike size={30} color={colors.forestPrimary} />
                </View>
                <Text style={styles.emptyTitle}>All Deliveries Completed!</Text>
                <Text style={styles.emptySub}>
                  You have no active orders in your queue. Stay online to receive incoming express medicine delivery requests.
                </Text>
                <TouchableOpacity
                  style={styles.switchCompletedBtn}
                  onPress={() => setActiveTab('completed')}
                >
                  <History size={14} color="#FFFFFF" />
                  <Text style={styles.switchCompletedTxt}>
                    View Completed Deliveries
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              activeDeliveries.map((order) => {
                const isReadyForPickup =
                  order.deliveryStatus === 'ASSIGNED' ||
                  order.pickupStatus === 'PENDING_PICKUP';
                const isOutForDelivery = order.deliveryStatus === 'IN_TRANSIT';

                return (
                  <View key={order.id} style={styles.orderCard}>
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
                                order.paymentMethod === 'COD'
                                  ? '#B45309'
                                  : '#047857',
                            },
                          ]}
                        >
                          {order.paymentMethod === 'COD'
                            ? '• Collect Cash (COD)'
                            : '• Paid Online'}
                        </Text>
                      </View>
                    </View>

                    {/* Pickup Stage */}
                    <View
                      style={[
                        styles.stageBox,
                        isReadyForPickup
                          ? styles.stageBoxPurple
                          : styles.stageBoxMuted,
                      ]}
                    >
                      <View style={styles.stageTop}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={styles.stageTitleRow}>
                            <Building2 size={14} color="#6D28D9" />
                            <Text style={styles.stageTitle}>Pickup at Pharmacy</Text>
                          </View>
                          <Text style={styles.stageEntity}>{order.pickupPharmacy}</Text>
                          <Text style={styles.stageAddr}>
                            {order.pickupAddress || 'Dispensary Hub'}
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
                            Scan sealed bag QR to verify items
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

                    {/* Deliver Stage */}
                    <View
                      style={[
                        styles.stageBox,
                        isOutForDelivery
                          ? styles.stageBoxEmerald
                          : styles.stageBoxMuted,
                      ]}
                    >
                      <View style={styles.stageTop}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={styles.stageTitleRow}>
                            <MapPin size={14} color="#047857" />
                            <Text style={styles.stageTitle}>Deliver to Patient</Text>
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
                            onPress={() =>
                              handleOpenAction(order, '/(rider)/navigation')
                            }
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

                    {/* Package Contents */}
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
                              ₹{(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(2)}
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
          </>
        ) : (
          /* ================= TAB 2: COMPLETED DELIVERIES (WEB RIDER HISTORY PARITY) ================= */
          <>
            {/* 3 KPI Summary Cards */}
            <View style={styles.histKpiRow}>
              <View style={[styles.histKpiCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                <CheckCircle2 size={16} color="#047857" />
                <Text style={[styles.histKpiVal, { color: '#065F46' }]}>
                  {dateFilteredCompleted.length}
                </Text>
                <Text style={styles.histKpiLbl}>Completed</Text>
              </View>

              <View style={[styles.histKpiCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                <Coins size={16} color="#B45309" />
                <Text style={[styles.histKpiVal, { color: '#92400E' }]}>
                  ₹{completedTotalCollected.toFixed(0)}
                </Text>
                <Text style={styles.histKpiLbl}>Reconciled</Text>
              </View>

              <View style={[styles.histKpiCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                <Bike size={16} color="#1D4ED8" />
                <Text style={[styles.histKpiVal, { color: '#1E3A8A' }]}>
                  ₹{completedTotalEarnings.toFixed(0)}
                </Text>
                <Text style={styles.histKpiLbl}>Earned</Text>
              </View>
            </View>

            {/* Date Filter Pills + Search */}
            <View style={styles.filterPanel}>
              <View style={styles.dateFilterRow}>
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'custom', label: 'Datewise' },
                ].map((opt) => {
                  const active = dateFilter === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.dateFilterChip,
                        active && styles.dateFilterChipActive,
                      ]}
                      onPress={() => setDateFilter(opt.id)}
                    >
                      <Text
                        style={[
                          styles.dateFilterTxt,
                          active && styles.dateFilterTxtActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {dateFilter === 'custom' && (
                <View style={styles.customDateRow}>
                  <Calendar size={14} color={colors.forestPrimary} />
                  <TextInput
                    style={styles.customDateInput}
                    value={customDate}
                    onChangeText={setCustomDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              )}

              <View style={styles.searchBox}>
                <Search size={15} color={colors.forestPrimary} />
                <TextInput
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search order #, patient name, phone, pharmacy..."
                  placeholderTextColor={colors.textMuted}
                />
                {Boolean(searchQuery) && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {filteredCompleted.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <CheckCircle2 size={30} color="#047857" />
                </View>
                <Text style={styles.emptyTitle}>
                  {searchQuery || dateFilter !== 'all'
                    ? 'No Matching Completed Deliveries'
                    : 'No Completed Deliveries Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  Completed doorstep deliveries verified with customer OTPs will automatically populate here.
                </Text>
              </View>
            ) : (
              filteredCompleted.map((item) => {
                const deliveredLabel = item.deliveredAt
                  ? new Date(item.deliveredAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.histCard}
                    activeOpacity={0.85}
                    onPress={() => setReceiptOrder(item)}
                  >
                    <View style={styles.histTopRow}>
                      <View style={styles.orderNumChip}>
                        <Text style={styles.orderNumTxt}>{item.orderNumber}</Text>
                      </View>
                      <View style={styles.deliveredTag}>
                        <CheckCircle2 size={11} color="#065F46" />
                        <Text style={styles.deliveredTagTxt}>Delivered</Text>
                      </View>
                      <Text style={styles.histDateTxt}>{deliveredLabel}</Text>
                    </View>

                    <View style={styles.histRouteRow}>
                      <Building2 size={13} color="#6D28D9" />
                      <Text style={styles.histPlaceTxt} numberOfLines={1}>
                        {item.pickupPharmacy}
                      </Text>
                    </View>
                    <View style={styles.histRouteRow}>
                      <MapPin size={13} color="#D97706" />
                      <Text style={styles.histPlaceTxt} numberOfLines={1}>
                        {item.customerName} • {item.area || 'Delivery Completed'}
                      </Text>
                    </View>

                    <View style={styles.histFooter}>
                      <View
                        style={[
                          styles.payPill,
                          item.paymentMethod === 'COD'
                            ? styles.payPillCod
                            : styles.payPillPaid,
                        ]}
                      >
                        <Text
                          style={[
                            styles.payPillTxt,
                            {
                              color:
                                item.paymentMethod === 'COD'
                                  ? '#92400E'
                                  : '#065F46',
                            },
                          ]}
                        >
                          {item.paymentMethod === 'COD' ? 'COD Cash' : 'Paid Online'} • ₹
                          {Number(item.orderAmount || 0).toFixed(2)}
                        </Text>
                      </View>

                      <Text style={styles.histEarnTxt}>
                        +₹{item.riderEarnings || 30} Fee
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {/* Receipt Details Modal */}
      <Modal
        visible={Boolean(receiptOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setReceiptOrder(null)}
      >
        <View style={styles.modalOverlayBottom}>
          <View style={styles.receiptSheet}>
            <View style={styles.modalHead}>
              <View>
                <Text style={styles.modalTitle}>Delivery Receipt</Text>
                <Text style={styles.modalSub}>{receiptOrder?.orderNumber}</Text>
              </View>
              <TouchableOpacity onPress={() => setReceiptOrder(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.receiptInfoBox}>
              <Text style={styles.receiptLine}>
                Pharmacy: {receiptOrder?.pickupPharmacy}
              </Text>
              <Text style={styles.receiptLine}>
                Patient: {receiptOrder?.customerName}
              </Text>
              <Text style={styles.receiptLine}>
                Payment: {receiptOrder?.paymentMethod} • ₹
                {Number(receiptOrder?.orderAmount || 0).toFixed(2)}
              </Text>
              <Text style={styles.receiptLine}>
                Rider Payout: +₹{receiptOrder?.riderEarnings || 30}
              </Text>
            </View>

            <ScrollView style={{ maxHeight: 220 }}>
              {(receiptOrder?.items || []).map((it, idx) => (
                <View key={it.id || idx} style={styles.itemRow}>
                  <Text style={styles.itemName}>
                    {it.name} × {it.quantity || 1}
                  </Text>
                  <Text style={styles.itemPrice}>
                    ₹{(Number(it.price || 0) * Number(it.quantity || 1)).toFixed(2)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
  topTabBand: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
  },
  segTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
  },
  segTabActive: { backgroundColor: colors.forestDark },
  segTabTxt: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  segTabTxtActive: { color: '#FFFFFF' },
  scrollContent: { padding: 15, paddingBottom: 34, gap: 12 },
  statusStrip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stripLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  stripAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
  },
  stripAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stripName: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  vehBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  vehBadgeTxt: { fontSize: 9.5, fontWeight: '800', color: colors.forestPrimary },
  stripSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  dutyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
  },
  dutyPillOnline: { backgroundColor: colors.forestPrimary },
  dutyPillOffline: { backgroundColor: '#E2E8F0' },
  dutyDot: { width: 7, height: 7, borderRadius: 4 },
  dutyPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textMain },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  syncBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textMain },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  switchCompletedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestDark,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  switchCompletedTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  orderCard: {
    backgroundColor: '#FFFFFF',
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
  stageBox: { borderRadius: 15, padding: 12, borderWidth: 1, gap: 9 },
  stageBoxPurple: { backgroundColor: '#FAF5FF', borderColor: '#D8B4FE' },
  stageBoxEmerald: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  stageBoxMuted: { backgroundColor: colors.surfaceWarm, borderColor: colors.borderSubtle },
  stageTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stageTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stageTitle: { fontSize: 11.5, fontWeight: '800', color: colors.textMain },
  stageEntity: { fontSize: 13, fontWeight: '800', color: colors.forestDark, marginTop: 2 },
  stageAddr: { fontSize: 11.5, color: colors.textSecondary },
  landmarkTxt: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  callPurpleBtn: { backgroundColor: '#F3E8FF', padding: 9, borderRadius: 11 },
  callEmeraldBtn: { backgroundColor: '#D1FAE5', padding: 9, borderRadius: 11 },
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
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  itemName: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.textMain },
  itemPrice: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  itemFallbackTxt: { fontSize: 11.5, color: colors.textMuted },
  histKpiRow: { flexDirection: 'row', gap: 8 },
  histKpiCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    alignItems: 'flex-start',
    gap: 3,
  },
  histKpiVal: { fontSize: 17, fontWeight: '900', marginTop: 2 },
  histKpiLbl: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
  filterPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  dateFilterRow: { flexDirection: 'row', gap: 6 },
  dateFilterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  dateFilterChipActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  dateFilterTxt: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  dateFilterTxtActive: { color: '#FFFFFF', fontWeight: '800' },
  customDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
  },
  customDateInput: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.textMain },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: colors.textMain, fontWeight: '600' },
  histCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 7,
  },
  histTopRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  deliveredTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  deliveredTagTxt: { fontSize: 10.5, fontWeight: '800', color: '#065F46' },
  histDateTxt: {
    flex: 1,
    fontSize: 10.5,
    color: colors.textMuted,
    textAlign: 'right',
    fontWeight: '600',
  },
  histRouteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  histPlaceTxt: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.textMain },
  histFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  payPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  payPillCod: { backgroundColor: '#FEF3C7' },
  payPillPaid: { backgroundColor: '#D1FAE5' },
  payPillTxt: { fontSize: 11, fontWeight: '800' },
  histEarnTxt: { fontSize: 13, fontWeight: '900', color: colors.forestPrimary },
  modalOverlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.52)',
    justifyContent: 'flex-end',
  },
  receiptSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
  },
  receiptInfoBox: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  receiptLine: { fontSize: 12.5, fontWeight: '700', color: colors.textMain },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.52)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 8,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.textMain },
  modalSub: { fontSize: 12, color: colors.forestPrimary, fontWeight: '700' },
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
