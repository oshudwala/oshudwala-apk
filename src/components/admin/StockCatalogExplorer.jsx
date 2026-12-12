import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Switch,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  Search,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Package,
} from 'lucide-react-native';
import { stockCatalogService } from '../../services/stockCatalogService';

const formatCount = (n) => (n > 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export default function StockCatalogExplorer({
  onSelectMedicine,
  title = 'Master Medicine Stock Catalog (2.5L Dataset)',
  nested = false,
}) {
  const categories = stockCatalogService.getCategories();
  const [selectedSlug, setSelectedSlug] = useState(
    categories[0]?.slug || 'antibiotics-antibacterials'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Inward Staging Modal State
  const [stagingMed, setStagingMed] = useState(null);
  const [inwardUnits, setInwardUnits] = useState('50');
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('2027-11-30');
  const [customMrp, setCustomMrp] = useState('');
  const [customSelling, setCustomSelling] = useState('');
  const [publishToStore, setPublishToStore] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setCurrentPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadSlice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockCatalogService.searchCatalog({
        query: debouncedQuery,
        categorySlug: selectedSlug,
        page: currentPage,
        limit: 20,
      });
      setItems(res.items || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, selectedSlug, currentPage]);

  useEffect(() => {
    loadSlice();
  }, [loadSlice]);

  const openInwardModal = (med) => {
    setStagingMed(med);
    setInwardUnits('50');
    setBatchNo(`WB-${Math.floor(1000 + Math.random() * 9000)}-26`);
    setExpiryDate('2027-11-30');
    const mrpVal = Number(med.mrp) || 100;
    setCustomMrp(String(mrpVal));
    setCustomSelling(String(Math.round(mrpVal * 0.9 * 100) / 100));
    setPublishToStore(false);
  };

  const handleConfirmInward = () => {
    if (!stagingMed) return;
    const qty = parseInt(inwardUnits, 10);
    if (!(qty > 0)) {
      Alert.alert('Invalid Units', 'Enter a positive number of units to inward.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) {
      Alert.alert('Invalid Expiry', 'Enter expiry date as YYYY-MM-DD (e.g. 2027-11-30).');
      return;
    }
    const payload = {
      catalogId: stagingMed.id,
      name: stagingMed.name,
      generic: stagingMed.generic || 'Standard Formulation',
      manufacturer: stagingMed.mfg || 'Certified Pharma',
      category: stagingMed.category || selectedCatObj?.name || 'General',
      form: stagingMed.form || 'Tablet',
      pack: stagingMed.pack || 'Standard Pack',
      batchNo: batchNo.trim().toUpperCase() || `WB-${Math.floor(1000 + Math.random() * 9000)}`,
      expiryDate: expiryDate.trim(),
      mrp: Number(customMrp) || Number(stagingMed.mrp) || 100,
      sellingPrice: Number(customSelling) || Number(customMrp) || 90,
      units: qty,
      publishToStore,
    };
    setStagingMed(null);
    if (typeof onSelectMedicine === 'function') {
      onSelectMedicine(payload);
    }
  };

  const selectedCatObj = categories.find((c) => c.slug === selectedSlug);

  return (
    <View style={styles.root}>
      {/* Search & Category Controls Card */}
      <View style={styles.controlsCard}>
        <View style={styles.titleRow}>
          <Sparkles size={15} color="#059669" />
          <Text style={styles.heading}>{title}</Text>
        </View>
        <Text style={styles.subHeading}>
          21 medical categories • <Text style={styles.bold}>2,54,372</Text> Total Excel Catalog SKUs
        </Text>

        <View style={styles.searchBox}>
          <Search size={15} color="#64748b" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search brand name, generic or manufacturer..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={15} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          {categories.map((cat) => {
            const active = selectedSlug === cat.slug;
            return (
              <TouchableOpacity
                key={cat.slug}
                onPress={() => {
                  setSelectedSlug(cat.slug);
                  setCurrentPage(1);
                }}
                style={[styles.catPill, active && styles.catPillActive]}
              >
                <Text style={[styles.catPillTxt, active && { color: '#ffffff' }]} numberOfLines={1}>
                  {cat.name}
                </Text>
                <View style={[styles.countChip, active && styles.countChipActive]}>
                  <Text style={[styles.countChipTxt, active && { color: '#ffffff' }]}>
                    {formatCount(cat.count)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Results Strip */}
      <View style={styles.resultsBar}>
        <Text style={styles.resultsTxt}>
          Showing <Text style={styles.bold}>{items.length}</Text> of{' '}
          <Text style={styles.bold}>{totalCount}</Text> in{' '}
          <Text style={styles.bold}>{selectedCatObj?.name || 'Category'}</Text>
        </Text>
        {loading && <ActivityIndicator size="small" color="#064e3b" />}
      </View>

      {/* Catalog List */}
      <ScrollView
        style={nested ? { maxHeight: 340 } : { flex: 1 }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 && !loading ? (
          <View style={styles.emptyBox}>
            <Package size={24} color="#94a3b8" />
            <Text style={styles.emptyTxt}>
              No medicines match "{searchQuery}" in this category.
            </Text>
          </View>
        ) : (
          items.map((med, idx) => (
            <View key={med.id || idx} style={styles.medCard}>
              <View style={styles.medTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{med.name}</Text>
                  <Text style={styles.medGeneric} numberOfLines={2}>
                    {med.generic || 'Standard Formulation'}
                  </Text>
                </View>
                <View style={styles.idPill}>
                  <Text style={styles.idPillTxt}>{med.id}</Text>
                </View>
              </View>

              <View style={styles.medMetaRow}>
                <View style={styles.formBadge}>
                  <Text style={styles.formBadgeTxt}>{med.form || 'Tablet'}</Text>
                </View>
                {med.pack ? (
                  <Text style={styles.packTxt} numberOfLines={1}>
                    {med.pack}
                  </Text>
                ) : null}
              </View>

              <View style={styles.medBottomRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mfgTxt} numberOfLines={1}>
                    {med.mfg || 'Certified Pharma'}
                  </Text>
                  <Text style={styles.mrpTxt}>
                    Standard MRP:{' '}
                    <Text style={styles.mrpStrong}>
                      {Number(med.mrp) > 0 ? `₹${Number(med.mrp).toFixed(2)}` : 'On Request'}
                    </Text>
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => openInwardModal(med)}
                  style={styles.inwardBtn}
                >
                  <Plus size={13} color="#ffffff" />
                  <Text style={styles.inwardBtnTxt}>Inward Stock</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <View style={styles.paginationBar}>
            <Text style={styles.pageInfo}>
              Page <Text style={styles.bold}>{currentPage}</Text> of{' '}
              <Text style={styles.bold}>{totalPages}</Text>
            </Text>
            <View style={styles.pageBtns}>
              <TouchableOpacity
                disabled={currentPage <= 1}
                onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={[styles.pageBtn, currentPage <= 1 && { opacity: 0.35 }]}
              >
                <ChevronLeft size={16} color="#064e3b" />
              </TouchableOpacity>
              <View style={styles.pageNumBox}>
                <Text style={styles.pageNumTxt}>{currentPage}</Text>
              </View>
              <TouchableOpacity
                disabled={currentPage >= totalPages}
                onPress={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={[styles.pageBtn, currentPage >= totalPages && { opacity: 0.35 }]}
              >
                <ChevronRight size={16} color="#064e3b" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* INWARD MEDICINE TO ACTIVE INVENTORY MODAL */}
      <Modal
        visible={Boolean(stagingMed)}
        transparent
        animationType="slide"
        onRequestClose={() => setStagingMed(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Inward Medicine to Active Inventory</Text>
                <Text style={styles.modalSub}>
                  From 2.5L Master Catalog • {stagingMed?.category}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setStagingMed(null)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {stagingMed ? (
              <ScrollView style={{ maxHeight: 430 }} showsVerticalScrollIndicator={false}>
                {/* Selected Medicine Info Banner */}
                <View style={styles.infoBanner}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.infoName}>{stagingMed.name}</Text>
                    <View style={styles.idPill}>
                      <Text style={styles.idPillTxt}>{stagingMed.id}</Text>
                    </View>
                  </View>
                  <Text style={styles.infoGeneric}>{stagingMed.generic}</Text>
                  <Text style={styles.infoMeta}>
                    {stagingMed.mfg} • {stagingMed.form} ({stagingMed.pack})
                  </Text>
                </View>

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Units to Inward *</Text>
                    <TextInput
                      value={inwardUnits}
                      onChangeText={setInwardUnits}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Batch Number *</Text>
                    <TextInput
                      value={batchNo}
                      onChangeText={setBatchNo}
                      autoCapitalize="characters"
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.fieldLbl}>Expiry Date (YYYY-MM-DD) *</Text>
                <TextInput
                  value={expiryDate}
                  onChangeText={setExpiryDate}
                  placeholder="2027-11-30"
                  style={styles.input}
                />

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>MRP (₹) *</Text>
                    <TextInput
                      value={customMrp}
                      onChangeText={setCustomMrp}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Selling Price (₹) *</Text>
                    <TextInput
                      value={customSelling}
                      onChangeText={setCustomSelling}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLbl}>Sync to Patient Storefront (/products)</Text>
                    <Text style={styles.switchHint}>Also creates product SKU in backend catalog</Text>
                  </View>
                  <Switch
                    value={publishToStore}
                    onValueChange={setPublishToStore}
                    trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                  />
                </View>
              </ScrollView>
            ) : null}

            <View style={styles.modalFooter}>
              <TouchableOpacity onPress={() => setStagingMed(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleConfirmInward} style={styles.confirmBtn}>
                <Plus size={15} color="#ffffff" />
                <Text style={styles.confirmTxt}>Add to Active Stock</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: 10 },
  controlsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heading: { fontSize: 13.5, fontWeight: '900', color: '#064e3b', flex: 1 },
  subHeading: { fontSize: 11, color: '#64748b' },
  bold: { fontWeight: '800', color: '#064e3b' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 40,
    gap: 7,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0f172a' },
  catRow: { gap: 6, paddingTop: 2 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catPillActive: { backgroundColor: '#064e3b', borderColor: '#064e3b' },
  catPillTxt: { fontSize: 11, fontWeight: '800', color: '#334155', maxWidth: 180 },
  countChip: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countChipActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  countChipTxt: { fontSize: 9.5, fontWeight: '900', color: '#047857' },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  resultsTxt: { fontSize: 11, color: '#64748b' },
  listContent: { gap: 9, paddingBottom: 30 },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTxt: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  medCard: {
    backgroundColor: '#ffffff',
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 7,
  },
  medTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  medName: { fontSize: 13.5, fontWeight: '900', color: '#064e3b' },
  medGeneric: { fontSize: 11, color: '#475569', marginTop: 2 },
  idPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  idPillTxt: { fontSize: 9.5, fontWeight: '800', color: '#334155' },
  medMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  formBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#d1fae5',
  },
  formBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#064e3b' },
  packTxt: { fontSize: 10.5, color: '#64748b', flex: 1 },
  medBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  mfgTxt: { fontSize: 10.5, color: '#64748b' },
  mrpTxt: { fontSize: 11, color: '#475569', marginTop: 2 },
  mrpStrong: { fontSize: 12.5, fontWeight: '900', color: '#064e3b' },
  inwardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#064e3b',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  inwardBtnTxt: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
  },
  pageInfo: { fontSize: 11.5, color: '#64748b' },
  pageBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pageBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  pageNumBox: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#ecfdf5',
  },
  pageNumTxt: { fontSize: 12, fontWeight: '900', color: '#064e3b' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 10,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modalTitle: { fontSize: 15.5, fontWeight: '900', color: '#064e3b' },
  modalSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  infoBanner: {
    backgroundColor: '#ecfdf5',
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginBottom: 10,
    gap: 4,
  },
  infoName: { fontSize: 13.5, fontWeight: '900', color: '#064e3b', flex: 1 },
  infoGeneric: { fontSize: 11.5, color: '#334155', fontWeight: '600' },
  infoMeta: { fontSize: 10.5, color: '#047857', fontWeight: '700' },
  twoCol: { flexDirection: 'row', gap: 8 },
  fieldLbl: { fontSize: 11, fontWeight: '800', color: '#064e3b', marginBottom: 4 },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 9,
    color: '#0f172a',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
  },
  switchHint: { fontSize: 10, color: '#64748b' },
  modalFooter: { flexDirection: 'row', gap: 8, marginTop: 4 },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
  },
  cancelTxt: { fontSize: 12.5, fontWeight: '800', color: '#475569' },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#064e3b',
    borderRadius: 11,
    paddingVertical: 12,
  },
  confirmTxt: { fontSize: 12.5, fontWeight: '900', color: '#ffffff' },
});
