import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  TouchableOpacity,
  ScrollView,
  Switch,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Bell,
  Truck,
  FileText,
  Calendar,
  Users,
  Wallet,
  Building2,
  Shield,
  CheckCircle2,
  CheckCheck,
  Trash2,
  Clock,
  X,
  ExternalLink,
  Stethoscope,
  Bike,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import useAuthStore from '../../store/useAuthStore';
import ROLES, { normalizeRole } from '../../constants/roles';
import notificationApi from '../../services/api/notification.api';

const formatRelativeTime = (isoString) => {
  if (!isoString) return 'Recent';
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  } catch {
    return 'Recent';
  }
};

const getNotificationMeta = (n) => {
  const cat = String(n?.category || '').toUpperCase();
  const title = String(n?.title || '').toLowerCase();
  if (cat === 'DELIVERY' || cat === 'ORDER' || title.includes('rider') || title.includes('delivery')) {
    return { icon: Truck, bg: '#FEF3C7', color: '#B45309' };
  }
  if (cat === 'PRESCRIPTION' || title.includes('prescription')) {
    return { icon: FileText, bg: '#DCFCE7', color: '#15803D' };
  }
  if (cat === 'APPOINTMENT' || title.includes('appointment')) {
    return { icon: Calendar, bg: '#EFF6FF', color: '#2563EB' };
  }
  if (cat === 'QUEUE' || title.includes('queue') || title.includes('token')) {
    return { icon: Users, bg: '#CCFBF1', color: '#0F766E' };
  }
  if (
    cat === 'WALLET' ||
    title.includes('cash') ||
    title.includes('remittance') ||
    title.includes('incentive')
  ) {
    return { icon: Wallet, bg: '#F3E8FF', color: '#7E22CE' };
  }
  if (cat === 'PHARMACY' || title.includes('stock')) {
    return { icon: Building2, bg: '#FFE4E6', color: '#BE123C' };
  }
  if (cat === 'SECURITY' || cat === 'SYSTEM' || title.includes('review') || title.includes('clinic')) {
    return { icon: Shield, bg: '#E0E7FF', color: '#4338CA' };
  }
  return { icon: CheckCircle2, bg: colors.mintLight, color: colors.forestPrimary };
};

export default function NotificationsModal({ visible, onClose, onUnreadCountChange }) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const resolvedRole = normalizeRole(user?.role);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread'
  const [isLoading, setIsLoading] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  const profileHeader = useMemo(() => {
    switch (resolvedRole) {
      case ROLES.SUPER_ADMIN:
        return {
          icon: Shield,
          title: 'Super Admin Alerts',
          subtitle: 'System & Platform Governance',
          bg: '#EEF2FF',
          color: '#4338CA',
        };
      case ROLES.PHARMACY:
        return {
          icon: Building2,
          title: 'Pharmacy Operations',
          subtitle: 'Prescriptions & Dispensing',
          bg: '#ECFDF5',
          color: '#047857',
        };
      case ROLES.DOCTOR:
        return {
          icon: Stethoscope,
          title: 'Doctor Clinical Desk',
          subtitle: 'Patients & Consultations',
          bg: '#F0FDFA',
          color: '#0F766E',
        };
      case ROLES.CLINIC:
        return {
          icon: Building2,
          title: 'Clinic Front Desk',
          subtitle: 'Roster & Patient Queue',
          bg: '#EFF6FF',
          color: '#1D4ED8',
        };
      case ROLES.RIDER:
        return {
          icon: Bike,
          title: 'Rider Fleet Desk',
          subtitle: 'Deliveries & COD Cash',
          bg: '#FFFBEB',
          color: '#B45309',
        };
      default:
        return {
          icon: Bell,
          title: 'My Health Updates',
          subtitle: 'Orders & Appointments',
          bg: colors.mintLight,
          color: colors.forestPrimary,
        };
    }
  }, [resolvedRole]);

  const HeaderIcon = profileHeader.icon;

  const loadNotifications = useCallback(async () => {
    if (!user && !isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      if (onUnreadCountChange) onUnreadCountChange(0);
      return;
    }
    setIsLoading(true);
    try {
      const data = await notificationApi.getNotifications({ limit: 30 }, user);
      const items = Array.isArray(data?.items) ? data.items : [];
      const unread =
        typeof data?.unreadCount === 'number'
          ? data.unreadCount
          : items.filter((n) => !n.isRead && !n.readAt).length;
      setNotifications(items);
      setUnreadCount(unread);
      if (onUnreadCountChange) onUnreadCountChange(unread);
    } catch {
    } finally {
      setIsLoading(false);
    }
  }, [user, isAuthenticated, onUnreadCountChange]);

  useEffect(() => {
    if (visible) {
      loadNotifications();
      notificationApi
        .getPreferences()
        .then((prefs) => {
          if (prefs?.globalSettings?.pushEnabled !== undefined) {
            setPushEnabled(Boolean(prefs.globalSettings.pushEnabled));
          }
        })
        .catch(() => {});
    }
  }, [visible, loadNotifications]);

  const handleTogglePush = async (val) => {
    setPushEnabled(val);
    try {
      await notificationApi.updatePreferences({
        globalSettings: { pushEnabled: val },
      });
    } catch {
      setPushEnabled(!val);
    }
  };

  const handleMarkRead = async (item) => {
    if (!item.isRead && !item.readAt) {
      const nextUnread = Math.max(0, unreadCount - 1);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
        )
      );
      setUnreadCount(nextUnread);
      if (onUnreadCountChange) onUnreadCountChange(nextUnread);
      try {
        await notificationApi.markAsRead(item.id, user);
      } catch {}
    }
  };

  const handleMarkAllRead = async () => {
    setUnreadCount(0);
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
    );
    if (onUnreadCountChange) onUnreadCountChange(0);
    try {
      await notificationApi.markAllAsRead(user);
    } catch {}
  };

  const handleDeleteItem = async (id) => {
    const remaining = notifications.filter((n) => n.id !== id);
    const nextUnread = remaining.filter((n) => !n.isRead && !n.readAt).length;
    setNotifications(remaining);
    setUnreadCount(nextUnread);
    if (onUnreadCountChange) onUnreadCountChange(nextUnread);
    try {
      await notificationApi.deleteNotification(id, user);
    } catch {}
  };

  const handleClearRead = async () => {
    setNotifications((prev) => prev.filter((n) => !n.isRead && !n.readAt));
    try {
      await notificationApi.clearReadNotifications(user);
    } catch {}
  };

  const displayed =
    activeTab === 'unread'
      ? notifications.filter((n) => !n.isRead && !n.readAt)
      : notifications;

  const hasReadItems = notifications.some((n) => n.isRead || n.readAt);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconBox, { backgroundColor: profileHeader.bg }]}>
                <HeaderIcon size={18} color={profileHeader.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.headerTitle}>{profileHeader.title}</Text>
                  {unreadCount > 0 && (
                    <View style={styles.unreadPill}>
                      <Text style={styles.unreadPillText}>{unreadCount} unread</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.headerSub}>{profileHeader.subtitle}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* All / Unread Tabs + Bulk Actions */}
          <View style={styles.toolbar}>
            <View style={styles.tabGroup}>
              <TouchableOpacity
                onPress={() => setActiveTab('all')}
                style={[styles.tabPill, activeTab === 'all' && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
                  All ({notifications.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setActiveTab('unread')}
                style={[styles.tabPill, activeTab === 'unread' && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, activeTab === 'unread' && styles.tabTextActive]}>
                  Unread ({unreadCount})
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.bulkActions}>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={handleMarkAllRead} style={styles.actionPill}>
                  <CheckCheck size={13} color={colors.forestPrimary} />
                  <Text style={styles.actionText}>Mark read</Text>
                </TouchableOpacity>
              )}
              {hasReadItems && (
                <TouchableOpacity onPress={handleClearRead} style={styles.clearBtn}>
                  <Trash2 size={13} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Push Toggle Row */}
          <View style={styles.pushRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.pushTitle}>Device Push Alerts</Text>
              <Text style={styles.pushSub}>Real-time order, prescription & token alerts</Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={handleTogglePush}
              trackColor={{ false: '#D1D5DB', true: colors.forestPrimary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* List */}
          {isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="small" color={colors.forestPrimary} />
              <Text style={styles.emptySub}>Loading notifications...</Text>
            </View>
          ) : displayed.length === 0 ? (
            <View style={styles.centerBox}>
              <View style={styles.emptyCircle}>
                <Bell size={28} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              </Text>
              <Text style={styles.emptySub}>
                Live order, prescription, and chamber token updates will appear here.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 310 }} showsVerticalScrollIndicator={false}>
              {displayed.map((item) => {
                const meta = getNotificationMeta(item);
                const Icon = meta.icon;
                const isRead = Boolean(item.isRead || item.readAt);
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.8}
                    onPress={() => handleMarkRead(item)}
                    style={[styles.card, !isRead && styles.cardUnread]}
                  >
                    <View style={[styles.cardIcon, { backgroundColor: meta.bg }]}>
                      <Icon size={16} color={meta.color} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.cardTop}>
                        <Text
                          style={[styles.cardTitle, !isRead && { fontWeight: '800' }]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          {!isRead && <View style={styles.unreadDot} />}
                          <TouchableOpacity
                            onPress={() => handleDeleteItem(item.id)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Trash2 size={12} color="#94A3B8" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={styles.cardBody} numberOfLines={2}>
                        {item.desc || item.body}
                      </Text>
                      <View style={styles.timeRow}>
                        <Clock size={10} color={colors.textMuted} />
                        <Text style={styles.timeText}>{formatRelativeTime(item.createdAt)}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* View Full Page CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              onClose();
              setTimeout(() => {
                router.push('/inbox-notifications');
              }, 120);
            }}
            style={styles.fullBtn}
          >
            <Text style={styles.fullBtnText}>View Full Notifications & Preferences</Text>
            <ExternalLink size={14} color={colors.forestPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15.5, fontWeight: '800', color: colors.forestDark },
  headerSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  unreadPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  unreadPillText: { fontSize: 10, fontWeight: '800', color: '#1D4ED8' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 8,
  },
  tabGroup: { flexDirection: 'row', gap: 6 },
  tabPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  tabPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  tabText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  tabTextActive: { color: '#FFFFFF' },
  bulkActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  actionText: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  clearBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pushRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 10,
  },
  pushTitle: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  pushSub: { fontSize: 10.5, color: colors.textSecondary, marginTop: 1 },
  centerBox: { paddingVertical: 28, alignItems: 'center', gap: 6 },
  emptyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: 12 },
  card: {
    flexDirection: 'row',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: 8,
  },
  cardUnread: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  cardIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.textMain, flex: 1 },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.forestPrimary },
  cardBody: { fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  timeText: { fontSize: 10, color: colors.textMuted },
  fullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mintLight,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 8,
  },
  fullBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.forestPrimary },
});
