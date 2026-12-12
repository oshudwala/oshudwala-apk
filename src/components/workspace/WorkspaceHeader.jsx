import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Modal,
  ScrollView,
  Image,
  Platform,
  StatusBar as RNStatusBar,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  Globe,
  Power,
  X,
  Shield,
  Stethoscope,
  Building2,
  Bike,
  User,
  ChevronRight,
  Languages,
  CheckCheck,
  Truck,
  Calendar,
  CheckCircle2,
  Tag,
  ExternalLink,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import useAuthStore from '../../store/useAuthStore';
import useLanguageStore from '../../store/useLanguageStore';
import { notificationApi } from '../../services/api/notification.api';
import ROLES, { normalizeRole, getRoleDefaultRoute } from '../../constants/roles';
import useRiderStore from '../../store/useRiderStore';
import { AnnouncementsTriggerAndModal } from '../common/AnnouncementsModal';
import NotificationsModal from '../common/NotificationsModal';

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

export const WorkspaceHeader = ({ isRider = false }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { language, setLanguage } = useLanguageStore();
  const { isOnline, toggleOnlineStatus } = useRiderStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  const normalizedRole = normalizeRole(user?.role);
  const displayRole = normalizedRole.replace('_', ' ');

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoadingNotifs(true);
    try {
      const res = await notificationApi.getNotifications({ limit: 20 }, user);
      if (res && Array.isArray(res.items)) {
        setNotifications(res.items);
        setUnreadCount(Number(res.unreadCount || 0));
      }
    } catch {
    } finally {
      setLoadingNotifs(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      notificationApi
        .getUnreadCount(user)
        .then((c) => setUnreadCount(Number(c || 0)))
        .catch(() => {});
      notificationApi
        .getPreferences()
        .then((prefs) => {
          if (prefs?.globalSettings?.pushEnabled !== undefined) {
            setPushEnabled(Boolean(prefs.globalSettings.pushEnabled));
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const statusBarHeight =
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : insets.top;
  const topPadding = Math.max(insets.top, statusBarHeight, 12);

  const getRoleIcon = () => {
    switch (normalizedRole) {
      case 'DOCTOR':
        return Stethoscope;
      case 'RIDER':
        return Bike;
      case 'PHARMACY':
      case 'CLINIC':
        return Building2;
      case 'SUPER_ADMIN':
      default:
        return Shield;
    }
  };

  const RoleIcon = getRoleIcon();

  const handleOpenNotifications = () => {
    setNotifModalOpen(true);
    loadNotifications();
  };

  const navigateAfterModalClose = (closeFn, routePath) => {
    closeFn(false);
    setTimeout(() => {
      try {
        router.push(routePath);
      } catch (err) {
        console.warn('Workspace navigation error:', err?.message || err);
      }
    }, 120);
  };

  const handleMarkAllRead = async () => {
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationApi.markAllAsRead(user);
    } catch {}
  };

  const handleNotificationTap = async (item) => {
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

  return (
    <View style={[styles.header, { paddingTop: topPadding }]}>
      {/* Left Side: OshudWala Brand Logo + App Name */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => router.replace(getRoleDefaultRoute(normalizedRole))}
        style={styles.brandRow}
      >
        <Image
          source={require('../../../assets/images/emblem-dark.png')}
          style={styles.logoEmblem}
          resizeMode="contain"
        />
        <Text style={styles.brandName}>OshudWala</Text>
      </TouchableOpacity>

      {/* Right Side: Store/Online, Announcements (hidden for Super Admin), Notifications, Profile */}
      <View style={styles.rightRow}>
        {(isRider || normalizedRole === ROLES.RIDER) ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleOnlineStatus}
            style={[
              styles.riderStatusPill,
              isOnline ? styles.riderOnlinePill : styles.riderOfflinePill,
            ]}
          >
            <Power size={12} color="#FFFFFF" />
            <Text style={styles.riderStatusText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(patient)/home')}
            style={styles.storeBtn}
          >
            <Globe size={13} color={colors.forestPrimary} />
            <Text style={styles.storeBtnText}>Store</Text>
          </TouchableOpacity>
        )}

        {normalizedRole !== ROLES.SUPER_ADMIN && (
          <AnnouncementsTriggerAndModal userRole={normalizedRole} />
        )}

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleOpenNotifications}
          style={styles.iconBtn}
          accessibilityLabel="Notifications"
        >
          <Bell size={18} color={colors.forestDark} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setDrawerOpen(true)}
          style={styles.avatarBtn}
          accessibilityLabel="Profile menu"
        >
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatarFallback}>
              <User size={15} color={colors.forestPrimary} />
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Shared Web-par Notifications Drawer Modal */}
      <NotificationsModal
        visible={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        onUnreadCountChange={setUnreadCount}
      />

      {/* Clean Profile Modal (My Profile + Language only; Sign Out moved exclusively to Profile page) */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setDrawerOpen(false)}
          />
          <View style={styles.sheet}>
            {/* User Header */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetUserRow}>
                <View style={styles.sheetAvatar}>
                  <RoleIcon size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetUserName} numberOfLines={1}>
                    {user?.fullName || user?.name || 'Staff Operator'}
                  </Text>
                  <View style={styles.sheetRoleRow}>
                    <View style={styles.sheetRoleTag}>
                      <Text style={styles.sheetRoleTagText}>{displayRole}</Text>
                    </View>
                    <Text style={styles.sheetUserContact} numberOfLines={1}>
                      {user?.email || user?.phone || ''}
                    </Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity onPress={() => setDrawerOpen(false)} style={styles.closeBtn}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Minimal Profile Actions: My Profile & Language (No Sign Out here) */}
            <View style={styles.profileActions}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigateAfterModalClose(setDrawerOpen, '/account-profile')}
                style={styles.navItem}
              >
                <View style={styles.navIconWrap}>
                  <User size={17} color={colors.forestPrimary} />
                </View>
                <Text style={styles.navItemText}>My Profile</Text>
                <ChevronRight size={15} color="#94A3B8" />
              </TouchableOpacity>

              <View style={styles.langRowCard}>
                <View style={styles.langLabelWrap}>
                  <View style={styles.navIconWrap}>
                    <Languages size={17} color={colors.forestPrimary} />
                  </View>
                  <Text style={styles.langTitle}>Language</Text>
                </View>
                <View style={styles.langSegment}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setLanguage('en')}
                    style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
                  >
                    <Text style={[styles.langBtnText, language === 'en' && styles.langBtnTextActive]}>
                      English
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setLanguage('bn')}
                    style={[styles.langBtn, language === 'bn' && styles.langBtnActive]}
                  >
                    <Text style={[styles.langBtnText, language === 'bn' && styles.langBtnTextActive]}>
                      বাংলা
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5ECE7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  logoEmblem: {
    width: 28,
    height: 28,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F0F8F2',
    borderWidth: 1,
    borderColor: '#C6E7D4',
  },
  storeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: '#C6E7D4',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  riderStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  riderOnlinePill: { backgroundColor: colors.forestPrimary },
  riderOfflinePill: { backgroundColor: '#64748B' },
  riderStatusText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  avatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    flex: 1,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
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
    padding: 18,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
  },
  sheetUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  sheetAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetUserName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  sheetRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  sheetRoleTag: {
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sheetRoleTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  sheetUserContact: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  notifSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
  unreadPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  unreadPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  markReadText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  pushPrefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginVertical: 10,
  },
  pushPrefTitle: { fontSize: 13, fontWeight: '700', color: colors.forestDark },
  pushPrefSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  notifLoader: { paddingVertical: 28, alignItems: 'center', gap: 8 },
  notifLoaderText: { fontSize: 12, color: colors.textSecondary },
  emptyNotifBox: { paddingVertical: 26, alignItems: 'center', gap: 6 },
  emptyNotifIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyNotifTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  emptyNotifSub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  notifCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: 8,
  },
  notifCardUnread: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  notifIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  notifItemTitle: { fontSize: 13, fontWeight: '700', color: colors.textMain, flex: 1 },
  notifItemTime: { fontSize: 10, color: colors.textMuted },
  notifItemBody: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  fullNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E7F4EB',
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 8,
  },
  fullNotifBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.forestPrimary },

  profileActions: {
    marginTop: 12,
    paddingBottom: 6,
  },
  langRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    marginBottom: 4,
    gap: 10,
  },
  langLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  langTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forestDark,
  },
  langSegment: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  langBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  langBtnActive: {
    backgroundColor: colors.forestDeep,
  },
  langBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  langBtnTextActive: {
    color: '#FFFFFF',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    marginBottom: 4,
  },
  navIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navItemText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forestDark,
  },
});

export default WorkspaceHeader;
