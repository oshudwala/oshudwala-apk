import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Megaphone,
  AlertTriangle,
  Wrench,
  Clock,
  X,
  CheckCheck,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import announcementApi from '../../services/api/announcement.api';

const SEEN_STORAGE_KEY = 'oshud_mobile_seen_announcement_ids';

const PRIORITY_META = {
  URGENT: {
    label: 'Emergency',
    icon: AlertTriangle,
    badgeBg: '#FEE2E2',
    badgeBorder: '#FECACA',
    badgeText: '#B91C1C',
    cardBg: '#FFF1F2',
    cardBorder: '#FECDD3',
    iconBg: '#FEE2E2',
    iconColor: '#E11D48',
  },
  WARNING: {
    label: 'Maintenance',
    icon: Wrench,
    badgeBg: '#FEF3C7',
    badgeBorder: '#FDE68A',
    badgeText: '#92400E',
    cardBg: '#FFFBEB',
    cardBorder: '#FDE68A',
    iconBg: '#FEF3C7',
    iconColor: '#D97706',
  },
  INFO: {
    label: 'General',
    icon: Megaphone,
    badgeBg: '#DCFCE7',
    badgeBorder: '#BBF7D0',
    badgeText: '#075C40',
    cardBg: '#F4FAF6',
    cardBorder: '#D1FAE5',
    iconBg: '#E7F4EB',
    iconColor: '#075C40',
  },
};

const formatTimeAgo = (iso) => {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

export function AnnouncementsTriggerAndModal({ userRole }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [seenIds, setSeenIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadSeenIds = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(SEEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeenIds(parsed);
      }
    } catch {}
  }, []);

  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      const list = await announcementApi.getActiveAnnouncements(userRole);
      setAnnouncements(Array.isArray(list) ? list : []);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [userRole]);

  useEffect(() => {
    loadSeenIds();
    fetchAnnouncements();
  }, [loadSeenIds, fetchAnnouncements]);

  const markItemSeen = async (id) => {
    if (!id || seenIds.includes(id)) return;
    const next = [...seenIds, id];
    setSeenIds(next);
    try {
      await AsyncStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const markAllSeen = async () => {
    const merged = Array.from(new Set([...seenIds, ...announcements.map((a) => a.id)]));
    setSeenIds(merged);
    try {
      await AsyncStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(merged));
    } catch {}
  };

  const unreadCount = announcements.filter((a) => !seenIds.includes(a.id)).length;
  const hasUrgent = announcements.some((a) => a.priority === 'URGENT');

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => {
          setModalOpen(true);
          fetchAnnouncements();
        }}
        style={[
          styles.triggerBtn,
          hasUrgent && styles.triggerBtnUrgent,
        ]}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        accessibilityLabel="Platform Announcements"
      >
        <Megaphone size={17} color={hasUrgent ? '#E11D48' : colors.forestPrimary} />
        {unreadCount > 0 && (
          <View style={[styles.badge, { backgroundColor: hasUrgent ? '#E11D48' : '#16875B' }]}>
            <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <View style={styles.sheet}>
            {/* Dark Forest Header matching Web AnnouncementsDropdown */}
            <View style={styles.sheetHead}>
              <View style={styles.headLeft}>
                <View style={styles.headIconBox}>
                  <Megaphone size={18} color="#6EE7B7" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.headTitle}>Announcements</Text>
                  <Text style={styles.headSub}>
                    {announcements.length > 0
                      ? `${announcements.length} active broadcast${announcements.length > 1 ? 's' : ''}`
                      : 'All systems running normally'}
                  </Text>
                </View>
              </View>

              <View style={styles.headRight}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={markAllSeen} style={styles.markReadBtn}>
                    <CheckCheck size={13} color="#A7F3D0" />
                    <Text style={styles.markReadText}>Mark read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setModalOpen(false)} style={styles.closeBtn}>
                  <X size={17} color="#D1FAE5" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Body */}
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {loading && announcements.length === 0 ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="small" color={colors.forestPrimary} />
                  <Text style={styles.loadingText}>Loading broadcasts...</Text>
                </View>
              ) : announcements.length === 0 ? (
                <View style={styles.centerBox}>
                  <View style={styles.emptyIconBox}>
                    <Megaphone size={26} color={colors.forestPrimary} />
                  </View>
                  <Text style={styles.emptyTitle}>No active announcements</Text>
                  <Text style={styles.emptySub}>
                    Important updates, maintenance alerts, and emergency notices will appear here.
                  </Text>
                </View>
              ) : (
                announcements.map((item) => {
                  const meta = PRIORITY_META[item.priority] || PRIORITY_META.INFO;
                  const Icon = meta.icon;
                  const isUnseen = !seenIds.includes(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.85}
                      onPress={() => markItemSeen(item.id)}
                      style={[
                        styles.card,
                        { backgroundColor: meta.cardBg, borderColor: meta.cardBorder },
                      ]}
                    >
                      <View style={[styles.cardIconBox, { backgroundColor: meta.iconBg }]}>
                        <Icon size={16} color={meta.iconColor} />
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.cardTop}>
                          <View
                            style={[
                              styles.priorityBadge,
                              { backgroundColor: meta.badgeBg, borderColor: meta.badgeBorder },
                            ]}
                          >
                            <Text style={[styles.priorityText, { color: meta.badgeText }]}>
                              {meta.label}
                            </Text>
                          </View>
                          <View style={styles.timeRow}>
                            {isUnseen && <View style={styles.unseenDot} />}
                            <Clock size={11} color={colors.textMuted} />
                            <Text style={styles.timeText}>{formatTimeAgo(item.createdAt)}</Text>
                          </View>
                        </View>
                        <Text style={styles.cardTitle}>{item.title}</Text>
                        <Text style={styles.cardBody}>{item.message}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F0F8F2',
    borderWidth: 1,
    borderColor: '#C6E7D4',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  triggerBtnUrgent: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '80%',
  },
  sheetHead: {
    backgroundColor: colors.forestDark,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(110, 231, 183, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headTitle: { fontSize: 15.5, fontWeight: '800', color: '#FFFFFF' },
  headSub: { fontSize: 11, color: '#A7F3D0', marginTop: 1 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  markReadText: { fontSize: 11, fontWeight: '700', color: '#A7F3D0' },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listScroll: { maxHeight: 420 },
  listContent: { padding: 14, gap: 10, paddingBottom: 24 },
  centerBox: { paddingVertical: 32, alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12, color: colors.textSecondary },
  emptyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 16 },
  card: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  cardIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  priorityText: { fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unseenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.forestPrimary },
  timeText: { fontSize: 10.5, color: colors.textMuted },
  cardTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  cardBody: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
});

export default AnnouncementsTriggerAndModal;
