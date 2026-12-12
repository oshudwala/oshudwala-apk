import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Plus,
  Search,
  Layers,
  Database,
  Trash2,
  SlidersHorizontal,
  AlertCircle,
  X,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import StockCatalogExplorer from '../../src/components/admin/StockCatalogExplorer';
import adminWorkspaceApi from '../../src/services/api/adminWorkspace.api';

const WAREHOUSE_SETTING_KEY = 'admin_warehouse_stock';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_STOCK', label: 'In Stock' },
  { key: 'EXPIRING_SOON', label: 'Expiring Soon' },
  { key: 'LOW_STOCK', label: 'Low Stock' },
  { key: 'OUT_OF_STOCK', label: 'Out of Stock' },
];

const computeDaysToExpiry = (expiryDate) => {
  if (!expiryDate) return 365;
  const target = new Date(expiryDate);
  if (Number.isNaN(target.getTime())) return 365;
  return Math.ceil((target.getTime() - Date.now()) / 86400000);
};

const computeStockStatus = (stockUnits, reorderLevel, daysToExpiry) => {
  if (Number(stockUnits) <= 0) return 'OUT_OF_STOCK';
  if (Number(daysToExpiry) <= 30) return 'EXPIRING_SOON';
  if (Number(stockUnits) <= (Number(reorderLevel) || 20)) return 'LOW_STOCK';
  return 'IN_STOCK';
};

export default function AdminStockScreen() {
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'catalog'
  const [inventory, setInventory] = useState([]);
  const [backendCategories, setBackendCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Add Stock via 2.5L Explorer Modal
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Adjust Stock Modal
  const [adjustItem, setAdjustItem] = useState(null);
  const [stockDelta, setStockDelta] = useState('10');

  // Delete Confirm Modal
  const [deleteItem, setDeleteItem] = useState(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [settings, cats] = await Promise.all([
        adminWorkspaceApi.getSettings().catch(() => []),
        adminWorkspaceApi.getCategories().catch(() => []),
      ]);
      const settingEntry = (Array.isArray(settings) ? settings : []).find(
        (s) => s.key === WAREHOUSE_SETTING_KEY
      );
      const rawList = Array.isArray(settingEntry?.value) ? settingEntry.value : [];
      const hydrated = rawList.map((row) => {
        const dte = computeDaysToExpiry(row.expiryDate);
        return {
          ...row,
          daysToExpiry: dte,
          status: computeStockStatus(row.stock, row.reorderLevel || 20, dte),
        };
      });
      setInventory(hydrated);
      setBackendCategories(Array.isArray(cats) ? cats : []);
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

  const persistInventory = async (nextList) => {
    setInventory(nextList);
    setSaving(true);
    try {
      await adminWorkspaceApi.saveSetting(WAREHOUSE_SETTING_KEY, nextList);
    } catch (err) {
      Alert.alert(
        'Sync Notice',
        err?.response?.data?.message || err?.message || 'Failed to sync warehouse stock to server.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInwardFromCatalog = async (payload) => {
    const dte = computeDaysToExpiry(payload.expiryDate);
    const units = Math.max(1, Number(payload.units) || 1);
    const newItem = {
      id: `inv-${Date.now()}`,
      catalogId: payload.catalogId || '',
      name: payload.name,
      generic: payload.generic,
      manufacturer: payload.manufacturer,
      category: payload.category,
      form: payload.form,
      pack: payload.pack,
      batchNo: payload.batchNo,
      expiryDate: payload.expiryDate,
      daysToExpiry: dte,
      mrp: Number(payload.mrp) || 100,
      sellingPrice: Number(payload.sellingPrice) || Number(payload.mrp) || 90,
      stock: units,
      reorderLevel: 20,
      status: computeStockStatus(units, 20, dte),
      updatedAt: new Date().toISOString(),
    };

    const nextList = [newItem, ...inventory];
    await persistInventory(nextList);

    // Optional sync to PostgreSQL /products storefront catalog
    if (payload.publishToStore && backendCategories.length > 0) {
      const catMatch =
        backendCategories.find((c) =>
          String(c.name || '').toLowerCase().includes(String(payload.category || '').split(' ')[0].toLowerCase())
        ) || backendCategories[0];
      adminWorkspaceApi
        .createProduct({
          name: payload.name,
          genericName: payload.generic || undefined,
          manufacturer: payload.manufacturer || undefined,
          packSize: payload.pack || undefined,
          categoryId: catMatch.id,
          mrpPaise: Math.max(100, Math.round((Number(payload.mrp) || 100) * 100)),
          requiresPrescription: false,
          isActive: true,
        })
        .catch(() => {});
    }

    setAddModalOpen(false);
    setActiveTab('active');
    Alert.alert(
      'Stock Inwarded',
      `Added ${units} units of ${payload.name} (Batch: ${payload.batchNo}) to Central Inventory.`
    );
  };

  const handleSaveAdjust = async () => {
    if (!adjustItem) return;
    const delta = parseInt(stockDelta, 10) || 0;
    const nextList = inventory.map((row) => {
      if (row.id !== adjustItem.id) return row;
      const nextUnits = Math.max(0, Number(row.stock || 0) + delta);
      const dte = computeDaysToExpiry(row.expiryDate);
      return {
        ...row,
        stock: nextUnits,
        daysToExpiry: dte,
        status: computeStockStatus(nextUnits, row.reorderLevel || 20, dte),
        updatedAt: new Date().toISOString(),
      };
    });
    setAdjustItem(null);
    await persistInventory(nextList);
  };

  const handleConfirmDelete = async () => {
    if (!deleteItem) return;
    const nextList = inventory.filter((row) => row.id !== deleteItem.id);
    setDeleteItem(null);
    await persistInventory(nextList);
  };

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(row.name || '').toLowerCase().includes(q) ||
        String(row.generic || '').toLowerCase().includes(q) ||
        String(row.batchNo || '').toLowerCase().includes(q) ||
        String(row.category || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, statusFilter, search]);

  const kpis = useMemo(() => {
    return {
      total: inventory.length,
      inStock: inventory.filter((r) => r.status === 'IN_STOCK').length,
      low: inventory.filter((r) => r.status === 'LOW_STOCK' || r.status === 'OUT_OF_STOCK').length,
      expiring: inventory.filter((r) => r.status === 'EXPIRING_SOON').length,
    };
  }, [inventory]);

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Inventory & Stock Control"
        subtitle="Central ledger, batch expiry & 2.5L catalog"
      />

      <View style={styles.topPanel}>
        {/* Header CTA Row matching Web */}
        <View style={styles.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Central Inventory</Text>
            <Text style={styles.heroSub}>Batch tracking, expiry & 2.5L+ Master Catalog</Text>
          </View>
          <TouchableOpacity
            onPress={() => setAddModalOpen(true)}
            style={styles.addCatalogBtn}
          >
            <Plus size={14} color="#ffffff" />
            <Text style={styles.addCatalogTxt}>Add from 2.5L</Text>
          </TouchableOpacity>
        </View>

        {/* Web's 2 Sub-Navigation Tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            onPress={() => setActiveTab('active')}
            style={[styles.tabBtn, activeTab === 'active' && styles.tabBtnActive]}
          >
            <Layers size={14} color={activeTab === 'active' ? '#ffffff' : '#064e3b'} />
            <Text style={[styles.tabTxt, activeTab === 'active' && { color: '#ffffff' }]}>
              Active Stock ({inventory.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('catalog')}
            style={[styles.tabBtn, activeTab === 'catalog' && styles.tabBtnActive]}
          >
            <Database size={14} color={activeTab === 'catalog' ? '#ffffff' : '#064e3b'} />
            <Text style={[styles.tabTxt, activeTab === 'catalog' && { color: '#ffffff' }]}>
              Master 2.5L+
            </Text>
            <View style={styles.badge254k}>
              <Text style={styles.badge254kTxt}>254k</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {activeTab === 'active' ? (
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
          {/* KPI Summary Row */}
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{kpis.total}</Text>
              <Text style={styles.kpiLbl}>Batches</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#047857' }]}>{kpis.inStock}</Text>
              <Text style={styles.kpiLbl}>In Stock</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#b45309' }]}>{kpis.low}</Text>
              <Text style={styles.kpiLbl}>Low / Out</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: '#be123c' }]}>{kpis.expiring}</Text>
              <Text style={styles.kpiLbl}>Expiring</Text>
            </View>
          </View>

          {/* Search & Status Filters */}
          <View style={styles.searchBox}>
            <Search size={15} color="#64748b" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search active stock by name, generic formula or batch..."
              placeholderTextColor="#94a3b8"
              style={styles.searchInput}
            />
            {saving && <ActivityIndicator size="small" color="#064e3b" />}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {STATUS_FILTERS.map((sf) => {
              const active = statusFilter === sf.key;
              return (
                <TouchableOpacity
                  key={sf.key}
                  onPress={() => setStatusFilter(sf.key)}
                  style={[styles.fChip, active && styles.fChipActive]}
                >
                  <Text style={[styles.fChipTxt, active && { color: '#ffffff' }]}>
                    {sf.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color="#064e3b" />
            </View>
          ) : filteredInventory.length === 0 ? (
            <View style={styles.emptyBox}>
              <Layers size={28} color="#064e3b" />
              <Text style={styles.emptyTitle}>No Warehouse Stock Found</Text>
              <Text style={styles.emptySub}>
                Tap "+ Add from 2.5L" or switch to the Master 2.5L+ tab to inward medicines from the Excel catalog.
              </Text>
              <TouchableOpacity
                onPress={() => setActiveTab('catalog')}
                style={styles.emptyBtn}
              >
                <Database size={14} color="#ffffff" />
                <Text style={styles.emptyBtnTxt}>Browse 2.5L Medicine Catalog</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredInventory.map((row) => (
              <View key={row.id} style={styles.card}>
                <View style={styles.cardHeadRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{row.name}</Text>
                    <Text style={styles.sub}>{row.generic}</Text>
                    <Text style={styles.mfgTxt}>{row.manufacturer}</Text>
                  </View>
                  <StatusBadge status={row.status} />
                </View>

                <View style={styles.metaStrip}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeTxt}>{row.category || 'General'}</Text>
                  </View>
                  <View style={styles.batchBadge}>
                    <Text style={styles.batchBadgeTxt}>Batch: {row.batchNo}</Text>
                  </View>
                  <Text style={styles.expTxt}>Exp: {row.expiryDate}</Text>
                  {row.daysToExpiry <= 30 && (
                    <View style={styles.expWarnBadge}>
                      <AlertCircle size={10} color="#be123c" />
                      <Text style={styles.expWarnTxt}>{row.daysToExpiry}d left</Text>
                    </View>
                  )}
                </View>

                <View style={styles.numbersBox}>
                  <View style={styles.numCol}>
                    <Text style={styles.numLbl}>PRICING</Text>
                    <View style={styles.priceLine}>
                      <Text style={styles.sellPrice}>
                        ₹{Number(row.sellingPrice || 0).toFixed(2)}
                      </Text>
                      <Text style={styles.mrpStrike}>
                        MRP ₹{Number(row.mrp || 0).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.numCol, { alignItems: 'flex-end' }]}>
                    <Text style={styles.numLbl}>CURRENT STOCK</Text>
                    <Text style={styles.stockQty}>{row.stock} units</Text>
                    <Text style={styles.reorderTxt}>Min: {row.reorderLevel || 20}</Text>
                  </View>
                </View>

                <View style={styles.actRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setAdjustItem(row);
                      setStockDelta('10');
                    }}
                    style={styles.adjustBtn}
                  >
                    <SlidersHorizontal size={13} color="#064e3b" />
                    <Text style={styles.adjustBtnTxt}>Adjust Stock</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setDeleteItem(row)}
                    style={styles.delBtn}
                  >
                    <Trash2 size={14} color="#be123c" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <View style={styles.catalogTabWrap}>
          <StockCatalogExplorer
            title="Super Admin Master Medicine Database (2.5L Dataset)"
            onSelectMedicine={handleInwardFromCatalog}
          />
        </View>
      )}

      {/* MODAL 1: ADD STOCK VIA 2.5L MASTER CATALOG */}
      <Modal
        visible={addModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: '88%' }]}>
            <View style={styles.cardHeadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Add Stock to Central Inventory</Text>
                <Text style={styles.sub}>
                  Choose from 2.5L+ catalog by category & inward batch
                </Text>
              </View>
              <TouchableOpacity onPress={() => setAddModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <StockCatalogExplorer
              nested
              title="Select Medicine from 2.5L Catalog"
              onSelectMedicine={handleInwardFromCatalog}
            />
          </View>
        </View>
      </Modal>

      {/* MODAL 2: ADJUST STOCK */}
      <Modal
        visible={Boolean(adjustItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setAdjustItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.cardHeadRow}>
              <Text style={styles.modalTitle}>Adjust Stock</Text>
              <TouchableOpacity onPress={() => setAdjustItem(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.itemTitle}>{adjustItem?.name}</Text>
            <Text style={styles.sub}>
              Current Stock: {adjustItem?.stock} units • Batch: {adjustItem?.batchNo}
            </Text>

            <Text style={styles.fieldLbl}>Add Units (or negative to subtract)</Text>
            <View style={styles.quickDeltaRow}>
              {['-10', '-5', '+5', '+10', '+50'].map((d) => (
                <TouchableOpacity
                  key={d}
                  onPress={() => setStockDelta(d)}
                  style={[styles.deltaChip, stockDelta === d && styles.deltaChipActive]}
                >
                  <Text style={[styles.deltaChipTxt, stockDelta === d && { color: '#ffffff' }]}>
                    {d}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={stockDelta}
              onChangeText={setStockDelta}
              keyboardType="numbers-and-punctuation"
              style={styles.input}
            />

            <View style={styles.actRow}>
              <TouchableOpacity onPress={() => setAdjustItem(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveAdjust} style={styles.saveBtn}>
                <Text style={styles.saveBtnTxt}>Save Stock</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 3: DELETE CONFIRMATION */}
      <Modal
        visible={Boolean(deleteItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Stock Item</Text>
            <Text style={styles.sub}>
              Are you sure you want to remove{' '}
              <Text style={{ fontWeight: '900', color: '#be123c' }}>{deleteItem?.name}</Text> (Batch:{' '}
              {deleteItem?.batchNo}) from inventory?
            </Text>
            <View style={styles.actRow}>
              <TouchableOpacity onPress={() => setDeleteItem(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmDelete}
                style={[styles.saveBtn, { backgroundColor: '#be123c' }]}
              >
                <Text style={styles.saveBtnTxt}>Confirm Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  topPanel: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroTitle: { fontSize: 15, fontWeight: '900', color: '#064e3b' },
  heroSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  addCatalogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#064e3b',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
  },
  addCatalogTxt: { color: '#ffffff', fontSize: 11.5, fontWeight: '800' },
  tabsRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: { backgroundColor: '#064e3b' },
  tabTxt: { fontSize: 11.5, fontWeight: '800', color: '#064e3b' },
  badge254k: {
    backgroundColor: '#10b981',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  badge254kTxt: { fontSize: 9, fontWeight: '900', color: '#ffffff' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  catalogTabWrap: { flex: 1, padding: 14 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  kpiVal: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  kpiLbl: { fontSize: 10, fontWeight: '700', color: '#64748b' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0f172a' },
  chipRow: { gap: 6 },
  fChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  fChipActive: { backgroundColor: '#064e3b', borderColor: '#064e3b' },
  fChipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    alignItems: 'center',
    gap: 7,
  },
  emptyTitle: { fontSize: 14, fontWeight: '900', color: '#064e3b' },
  emptySub: { fontSize: 11.5, color: '#64748b', textAlign: 'center', lineHeight: 16 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#064e3b',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    marginTop: 4,
  },
  emptyBtnTxt: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '900', color: '#064e3b' },
  sub: { fontSize: 11.5, color: '#475569', marginTop: 1 },
  mfgTxt: { fontSize: 10.5, color: '#64748b', marginTop: 1 },
  metaStrip: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  catBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#d1fae5',
  },
  catBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#064e3b' },
  batchBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  batchBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#334155' },
  expTxt: { fontSize: 10.5, fontWeight: '700', color: '#64748b' },
  expWarnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expWarnTxt: { fontSize: 9.5, fontWeight: '800', color: '#be123c' },
  numbersBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  numCol: { gap: 2 },
  numLbl: { fontSize: 9.5, fontWeight: '800', color: '#64748b' },
  priceLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sellPrice: { fontSize: 14, fontWeight: '900', color: '#064e3b' },
  mrpStrike: { fontSize: 11, color: '#94a3b8', textDecorationLine: 'line-through' },
  stockQty: { fontSize: 13.5, fontWeight: '900', color: '#0f172a' },
  reorderTxt: { fontSize: 10, color: '#64748b' },
  actRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  adjustBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    paddingVertical: 9,
    borderRadius: 10,
  },
  adjustBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#064e3b' },
  delBtn: {
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  fieldLbl: { fontSize: 11, fontWeight: '800', color: '#064e3b', marginTop: 4 },
  quickDeltaRow: { flexDirection: 'row', gap: 6 },
  deltaChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  deltaChipActive: { backgroundColor: '#064e3b' },
  deltaChipTxt: { fontSize: 11.5, fontWeight: '800', color: '#064e3b' },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
  },
  cancelTxt: { fontSize: 12.5, fontWeight: '800', color: '#475569' },
  saveBtn: {
    flex: 1,
    backgroundColor: '#064e3b',
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnTxt: { color: '#ffffff', fontSize: 12.5, fontWeight: '900' },
});
