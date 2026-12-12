import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Search,
  Bike,
  CheckCircle2,
  X,
  Building2,
  Calendar,
  Coins,
  FileText,
  XCircle,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING_PHARMACY_REVIEW', label: 'Pending' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY_FOR_PICKUP', label: 'Ready' },
  { key: 'RIDER_ASSIGNED', label: 'Rider Assigned' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const DATE_FILTERS = [
  { key: 'ALL', label: 'All Dates' },
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: 'WEEK', label: '7 Days' },
];

export default function AdminOrdersPanel() {
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [detailOrder, setDetailOrder] = useState(null);
  const [rxPreviewUrl, setRxPreviewUrl] = useState('');
  const [assignOrder, setAssignOrder] = useState(null);
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [ordList, ridList] = await Promise.all([
        adminWorkspaceApi.getOrders().catch(() => []),
        adminWorkspaceApi.getRiders().catch(() => []),
      ]);
      setOrders(ordList);
      setRiders(ridList);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const weekAgoMs = now.getTime() - 7 * 86400 * 1000;

    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      const dIso = o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : '';
      if (dateFilter === 'TODAY' && dIso !== todayStr) return false;
      if (dateFilter === 'YESTERDAY' && dIso !== yesterdayStr) return false;
      if (dateFilter === 'WEEK' && o.createdAt && new Date(o.createdAt).getTime() < weekAgoMs) {
        return false;
      }
      if (!q) return true;
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        String(o.customerPhone || '').toLowerCase().includes(q) ||
        String(o.pharmacyName || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, dateFilter, searchQuery]);

  const handleStatusChange = async (orderId, nextStatus, reason) => {
    setSubmitting(true);
    try {
      await adminWorkspaceApi.updateOrderStatus(orderId, nextStatus, reason);
      await loadData(true);
      setDetailOrder(null);
      Alert.alert('Updated', `Order updated to ${nextStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      Alert.alert('Status Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelTarget) return;
    setSubmitting(true);
    try {
      await adminWorkspaceApi.cancelOrder(
        cancelTarget.id,
        cancelReason.trim() || 'Cancelled by Super Admin'
      );
      setCancelTarget(null);
      setCancelReason('');
      setDetailOrder(null);
      await loadData(true);
      Alert.alert('Cancelled', 'Order has been cancelled.');
    } catch (err) {
      Alert.alert('Cancel Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignRider = async () => {
    if (!assignOrder || !selectedRiderId) {
      Alert.alert('Select Rider', 'Choose an active rider to assign.');
      return;
    }
    setAssigning(true);
    try {
      await adminWorkspaceApi.assignRiderToOrders(selectedRiderId, [assignOrder.id]);
      setAssignOrder(null);
      setSelectedRiderId('');
      await loadData(true);
      Alert.alert('Rider Assigned', 'Order has been dispatched to the rider.');
    } catch (err) {
      Alert.alert('Dispatch Failed', err?.response?.data?.message || err?.message);
    } finally {
      setAssigning(false);
    }
  };

  const getNextActions = (o) => {
    const acts = [];
    if (o.status === 'PENDING_PHARMACY_REVIEW') {
      acts.push({ label: 'Approve', status: 'ACCEPTED', color: '#064e3b' });
      acts.push({ label: 'Reject', status: 'REJECTED', color: '#be123c' });
    } else if (o.status === 'ACCEPTED') {
      acts.push({ label: 'Start Packing', status: 'PREPARING', color: '#b45309' });
    } else if (o.status === 'PREPARING') {
      acts.push({ label: 'Mark Ready', status: 'READY_FOR_PICKUP', color: '#047857' });
    }
    if (
      !o.assignedRider &&
      ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'].includes(o.status)
    ) {
      acts.push({ label: 'Assign Rider', action: 'ASSIGN', color: '#1d4ed8' });
    }
    return acts;
  };

  return (
    <View style={styles.root}>
      {/* Search & Filter Header */}
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={15} color="#64748b" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search order #, patient, phone, pharmacy..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={15} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Date Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {DATE_FILTERS.map((df) => {
            const active = dateFilter === df.key;
            return (
              <TouchableOpacity
                key={df.key}
                onPress={() => setDateFilter(df.key)}
                style={[styles.dateChip, active && styles.dateChipActive]}
              >
                <Calendar size={11} color={active ? '#ffffff' : '#475569'} />
                <Text style={[styles.dateChipTxt, active && { color: '#ffffff' }]}>
                  {df.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Status Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setStatusFilter(f.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={['#064e3b']}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : filteredOrders.length === 0 ? (
          <Text style={styles.emptyTxt}>No orders match current filters.</Text>
        ) : (
          filteredOrders.map((o) => {
            const acts = getNextActions(o);
            const hasRx = Boolean(o.prescriptionId || o.prescriptionFiles?.length > 0);
            return (
              <TouchableOpacity
                key={o.id}
                activeOpacity={0.85}
                onPress={() => setDetailOrder(o)}
                style={styles.orderCard}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderNum}>
                      #{o.orderNumber} • {o.customerName}
                    </Text>
                    <Text style={styles.subTxt}>
                      {new Date(o.createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      • {o.paymentMethod}
                    </Text>
                  </View>
                  <StatusBadge status={o.status} />
                </View>

                <View style={styles.metaRow}>
                  <Building2 size={12} color="#64748b" />
                  <Text style={styles.metaTxt}>{o.pharmacyName}</Text>
                  {o.assignedRider ? (
                    <View style={styles.riderPill}>
                      <Bike size={11} color="#1d4ed8" />
                      <Text style={styles.riderPillTxt}>{o.assignedRider.name}</Text>
                    </View>
                  ) : null}
                  {hasRx ? (
                    <View style={styles.rxPill}>
                      <FileText size={11} color="#7e22ce" />
                      <Text style={styles.rxPillTxt}>Rx</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.bottomRow}>
                  <Text style={styles.totalTxt}>
                    ₹{Number(o.total || 0).toFixed(2)} ({o.items?.length || 1} items)
                  </Text>
                  {o.coinsUsed > 0 ? (
                    <View style={styles.coinTag}>
                      <Coins size={11} color="#b45309" />
                      <Text style={styles.coinTagTxt}>{o.coinsUsed} coins</Text>
                    </View>
                  ) : null}
                </View>

                {acts.length > 0 ? (
                  <View style={styles.actionRow}>
                    {acts.map((act) => (
                      <TouchableOpacity
                        key={act.label}
                        onPress={(e) => {
                          e.stopPropagation();
                          if (act.action === 'ASSIGN') {
                            setAssignOrder(o);
                            setSelectedRiderId('');
                          } else {
                            handleStatusChange(o.id, act.status);
                          }
                        }}
                        style={[styles.actBtn, { backgroundColor: act.color }]}
                      >
                        <Text style={styles.actBtnTxt}>{act.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Order Detail Modal */}
      <Modal
        visible={Boolean(detailOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Order #{detailOrder?.orderNumber}</Text>
              <TouchableOpacity onPress={() => setDetailOrder(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            {detailOrder ? (
              <ScrollView style={{ maxHeight: 460 }}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Patient</Text>
                  <Text style={styles.detailVal}>
                    {detailOrder.customerName} ({detailOrder.customerPhone || 'N/A'})
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Pharmacy</Text>
                  <Text style={styles.detailVal}>{detailOrder.pharmacyName}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Delivery Address</Text>
                  <Text style={styles.detailVal}>
                    {detailOrder.address || detailOrder.deliveryType}
                  </Text>
                </View>

                <Text style={styles.sectionSub}>Items ({detailOrder.items?.length || 0})</Text>
                {(detailOrder.items || []).map((it, idx) => (
                  <View key={it.id || idx} style={styles.itemLine}>
                    <Text style={styles.itemLineTxt}>
                      {it.qty}x {it.name}
                    </Text>
                    <Text style={styles.itemLinePrice}>
                      ₹{(Number(it.price || 0) * Number(it.qty || 1)).toFixed(2)}
                    </Text>
                  </View>
                ))}

                <View style={styles.billBox}>
                  <View style={styles.billLine}>
                    <Text style={styles.billLbl}>Subtotal</Text>
                    <Text style={styles.billVal}>₹{Number(detailOrder.subtotal || 0).toFixed(2)}</Text>
                  </View>
                  {detailOrder.discount > 0 && (
                    <View style={styles.billLine}>
                      <Text style={styles.billLbl}>Discount / Coins</Text>
                      <Text style={[styles.billVal, { color: '#15803d' }]}>
                        -₹{Number(detailOrder.discount || 0).toFixed(2)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.billLine}>
                    <Text style={styles.billLbl}>Packaging + Platform</Text>
                    <Text style={styles.billVal}>
                      ₹{(Number(detailOrder.packagingFee || 0) + Number(detailOrder.platformFee || 0)).toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.billLine}>
                    <Text style={styles.billLbl}>Delivery Fee</Text>
                    <Text style={styles.billVal}>₹{Number(detailOrder.deliveryFee || 0).toFixed(2)}</Text>
                  </View>
                  <View style={[styles.billLine, { borderTopWidth: 1, borderTopColor: '#cbd5e1', paddingTop: 6, marginTop: 4 }]}>
                    <Text style={styles.billTotalLbl}>Grand Total</Text>
                    <Text style={styles.billTotalVal}>₹{Number(detailOrder.total || 0).toFixed(2)}</Text>
                  </View>
                </View>

                {detailOrder.prescriptionFiles?.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setRxPreviewUrl(detailOrder.prescriptionFiles[0].url || detailOrder.prescriptionFiles[0].storageKey)}
                    style={styles.rxPreviewBtn}
                  >
                    <FileText size={14} color="#7e22ce" />
                    <Text style={styles.rxPreviewTxt}>View Attached Prescription</Text>
                  </TouchableOpacity>
                )}

                {detailOrder.status !== 'DELIVERED' && detailOrder.status !== 'CANCELLED' && (
                  <TouchableOpacity
                    disabled={submitting}
                    onPress={() => setCancelTarget(detailOrder)}
                    style={styles.cancelOrderBtn}
                  >
                    <XCircle size={14} color="#be123c" />
                    <Text style={styles.cancelOrderTxt}>Cancel Order</Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Assign Rider Modal */}
      <Modal
        visible={Boolean(assignOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setAssignOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Assign Rider • #{assignOrder?.orderNumber}</Text>
              <TouchableOpacity onPress={() => setAssignOrder(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 280 }}>
              {riders.map((r) => {
                const rid = r.userId || r.id;
                const selected = selectedRiderId === rid;
                return (
                  <TouchableOpacity
                    key={rid}
                    onPress={() => setSelectedRiderId(rid)}
                    style={[styles.riderRow, selected && styles.riderRowActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.riderName}>{r.fullName}</Text>
                      <Text style={styles.subTxt}>
                        {r.phone} • {r.vehicleType} • {r.status}
                      </Text>
                    </View>
                    {selected ? <CheckCircle2 size={18} color="#064e3b" /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              disabled={assigning}
              onPress={handleAssignRider}
              style={styles.primaryBtn}
            >
              {assigning ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnTxt}>Confirm Dispatch</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Cancel Order Reason Modal */}
      <Modal
        visible={Boolean(cancelTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cancel Order #{cancelTarget?.orderNumber}</Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Cancellation reason (optional)"
              style={styles.input}
            />
            <View style={styles.actionRow}>
              <TouchableOpacity onPress={() => setCancelTarget(null)} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnTxt}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={submitting}
                onPress={handleCancelOrder}
                style={[styles.primaryBtn, { flex: 1, backgroundColor: '#be123c' }]}
              >
                <Text style={styles.primaryBtnTxt}>Confirm Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Rx Image Zoom Modal */}
      <Modal visible={Boolean(rxPreviewUrl)} transparent animationType="fade" onRequestClose={() => setRxPreviewUrl('')}>
        <View style={styles.zoomOverlay}>
          <TouchableOpacity onPress={() => setRxPreviewUrl('')} style={styles.zoomClose}>
            <X size={22} color="#ffffff" />
          </TouchableOpacity>
          {rxPreviewUrl ? (
            <Image source={{ uri: rxPreviewUrl }} style={styles.zoomImg} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  toolbar: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a' },
  chipScroll: { gap: 6 },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  dateChipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  dateChipTxt: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  chipActive: { backgroundColor: '#064e3b' },
  chipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  listContent: { padding: 14, paddingBottom: 40, gap: 10 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 13 },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderNum: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  subTxt: { fontSize: 11, color: '#64748b', marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaTxt: { fontSize: 11.5, color: '#475569', fontWeight: '600' },
  riderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  riderPillTxt: { fontSize: 10, fontWeight: '800', color: '#1d4ed8' },
  rxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#f3e8ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rxPillTxt: { fontSize: 10, fontWeight: '800', color: '#7e22ce' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalTxt: { fontSize: 13, fontWeight: '900', color: '#064e3b' },
  coinTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  coinTagTxt: { fontSize: 10, fontWeight: '800', color: '#b45309' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  actBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  actBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#ffffff' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  detailRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  detailLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748b' },
  detailVal: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  sectionSub: { fontSize: 12, fontWeight: '800', color: '#0f172a', marginTop: 10, marginBottom: 4 },
  itemLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  itemLineTxt: { fontSize: 12.5, color: '#334155', flex: 1 },
  itemLinePrice: { fontSize: 12.5, fontWeight: '800', color: '#0f172a' },
  billBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 8,
    gap: 4,
  },
  billLine: { flexDirection: 'row', justifyContent: 'space-between' },
  billLbl: { fontSize: 11.5, color: '#64748b' },
  billVal: { fontSize: 11.5, fontWeight: '700', color: '#0f172a' },
  billTotalLbl: { fontSize: 13, fontWeight: '900', color: '#064e3b' },
  billTotalVal: { fontSize: 13.5, fontWeight: '900', color: '#064e3b' },
  rxPreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f3e8ff',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 10,
  },
  rxPreviewTxt: { fontSize: 12, fontWeight: '800', color: '#7e22ce' },
  cancelOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ffe4e6',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 10,
  },
  cancelOrderTxt: { fontSize: 12, fontWeight: '800', color: '#be123c' },
  riderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  riderRowActive: { borderColor: '#064e3b', backgroundColor: '#ecfdf5' },
  riderName: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
  },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnTxt: { fontSize: 13, fontWeight: '900', color: '#ffffff' },
  secondaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  secondaryBtnTxt: { fontSize: 13, fontWeight: '800', color: '#475569' },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomClose: {
    position: 'absolute',
    top: 46,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 20,
  },
  zoomImg: { width: '94%', height: '80%' },
});
