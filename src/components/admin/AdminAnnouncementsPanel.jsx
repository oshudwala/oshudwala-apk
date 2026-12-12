import React, { useState, useCallback, useMemo } from 'react';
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
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Plus,
  Trash2,
  Megaphone,
  Wrench,
  AlertTriangle,
  Power,
  Edit3,
  Clock,
  Users,
  Search,
  Eye,
  RefreshCw,
  ChevronDown,
  Check,
  X,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const TYPE_OPTIONS = [
  {
    value: 'INFO',
    label: 'General',
    subtitle: 'Updates & offers',
    icon: Megaphone,
    badgeBg: '#dcfce7',
    badgeBorder: '#bbf7d0',
    badgeFg: '#15803d',
    activeBg: '#ecfdf5',
    activeBorder: '#064e3b',
    previewBg: '#064e3b',
    previewText: '#ffffff',
    previewChipBg: 'rgba(167,243,208,0.2)',
    previewChipFg: '#a7f3d0',
  },
  {
    value: 'WARNING',
    label: 'Maintenance',
    subtitle: 'Scheduled notice',
    icon: Wrench,
    badgeBg: '#fef3c7',
    badgeBorder: '#fde68a',
    badgeFg: '#b45309',
    activeBg: '#fffbeb',
    activeBorder: '#d97706',
    previewBg: '#f59e0b',
    previewText: '#451a03',
    previewChipBg: 'rgba(69,26,3,0.12)',
    previewChipFg: '#451a03',
  },
  {
    value: 'URGENT',
    label: 'Emergency',
    subtitle: 'Critical alert',
    icon: AlertTriangle,
    badgeBg: '#fee2e2',
    badgeBorder: '#fecaca',
    badgeFg: '#dc2626',
    activeBg: '#fff1f2',
    activeBorder: '#e11d48',
    previewBg: '#dc2626',
    previewText: '#ffffff',
    previewChipBg: 'rgba(255,255,255,0.2)',
    previewChipFg: '#ffffff',
  },
];

const ROLE_OPTIONS = [
  { value: 'ALL', label: 'Everyone (All Portals)' },
  { value: 'PATIENT', label: 'Patients' },
  { value: 'DOCTOR', label: 'Doctors' },
  { value: 'PHARMACY', label: 'Pharmacies' },
  { value: 'RECEPTIONIST', label: 'Receptionists' },
  { value: 'RIDER', label: 'Riders' },
  { value: 'SUPER_ADMIN', label: 'Super Admins' },
];

const EXPIRY_PRESETS = [
  { value: '', label: 'No auto-expiry (Permanent until paused)' },
  { value: '24H', label: 'Expire after 24 Hours' },
  { value: '3D', label: 'Expire after 3 Days' },
  { value: '7D', label: 'Expire after 7 Days' },
  { value: '30D', label: 'Expire after 30 Days' },
  { value: 'CUSTOM', label: 'Custom Date (YYYY-MM-DD)' },
];

const getTypeMeta = (prio) =>
  TYPE_OPTIONS.find((t) => t.value === prio) || TYPE_OPTIONS[0];

const formatDisplayDate = (iso) => {
  if (!iso) return 'No expiry';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function AdminAnnouncementsPanel() {
  const [list, setList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [typeDropOpen, setTypeDropOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('INFO');
  const [targetRoles, setTargetRoles] = useState(['ALL']);
  const [expiryPreset, setExpiryPreset] = useState('');
  const [customExpiryDate, setCustomExpiryDate] = useState('');
  const [expiryDropOpen, setExpiryDropOpen] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const items = await adminWorkspaceApi.getAnnouncementsAdmin().catch(() => []);
      setList(items);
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

  const isExpired = (a) =>
    Boolean(a.expiresAt && new Date(a.expiresAt).getTime() <= Date.now());

  const kpis = useMemo(() => {
    const live = list.filter((a) => a.isActive && !isExpired(a));
    return {
      total: list.length,
      live: live.length,
      maintenance: live.filter((a) => (a.priority || a.type) === 'WARNING').length,
      emergency: live.filter((a) => (a.priority || a.type) === 'URGENT').length,
    };
  }, [list]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((a) => {
      const exp = isExpired(a);
      const prio = a.priority || a.type || 'INFO';
      if (statusFilter === 'ACTIVE' && (!a.isActive || exp)) return false;
      if (statusFilter === 'PAUSED' && (a.isActive || exp)) return false;
      if (statusFilter === 'EXPIRED' && !exp) return false;
      if (typeFilter !== 'ALL' && prio !== typeFilter) return false;
      if (!q) return true;
      return (
        String(a.title || '').toLowerCase().includes(q) ||
        String(a.message || '').toLowerCase().includes(q)
      );
    });
  }, [list, statusFilter, typeFilter, searchQuery]);

  const openModal = (item = null) => {
    setEditingItem(item);
    setExpiryDropOpen(false);
    if (item) {
      setTitle(item.title || '');
      setMessage(item.message || '');
      setPriority(item.priority || item.type || 'INFO');
      setTargetRoles(
        Array.isArray(item.targetRoles) && item.targetRoles.length
          ? item.targetRoles
          : ['ALL']
      );
      setIsActive(item.isActive !== false);
      if (item.expiresAt) {
        setExpiryPreset('CUSTOM');
        setCustomExpiryDate(String(item.expiresAt).slice(0, 10));
      } else {
        setExpiryPreset('');
        setCustomExpiryDate('');
      }
    } else {
      setTitle('');
      setMessage('');
      setPriority('INFO');
      setTargetRoles(['ALL']);
      setIsActive(true);
      setExpiryPreset('');
      setCustomExpiryDate('');
    }
    setModalOpen(true);
  };

  const toggleRole = (roleValue) => {
    if (roleValue === 'ALL') {
      setTargetRoles(['ALL']);
      return;
    }
    setTargetRoles((prev) => {
      const withoutAll = prev.filter((r) => r !== 'ALL');
      if (withoutAll.includes(roleValue)) {
        const next = withoutAll.filter((r) => r !== roleValue);
        return next.length ? next : ['ALL'];
      }
      return [...withoutAll, roleValue];
    });
  };

  const computeExpiresIso = () => {
    if (!expiryPreset) return null;
    const now = Date.now();
    if (expiryPreset === '24H') return new Date(now + 86400000).toISOString();
    if (expiryPreset === '3D') return new Date(now + 3 * 86400000).toISOString();
    if (expiryPreset === '7D') return new Date(now + 7 * 86400000).toISOString();
    if (expiryPreset === '30D') return new Date(now + 30 * 86400000).toISOString();
    if (expiryPreset === 'CUSTOM' && customExpiryDate.trim()) {
      const dt = new Date(`${customExpiryDate.trim()}T23:59:59Z`);
      if (!Number.isNaN(dt.getTime())) return dt.toISOString();
    }
    return null;
  };

  const handleSave = async () => {
    if (title.trim().length < 2 || message.trim().length < 2) {
      Alert.alert('Required', 'Title and message must be at least 2 characters.');
      return;
    }
    if (expiryPreset === 'CUSTOM' && !/^\d{4}-\d{2}-\d{2}$/.test(customExpiryDate.trim())) {
      Alert.alert('Invalid Date', 'Enter custom expiry date as YYYY-MM-DD.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        message: message.trim(),
        priority,
        targetRoles: targetRoles.length ? targetRoles : ['ALL'],
        isActive: Boolean(isActive),
        expiresAt: computeExpiresIso(),
      };
      if (editingItem) {
        await adminWorkspaceApi.updateAnnouncement(editingItem.id, payload);
      } else {
        await adminWorkspaceApi.createAnnouncement(payload);
      }
      setModalOpen(false);
      await loadData(true);
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert('Delete Broadcast', `Delete "${item.title}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminWorkspaceApi.deleteAnnouncement(item.id);
            await loadData(true);
          } catch (err) {
            Alert.alert('Delete Failed', err?.response?.data?.message || err?.message);
          }
        },
      },
    ]);
  };

  const selectedTypeMeta = getTypeMeta(priority);
  const SelectedIcon = selectedTypeMeta.icon;
  const activeTypeFilterLabel =
    typeFilter === 'ALL'
      ? 'All Types'
      : getTypeMeta(typeFilter).label;

  return (
    <View style={styles.root}>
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
        {/* Hero Broadcast Header Banner matching Web */}
        <View style={styles.heroBanner}>
          <View style={styles.heroPill}>
            <Text style={styles.heroPillTxt}>GLOBAL BROADCAST BAR</Text>
          </View>
          <View style={styles.heroTitleRow}>
            <Megaphone size={20} color="#6ee7b7" />
            <Text style={styles.heroTitle}>Platform Announcements</Text>
          </View>
          <Text style={styles.heroSub}>
            Publish General notices, Maintenance schedules, or Emergency alerts to header bars across portals.
          </Text>
          <View style={styles.heroBtnRow}>
            <TouchableOpacity onPress={() => loadData(true)} style={styles.heroOutlineBtn}>
              <RefreshCw size={13} color="#ffffff" />
              <Text style={styles.heroOutlineTxt}>Refresh</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openModal(null)} style={styles.heroPrimaryBtn}>
              <Plus size={14} color="#064e3b" />
              <Text style={styles.heroPrimaryTxt}>New Announcement</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KPI 2x2 Summary Strip matching Web */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLbl}>TOTAL BROADCASTS</Text>
            <Text style={[styles.kpiVal, { color: '#064e3b' }]}>{kpis.total}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: '#a7f3d0' }]}>
            <Text style={[styles.kpiLbl, { color: '#047857' }]}>LIVE RIGHT NOW</Text>
            <Text style={[styles.kpiVal, { color: '#047857' }]}>{kpis.live}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: '#fde68a' }]}>
            <Text style={[styles.kpiLbl, { color: '#b45309' }]}>MAINTENANCE</Text>
            <Text style={[styles.kpiVal, { color: '#b45309' }]}>{kpis.maintenance}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: '#fecdd3' }]}>
            <Text style={[styles.kpiLbl, { color: '#be123c' }]}>EMERGENCY</Text>
            <Text style={[styles.kpiVal, { color: '#be123c' }]}>{kpis.emergency}</Text>
          </View>
        </View>

        {/* Filter & Search Card */}
        <View style={styles.filterCard}>
          <View style={styles.searchBox}>
            <Search size={14} color="#64748b" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search announcements..."
              placeholderTextColor="#94a3b8"
              style={styles.searchInput}
            />
          </View>

          <View style={styles.filterRowSplit}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {[
                { key: 'ALL', label: 'All Status' },
                { key: 'ACTIVE', label: 'Active' },
                { key: 'PAUSED', label: 'Paused' },
                { key: 'EXPIRED', label: 'Expired' },
              ].map((s) => (
                <TouchableOpacity
                  key={s.key}
                  onPress={() => setStatusFilter(s.key)}
                  style={[styles.fChip, statusFilter === s.key && styles.fChipActive]}
                >
                  <Text style={[styles.fChipTxt, statusFilter === s.key && { color: '#ffffff' }]}>
                    {s.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              onPress={() => setTypeDropOpen((o) => !o)}
              style={styles.typeDropTrigger}
            >
              <Text style={styles.typeDropTxt}>{activeTypeFilterLabel}</Text>
              <ChevronDown size={14} color="#064e3b" />
            </TouchableOpacity>
          </View>

          {typeDropOpen && (
            <View style={styles.inlineMenu}>
              {[
                { value: 'ALL', label: 'All Types' },
                { value: 'INFO', label: 'General' },
                { value: 'WARNING', label: 'Maintenance' },
                { value: 'URGENT', label: 'Emergency' },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    setTypeFilter(opt.value);
                    setTypeDropOpen(false);
                  }}
                  style={[styles.inlineItem, typeFilter === opt.value && styles.inlineItemActive]}
                >
                  <Text style={styles.inlineItemTxt}>{opt.label}</Text>
                  {typeFilter === opt.value && <Check size={14} color="#064e3b" />}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Announcements List */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Megaphone size={28} color="#064e3b" />
            <Text style={styles.emptyTitle}>No announcements found</Text>
            <Text style={styles.emptySub}>
              Create a General, Maintenance, or Emergency broadcast to notify users instantly.
            </Text>
            <TouchableOpacity onPress={() => openModal(null)} style={styles.emptyBtn}>
              <Plus size={14} color="#ffffff" />
              <Text style={styles.emptyBtnTxt}>Create First Announcement</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map((a) => {
            const meta = getTypeMeta(a.priority || a.type);
            const TypeIcon = meta.icon;
            const exp = isExpired(a);
            const statusStr = exp ? 'EXPIRED' : a.isActive ? 'ACTIVE' : 'PAUSED';
            return (
              <View key={a.id} style={styles.card}>
                <View style={styles.cardTopMeta}>
                  <View
                    style={[
                      styles.prioBadge,
                      { backgroundColor: meta.badgeBg, borderColor: meta.badgeBorder },
                    ]}
                  >
                    <TypeIcon size={12} color={meta.badgeFg} />
                    <Text style={[styles.prioTxt, { color: meta.badgeFg }]}>{meta.label}</Text>
                  </View>
                  <StatusBadge status={statusStr} />
                </View>

                <View style={styles.rolesLine}>
                  <Users size={12} color="#047857" />
                  <Text style={styles.rolesLineTxt}>
                    {(a.targetRoles || ['ALL'])
                      .map((r) => ROLE_OPTIONS.find((ro) => ro.value === r)?.label || r)
                      .join(', ')}
                  </Text>
                </View>

                <Text style={styles.itemTitle}>{a.title}</Text>
                <Text style={styles.msgTxt}>{a.message}</Text>

                <View style={styles.timeMetaRow}>
                  <Clock size={11} color="#64748b" />
                  <Text style={styles.sub}>
                    Created: {formatDisplayDate(a.createdAt)} • Expires: {formatDisplayDate(a.expiresAt)}
                  </Text>
                </View>

                <View style={styles.actRow}>
                  <TouchableOpacity
                    onPress={() =>
                      adminWorkspaceApi
                        .updateAnnouncement(a.id, { isActive: !a.isActive })
                        .then(() => loadData(true))
                    }
                    style={[
                      styles.pauseBtn,
                      a.isActive
                        ? { backgroundColor: '#fffbeb', borderColor: '#fde68a' }
                        : { backgroundColor: '#ecfdf5', borderColor: '#bbf7d0' },
                    ]}
                  >
                    <Power size={13} color={a.isActive ? '#b45309' : '#047857'} />
                    <Text
                      style={[
                        styles.pauseBtnTxt,
                        { color: a.isActive ? '#b45309' : '#047857' },
                      ]}
                    >
                      {a.isActive ? 'Pause' : 'Activate'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => openModal(a)} style={styles.iconActionBtn}>
                    <Edit3 size={14} color="#064e3b" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(a)} style={styles.delIconBtn}>
                    <Trash2 size={14} color="#be123c" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Announcement Modal matching Web 1:1 */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.headRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingItem ? 'Edit Platform Announcement' : 'Broadcast New Announcement'}
                </Text>
                <Text style={styles.modalSub}>
                  Displayed immediately on the global header bar across selected portals
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
              {/* 1. Announcement Type Cards */}
              <Text style={styles.fieldLbl}>Announcement Type</Text>
              <View style={styles.typeCardsRow}>
                {TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = priority === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setPriority(opt.value)}
                      style={[
                        styles.typeSelectCard,
                        active && {
                          backgroundColor: opt.activeBg,
                          borderColor: opt.activeBorder,
                          borderWidth: 1.5,
                        },
                      ]}
                    >
                      <Icon size={16} color={active ? opt.badgeFg : '#0f172a'} />
                      <Text style={styles.typeCardTitle}>{opt.label}</Text>
                      <Text style={styles.typeCardSub}>{opt.subtitle}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 2. Headline / Title */}
              <Text style={styles.fieldLbl}>Headline / Title *</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                maxLength={150}
                placeholder="e.g. Scheduled System Maintenance Tonight 11 PM – 12 AM"
                style={styles.input}
              />

              {/* 3. Message */}
              <Text style={styles.fieldLbl}>Announcement Message *</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                maxLength={2000}
                placeholder="Write clear instructions or details for users..."
                multiline
                style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
              />

              {/* 4. Target Audience Multi-Select Chips */}
              <Text style={styles.fieldLbl}>Target Audience</Text>
              <View style={styles.roleWrap}>
                {ROLE_OPTIONS.map((r) => {
                  const active = targetRoles.includes(r.value);
                  return (
                    <TouchableOpacity
                      key={r.value}
                      onPress={() => toggleRole(r.value)}
                      style={[styles.roleChip, active && styles.roleChipActive]}
                    >
                      <Text style={[styles.roleTxt, active && { color: '#ffffff' }]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 5. Auto-Expire Preset Dropdown */}
              <Text style={styles.fieldLbl}>Auto-Expire At (Optional)</Text>
              <TouchableOpacity
                onPress={() => setExpiryDropOpen((o) => !o)}
                style={styles.dropdownTrigger}
              >
                <Text style={styles.dropdownVal}>
                  {EXPIRY_PRESETS.find((e) => e.value === expiryPreset)?.label ||
                    EXPIRY_PRESETS[0].label}
                </Text>
                <ChevronDown size={15} color="#064e3b" />
              </TouchableOpacity>
              {expiryDropOpen && (
                <View style={styles.inlineMenu}>
                  {EXPIRY_PRESETS.map((ep) => (
                    <TouchableOpacity
                      key={ep.value}
                      onPress={() => {
                        setExpiryPreset(ep.value);
                        setExpiryDropOpen(false);
                      }}
                      style={[styles.inlineItem, expiryPreset === ep.value && styles.inlineItemActive]}
                    >
                      <Text style={styles.inlineItemTxt}>{ep.label}</Text>
                      {expiryPreset === ep.value && <Check size={14} color="#064e3b" />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {expiryPreset === 'CUSTOM' && (
                <TextInput
                  value={customExpiryDate}
                  onChangeText={setCustomExpiryDate}
                  placeholder="Custom Expiry Date (YYYY-MM-DD)"
                  style={[styles.input, { marginTop: 8 }]}
                />
              )}

              {/* 6. Publish Immediately Toggle */}
              <View style={styles.publishRow}>
                <Text style={styles.publishTxt}>Publish Immediately</Text>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
                />
              </View>

              {/* 7. Live Header Bar Preview */}
              <View style={styles.previewWrap}>
                <View style={styles.previewLblRow}>
                  <Eye size={12} color="#64748b" />
                  <Text style={styles.previewLbl}>LIVE HEADER BAR PREVIEW</Text>
                </View>
                <View
                  style={[
                    styles.previewBar,
                    { backgroundColor: selectedTypeMeta.previewBg },
                  ]}
                >
                  <View
                    style={[
                      styles.previewBadge,
                      { backgroundColor: selectedTypeMeta.previewChipBg },
                    ]}
                  >
                    <SelectedIcon size={11} color={selectedTypeMeta.previewChipFg} />
                    <Text style={[styles.previewBadgeTxt, { color: selectedTypeMeta.previewChipFg }]}>
                      {selectedTypeMeta.label.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.previewMsg, { color: selectedTypeMeta.previewText }]} numberOfLines={1}>
                    <Text style={{ fontWeight: '900' }}>
                      {title.trim() || 'Announcement Headline'}:{' '}
                    </Text>
                    {message.trim() || 'Your broadcast message will appear right here...'}
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooterRow}>
              <TouchableOpacity
                onPress={() => setModalOpen(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleSave}
                style={[styles.primaryBtn, { flex: 1 }]}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryTxt}>
                    {editingItem ? 'Save Changes' : 'Broadcast Now'}
                  </Text>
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
  root: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, paddingBottom: 40, gap: 12 },
  heroBanner: {
    backgroundColor: '#064e3b',
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  heroPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(110,231,183,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(110,231,183,0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroPillTxt: { fontSize: 9.5, fontWeight: '900', color: '#a7f3d0', letterSpacing: 0.6 },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroTitle: { fontSize: 18, fontWeight: '900', color: '#ffffff' },
  heroSub: { fontSize: 11.5, color: '#d1fae5', lineHeight: 16 },
  heroBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  heroOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 11,
  },
  heroOutlineTxt: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#34d399',
    paddingVertical: 9,
    borderRadius: 11,
  },
  heroPrimaryTxt: { color: '#064e3b', fontSize: 12, fontWeight: '900' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiCard: {
    width: '48.7%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 2,
  },
  kpiLbl: { fontSize: 9.5, fontWeight: '900', color: '#64748b' },
  kpiVal: { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  filterCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 11,
    paddingHorizontal: 10,
    height: 38,
    gap: 7,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0f172a' },
  filterRowSplit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { gap: 5 },
  fChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  fChipActive: { backgroundColor: '#064e3b' },
  fChipTxt: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  typeDropTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  typeDropTxt: { fontSize: 10.5, fontWeight: '800', color: '#064e3b' },
  inlineMenu: {
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
    marginTop: 4,
  },
  inlineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  inlineItemActive: { backgroundColor: '#ecfdf5' },
  inlineItemTxt: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '900', color: '#064e3b' },
  emptySub: { fontSize: 11.5, color: '#64748b', textAlign: 'center' },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#064e3b',
    paddingHorizontal: 14,
    paddingVertical: 9,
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
  cardTopMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  prioBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  prioTxt: { fontSize: 10.5, fontWeight: '900' },
  rolesLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rolesLineTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  itemTitle: { fontSize: 14, fontWeight: '900', color: '#0f172a' },
  msgTxt: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  timeMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sub: { fontSize: 10.5, color: '#64748b' },
  actRow: { flexDirection: 'row', gap: 8, marginTop: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  pauseBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  pauseBtnTxt: { fontSize: 11.5, fontWeight: '800' },
  iconActionBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
  },
  delIconBtn: {
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
  },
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
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  modalSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  fieldLbl: { fontSize: 11.5, fontWeight: '800', color: '#064e3b', marginBottom: 5, marginTop: 6 },
  typeCardsRow: { flexDirection: 'row', gap: 7, marginBottom: 4 },
  typeSelectCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 13,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 3,
  },
  typeCardTitle: { fontSize: 12, fontWeight: '900', color: '#0f172a', marginTop: 2 },
  typeCardSub: { fontSize: 9.5, color: '#64748b', lineHeight: 12 },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
  },
  roleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  roleChipActive: { backgroundColor: '#064e3b', borderColor: '#064e3b' },
  roleTxt: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownVal: { flex: 1, fontSize: 12, fontWeight: '700', color: '#0f172a' },
  publishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  publishTxt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  previewWrap: { marginTop: 10, gap: 5 },
  previewLblRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previewLbl: { fontSize: 9.5, fontWeight: '900', color: '#64748b', letterSpacing: 0.4 },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  previewBadgeTxt: { fontSize: 9, fontWeight: '900' },
  previewMsg: { flex: 1, fontSize: 11.5 },
  modalFooterRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelTxt: { fontSize: 13, fontWeight: '800', color: '#475569' },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
});
