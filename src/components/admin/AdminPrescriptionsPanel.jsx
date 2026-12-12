import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  CheckCircle2,
  XCircle,
  X,
  Plus,
  Trash2,
  Search,
  ShoppingCart,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const RX_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending Audit' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'REJECTED', label: 'Rejected' },
];

export default function AdminPrescriptionsPanel() {
  const [list, setList] = useState([]);
  const [products, setProducts] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Zoom image modal
  const [zoomUrl, setZoomUrl] = useState('');

  // Reject reason modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Approve & Bill modal
  const [billTarget, setBillTarget] = useState(null);
  const [medSearch, setMedSearch] = useState('');
  const [billItems, setBillItems] = useState([]); // [{ productId, name, price, qty }]
  const [manualMedName, setManualMedName] = useState('');
  const [manualMedPrice, setManualMedPrice] = useState('');

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [items, prods] = await Promise.all([
        adminWorkspaceApi.getPrescriptions().catch(() => []),
        adminWorkspaceApi.getProducts({ limit: 100 }).catch(() => []),
      ]);
      setList(items);
      setProducts(prods);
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

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((r) => {
      const isPending = r.status === 'SUBMITTED' || r.status === 'PENDING_VERIFICATION';
      if (filter === 'PENDING' && !isPending) return false;
      if (filter === 'VERIFIED' && r.status !== 'VERIFIED') return false;
      if (filter === 'REJECTED' && r.status !== 'REJECTED') return false;
      if (!q) return true;
      return (
        String(r.prescriptionNumber || '').toLowerCase().includes(q) ||
        String(r.patientName || '').toLowerCase().includes(q) ||
        String(r.patientPhone || '').toLowerCase().includes(q) ||
        String(r.doctorName || '').toLowerCase().includes(q)
      );
    });
  }, [list, filter, search]);

  const matchingCatalogProducts = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.genericName || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, medSearch]);

  const subtotal = useMemo(
    () =>
      billItems.reduce(
        (sum, it) => sum + Number(it.price || 0) * Number(it.qty || 1),
        0
      ),
    [billItems]
  );
  const packagingFee = billItems.length > 0 ? 6 : 0;
  const deliveryFee = billItems.length === 0 ? 0 : subtotal >= 499 ? 0 : 30;
  const grandTotal = subtotal + packagingFee + deliveryFee;

  const addCatalogItem = (p) => {
    const price = (Number(p.mrpPaise || 0) / 100) || Number(p.mrp || 0);
    setBillItems((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        return prev.map((i) => (i.productId === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId: p.id, name: p.name, price, qty: 1 }];
    });
  };

  const addManualItem = () => {
    if (!manualMedName.trim() || !(Number(manualMedPrice) >= 0)) return;
    setBillItems((prev) => [
      ...prev,
      {
        productId: null,
        name: manualMedName.trim(),
        price: Number(manualMedPrice) || 0,
        qty: 1,
      },
    ]);
    setManualMedName('');
    setManualMedPrice('');
  };

  const handleQuickVerifyOnly = async (rx) => {
    setSubmitting(true);
    try {
      await adminWorkspaceApi.reviewPrescription(rx.id, 'VERIFIED');
      await loadData(true);
      Alert.alert('Verified', 'Prescription marked VERIFIED.');
    } catch (err) {
      Alert.alert('Verify Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveAndCreateOrder = async () => {
    if (!billTarget || billItems.length === 0) {
      Alert.alert('Add Medicines', 'Add at least one medicine item to build an order.');
      return;
    }
    setSubmitting(true);
    try {
      await adminWorkspaceApi.createWalkInOrder({
        customerName: billTarget.patientName || 'Patient',
        customerPhone: billTarget.patientPhone || undefined,
        prescriptionId: billTarget.id,
        deliveryType: 'DELIVERY',
        items: billItems.map((it) => ({
          ...(it.productId ? { productId: it.productId } : {}),
          name: it.name,
          quantity: Number(it.qty || 1),
          price: Number(it.price || 0),
        })),
        subtotal,
        discount: 0,
        packagingFee,
        platformFee: 0,
        deliveryFee,
        total: grandTotal,
        notes: `Verified Rx #${billTarget.prescriptionNumber}`,
      });
      await adminWorkspaceApi.reviewPrescription(billTarget.id, 'VERIFIED');
      setBillTarget(null);
      setBillItems([]);
      await loadData(true);
      Alert.alert('Approved & Billed', 'Walk-in dispatch order created & Rx verified.');
    } catch (err) {
      Alert.alert('Billing Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      await adminWorkspaceApi.reviewPrescription(
        rejectTarget.id,
        'REJECTED',
        rejectReason.trim() || 'Rejected during Super Admin audit'
      );
      setRejectTarget(null);
      setRejectReason('');
      await loadData(true);
      Alert.alert('Rejected', 'Prescription rejected and logged.');
    } catch (err) {
      Alert.alert('Reject Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={15} color="#64748b" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search Rx #, patient, phone, doctor..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {RX_FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key)}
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
        contentContainerStyle={styles.content}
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
        ) : filteredList.length === 0 ? (
          <Text style={styles.emptyTxt}>No prescriptions match current filter.</Text>
        ) : (
          filteredList.map((rx) => {
            const isPending =
              rx.status === 'SUBMITTED' || rx.status === 'PENDING_VERIFICATION';
            return (
              <View key={rx.id} style={styles.card}>
                <View style={styles.head}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>
                      #{rx.prescriptionNumber} • {rx.patientName}
                    </Text>
                    <Text style={styles.sub}>
                      {rx.pharmacyName} • Dr. {rx.doctorName}
                    </Text>
                    {rx.patientPhone ? (
                      <Text style={styles.sub}>Phone: {rx.patientPhone}</Text>
                    ) : null}
                  </View>
                  <StatusBadge status={rx.status} />
                </View>

                {rx.patientNote ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.noteTxt}>{rx.patientNote}</Text>
                  </View>
                ) : null}

                {rx.files?.[0]?.url ? (
                  <TouchableOpacity onPress={() => setZoomUrl(rx.files[0].url)}>
                    <Image
                      source={{ uri: rx.files[0].url }}
                      style={styles.rxImg}
                      resizeMode="cover"
                    />
                    <Text style={styles.tapZoom}>Tap image to inspect full screen</Text>
                  </TouchableOpacity>
                ) : null}

                {rx.rejectionReason ? (
                  <Text style={styles.rejReason}>Reason: {rx.rejectionReason}</Text>
                ) : null}

                {isPending && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      onPress={() => {
                        setBillTarget(rx);
                        setBillItems([]);
                        setMedSearch('');
                      }}
                      style={styles.billBtn}
                    >
                      <ShoppingCart size={13} color="#ffffff" />
                      <Text style={styles.btnTxt}>Approve & Bill</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={submitting}
                      onPress={() => handleQuickVerifyOnly(rx)}
                      style={styles.approveBtn}
                    >
                      <CheckCircle2 size={13} color="#ffffff" />
                      <Text style={styles.btnTxt}>Verify Only</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setRejectTarget(rx);
                        setRejectReason('');
                      }}
                      style={styles.rejectBtn}
                    >
                      <XCircle size={13} color="#be123c" />
                      <Text style={styles.rejectTxt}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Approve & Bill Modal */}
      <Modal
        visible={Boolean(billTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setBillTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                Bill Rx #{billTarget?.prescriptionNumber}
              </Text>
              <TouchableOpacity onPress={() => setBillTarget(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <TextInput
                value={medSearch}
                onChangeText={setMedSearch}
                placeholder="Search catalog medicines..."
                style={styles.input}
              />
              {matchingCatalogProducts.map((p) => {
                const price = (Number(p.mrpPaise || 0) / 100) || Number(p.mrp || 0);
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => addCatalogItem(p)}
                    style={styles.catPickRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.catPickName}>{p.name}</Text>
                      <Text style={styles.sub}>₹{price.toFixed(2)}</Text>
                    </View>
                    <Plus size={16} color="#064e3b" />
                  </TouchableOpacity>
                );
              })}

              <View style={styles.manualRow}>
                <TextInput
                  value={manualMedName}
                  onChangeText={setManualMedName}
                  placeholder="Custom item name"
                  style={[styles.input, { flex: 1.4 }]}
                />
                <TextInput
                  value={manualMedPrice}
                  onChangeText={setManualMedPrice}
                  placeholder="₹ Price"
                  keyboardType="numeric"
                  style={[styles.input, { flex: 0.7 }]}
                />
                <TouchableOpacity onPress={addManualItem} style={styles.manualAddBtn}>
                  <Plus size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {billItems.length > 0 && (
                <View style={styles.billBox}>
                  {billItems.map((it, idx) => (
                    <View key={`${it.name}-${idx}`} style={styles.billItemRow}>
                      <Text style={styles.billItemName} numberOfLines={1}>
                        {it.qty}x {it.name}
                      </Text>
                      <Text style={styles.billItemAmt}>
                        ₹{(it.price * it.qty).toFixed(2)}
                      </Text>
                      <TouchableOpacity
                        onPress={() =>
                          setBillItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={14} color="#be123c" />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View style={styles.billTotalRow}>
                    <Text style={styles.billTotalTxt}>
                      Total (incl ₹{packagingFee} pack + ₹{deliveryFee} del)
                    </Text>
                    <Text style={styles.billTotalTxt}>₹{grandTotal.toFixed(2)}</Text>
                  </View>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              disabled={submitting || billItems.length === 0}
              onPress={handleApproveAndCreateOrder}
              style={[
                styles.primaryBtn,
                billItems.length === 0 && { opacity: 0.5 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnTxt}>
                  Verify Rx & Place Order (₹{grandTotal.toFixed(2)})
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Reject Rx #{rejectTarget?.prescriptionNumber}
            </Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Enter reason (e.g. blurred image, expired date)"
              style={styles.input}
            />
            <View style={styles.actions}>
              <TouchableOpacity
                onPress={() => setRejectTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelTxt}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={submitting}
                onPress={handleConfirmReject}
                style={[styles.approveBtn, { backgroundColor: '#be123c' }]}
              >
                <Text style={styles.btnTxt}>Confirm Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Fullscreen Zoom Modal */}
      <Modal visible={Boolean(zoomUrl)} transparent animationType="fade" onRequestClose={() => setZoomUrl('')}>
        <View style={styles.zoomOverlay}>
          <TouchableOpacity onPress={() => setZoomUrl('')} style={styles.zoomClose}>
            <X size={22} color="#ffffff" />
          </TouchableOpacity>
          {zoomUrl ? (
            <Image source={{ uri: zoomUrl }} style={styles.zoomImg} resizeMode="contain" />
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
  chipRow: { gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  chipActive: { backgroundColor: '#064e3b' },
  chipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  noteBox: { backgroundColor: '#f8fafc', padding: 8, borderRadius: 10 },
  noteTxt: { fontSize: 11.5, color: '#334155' },
  rxImg: { width: '100%', height: 180, borderRadius: 12, backgroundColor: '#f1f5f9' },
  tapZoom: { fontSize: 10, color: '#64748b', textAlign: 'center', marginTop: 3 },
  rejReason: { fontSize: 11.5, color: '#be123c', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  billBtn: {
    flex: 1.2,
    backgroundColor: '#064e3b',
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#047857',
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  btnTxt: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  rejectBtn: {
    flex: 0.85,
    backgroundColor: '#ffe4e6',
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  rejectTxt: { color: '#be123c', fontSize: 11.5, fontWeight: '800' },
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
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 8,
  },
  catPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 6,
  },
  catPickName: { fontSize: 12.5, fontWeight: '800', color: '#0f172a' },
  manualRow: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 4 },
  manualAddBtn: {
    backgroundColor: '#064e3b',
    height: 40,
    width: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  billBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
    marginTop: 4,
  },
  billItemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  billItemName: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0f172a' },
  billItemAmt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#cbd5e1',
    paddingTop: 6,
  },
  billTotalTxt: { fontSize: 12.5, fontWeight: '900', color: '#064e3b' },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  cancelTxt: { color: '#475569', fontSize: 12, fontWeight: '800' },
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
