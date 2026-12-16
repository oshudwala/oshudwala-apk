import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  Alert,
  Linking,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Package,
  Truck,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  Bike,
  FileText,
  RotateCcw,
  Ban,
  X,
  Receipt,
  Building2,
  AlertCircle,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  ArrowRight,
  ShoppingBag,
  Download,
} from 'lucide-react-native';
import { Header } from '../../src/components/common/Header';
import OrderInvoiceModal from '../../src/components/patient/OrderInvoiceModal';
import colors from '../../src/theme/colors';
import { orderService } from '../../src/services/api/orderService';
import useCartStore from '../../src/store/useCartStore';
import useAuthStore from '../../src/store/useAuthStore';
import { downloadPatientOrderInvoicePdf } from '../../src/utils/patientOrderInvoice';

const PAST_STATUSES = ['DELIVERED', 'CANCELLED', 'REJECTED'];
const NON_CANCELLABLE_STATUSES = [
  'PICKED_UP',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERY_FAILED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
  'RETURNED',
];

const toRupees = (paise, fallbackRupees = 0) => {
  if (paise !== undefined && paise !== null) {
    return Number(paise) / 100;
  }
  return Number(fallbackRupees || 0);
};

const formatDateTime = (iso) => {
  if (!iso) return 'Recent';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
};

const formatAddress = (addr) => {
  if (!addr) return '';
  if (typeof addr === 'string') return addr;
  return [
    addr.line1,
    addr.line2,
    addr.landmark,
    addr.area,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(', ');
};

const getStatusStyle = (status) => {
  const s = String(status || 'PENDING').toUpperCase();
  if (s === 'DELIVERED') {
    return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC', label: 'Delivered' };
  }
  if (s === 'CANCELLED' || s === 'REJECTED') {
    return {
      bg: '#FEE2E2',
      text: '#991B1B',
      border: '#FCA5A5',
      label: s === 'REJECTED' ? 'Rejected' : 'Cancelled',
    };
  }
  if (s === 'OUT_FOR_DELIVERY' || s === 'PICKED_UP' || s === 'SHIPPED') {
    return {
      bg: '#DBEAFE',
      text: '#1E40AF',
      border: '#93C5FD',
      label: s.replace(/_/g, ' '),
    };
  }
  if (s === 'CONFIRMED' || s === 'ACCEPTED' || s === 'PREPARING' || s === 'PACKED' || s === 'READY_FOR_PICKUP') {
    return {
      bg: '#D1FAE5',
      text: '#065F46',
      border: '#6EE7B7',
      label: s.replace(/_/g, ' '),
    };
  }
  return {
    bg: '#FEF3C7',
    text: '#92400E',
    border: '#FDE68A',
    label: s.replace(/_/g, ' '),
  };
};

const buildTimeline = (order) => {
  const st = String(order?.status || 'PENDING').toUpperCase();
  if (st === 'CANCELLED' || st === 'REJECTED') {
    return [
      { key: 'placed', label: 'Order Placed', done: true, time: order?.placedAt || order?.createdAt },
      {
        key: 'ended',
        label: st === 'REJECTED' ? 'Order Rejected' : 'Order Cancelled',
        done: true,
        failed: true,
        time: order?.cancelledAt || order?.updatedAt,
      },
    ];
  }
  const rankMap = {
    PENDING: 1,
    PENDING_PHARMACY_REVIEW: 1,
    AWAITING_CUSTOMER_CONFIRMATION: 1,
    CONFIRMED: 2,
    ACCEPTED: 2,
    PREPARING: 2,
    PACKED: 3,
    READY_FOR_PICKUP: 3,
    RIDER_ASSIGNED: 3,
    PICKED_UP: 4,
    SHIPPED: 4,
    OUT_FOR_DELIVERY: 4,
    DELIVERED: 5,
  };
  const rank = rankMap[st] || 1;
  return [
    { key: 'placed', label: 'Order Placed', done: rank >= 1, time: order?.placedAt || order?.createdAt },
    {
      key: 'confirmed',
      label: 'Confirmed by Pharmacy',
      done: rank >= 2,
      time: order?.acceptedAt || order?.confirmedAt,
    },
    {
      key: 'packed',
      label: 'Packed & Ready for Dispatch',
      done: rank >= 3,
      time: order?.readyAt || order?.packedAt,
    },
    {
      key: 'delivery',
      label: 'Out for Delivery',
      done: rank >= 4,
      time: order?.pickedUpAt || order?.dispatchedAt,
    },
    { key: 'delivered', label: 'Delivered', done: rank >= 5, time: order?.deliveredAt },
  ];
};

export default function OrdersScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const { addItem } = useCartStore();

  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [trackOrder, setTrackOrder] = useState(null);
  const [detailsOrder, setDetailsOrder] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!isAuthenticated) {
        setOrders([]);
        setErrorMsg('');
        setLoading(false);
        setRefreshing(false);
        return;
      }
      try {
        if (!silent) setLoading(true);
        setErrorMsg('');
        const data = await orderService.getOrders();
        setOrders(Array.isArray(data) ? data : []);
      } catch (err) {
        console.warn('Orders fetch error:', err?.message);
        setErrorMsg(err?.message || 'Unable to load orders.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated]
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders(orders.length > 0);
    }, [loadOrders])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders(true);
  };

  const { activeOrders, pastOrders } = useMemo(() => {
    const active = [];
    const past = [];
    orders.forEach((o) => {
      const st = String(o.status || '').toUpperCase();
      if (PAST_STATUSES.includes(st)) {
        past.push(o);
      } else {
        active.push(o);
      }
    });
    return { activeOrders: active, pastOrders: past };
  }, [orders]);

  const displayedOrders = activeTab === 'ACTIVE' ? activeOrders : pastOrders;

  const handleReorder = async (order) => {
    const rawItems = Array.isArray(order?.items) ? order.items : [];
    const catalogItems = rawItems.filter((it) => Boolean(it.productId || it.product?.id));

    if (catalogItems.length === 0) {
      Alert.alert(
        'Prescription Order',
        'These medicines were dispensed from your prescription. Upload your prescription again to reorder cleanly.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Upload Rx',
            onPress: () => router.push('/upload-prescription'),
          },
        ]
      );
      return;
    }

    for (const item of catalogItems) {
      const prod = item.product || {};
      const prodId = item.productId || prod.id;
      const price =
        prod.mrpPaise != null
          ? Number(prod.mrpPaise) / 100
          : item.unitPrice != null
          ? Number(item.unitPrice)
          : item.unitPricePaise != null
          ? Number(item.unitPricePaise) / 100
          : Number(item.price || 0);
      await addItem(
        {
          id: prodId,
          productId: prodId,
          name: prod.name || item.productName || item.name || 'Medicine',
          price,
          discountPrice: price,
          prescriptionRequired: Boolean(prod.requiresPrescription || item.requiresPrescription),
        },
        Number(item.quantity || item.qty || 1)
      );
    }
    router.push('/cart');
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await orderService.cancelOrder(
        cancelTarget.backendId || cancelTarget.id,
        cancelReason.trim() || 'Cancelled by customer'
      );
      setCancelTarget(null);
      setCancelReason('');
      await loadOrders(true);
      Alert.alert('Order Cancelled', 'Your order has been cancelled successfully.');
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
    <View style={styles.root}>
      <Header />

      {/* Header Bar + Forest Summary Banner + High-Contrast Segmented Switcher */}
      <View style={styles.topSurface}>
        <View style={styles.ordersHeroBanner}>
          <View style={styles.ordersHeroGlow} />
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.heroOverlineRow}>
                <Package size={12} color="#FDE68A" />
                <Text style={styles.heroOverlineTxt}>PHARMACY DISPATCH TRACKER</Text>
              </View>
              <Text style={styles.pageTitle}>Orders & Deliveries</Text>
              <Text style={styles.pageSub}>Live tracking, OTP handover & GST invoices</Text>
            </View>
            {isAuthenticated && (
              <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh}>
                <RefreshCw size={15} color="#A7F3D0" />
              </TouchableOpacity>
            )}
          </View>

          {isAuthenticated && (
            <View style={styles.heroStatsStrip}>
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatNum}>{activeOrders.length}</Text>
                <Text style={styles.heroStatLbl}>In Progress</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Text style={[styles.heroStatNum, { color: '#6EE7B7' }]}>{pastOrders.length}</Text>
                <Text style={styles.heroStatLbl}>Completed / Past</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Text style={[styles.heroStatNum, { color: '#FDE68A' }]}>{orders.length}</Text>
                <Text style={styles.heroStatLbl}>Total Orders</Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.tabBtn, activeTab === 'ACTIVE' && styles.tabBtnActive]}
            onPress={() => setActiveTab('ACTIVE')}
          >
            <Text style={[styles.tabText, activeTab === 'ACTIVE' && styles.tabTextActive]}>
              Active ({activeOrders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.tabBtn, activeTab === 'PAST' && styles.tabBtnActive]}
            onPress={() => setActiveTab('PAST')}
          >
            <Text style={[styles.tabText, activeTab === 'PAST' && styles.tabTextActive]}>
              History ({pastOrders.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollPad}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {!isAuthenticated ? (
          <View style={styles.guestCard}>
            <View style={styles.guestBadgeIcon}>
              <Package size={30} color="#FDE68A" />
            </View>
            <Text style={styles.guestTitle}>Sign In to Track Your Orders</Text>
            <Text style={styles.guestSub}>
              Access real-time rider tracking, 4-digit delivery OTP handover, and itemized GST receipts.
            </Text>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.guestCtaBtn}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.guestCtaText}>Sign In Now</Text>
              <ArrowRight size={15} color={colors.forestDark} />
            </TouchableOpacity>
          </View>
        ) : errorMsg ? (
          <View style={styles.emptyCard}>
            <AlertCircle size={34} color="#DC2626" />
            <Text style={styles.emptyTitle}>Unable to Load Orders</Text>
            <Text style={styles.emptySub}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryCtaBtn} onPress={() => loadOrders(false)}>
              <Text style={styles.primaryCtaText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.centerNote}>Syncing your medicine orders...</Text>
          </View>
        ) : displayedOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Package size={38} color={colors.forestPrimary} />
            <Text style={styles.emptyTitle}>
              {activeTab === 'ACTIVE' ? 'No Active Orders' : 'No Past Orders Yet'}
            </Text>
            <Text style={styles.emptySub}>
              {activeTab === 'ACTIVE'
                ? 'Order authentic medicines from Shop or upload your doctor prescription.'
                : 'Completed, cancelled, or past orders will appear here.'}
            </Text>
            <TouchableOpacity
              style={styles.primaryCtaBtn}
              onPress={() => router.push('/(patient)/shop')}
            >
              <Text style={styles.primaryCtaText}>Browse Pharmacy Shop</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listGap}>
            {displayedOrders.map((order) => {
              const st = String(order.status || 'PENDING').toUpperCase();
              const badge = getStatusStyle(st);
              const isPast = PAST_STATUSES.includes(st);
              const isCompleted = st === 'DELIVERED' || st === 'COMPLETED';
              const canCancel = !NON_CANCELLABLE_STATUSES.includes(st);
              const items = Array.isArray(order.items) ? order.items : [];
              const totalBill =
                order.total !== undefined && order.total !== null
                  ? Number(order.total)
                  : toRupees(order.totalPaise ?? order.totalAmountPaise, order.totalAmount);
              const pharmacyName = order.pharmacyName || order.pharmacy?.name || '';
              const rider = order.rider || order.assignedRider || order.delivery?.rider || null;
              const addressStr = order.address || formatAddress(order.deliveryAddress);
              const otpDigits = order.deliveryOtp ? String(order.deliveryOtp).split('') : [];

              return (
                <View key={order.backendId || order.id} style={styles.card}>
                  {/* Order Top Ribbon */}
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1, gap: 5 }}>
                      <View style={styles.orderIdRow}>
                        <View style={styles.orderNumChip}>
                          <Text style={styles.orderNumber}>
                            #{order.orderNumber || String(order.id).slice(-8).toUpperCase()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: badge.bg, borderColor: badge.border },
                          ]}
                        >
                          <View style={[styles.statusDot, { backgroundColor: badge.text }]} />
                          <Text style={[styles.statusText, { color: badge.text }]}>
                            {badge.label}
                          </Text>
                        </View>
                        {Boolean(order.prescriptionId || order.hasPrescription || order.isPrescriptionOrder) && (
                          <View style={styles.rxPill}>
                            <FileText size={10} color="#6D28D9" />
                            <Text style={styles.rxPillText}>Rx</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.placedDate}>
                        Placed {formatDateTime(order.placedAt || order.createdAt)}
                        {order.paymentMethod ? ` • ${order.paymentMethod}` : ''}
                      </Text>
                    </View>

                    <View style={styles.billBox}>
                      <Text style={styles.billLabel}>TOTAL</Text>
                      <Text style={styles.billValue}>₹{totalBill.toFixed(2)}</Text>
                    </View>
                  </View>

                  {/* Secret 4-Digit Delivery OTP Security Pass */}
                  {!isPast && otpDigits.length > 0 && (
                    <View style={styles.otpPassBar}>
                      <View style={styles.otpPassLeft}>
                        <View style={styles.otpIconBadge}>
                          <KeyRound size={14} color="#FDE68A" />
                        </View>
                        <View>
                          <Text style={styles.otpPassLabel}>DELIVERY HANDOVER OTP</Text>
                          <Text style={styles.otpPassHint}>Share only after checking parcel</Text>
                        </View>
                      </View>
                      <View style={styles.otpDigitsRow}>
                        {otpDigits.map((d, i) => (
                          <View key={i} style={styles.otpDigitTile}>
                            <Text style={styles.otpDigitTxt}>{d}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Inline Live Step Strip for Active Orders */}
                  {!isPast && (
                    <View style={styles.miniProgressWrap}>
                      {buildTimeline(order).map((s) => (
                        <View key={s.key} style={styles.miniStepCol}>
                          <View
                            style={[
                              styles.miniStepBar,
                              s.done && styles.miniStepBarDone,
                            ]}
                          />
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Items Preview Box */}
                  <View style={styles.itemsBox}>
                    {items.length > 0 ? (
                      items.slice(0, 3).map((item, idx) => (
                        <View key={item.id || idx} style={styles.itemPreviewRow}>
                          <View style={styles.itemQtyDot}>
                            <Text style={styles.itemQtyTxt}>
                              {item.quantity || item.qty || 1}x
                            </Text>
                          </View>
                          <Text style={styles.itemLine} numberOfLines={1}>
                            {item.product?.name || item.productName || item.name || 'Medicine Item'}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.itemLine}>
                        Pharmacist-verified prescription fulfillment order
                      </Text>
                    )}
                    {items.length > 3 && (
                      <Text style={styles.moreItemsText}>
                        +{items.length - 3} more medicine item(s) in receipt
                      </Text>
                    )}
                  </View>

                  {/* Store, Rider & Address Info */}
                  {(pharmacyName || rider || addressStr) && (
                    <View style={styles.metaStack}>
                      {!!pharmacyName && (
                        <View style={styles.metaRow}>
                          <Building2 size={14} color={colors.forestPrimary} />
                          <Text style={styles.metaText} numberOfLines={1}>
                            {pharmacyName}
                          </Text>
                        </View>
                      )}

                      {rider && (
                        <View style={styles.riderStrip}>
                          <View style={styles.metaRow}>
                            <Bike size={14} color="#1D4ED8" />
                            <Text style={[styles.metaText, { color: '#1E3A8A' }]}>
                              Rider: {rider.fullName || rider.name || 'Assigned Courier'}
                            </Text>
                          </View>
                          {!!rider.phone && (
                            <TouchableOpacity
                              style={styles.callRiderChip}
                              onPress={() => Linking.openURL(`tel:${rider.phone}`)}
                            >
                              <Phone size={12} color="#FFFFFF" />
                              <Text style={styles.callRiderText}>Call Rider</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}

                      {!!addressStr && (
                        <View style={styles.metaRow}>
                          <MapPin size={14} color={colors.textSecondary} />
                          <Text style={styles.addrText} numberOfLines={2}>
                            {addressStr}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Crisp Equal-Width Action Footer */}
                  <View style={styles.footerBtnsStack}>
                    <View style={styles.dualBtnRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.trackBtn}
                        onPress={() => setTrackOrder(order)}
                      >
                        <Truck size={14} color="#FFFFFF" />
                        <Text style={styles.trackBtnText}>Track Live</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.detailsBtn}
                        onPress={() => setDetailsOrder(order)}
                      >
                        <Receipt size={14} color={colors.forestPrimary} />
                        <Text style={styles.detailsBtnText}>Bill & Details</Text>
                      </TouchableOpacity>
                    </View>

                    {(canCancel || isPast) && (
                      <View style={styles.dualBtnRow}>
                        {canCancel && (
                          <TouchableOpacity
                            activeOpacity={0.85}
                            style={styles.cancelFullBtn}
                            onPress={() => {
                              setCancelTarget(order);
                              setCancelReason('');
                            }}
                          >
                            <Ban size={13} color="#DC2626" />
                            <Text style={styles.cancelBtnText}>Cancel Order</Text>
                          </TouchableOpacity>
                        )}
                        {isPast && (
                          <TouchableOpacity
                            activeOpacity={0.85}
                            style={styles.reorderFullBtn}
                            onPress={() => handleReorder(order)}
                          >
                            <RotateCcw size={13} color={colors.forestPrimary} />
                            <Text style={styles.reorderBtnText}>Reorder Medicines</Text>
                          </TouchableOpacity>
                        )}
                        {isCompleted && (
                          <TouchableOpacity
                            activeOpacity={0.85}
                            style={styles.invoicePdfBtn}
                            onPress={() => setInvoiceOrder(order)}
                          >
                            <Download size={13} color="#FFFFFF" />
                            <Text style={styles.invoicePdfBtnText}>Invoice PDF</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* TRACK ORDER MODAL */}
      <Modal
        visible={!!trackOrder}
        transparent
        animationType="slide"
        onRequestClose={() => setTrackOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTrackOrder(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Live Order Timeline</Text>
                <Text style={styles.modalSub}>
                  Order #{trackOrder?.orderNumber || String(trackOrder?.id || '').slice(-8).toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setTrackOrder(null)} style={styles.modalCloseBtn}>
                <X size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {!!trackOrder?.deliveryOtp &&
              !PAST_STATUSES.includes(String(trackOrder?.status || '').toUpperCase()) && (
                <View style={styles.otpPassBar}>
                  <View style={styles.otpPassLeft}>
                    <KeyRound size={15} color="#6EE7B7" />
                    <Text style={styles.otpPassLabel}>DELIVERY OTP</Text>
                  </View>
                  <Text style={styles.otpBigSingle}>{trackOrder.deliveryOtp}</Text>
                </View>
              )}

            <View style={styles.timelineStack}>
              {buildTimeline(trackOrder).map((step, idx, arr) => {
                const isLast = idx === arr.length - 1;
                return (
                  <View key={step.key} style={styles.timelineStep}>
                    <View style={styles.timelineLeftCol}>
                      {step.failed ? (
                        <XCircle size={20} color="#DC2626" />
                      ) : step.done ? (
                        <CheckCircle2 size={20} color={colors.forestPrimary} />
                      ) : (
                        <Clock size={20} color="#9CA3AF" />
                      )}
                      {!isLast && (
                        <View
                          style={[
                            styles.timelineConnector,
                            step.done && !step.failed && styles.timelineConnectorDone,
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.timelineRightCol}>
                      <Text
                        style={[
                          styles.timelineLabel,
                          step.failed && { color: '#DC2626' },
                          !step.done && { color: colors.textSecondary },
                        ]}
                      >
                        {step.label}
                      </Text>
                      {!!step.time && (
                        <Text style={styles.timelineTime}>{formatDateTime(step.time)}</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* ORDER BILL & RECEIPT MODAL */}
      <Modal
        visible={!!detailsOrder}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailsOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailsOrder(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Order Invoice & Summary</Text>
                <Text style={styles.modalSub}>
                  #{detailsOrder?.orderNumber || String(detailsOrder?.id || '').slice(-8).toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDetailsOrder(null)} style={styles.modalCloseBtn}>
                <X size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionLabel}>Items Dispensed</Text>
              <View style={styles.billCard}>
                {(detailsOrder?.items || []).length > 0 ? (
                  detailsOrder.items.map((item, idx) => {
                    const lineTotal =
                      item.lineTotal !== undefined && item.lineTotal !== null
                        ? Number(item.lineTotal)
                        : toRupees(
                            item.lineTotalPaise ??
                              item.totalPricePaise ??
                              (item.unitPricePaise != null
                                ? Number(item.unitPricePaise) * Number(item.quantity || 1)
                                : null),
                            (item.price || 0) * (item.quantity || 1)
                          );
                    return (
                      <View key={item.id || idx} style={styles.billRow}>
                        <Text style={styles.billItemName} numberOfLines={2}>
                          {item.quantity || item.qty || 1}x{' '}
                          {item.product?.name || item.productName || item.name || 'Medicine'}
                        </Text>
                        <Text style={styles.billItemVal}>₹{lineTotal.toFixed(2)}</Text>
                      </View>
                    );
                  })
                ) : (
                  <Text style={styles.addrText}>Verified pharmacy prescription items.</Text>
                )}
              </View>

              <Text style={styles.sectionLabel}>Payment Summary</Text>
              <View style={styles.billCard}>
                <View style={styles.billRow}>
                  <Text style={styles.billKey}>Item Subtotal</Text>
                  <Text style={styles.billItemVal}>
                    ₹
                    {(detailsOrder?.subtotal !== undefined && detailsOrder?.subtotal !== null
                      ? Number(detailsOrder.subtotal)
                      : toRupees(detailsOrder?.subtotalPaise)
                    ).toFixed(2)}
                  </Text>
                </View>

                {(detailsOrder?.deliveryFee || toRupees(detailsOrder?.deliveryFeePaise)) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billKey}>Delivery Fee</Text>
                    <Text style={styles.billItemVal}>
                      ₹
                      {(detailsOrder?.deliveryFee !== undefined && detailsOrder?.deliveryFee !== null
                        ? Number(detailsOrder.deliveryFee)
                        : toRupees(detailsOrder?.deliveryFeePaise)
                      ).toFixed(2)}
                    </Text>
                  </View>
                )}

                {(detailsOrder?.packagingFee || toRupees(detailsOrder?.packagingFeePaise)) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billKey}>Packaging & Handling</Text>
                    <Text style={styles.billItemVal}>
                      ₹
                      {(detailsOrder?.packagingFee !== undefined && detailsOrder?.packagingFee !== null
                        ? Number(detailsOrder.packagingFee)
                        : toRupees(detailsOrder?.packagingFeePaise)
                      ).toFixed(2)}
                    </Text>
                  </View>
                )}

                {(detailsOrder?.platformFee || toRupees(detailsOrder?.platformFeePaise)) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={styles.billKey}>Platform Fee</Text>
                    <Text style={styles.billItemVal}>
                      ₹
                      {(detailsOrder?.platformFee !== undefined && detailsOrder?.platformFee !== null
                        ? Number(detailsOrder.platformFee)
                        : toRupees(detailsOrder?.platformFeePaise)
                      ).toFixed(2)}
                    </Text>
                  </View>
                )}

                {(detailsOrder?.discount ||
                  toRupees(
                    detailsOrder?.couponDiscountPaise ?? detailsOrder?.discountAmountPaise,
                    detailsOrder?.discountAmount
                  )) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={[styles.billKey, { color: '#15803D' }]}>Coupon Discount</Text>
                    <Text style={[styles.billItemVal, { color: '#15803D' }]}>
                      -₹
                      {(detailsOrder?.discount !== undefined && detailsOrder?.discount !== null
                        ? Number(detailsOrder.discount)
                        : toRupees(
                            detailsOrder?.couponDiscountPaise ?? detailsOrder?.discountAmountPaise,
                            detailsOrder?.discountAmount
                          )
                      ).toFixed(2)}
                    </Text>
                  </View>
                )}

                {(detailsOrder?.coinDiscount || toRupees(detailsOrder?.coinDiscountPaise)) > 0 && (
                  <View style={styles.billRow}>
                    <Text style={[styles.billKey, { color: '#15803D' }]}>Oshud Coins Used</Text>
                    <Text style={[styles.billItemVal, { color: '#15803D' }]}>
                      -₹
                      {(detailsOrder?.coinDiscount !== undefined && detailsOrder?.coinDiscount !== null
                        ? Number(detailsOrder.coinDiscount)
                        : toRupees(detailsOrder?.coinDiscountPaise)
                      ).toFixed(2)}
                    </Text>
                  </View>
                )}

                <View style={styles.billTotalRow}>
                  <Text style={styles.billTotalLabel}>Grand Total</Text>
                  <Text style={styles.billTotalVal}>
                    ₹
                    {(detailsOrder?.total !== undefined && detailsOrder?.total !== null
                      ? Number(detailsOrder.total)
                      : toRupees(
                          detailsOrder?.totalPaise ?? detailsOrder?.totalAmountPaise,
                          detailsOrder?.totalAmount
                        )
                    ).toFixed(2)}
                  </Text>
                </View>
              </View>

              {!!(detailsOrder?.address || formatAddress(detailsOrder?.deliveryAddress)) && (
                <>
                  <Text style={styles.sectionLabel}>Delivery Address</Text>
                  <View style={styles.billCard}>
                    <Text style={styles.addrText}>
                      {detailsOrder?.address || formatAddress(detailsOrder?.deliveryAddress)}
                    </Text>
                  </View>
                </>
              )}

              {!!(detailsOrder?.cancelReason || detailsOrder?.rejectionReason) && (
                <>
                  <Text style={[styles.sectionLabel, { color: '#DC2626' }]}>
                    Cancellation / Note
                  </Text>
                  <View style={[styles.billCard, { borderColor: '#FECACA', backgroundColor: '#FEF2F2' }]}>
                    <Text style={{ fontSize: 12.5, color: '#991B1B' }}>
                      {detailsOrder.cancelReason || detailsOrder.rejectionReason}
                    </Text>
                  </View>
                </>
              )}

              {['DELIVERED', 'COMPLETED'].includes(
                String(detailsOrder?.status || '').toUpperCase()
              ) && (
                <View style={styles.detailsInvoiceRow}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.detailsInvoiceViewBtn}
                    onPress={() => {
                      const target = detailsOrder;
                      setDetailsOrder(null);
                      setInvoiceOrder(target);
                    }}
                  >
                    <FileText size={14} color={colors.forestPrimary} />
                    <Text style={styles.detailsInvoiceViewTxt}>View Tax Invoice</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.detailsInvoicePdfBtn}
                    onPress={() =>
                      downloadPatientOrderInvoicePdf(detailsOrder, user).catch((err) =>
                        Alert.alert(
                          'PDF Download Failed',
                          err?.data?.message || err?.message || 'Unable to download invoice PDF.'
                        )
                      )
                    }
                  >
                    <Download size={14} color="#FFFFFF" />
                    <Text style={styles.detailsInvoicePdfTxt}>Download PDF</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <OrderInvoiceModal
        visible={Boolean(invoiceOrder)}
        order={invoiceOrder}
        currentUser={user}
        onClose={() => setInvoiceOrder(null)}
      />

      {/* CANCEL ORDER DIALOG */}
      <Modal
        visible={!!cancelTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !isCancelling && setCancelTarget(null)}
      >
        <View style={styles.modalOverlayCenter}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !isCancelling && setCancelTarget(null)}
          />
          <View style={styles.dialogCard}>
            <View style={styles.dialogTitleRow}>
              <AlertCircle size={20} color="#DC2626" />
              <Text style={styles.dialogTitle}>Cancel Order</Text>
            </View>
            <Text style={styles.dialogDesc}>
              Are you sure you want to cancel order #
              {cancelTarget?.orderNumber || String(cancelTarget?.id || '').slice(-8).toUpperCase()}?
            </Text>
            <TextInput
              style={styles.modalInput}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Reason for cancellation (optional)"
              placeholderTextColor={colors.textSecondary}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={styles.dialogKeepBtn}
                onPress={() => setCancelTarget(null)}
                disabled={isCancelling}
              >
                <Text style={styles.dialogKeepText}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isCancelling && styles.disabledBtn]}
                onPress={handleConfirmCancel}
                disabled={isCancelling}
              >
                <Text style={styles.dialogCancelText}>
                  {isCancelling ? 'Cancelling...' : 'Cancel Order'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surfaceBg,
  },
  topSurface: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
    gap: 10,
  },
  ordersHeroBanner: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 14,
    gap: 12,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  ordersHeroGlow: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  heroOverlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  heroOverlineTxt: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pageSub: {
    fontSize: 11.5,
    color: '#D1FAE5',
    marginTop: 1,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.2)',
    borderRadius: 13,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatNum: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroStatLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D1FAE5',
  },
  heroStatDivider: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  guestCard: {
    overflow: 'hidden',
    backgroundColor: colors.forestDark,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  guestBadgeIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontSize: 18.5,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  guestSub: {
    fontSize: 12.5,
    color: '#D1FAE5',
    textAlign: 'center',
    lineHeight: 18,
  },
  guestCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FCD34D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 13,
    marginTop: 4,
  },
  guestCtaText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#EDF4EF',
    borderRadius: 13,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.forestPrimary,
    elevation: 2,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
  },
  scrollPad: {
    padding: 14,
    paddingBottom: 34,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 10,
  },
  centerNote: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: '#DCE8E0',
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  emptySub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  primaryCtaBtn: {
    marginTop: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryCtaText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  listGap: {
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 12,
    elevation: 2,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  orderNumChip: {
    backgroundColor: '#F0F9F3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  orderNumber: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  rxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  rxPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6D28D9',
  },
  placedDate: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  billBox: {
    alignItems: 'flex-end',
    backgroundColor: '#F6FAF7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E1EFE6',
  },
  billLabel: {
    fontSize: 9.5,
    color: colors.textSecondary,
    fontWeight: '800',
  },
  billValue: {
    fontSize: 15.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  otpPassBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.forestDeep,
    borderRadius: 15,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  otpIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpPassLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  otpPassLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FDE68A',
    letterSpacing: 0.5,
  },
  otpPassHint: {
    fontSize: 10.5,
    color: '#D1FAE5',
  },
  otpDigitsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  otpDigitTile: {
    width: 25,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigitTxt: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.forestDark,
  },
  miniProgressWrap: {
    flexDirection: 'row',
    gap: 5,
  },
  miniStepCol: {
    flex: 1,
  },
  miniStepBar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5EFE8',
  },
  miniStepBarDone: {
    backgroundColor: colors.forestSecondary,
  },
  otpBigSingle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    color: '#FFFFFF',
  },
  itemsBox: {
    backgroundColor: '#F6FAF7',
    borderRadius: 12,
    padding: 10,
    gap: 5,
    borderWidth: 1,
    borderColor: '#E1EFE6',
  },
  itemPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  itemQtyDot: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  itemQtyTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
  },
  itemLine: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.forestDark,
    flex: 1,
  },
  moreItemsText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.forestPrimary,
    marginTop: 2,
  },
  metaStack: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  riderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
    flexShrink: 1,
  },
  callRiderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  callRiderText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  addrText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
    flex: 1,
  },
  footerBtnsStack: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5EFE8',
    paddingTop: 10,
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 11,
  },
  trackBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  detailsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 11,
  },
  detailsBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  cancelFullBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 10,
    borderRadius: 11,
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  reorderFullBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 10,
    borderRadius: 11,
  },
  reorderBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  invoicePdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#064E3B',
    paddingVertical: 10,
    borderRadius: 11,
  },
  invoicePdfBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  detailsInvoiceRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  detailsInvoiceViewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 11,
    borderRadius: 11,
  },
  detailsInvoiceViewTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  detailsInvoicePdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 11,
  },
  detailsInvoicePdfTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.forestPrimary,
  },
  modalCloseBtn: {
    padding: 6,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 16,
  },
  timelineStack: {
    paddingVertical: 6,
  },
  timelineStep: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 52,
  },
  timelineLeftCol: {
    alignItems: 'center',
    width: 24,
  },
  timelineConnector: {
    flex: 1,
    width: 2,
    backgroundColor: '#E5E7EB',
    marginVertical: 3,
  },
  timelineConnectorDone: {
    backgroundColor: colors.forestPrimary,
  },
  timelineRightCol: {
    flex: 1,
    paddingBottom: 12,
  },
  timelineLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  timelineTime: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 8,
    marginBottom: 6,
  },
  billCard: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 7,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  billItemName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textMain,
  },
  billKey: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  billItemVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.forestDark,
  },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
    marginTop: 4,
  },
  billTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  billTotalVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestPrimary,
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  dialogTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#991B1B',
  },
  dialogDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  modalInput: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textMain,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  dialogKeepBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
  },
  dialogKeepText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMain,
  },
  dialogCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#DC2626',
  },
  dialogCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});
