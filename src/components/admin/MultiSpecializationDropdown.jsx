import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import {
  ChevronDown,
  Search,
  Plus,
  Check,
  X,
  Stethoscope,
} from 'lucide-react-native';

export const extractSpecializationNames = (row) => {
  if (!row) return [];
  if (Array.isArray(row.specializations) && row.specializations.length > 0) {
    const extracted = row.specializations
      .map((s) => {
        if (typeof s === 'string') return s.trim();
        return (s?.specialization?.name || s?.name || '').trim();
      })
      .filter(Boolean);
    if (extracted.length > 0) return Array.from(new Set(extracted));
  }
  if (typeof row.specialization === 'string' && row.specialization.trim()) {
    return Array.from(
      new Set(
        row.specialization
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
  }
  return [];
};

export default function MultiSpecializationDropdown({
  label = 'Specializations *',
  selectedNames = [],
  availableSpecializations = [],
  onChange,
  onCreateSpecialization,
  placeholder = 'Tap to choose specializations',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const normalizedList = useMemo(() => {
    const map = new Map();
    (availableSpecializations || []).forEach((item) => {
      const name = String(typeof item === 'string' ? item : item?.name || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: typeof item === 'object' ? item?.id : null,
          name,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [availableSpecializations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalizedList;
    return normalizedList.filter((s) => s.name.toLowerCase().includes(q));
  }, [normalizedList, search]);

  const exactMatch = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return normalizedList.some((s) => s.name.toLowerCase() === q);
  }, [normalizedList, search]);

  const isSelected = (name) =>
    selectedNames.some((n) => String(n).toLowerCase() === String(name).toLowerCase());

  const toggleName = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    if (isSelected(clean)) {
      onChange?.(selectedNames.filter((n) => n.toLowerCase() !== clean.toLowerCase()));
    } else {
      onChange?.([...selectedNames, clean]);
    }
  };

  const handleAddCustom = async () => {
    const clean = search.trim();
    if (!clean) return;

    const existing = normalizedList.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (existing) {
      if (!isSelected(existing.name)) {
        onChange?.([...selectedNames, existing.name]);
      }
      setSearch('');
      return;
    }

    setCreating(true);
    try {
      let savedName = clean;
      if (onCreateSpecialization) {
        const created = await onCreateSpecialization(clean);
        if (created?.name) savedName = String(created.name).trim();
      }
      if (!isSelected(savedName)) {
        onChange?.([...selectedNames, savedName]);
      }
      setSearch('');
    } catch (err) {
      Alert.alert(
        'Could Not Add Specialization',
        err?.response?.data?.message || err?.message || 'Database rejected specialization'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={styles.fieldLbl}>{label}</Text>
        <Text style={styles.countHint}>
          {selectedNames.length > 0 ? `${selectedNames.length} selected` : 'Required'}
        </Text>
      </View>

      {/* Dropdown Trigger */}
      <TouchableOpacity
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
        style={styles.trigger}
      >
        <Stethoscope size={16} color="#064e3b" />
        <Text
          numberOfLines={1}
          style={[
            styles.triggerTxt,
            selectedNames.length === 0 && styles.triggerPlaceholder,
          ]}
        >
          {selectedNames.length > 0 ? selectedNames.join(', ') : placeholder}
        </Text>
        <ChevronDown size={16} color="#475569" />
      </TouchableOpacity>

      {/* Selected Tags */}
      {selectedNames.length > 0 && (
        <View style={styles.tagRow}>
          {selectedNames.map((name) => (
            <View key={name} style={styles.tagChip}>
              <Text style={styles.tagTxt}>{name}</Text>
              <TouchableOpacity
                onPress={() => toggleName(name)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <X size={12} color="#064e3b" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Dropdown Picker Modal */}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Select Specializations</Text>
                <Text style={styles.sheetSub}>
                  Loaded from database • Type a new name to add it automatically
                </Text>
              </View>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <X size={18} color="#334155" />
              </TouchableOpacity>
            </View>

            {/* Search / Create Input */}
            <View style={styles.searchBar}>
              <Search size={15} color="#64748b" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search or type new specialization..."
                placeholderTextColor="#94a3b8"
                style={styles.searchInput}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (search.trim() && !exactMatch && !creating) {
                    handleAddCustom();
                  }
                }}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <X size={14} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            {/* Add New to Database Button */}
            {search.trim().length >= 2 && !exactMatch && (
              <TouchableOpacity
                disabled={creating}
                onPress={handleAddCustom}
                style={styles.createNewBtn}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Plus size={15} color="#ffffff" />
                    <Text style={styles.createNewTxt}>
                      Add & Save "{search.trim()}" to database
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
            >
              {filtered.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>
                    {normalizedList.length === 0
                      ? 'No specializations found in database yet'
                      : `No match for "${search.trim()}"`}
                  </Text>
                  <Text style={styles.emptySub}>
                    Type a specialization name above and tap Add & Save to register it in the database.
                  </Text>
                </View>
              ) : (
                filtered.map((item) => {
                  const checked = isSelected(item.name);
                  return (
                    <TouchableOpacity
                      key={item.id || item.name}
                      onPress={() => toggleName(item.name)}
                      style={[styles.optionRow, checked && styles.optionRowActive]}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxActive]}>
                        {checked && <Check size={12} color="#ffffff" strokeWidth={3} />}
                      </View>
                      <Text
                        style={[
                          styles.optionTxt,
                          checked && styles.optionTxtActive,
                        ]}
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            <TouchableOpacity onPress={() => setOpen(false)} style={styles.doneBtn}>
              <Text style={styles.doneBtnTxt}>
                Done ({selectedNames.length} selected)
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  fieldLbl: { fontSize: 11, fontWeight: '800', color: '#334155' },
  countHint: { fontSize: 10, fontWeight: '700', color: '#64748b' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  triggerTxt: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0f172a' },
  triggerPlaceholder: { color: '#94a3b8', fontWeight: '500' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#d1fae5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagTxt: { fontSize: 11, fontWeight: '800', color: '#064e3b' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    justifyContent: 'center',
    padding: 18,
  },
  sheetCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    maxHeight: '80%',
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  sheetTitle: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  sheetSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a' },
  createNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#065f46',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  createNewTxt: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  listScroll: { maxHeight: 310 },
  listContent: { gap: 6, paddingBottom: 6 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  optionRowActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#10b981',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxActive: {
    backgroundColor: '#064e3b',
    borderColor: '#064e3b',
  },
  optionTxt: { flex: 1, fontSize: 13, fontWeight: '600', color: '#1e293b' },
  optionTxtActive: { color: '#064e3b', fontWeight: '800' },
  emptyBox: { paddingVertical: 24, alignItems: 'center', paddingHorizontal: 12 },
  emptyTitle: { fontSize: 13, fontWeight: '800', color: '#334155', textAlign: 'center' },
  emptySub: { fontSize: 11, color: '#64748b', textAlign: 'center', marginTop: 4 },
  doneBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  doneBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
});
