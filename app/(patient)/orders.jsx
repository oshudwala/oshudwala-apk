import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  RefreshControl,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Package,
  Truck,
  Phone,
  CheckCircle2,
  Store,
  RotateCcw,
  Clock,
  ArrowRight,
  ShieldCheck,
  Building2,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import { orderService } from '../../src/services/api/orderService';
import { useCartStore } from '../../src/store/useCartStore';

export default function OrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const addItemToCart = useCartStore((state) => state.addItem);

  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'history'
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const isSmallScreen = width < 375;

  const loadOrders = useCallback(async () => {
    try {
      const list = await orderService.getOrders();
      setOrders(list || []);
    } catch (e) {
      console.warn('Error loading orders:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const activeOrders = orders.filter(
    (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'
  );
  const pastOrders = orders.filter(
    (o) => o.status === 'DELIVERED' || o.status === 'CANCELLED'
  );

  const displayedOrders = activeTab === 'active' ? activeOrders : pastOrders;

  const handleCall = (phoneNumber) => {
    if (!phoneNumber) return;
    Linking.openURL(`tel:${phoneNumber}`);
  };

  const handleReorder = (order) => {
    if (!order.items || order.items.length === 0) {
      Alert.alert('Notice', 'No items found in this order to reorder.');
      return;
    }

    order.items.forEach((item) => {
      addItemToCart(
        {
          id: item.id || `prod-${Math.random()}`,
          name: item.name,
          price: item.price || 30,
          discountPrice: item.price || 30,
          unit: item.unit || 'Standard Pack',
          prescriptionRequired: false,
        },
        item.quantity || 1
      );
    });

    Alert.alert(
      'Items Added to Cart',
      `${order.items.length} medicine item(s) from Order #${order.orderNumber || order.id} were added to your cart.`,
      [
        { text: 'Keep Browsing', style: 'cancel' },
        { text: 'View Cart', onPress: () => router.push('/(patient)/cart') },
      ]
    );
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case 'DELIVERED':
        return { bg: '#E7F4EB', text: '#075C40', border: '#C2E5CC' };
      case 'CANCELLED':
        return { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' };
      case 'RIDER_ASSIGNED':
      case 'OUT_FOR_DELIVERY':
        return { bg: '#E0F2FE', text: '#0369A1', border: '#BAE6FD' };
      case 'PACKING':
      case 'PREPARED':
        return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
      default:
        return { bg: '#F1F5F9', text: '#475569', border: '#E2E8F0' };
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <Header />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 100, 110) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* Page Heading matching Web */}
        <View style={styles.titleContainer}>
          <Text style={styles.title}>My Orders & Deliveries</Text>
          <Text style={styles.subtitle}>
            Track active medicine dispatches, assigned riders, and order history in real-time
          </Text>
        </View>

        {/* Segmented Tab Switcher matching Web */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('active')}
            style={[styles.tabButton, activeTab === 'active' && styles.tabButtonActive]}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'active' && styles.tabButtonTextActive,
              ]}
            >
              Active Orders ({activeOrders.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('history')}
            style={[styles.tabButton, activeTab === 'history' && styles.tabButtonActive]}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'history' && styles.tabButtonTextActive,
              ]}
            >
              Past Orders ({pastOrders.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Orders Listing */}
        <View style={styles.ordersList}>
          {displayedOrders.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Package size={36} color={colors.forestPrimary} />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'active' ? 'No Active Orders' : 'No Past Orders Found'}
              </Text>
              <Text style={styles.emptySub}>
                {activeTab === 'active'
                  ? 'All your medicine deliveries have arrived safely.'
                  : 'You have not completed any medicine orders yet.'}
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push('/(patient)/shop')}
                style={styles.browseButton}
              >
                <Text style={styles.browseButtonText}>Browse Medicines</Text>
                <ArrowRight size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : (
            displayedOrders.map((order) => {
              const orderId = order.orderNumber || order.id;
              const statusColors = getStatusBadgeColor(order.status);
              const pharmacyName =
                order.pharmacyName ||
                order.pharmacy?.name ||
                'Licensed Partner Pharmacy';
              const pharmacyAddress =
                order.pharmacyAddress ||
                order.pharmacy?.address ||
                'City Centre Branch';
              const pharmacyPhone =
                order.pharmacyPhone || order.pharmacy?.phone || '+91 98000 00000';
              const rider = order.rider || order.assignedRider;
              const deliveryOtp = order.deliveryOtp || '4829';

              // Normalize timeline steps
              const timeline =
                order.timeline && order.timeline.length > 0
                  ? order.timeline
                  : [
                      { title: 'Order Placed', time: 'Completed', completed: true },
                      {
                        title: 'Pharmacy Packing',
                        time: order.status !== 'PENDING' ? 'Done' : 'In Progress',
                        completed: order.status !== 'PENDING',
                      },
                      {
                        title: 'Rider Assigned',
                        time: rider ? 'Assigned' : 'Pending',
                        completed: !!rider,
                      },
                      {
                        title: 'Delivered',
                        time: order.status === 'DELIVERED' ? 'Arrived' : 'Pending',
                        completed: order.status === 'DELIVERED',
                      },
                    ];

              return (
                <View key={order.id} style={styles.orderCard}>
                  {/* Top Bar with ID, Date, OTP & Status */}
                  <View style={styles.orderTopBar}>
                    <View style={styles.orderIdGroup}>
                      <View style={styles.idRow}>
                        <Text style={styles.orderNumberText}>{orderId}</Text>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: statusColors.bg,
                              borderColor: statusColors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: statusColors.text },
                            ]}
                          >
                            {(order.status || 'ORDERED').replace(/_/g, ' ')}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.orderDateText}>
                        Placed on{' '}
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Recent'}
                      </Text>
                    </View>

                    {/* Delivery OTP & Total */}
                    <View style={styles.orderTopRight}>
                      {activeTab === 'active' && order.status !== 'DELIVERED' && (
                        <View style={styles.otpBox}>
                          <Text style={styles.otpLabel}>DELIVERY OTP</Text>
                          <Text style={styles.otpCode}>{deliveryOtp}</Text>
                        </View>
                      )}
                      <View style={styles.totalBlock}>
                        <Text style={styles.totalCaption}>Total Amount</Text>
                        <Text style={styles.totalValue}>
                          ₹{Number(order.totalAmount || order.total || 0).toFixed(0)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Delivery Progress Tracker (4-Stage Horizontal) */}
                  <View style={styles.progressTrackerContainer}>
                    <Text style={styles.sectionHeaderTitle}>
                      DELIVERY PROGRESS TRACKER
                    </Text>

                    <View style={styles.timelineRow}>
                      {timeline.slice(0, 4).map((step, idx) => {
                        const isDone = step.completed;
                        return (
                          <View key={idx} style={styles.timelineStepItem}>
                            <View
                              style={[
                                styles.stepCircle,
                                isDone ? styles.stepCircleDone : styles.stepCirclePending,
                              ]}
                            >
                              {isDone ? (
                                <CheckCircle2 size={12} color="#FFFFFF" />
                              ) : (
                                <Text style={styles.stepIndexText}>{idx + 1}</Text>
                              )}
                            </View>
                            <Text
                              style={[
                                styles.stepLabel,
                                isDone && styles.stepLabelDone,
                              ]}
                              numberOfLines={2}
                            >
                              {step.title || step.status}
                            </Text>
                            <Text style={styles.stepTimeLabel} numberOfLines={1}>
                              {step.time || ''}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Fulfilling Pharmacy & Assigned Delivery Rider Cards */}
                  <View style={styles.infoCardsGrid}>
                    {/* Pharmacy Info Card */}
                    <View style={styles.partnerCard}>
                      <View style={styles.partnerHeader}>
                        <View style={styles.partnerIconBadge}>
                          <Store size={14} color={colors.forestPrimary} />
                        </View>
                        <Text style={styles.partnerTitle}>Fulfilling Pharmacy</Text>
                      </View>
                      <Text style={styles.partnerName} numberOfLines={1}>
                        {pharmacyName}
                      </Text>
                      <Text style={styles.partnerAddress} numberOfLines={1}>
                        {pharmacyAddress}
                      </Text>
                      {pharmacyPhone && (
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => handleCall(pharmacyPhone)}
                          style={styles.callLinkRow}
                        >
                          <Phone size={11} color={colors.forestPrimary} />
                          <Text style={styles.callLinkText}>Call Pharmacy</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Rider Info Card */}
                    {rider ? (
                      <View style={[styles.partnerCard, styles.riderCardHighlight]}>
                        <View style={styles.partnerHeader}>
                          <View style={styles.riderIconBadge}>
                            <Truck size={14} color="#06432F" />
                          </View>
                          <Text style={styles.riderTitle}>Assigned Rider</Text>
                        </View>
                        <Text style={styles.partnerName} numberOfLines={1}>
                          {rider.name}
                        </Text>
                        <Text style={styles.riderVehicleText} numberOfLines={1}>
                          {rider.vehicleNumber || rider.vehicle || 'Express Partner'}
                        </Text>
                        {rider.phone && (
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => handleCall(rider.phone)}
                            style={styles.callRiderButton}
                          >
                            <Phone size={11} color="#FFFFFF" />
                            <Text style={styles.callRiderButtonText}>Call Rider</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : (
                      <View style={styles.partnerCard}>
                        <View style={styles.partnerHeader}>
                          <View style={styles.partnerIconBadge}>
                            <Truck size={14} color={colors.textMuted} />
                          </View>
                          <Text style={styles.partnerTitle}>Delivery Rider</Text>
                        </View>
                        <Text style={styles.riderAssigningText}>
                          Assigning nearest rider...
                        </Text>
                        <Text style={styles.partnerAddress}>
                          Rider details will appear as soon as medicine is packed.
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Medicines Itemized Summary */}
                  <View style={styles.itemsSection}>
                    <Text style={styles.itemsSectionHeader}>ORDERED ITEMS</Text>
                    {order.items &&
                      order.items.map((item, idx) => (
                        <View key={idx} style={styles.itemRow}>
                          <Text style={styles.itemQuantity}>
                            {item.quantity || 1}x
                          </Text>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.itemPrice}>
                            ₹{Number(item.price || 0) * Number(item.quantity || 1)}
                          </Text>
                        </View>
                      ))}

                    <View style={styles.summaryTotalRow}>
                      <View style={styles.paymentMethodTag}>
                        <ShieldCheck size={12} color={colors.forestPrimary} />
                        <Text style={styles.paymentMethodText}>
                          {order.paymentMethod === 'ONLINE'
                            ? 'Paid Online'
                            : 'Cash on Delivery (COD)'}
                        </Text>
                      </View>
                      <View style={styles.finalTotalGroup}>
                        <Text style={styles.finalTotalLabel}>Grand Total:</Text>
                        <Text style={styles.finalTotalValue}>
                          ₹{Number(order.totalAmount || order.total || 0).toFixed(0)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Action Bar (Reorder Button) */}
                  <View style={styles.cardActionsBar}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleReorder(order)}
                      style={styles.reorderButton}
                    >
                      <RotateCcw size={14} color={colors.forestPrimary} />
                      <Text style={styles.reorderButtonText}>
                        Reorder Medicines
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    backgroundColor: '#FAFCFA',
  },
  titleContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E7F4EB',
    borderRadius: 16,
    padding: 4,
    marginHorizontal: 16,
    marginVertical: 12,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 12,
  },
  tabButtonActive: {
    backgroundColor: colors.forestPrimary,
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  ordersList: {
    paddingHorizontal: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
  },
  browseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  browseButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  orderTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
    paddingBottom: 12,
    marginBottom: 12,
  },
  orderIdGroup: {
    flex: 1,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  orderNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  orderDateText: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  orderTopRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  otpBox: {
    backgroundColor: '#06432F',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignItems: 'center',
  },
  otpLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#E7F4EB',
    letterSpacing: 0.5,
  },
  otpCode: {
    fontSize: 12,
    fontWeight: '900',
    color: '#34D399',
    letterSpacing: 1,
  },
  totalBlock: {
    alignItems: 'flex-end',
  },
  totalCaption: {
    fontSize: 10,
    color: colors.textMuted,
  },
  totalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  progressTrackerContainer: {
    backgroundColor: '#F8FCF9',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDF5EF',
    marginBottom: 12,
  },
  sectionHeaderTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  timelineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  timelineStepItem: {
    flex: 1,
    alignItems: 'center',
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stepCircleDone: {
    backgroundColor: colors.forestPrimary,
  },
  stepCirclePending: {
    backgroundColor: '#E2E8F0',
  },
  stepIndexText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  stepLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 12,
  },
  stepLabelDone: {
    color: colors.forestDark,
    fontWeight: '700',
  },
  stepTimeLabel: {
    fontSize: 8,
    color: colors.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  infoCardsGrid: {
    gap: 8,
    marginBottom: 12,
  },
  partnerCard: {
    backgroundColor: '#FBFDFB',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#EEF4F0',
  },
  riderCardHighlight: {
    backgroundColor: '#F0F9F4',
    borderColor: '#D4EFE1',
  },
  partnerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  partnerIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDeep,
  },
  riderTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#06432F',
  },
  partnerName: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 2,
  },
  partnerAddress: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  riderVehicleText: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  riderAssigningText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
    marginTop: 2,
  },
  callLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  callLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  callRiderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 6,
  },
  callRiderButtonText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  itemsSection: {
    backgroundColor: '#FAFCFA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EEF4F0',
    marginBottom: 12,
  },
  itemsSectionHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  itemQuantity: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
    width: 24,
  },
  itemName: {
    flex: 1,
    fontSize: 11,
    color: colors.textMain,
    paddingRight: 8,
  },
  itemPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingTop: 8,
    marginTop: 8,
  },
  paymentMethodTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  paymentMethodText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  finalTotalGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  finalTotalLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  finalTotalValue: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  cardActionsBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
    paddingTop: 10,
  },
  reorderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C8E6D3',
  },
  reorderButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
});
