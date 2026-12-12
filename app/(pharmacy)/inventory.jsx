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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import {
  Package,
  Search,
  Database,
  Plus,
  X,
  Trash2,
  ShieldAlert,
  Layers,
  AlertTriangle,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import StockCatalogExplorer from '../../src/components/admin/StockCatalogExplorer';
import pharmacyWorkspaceApi from '../../src/services/api/pharmacyWorkspace.api';
import useAuthStore from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_STOCK', label: 'In Stock' },
  { key: 'EXPIRING_SOON', label: 'Expiring (<30d)' },
  { key: 'LOW_STOCK', label: 'Low Stock' },
  { key: 'OUT_OF_STOCK', label: 'Out' },
];

const computeDaysToExpiry = (expiryDate) => {
  if (!expiryDate) return 365;
  const target = new Date(expiryDate);
  if (Number.isNaN(target.getTime())) return 365;
  return Math.ceil((target.getTime() - Date.now()) / 86400000);
};

const computeStockStatus = (units, reorderLevel, daysToExpiry) => {
  if (Number(units) <= 0) return 'OUT_OF_STOCK';
  if (Number(daysToExpiry) <= 30) return 'EXPIRING_SOON';
  if (Number(units) <= (Number(reorderLevel) || 20)) return 'LOW_STOCK';
  return 'IN_STOCK';
};

export default function PharmacyInventoryScreen() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'catalog25l' | 'backend'
  const [pharmacyId, setPharmacyId] = useState('current');

  // Active Counter Stock (persisted per pharmacyId, zero demo data)
  const [counterStock, setCounterStock] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Live Backend Database Catalog (/products & /categories)
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add from 2.5L Explorer Modal
  const [addCatalogModalOpen, setAddCatalogModalOpen] = useState(false);

  // Adjust Units Modal
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustDelta, setAdjustDelta] = useState('10');

  // Inward Backend Product Modal
  const [inwardBackendItem, setInwardBackendItem] = useState(null);
  const [inwardUnits, setInwardUnits] = useState('50');
  const [inwardBatch, setInwardBatch] = useState('');
  const [inwardExpiry, setInwardExpiry] = useState('2027-12-31');

  const stockStorageKey = `oshud_pharmacy_counter_stock_${pharmacyId}`;

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const pharm = await pharmacyWorkspaceApi.getMyPharmacy().catch(() => null);
        const resolvedPharmId = pharm?.id || user?.pharmacyId || user?.id || 'current';
        setPharmacyId(resolvedPharmId);
        const key = `oshud_pharmacy_counter_stock_${resolvedPharmId}`;

        const [prodRes, cats, stored] = await Promise.all([
          pharmacyWorkspaceApi.getProducts({ limit: 150 }).catch(() => ({ items: [] })),
          pharmacyWorkspaceApi.getCategories().catch(() => []),
          AsyncStorage.getItem(key).catch(() => null),
        ]);

        setProducts(prodRes?.items || []);
        setCategories(Array.isArray(cats) ? cats : []);

        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed)) {
              setCounterStock(
                parsed.map((row) => {
                  const dte = computeDaysToExpiry(row.expiryDate);
                  return {
                    ...row,
                    daysToExpiry: dte,
                    status: computeStockStatus(row.units, row.reorderLevel || 20, dte),
                  };
                })
              );
            }
          } catch {}
        } else {
          setCounterStock([]);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id, user?.pharmacyId]
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const saveCounterStock = useCallback(
    async (nextList) => {
      setCounterStock(nextList);
      try {
        await AsyncStorage.setItem(stockStorageKey, JSON.stringify(nextList));
      } catch {}
    },
    [stockStorageKey]
  );

  const handleInwardFromMasterCatalog = async (payload) => {
    const units = Math.max(1, Number(payload.units) || 1);
    const dte = computeDaysToExpiry(payload.expiryDate);
    const entry = {
      id: `inv-${Date.now()}`,
      catalogId: payload.catalogId || '',
      name: payload.name,
      genericName: payload.generic || '',
      manufacturer: payload.manufacturer || '',
      category: payload.category || 'General',
      batchNo: payload.batchNo,
      expiryDate: payload.expiryDate,
      daysToExpiry: dte,
      mrp: Number(payload.mrp) || 100,
      sellingPrice: Number(payload.sellingPrice) || Number(payload.mrp) || 90,
      units,
      reorderLevel: 20,
      status: computeStockStatus(units, 20, dte),
      updatedAt: new Date().toISOString(),
    };

    await saveCounterStock([entry, ...counterStock]);
    setAddCatalogModalOpen(false);
    setActiveTab('active');
    Alert.alert(
      'Stock Inwarded',
      `${units} units of ${payload.name} (Batch: ${payload.batchNo}) added to counter stock.`
    );
  };

  const handleConfirmBackendInward = async () => {
    if (!inwardBackendItem) return;
    const units = Math.max(1, parseInt(inwardUnits, 10) || 1);
    const expiry = inwardExpiry.trim() || '2027-12-31';
    const dte = computeDaysToExpiry(expiry);
    const batchNo =
      inwardBatch.trim().toUpperCase() || `WB-${Math.floor(1000 + Math.random() * 9000)}`;

    const entry = {
      id: inwardBackendItem.id,
      name: inwardBackendItem.name,
      genericName: inwardBackendItem.genericName || '',
      manufacturer: inwardBackendItem.manufacturer || '',
      category: inwardBackendItem.categoryName || 'General',
      batchNo,
      expiryDate: expiry,
      daysToExpiry: dte,
      mrp: Number(inwardBackendItem.mrp) || 0,
      sellingPrice: Number(inwardBackendItem.mrp) || 0,
      units,
      reorderLevel: 20,
      status: computeStockStatus(units, 20, dte),
      updatedAt: new Date().toISOString(),
    };

    await saveCounterStock([
      entry,
      ...counterStock.filter((x) => x.id !== inwardBackendItem.id),
    ]);
    setInwardBackendItem(null);
    setActiveTab('active');
    Alert.alert('Stock Inwarded', `${inwardBackendItem.name} (${units} units) saved.`);
  };

  const handleSaveAdjustUnits = async () => {
    if (!adjustItem) return;
    const delta = parseInt(adjustDelta, 10) || 0;
    const nextList = counterStock.map((row) => {
      if (row.id !== adjustItem.id) return row;
      const nextUnits = Math.max(0, Number(row.units || 0) + delta);
      const dte = computeDaysToExpiry(row.expiryDate);
      return {
        ...row,
        units: nextUnits,
        daysToExpiry: dte,
        status: computeStockStatus(nextUnits, row.reorderLevel || 20, dte),
        updatedAt: new Date().toISOString(),
      };
    });
    setAdjustItem(null);
    await saveCounterStock(nextList);
  };

  const confirmDeleteStock = (item) => {
    Alert.alert('Remove Medicine', `Delete ${item.name} (${item.batchNo}) from counter stock?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await saveCounterStock(counterStock.filter((x) => x.id !== item.id));
        },
      },
    ]);
  };

  const stockStats = useMemo(() => {
    const expiring = counterStock.filter((s) => s.status === 'EXPIRING_SOON').length;
    const low = counterStock.filter(
      (s) => s.status === 'LOW_STOCK' || s.status === 'OUT_OF_STOCK'
    ).length;
    return { total: counterStock.length, expiring, low };
  }, [counterStock]);

  const filteredStock = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return counterStock.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.genericName || '').toLowerCase().includes(q) ||
        String(s.batchNo || '').toLowerCase().includes(q)
      );
    });
  }, [counterStock, statusFilter, searchQuery]);

  const filteredBackendProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== 'ALL' && p.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.genericName.toLowerCase().includes(q) ||
        p.manufacturer.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery]);

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Medicine Stock & Expiry Control"
        subtitle={`${counterStock.length} counter batches • ${products.length} backend SKUs`}
      />

      {/* Top Forest Control Header */}
      <View style={styles.topControls}>
        <View style={styles.heroCard}>
          <View style={styles.heroGlow} />
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroOverline}>INVENTORY & 2.5L+ CATALOG</Text>
              <Text style={styles.heroTitle}>Pharmacy Stock Control</Text>
              <Text style={styles.heroSub}>
                {stockStats.total} Counter • {stockStats.expiring} Expiring • {stockStats.low} Low
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setAddCatalogModalOpen(true)}
              style={styles.addHeaderBtn}
            >
              <Plus size={14} color={colors.forestDark} />
              <Text style={styles.addHeaderBtnTxt}>Add Stock</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => loadData(true)} style={styles.refreshBtn}>
              <RefreshCw size={14} color="#A7F3D0" />
            </TouchableOpacity>
          </View>

          <View style={styles.tabsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('active')}
              style={[styles.tabBtn, activeTab === 'active' && styles.tabBtnActive]}
            >
              <Layers
                size={13}
                color={activeTab === 'active' ? colors.forestDark : '#D1FAE5'}
              />
              <Text
                style={[styles.tabText, activeTab === 'active' && styles.tabTextActive]}
              >
                Stock ({counterStock.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('catalog25l')}
              style={[styles.tabBtn, activeTab === 'catalog25l' && styles.tabBtnActive]}
            >
              <Database
                size={13}
                color={activeTab === 'catalog25l' ? colors.forestDark : '#D1FAE5'}
              />
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'catalog25l' && styles.tabTextActive,
                ]}
              >
                2.5L+ DB
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('backend')}
              style={[styles.tabBtn, activeTab === 'backend' && styles.tabBtnActive]}
            >
              <Package
                size={13}
                color={activeTab === 'backend' ? colors.forestDark : '#D1FAE5'}
              />
              <Text
                style={[styles.tabText, activeTab === 'backend' && styles.tabTextActive]}
              >
                Store ({products.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {activeTab !== 'catalog25l' && (
          <View style={styles.searchBar}>
            <Search size={16} color={colors.forestPrimary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={
                activeTab === 'active'
                  ? 'Search counter stock by name, generic, batch...'
                  : 'Search store products...'
              }
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={15} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {activeTab === 'active' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {STATUS_FILTERS.map((sf) => {
              const active = statusFilter === sf.key;
              return (
                <TouchableOpacity
                  key={sf.key}
                  onPress={() => setStatusFilter(sf.key)}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catText, active && { color: '#FFFFFF' }]}>
                    {sf.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {activeTab === 'backend' && categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            <TouchableOpacity
              onPress={() => setSelectedCategoryId('ALL')}
              style={[
                styles.catChip,
                selectedCategoryId === 'ALL' && styles.catChipActive,
              ]}
            >
              <Text
                style={[
                  styles.catText,
                  selectedCategoryId === 'ALL' && { color: '#FFFFFF' },
                ]}
              >
                All Categories
              </Text>
            </TouchableOpacity>
            {categories.map((c) => {
              const active = selectedCategoryId === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setSelectedCategoryId(c.id)}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catText, active && { color: '#FFFFFF' }]}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Main Content */}
      {activeTab === 'catalog25l' ? (
        <View style={{ flex: 1 }}>
          <StockCatalogExplorer
            title="Master Medicine Stock Database (2.5L+ Catalog)"
            onSelectMedicine={handleInwardFromMasterCatalog}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              colors={[colors.forestPrimary]}
            />
          }
        >
          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.forestPrimary} />
              <Text style={styles.loadingTxt}>Syncing medicine inventory...</Text>
            </View>
          ) : activeTab === 'active' ? (
            filteredStock.length === 0 ? (
              <View style={styles.emptyCard}>
                <Package size={34} color={colors.forestPrimary} />
                <Text style={styles.emptyTitle}>No Counter Stock Batches Yet</Text>
                <Text style={styles.emptySub}>
                  Tap Add Stock above to inward medicines from the 2.5L+ Master Catalog or Store Database.
                </Text>
                <TouchableOpacity
                  onPress={() => setAddCatalogModalOpen(true)}
                  style={styles.emptyCtaBtn}
                >
                  <Plus size={15} color="#FFFFFF" />
                  <Text style={styles.emptyCtaTxt}>Browse 2.5L+ Catalog</Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredStock.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      {!!item.genericName && (
                        <Text style={styles.itemGeneric}>{item.genericName}</Text>
                      )}
                      <View style={styles.metaPillsRow}>
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeTxt}>
                            {item.category || 'General'}
                          </Text>
                        </View>
                        <Text style={styles.batchTxt}>
                          Batch: {item.batchNo} • Exp: {item.expiryDate}
                        </Text>
                      </View>
                    </View>
                    <StatusBadge status={item.status} />
                  </View>

                  {item.daysToExpiry <= 30 && (
                    <View style={styles.expiryWarnRow}>
                      <AlertTriangle size={13} color="#BE123C" />
                      <Text style={styles.expiryWarnTxt}>
                        Expires in {Math.max(0, item.daysToExpiry)} day(s)!
                      </Text>
                    </View>
                  )}

                  <View style={styles.stockFooterRow}>
                    <View>
                      <Text style={styles.priceText}>
                        ₹{Number(item.sellingPrice || item.mrp).toFixed(2)}{' '}
                        {item.mrp > item.sellingPrice && (
                          <Text style={styles.mrpStrike}>
                            MRP ₹{Number(item.mrp).toFixed(0)}
                          </Text>
                        )}
                      </Text>
                      <Text style={styles.unitsTxt}>
                        {item.units} packs in counter • Reorder: {item.reorderLevel || 20}
                      </Text>
                    </View>

                    <View style={styles.stockActionsRow}>
                      <TouchableOpacity
                        onPress={() => {
                          setAdjustItem(item);
                          setAdjustDelta('10');
                        }}
                        style={styles.adjustBtn}
                      >
                        <SlidersHorizontal size={12} color={colors.forestPrimary} />
                        <Text style={styles.adjustBtnTxt}>Add Units</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => confirmDeleteStock(item)}
                        style={styles.deleteBtn}
                      >
                        <Trash2 size={15} color="#E11D48" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))
            )
          ) : filteredBackendProducts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Backend Store Medicines Found</Text>
              <Text style={styles.emptySub}>Try another search term or category.</Text>
            </View>
          ) : (
            filteredBackendProducts.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTopRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      {item.requiresPrescription && (
                        <View style={styles.rxPill}>
                          <ShieldAlert size={10} color="#BE123C" />
                          <Text style={styles.rxPillText}>Rx</Text>
                        </View>
                      )}
                    </View>
                    {!!item.genericName && (
                      <Text style={styles.itemGeneric}>{item.genericName}</Text>
                    )}
                    <Text style={styles.batchTxt}>
                      {item.categoryName} {item.packSize ? `• ${item.packSize}` : ''}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text style={styles.priceText}>₹{item.mrp.toFixed(2)}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setInwardBackendItem(item);
                        setInwardUnits('50');
                        setInwardBatch(`WB-${Math.floor(1000 + Math.random() * 9000)}-26`);
                        setInwardExpiry('2027-12-31');
                      }}
                      style={styles.inwardBtn}
                    >
                      <Plus size={12} color="#FFFFFF" />
                      <Text style={styles.inwardBtnText}>Inward</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Modal 1: Add Stock from 2.5L+ Master Catalog */}
      <Modal
        visible={addCatalogModalOpen}
        animationType="slide"
        onRequestClose={() => setAddCatalogModalOpen(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Add Stock from 2.5L+ Catalog</Text>
              <Text style={styles.modalSub}>Select category & inward medicine batch</Text>
            </View>
            <TouchableOpacity onPress={() => setAddCatalogModalOpen(false)}>
              <X size={22} color={colors.textMain} />
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1 }}>
            <StockCatalogExplorer
              title="Choose Medicine from Master Catalog"
              onSelectMedicine={handleInwardFromMasterCatalog}
            />
          </View>
        </View>
      </Modal>

      {/* Modal 2: Adjust Existing Counter Stock Units */}
      <Modal
        visible={Boolean(adjustItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setAdjustItem(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderInline}>
              <Text style={styles.modalTitle}>Adjust Units: {adjustItem?.name}</Text>
              <TouchableOpacity onPress={() => setAdjustItem(null)}>
                <X size={18} color={colors.textMain} />
              </TouchableOpacity>
            </View>
            <Text style={styles.batchTxt}>
              Current Balance: {adjustItem?.units} packs • Batch {adjustItem?.batchNo}
            </Text>
            <Text style={styles.label}>Add / Subtract Units (e.g. 20 or -5)</Text>
            <TextInput
              value={adjustDelta}
              onChangeText={setAdjustDelta}
              keyboardType="numbers-and-punctuation"
              style={styles.input}
            />
            <TouchableOpacity onPress={handleSaveAdjustUnits} style={styles.submitBtn}>
              <Text style={styles.submitBtnText}>Update Counter Stock</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal 3: Inward from Store Backend Product */}
      <Modal
        visible={Boolean(inwardBackendItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setInwardBackendItem(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderInline}>
              <Text style={styles.modalTitle}>Inward: {inwardBackendItem?.name}</Text>
              <TouchableOpacity onPress={() => setInwardBackendItem(null)}>
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>
            <Text style={styles.label}>Units Received *</Text>
            <TextInput
              value={inwardUnits}
              onChangeText={setInwardUnits}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Batch Number</Text>
            <TextInput
              value={inwardBatch}
              onChangeText={setInwardBatch}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Text style={styles.label}>Expiry Date (YYYY-MM-DD)</Text>
            <TextInput
              value={inwardExpiry}
              onChangeText={setInwardExpiry}
              style={styles.input}
            />
            <TouchableOpacity onPress={handleConfirmBackendInward} style={styles.submitBtn}>
              <Text style={styles.submitBtnText}>Save to Counter Stock</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  topControls: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
    gap: 10,
  },
  heroCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 14,
    gap: 11,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  heroGlow: {
    position: 'absolute',
    right: -25,
    top: -25,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroOverline: { fontSize: 9.5, fontWeight: '800', color: '#FDE68A', letterSpacing: 0.7 },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  heroSub: { fontSize: 11, color: '#D1FAE5', marginTop: 1 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addHeaderBtnTxt: { fontSize: 11.5, fontWeight: '900', color: colors.forestDark },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 9,
  },
  tabBtnActive: { backgroundColor: '#6EE7B7' },
  tabText: { fontSize: 11.5, fontWeight: '700', color: '#D1FAE5' },
  tabTextActive: { color: colors.forestDark, fontWeight: '900' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5F9F6',
    borderWidth: 1,
    borderColor: '#D6E6DC',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 41,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain },
  catRow: { gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 999,
    backgroundColor: '#F5F9F6',
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  catChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  catText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },

  content: { padding: 14, gap: 11, paddingBottom: 32 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', lineHeight: 17 },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    marginTop: 6,
  },
  emptyCtaTxt: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },

  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 9,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  itemTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  itemName: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  rxPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rxPillText: { fontSize: 9.5, fontWeight: '800', color: '#BE123C' },
  itemGeneric: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  metaPillsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  catBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeTxt: { fontSize: 10, fontWeight: '800', color: colors.forestPrimary },
  batchTxt: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },

  expiryWarnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  expiryWarnTxt: { fontSize: 11, fontWeight: '800', color: '#BE123C' },

  stockFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  priceText: { fontSize: 14.5, fontWeight: '900', color: colors.forestPrimary },
  mrpStrike: { fontSize: 11, color: colors.textMuted, textDecorationLine: 'line-through' },
  unitsTxt: { fontSize: 11.5, fontWeight: '700', color: colors.forestDark, marginTop: 1 },
  stockActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 9,
  },
  adjustBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  deleteBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  inwardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 9,
  },
  inwardBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },

  modalScreen: { flex: 1, backgroundColor: colors.surfaceBg, paddingTop: 46 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  modalHeaderInline: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 15.5, fontWeight: '900', color: colors.forestDark },
  modalSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 9 },
  label: { fontSize: 12, fontWeight: '700', color: colors.forestDark, marginTop: 3 },
  input: {
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textMain,
  },
  submitBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
