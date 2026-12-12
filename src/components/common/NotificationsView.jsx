import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar as RNStatusBar,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Truck,
  Calendar,
  Tag,
  Send,
  CheckCheck,
  Trash2,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import notificationApi from '../../services/api/notification.api';
import useAuthStore from '../../store/useAuthStore';
import { normalizeRole, getRoleDefaultRoute } from '../../constants/roles';

const getCategoryIcon = (category) => {
  switch (category) {
    case 'ORDER':
      return { icon: Truck, color: '#075C40', bgColor: '#E7F4EB' };
    case 'APPOINTMENT':
      return { icon: Calendar, color: '#2563EB', bgColor: '#EFF6FF' };
    case 'PRESCRIPTION':
      return { icon: CheckCircle2, color: '#16A34A', bgColor: '#DCFCE7' };
    case 'WALLET':
      return { icon: Tag, color: '#D97706', bgColor: '#FEF3C7' };
    default:
      return { icon: Bell, color: '#075C40', bgColor: '#E7F4EB' };
  }
};

export default function NotificationsView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  const [pushEnabled, setPushEnabled] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const statusBarHeight =
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : insets.top;
  const topPadding = Math.max(insets.top, statusBarHeight, 14);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationApi.getNotifications({ limit: 30 }, user);
      if (res && Array.isArray(res.items)) {
        setNotifications(res.items);
        setUnreadCount(Number(res.unreadCount || 0));
      }
    } catch (err) {
      console.warn('Notifications fetch warning:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const prefs = await notificationApi.getPreferences();
        if (prefs?.globalSettings?.pushEnabled !== undefined) {
          setPushEnabled(Boolean(prefs.globalSettings.pushEnabled));
        }
      } catch {}
    };
    setLoading(true);
    fetchPrefs();
    fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(getRoleDefaultRoute(normalizeRole(user?.role)));
    }
  };

  const handleTogglePush = async (val) => {
    setPushEnabled(val);
    setIsUpdating(true);
    try {
      await notificationApi.updatePreferences({
        globalSettings: { pushEnabled: val },
      });
    } catch (err) {
      setPushEnabled(!val);
      Alert.alert('Error', err?.message || 'Failed to update preferences.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTestPush = async () => {
    setIsTesting(true);
    try {
      await notificationApi.testPushNotification({
        title: 'OshudWala Live Notification',
        body: 'Push alerts and backend notifications are operational.',
      });
      Alert.alert('Test Notification Sent', 'Notification dispatched to your inbox.');
      await fetchNotifications();
    } catch (err) {
      Alert.alert('Test Push Failed', err?.message || 'Push test failed.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationApi.markAllAsRead(user);
    } catch {}
  };

  const handleClearRead = async () => {
    try {
      await notificationApi.clearReadNotifications(user);
      setNotifications((prev) => prev.filter((n) => !n.isRead));
    } catch {}
  };

  const handlePressItem = async (item) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await notificationApi.markAsRead(item.id, user);
      } catch {}
    }
  };

  return (
    <View style={styles.screen}>
      {/* Clean Shared Branded Top Bar with Back */}
      <View style={[styles.topBar, { paddingTop: topPadding }]}>
        <TouchableOpacity
          onPress={handleGoBack}
          style={styles.backIconBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ArrowLeft size={20} color={colors.forestDark} />
        </TouchableOpacity>

        <View style={styles.brandRow}>
          <Image
            source={require('../../../assets/images/emblem-dark.png')}
            style={styles.logoEmblem}
            resizeMode="contain"
          />
          <Text style={styles.brandName}>OshudWala</Text>
        </View>

        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.heading}>Notifications</Text>
            <Text style={styles.subheading}>
              {unreadCount > 0 ? `${unreadCount} unread alerts` : 'Real-time updates'}
            </Text>
          </View>
          <View style={styles.headActions}>
            {unreadCount > 0 && (
              <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
                <CheckCheck size={14} color={colors.forestPrimary} />
                <Text style={styles.markAllText}>Mark read</Text>
              </TouchableOpacity>
            )}
            {notifications.some((n) => n.isRead) && (
              <TouchableOpacity onPress={handleClearRead} style={styles.clearBtn}>
                <Trash2 size={14} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Backend Preferences Card */}
        <View style={styles.preferencesCard}>
          <View style={styles.prefRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.prefTitle}>Push Notifications</Text>
              <Text style={styles.prefSub}>
                Live updates for orders, tokens, settlements & alerts
              </Text>
            </View>
            <Switch
              value={pushEnabled}
              disabled={isUpdating}
              onValueChange={handleTogglePush}
              trackColor={{ false: '#D1D5DB', true: colors.forestPrimary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            onPress={handleTestPush}
            disabled={isTesting}
            style={styles.testBtn}
          >
            <Send size={14} color={colors.forestPrimary} />
            <Text style={styles.testBtnText}>
              {isTesting ? 'Sending...' : 'Send Test Notification'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Recent Notifications Feed */}
        <Text style={styles.sectionTitle}>
          Recent Alerts ({notifications.length})
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Loading notifications...</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Bell size={34} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>
              You are all caught up. Updates about orders, appointments, deposits, and settlements will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {notifications.map((item) => {
              const meta = getCategoryIcon(item.category);
              const Icon = meta.icon;
              const dt = item.createdAt ? new Date(item.createdAt) : null;
              const timeFormatted = dt
                ? `${dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} ${dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                : '';

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() => handlePressItem(item)}
                  style={[styles.card, !item.isRead && styles.cardUnread]}
                >
                  <View style={[styles.iconCircle, { backgroundColor: meta.bgColor }]}>
                    <Icon size={18} color={meta.color} />
                  </View>
                  <View style={styles.content}>
                    <View style={styles.cardHeader}>
                      <Text style={[styles.title, !item.isRead && styles.titleUnread]}>
                        {item.title}
                      </Text>
                      {!item.isRead && <View style={styles.unreadDot} />}
                    </View>
                    <Text style={styles.msg}>{item.desc || item.body}</Text>
                    {!!timeFormatted && <Text style={styles.time}>{timeFormatted}</Text>}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoEmblem: { width: 26, height: 26 },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  scrollContent: { padding: 16, paddingBottom: 40 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heading: { fontSize: 22, fontWeight: '800', color: colors.forestDeep },
  subheading: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.mintLight,
    borderRadius: 10,
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: colors.forestPrimary },
  clearBtn: {
    padding: 7,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  preferencesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 18,
    gap: 12,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prefTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  prefSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.mintLighter,
    borderWidth: 1,
    borderColor: '#C6E7D2',
  },
  testBtnText: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 10,
  },
  loadingBox: { paddingVertical: 32, alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12, color: colors.textSecondary },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  emptySub: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  cardUnread: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, gap: 3 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 13.5, fontWeight: '700', color: colors.textMain, flex: 1 },
  titleUnread: { fontWeight: '800', color: colors.forestDark },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.forestPrimary },
  msg: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  time: { fontSize: 10.5, color: colors.textMuted, marginTop: 2 },
});
