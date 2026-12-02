import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, CheckCircle2, Truck, Calendar, Tag, Send, CheckCheck } from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import notificationApi from '../../../src/services/api/notification.api';
import useAuthStore from '../../../src/store/useAuthStore';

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

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await notificationApi.getNotifications({ limit: 30 }, user);
      if (res && Array.isArray(res.items)) {
        setNotifications(res.items);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (err) {
      console.warn('Notifications fetch warning:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const prefs = await notificationApi.getPreferences();
        if (prefs?.globalSettings?.pushEnabled !== undefined) {
          setPushEnabled(prefs.globalSettings.pushEnabled);
        }
      } catch (err) {
        console.warn('Preferences load warning:', err.message);
      }
    };
    fetchPrefs();
    fetchNotifications();
  }, [user]);

  const handleTogglePush = async (val) => {
    setPushEnabled(val);
    setIsUpdating(true);
    try {
      await notificationApi.updatePreferences({
        globalSettings: { pushEnabled: val },
      });
    } catch (err) {
      setPushEnabled(!val);
      Alert.alert('Error', err.message || 'Failed to update preferences.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTestPush = async () => {
    setIsTesting(true);
    try {
      await notificationApi.testPushNotification({
        title: 'Oshud Wala Live Notification',
        body: 'Push alerts and backend notifications are operational.',
      });
      Alert.alert('Test Notification Sent', 'Check your device notification shade.');
      fetchNotifications();
    } catch (err) {
      Alert.alert('Test Push Failed', err.message || 'Push test failed.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      await notificationApi.markAllAsRead(user);
    } catch (e) {
      console.warn('Mark all read error:', e);
    }
  };

  const handlePressItem = async (item) => {
    if (!item.isRead) {
      try {
        await notificationApi.markAsRead(item.id, user);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (e) {}
    }
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.headerRow}>
          <Text style={styles.heading}>Notifications</Text>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
              <CheckCheck size={14} color={colors.forestPrimary} />
              <Text style={styles.markAllText}>Mark all as read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Backend Preferences Card */}
        <View style={styles.preferencesCard}>
          <View style={styles.prefRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.prefTitle}>Push Notifications</Text>
              <Text style={styles.prefSub}>
                Synced with backend `/api/v1/notifications/preferences`
              </Text>
            </View>
            <Switch
              value={pushEnabled}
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
          Recent Alerts {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Loading notifications...</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Bell size={36} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>
              You have no active alerts. Updates about orders, appointments, and wallet bonuses will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {notifications.map((item) => {
              const meta = getCategoryIcon(item.category);
              const Icon = meta.icon;
              const timeFormatted = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString()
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
                      {timeFormatted ? <Text style={styles.time}>{timeFormatted}</Text> : null}
                    </View>
                    <Text style={styles.msg}>{item.desc || item.body}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: colors.surfaceBg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.mintLight,
    borderRadius: 10,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  preferencesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 20,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prefTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forestDark,
  },
  prefSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#D4EBDC',
  },
  testBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 10,
  },
  loadingBox: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  list: {
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    gap: 12,
  },
  cardUnread: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    flex: 1,
    marginRight: 6,
  },
  titleUnread: {
    fontWeight: '800',
    color: '#06432F',
  },
  msg: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  time: {
    fontSize: 10,
    color: colors.textMuted,
  },
});
