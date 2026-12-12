import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MapPin,
  ChevronDown,
  Bell,
  Globe,
  User,
  X,
  Check,
  LogIn,
  ArrowRight,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLocationStore from '../../store/useLocationStore';
import useAuthStore from '../../store/useAuthStore';
import useLanguageStore from '../../store/useLanguageStore';
import ROLES, { normalizeRole } from '../../constants/roles';
import notificationApi from '../../services/api/notification.api';
import { AnnouncementsTriggerAndModal } from './AnnouncementsModal';
import NotificationsModal from './NotificationsModal';

export const Header = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentLocation, openSelector } = useLocationStore();
  const { user, isAuthenticated } = useAuthStore();
  const { language, setLanguage, t, initLanguage } = useLanguageStore();

  // Modals state
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  useEffect(() => {
    initLanguage();
    if (user && isAuthenticated) {
      notificationApi
        .getUnreadCount(user)
        .then((c) => setUnreadNotifCount(Number(c || 0)))
        .catch(() => {});
    } else {
      setUnreadNotifCount(0);
    }
  }, [user, isAuthenticated]);

  const isSmallScreen = width < 375;
  const statusBarHeight =
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : insets.top;
  const topPadding = Math.max(insets.top, statusBarHeight, 14);

  const navigateTo = (path, fallbackPath) => {
    try {
      router.push(path);
    } catch {
      if (fallbackPath) {
        try {
          router.push(fallbackPath);
        } catch {}
      }
    }
  };

  const handleOpenNotifications = () => {
    setIsNotifModalOpen(true);
  };

  const resolvedRole = normalizeRole(user?.role);

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      {/* Top Row: Brand & Location & Actions */}
      <View style={styles.topRow}>
        {/* Brand identity */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigateTo('/(patient)/home')}
          style={styles.brandContainer}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Image
            source={require('../../../assets/images/emblem-dark.png')}
            style={styles.logoEmblem}
            resizeMode="contain"
          />
          <View style={styles.brandTextGroup}>
            <Text style={styles.brandName}>OshudWala</Text>
            {!isSmallScreen && (
              <Text style={styles.brandTagline}>{t('brand_tagline', 'Medicines. Care. Closer to You.')}</Text>
            )}
          </View>
        </TouchableOpacity>

        {/* Location Selector */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={openSelector}
          style={[styles.locationContainer, isSmallScreen && styles.locationContainerSmall]}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <MapPin size={12} color={colors.forestPrimary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {currentLocation?.area || 'Durgapur, WB'}
          </Text>
          <ChevronDown size={12} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Right Action Icons: Announcements (hidden for Super Admin), Notification, Cart, Profile */}
        <View style={styles.actionsGroup}>
          {resolvedRole !== ROLES.SUPER_ADMIN && (
            <AnnouncementsTriggerAndModal userRole={isAuthenticated ? resolvedRole : 'PATIENT'} />
          )}

          {/* Notifications Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.iconButton}
            onPress={handleOpenNotifications}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Bell size={17} color={colors.forestDark} />
            {unreadNotifCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.badgeText}>{unreadNotifCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Profile Avatar Button -> Opens Language & Profile Modal */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setIsProfileModalOpen(true)}
            style={styles.avatarContainer}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
          >
            {isAuthenticated && user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                style={styles.avatarImage}
              />
            ) : (
              <View style={[styles.avatarImage, styles.avatarPlaceholder]}>
                <User size={15} color={colors.forestPrimary} />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* NOTIFICATIONS BOTTOM SHEET MODAL (Matching WebApp NotificationsDropdown) */}
      <NotificationsModal
        visible={isNotifModalOpen}
        onClose={() => setIsNotifModalOpen(false)}
        onUnreadCountChange={setUnreadNotifCount}
      />

      {/* 3. LANGUAGE & PROFILE ACTION SHEET MODAL */}
      <Modal
        visible={isProfileModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsProfileModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsProfileModalOpen(false)}
          />
          <View style={styles.modalSheet}>
            {/* Modal Header */}
            <View style={styles.modalTopBar}>
              <View style={styles.userSummaryRow}>
                {isAuthenticated && user?.avatar ? (
                  <Image
                    source={{ uri: user.avatar }}
                    style={styles.modalAvatar}
                  />
                ) : (
                  <View style={[styles.modalAvatar, styles.avatarPlaceholder]}>
                    <User size={22} color={colors.forestPrimary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalUserName} numberOfLines={1}>
                    {isAuthenticated ? (user?.fullName || user?.name || 'Oshud Wala Patient') : 'Guest Patient'}
                  </Text>
                  {isAuthenticated ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <View style={{ backgroundColor: '#E7F4EB', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 5 }}>
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: colors.forestPrimary }}>
                          {resolvedRole.replace('_', ' ')}
                        </Text>
                      </View>
                      <Text style={styles.modalUserPhone} numberOfLines={1}>
                        {user?.phone || user?.email || ''}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.modalUserPhone} numberOfLines={1}>
                      Sign in to access your orders & prescriptions
                    </Text>
                  )}
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setIsProfileModalOpen(false)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Language Translator Section */}
            <View style={styles.langSection}>
              <View style={styles.langSectionHeader}>
                <Globe size={14} color={colors.forestPrimary} />
                <Text style={styles.langSectionTitle}>
                  {t('language', 'Language')} / ভাষা
                </Text>
              </View>

              <View style={styles.langToggleRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setLanguage('en')}
                  style={[
                    styles.langChoiceBtn,
                    language === 'en' && styles.langChoiceBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.langChoiceText,
                      language === 'en' && styles.langChoiceTextActive,
                    ]}
                  >
                    English
                  </Text>
                  {language === 'en' && <Check size={14} color="#FFFFFF" />}
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setLanguage('bn')}
                  style={[
                    styles.langChoiceBtn,
                    language === 'bn' && styles.langChoiceBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.langChoiceText,
                      language === 'bn' && styles.langChoiceTextActive,
                    ]}
                  >
                    বাংলা (Bengali)
                  </Text>
                  {language === 'bn' && <Check size={14} color="#FFFFFF" />}
                </TouchableOpacity>
              </View>
            </View>

            {/* Clean Action Row: My Profile ONLY (No page names or links inside header profile button) */}
            <View style={styles.menuLinksList}>
              {isAuthenticated ? (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    setIsProfileModalOpen(false);
                    setTimeout(() => navigateTo('/account-profile', '/account-profile'), 120);
                  }}
                  style={[styles.menuItem, { borderBottomWidth: 0 }]}
                >
                  <View style={styles.menuItemIcon}>
                    <User size={16} color={colors.forestPrimary} />
                  </View>
                  <Text style={styles.menuItemText}>{t('my_profile', 'My Profile')}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    setIsProfileModalOpen(false);
                    setTimeout(() => router.push('/(auth)/login'), 120);
                  }}
                  style={styles.signInModalBtn}
                >
                  <View style={styles.signInIconWrap}>
                    <LogIn size={16} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.signInBtnHeading}>Sign In / Register</Text>
                    <Text style={styles.signInBtnSub}>Login with OTP or staff credentials</Text>
                  </View>
                  <ArrowRight size={16} color={colors.forestPrimary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
    zIndex: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    gap: 6,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  logoEmblem: {
    width: 30,
    height: 30,
    marginRight: 6,
  },
  brandTextGroup: {
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  brandTagline: {
    fontSize: 8,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: -2,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 14,
    maxWidth: 96,
    gap: 3,
    flexShrink: 1,
  },
  locationContainerSmall: {
    maxWidth: 74,
    paddingHorizontal: 5,
  },
  locationText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textMain,
    flexShrink: 1,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  iconButton: {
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
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: colors.forestPrimary,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  avatarContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 12,
  },
  drawerSheet: {
    maxHeight: '85%',
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
  },
  userSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  modalAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.forestPrimary,
  },
  modalUserName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalUserPhone: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langSection: {
    marginVertical: 14,
    backgroundColor: '#F8FCF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2EFE6',
  },
  langSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  langSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  langToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langChoiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  langChoiceBtnActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  langChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  langChoiceTextActive: {
    color: '#FFFFFF',
  },
  menuLinksList: {
    paddingTop: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  menuItemIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  avatarPlaceholder: {
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.2,
    borderColor: '#86EFAC',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    marginTop: 8,
  },
  signInIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInBtnHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  signInBtnSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },

  // Drawer Specific Styles
  drawerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
  },
  drawerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#06432F',
  },
  drawerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  prescriptionNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  prescriptionNoticeText: {
    fontSize: 11,
    color: '#92400E',
    lineHeight: 15,
    flex: 1,
  },
  emptyCartBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyCartIconWrap: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyCartTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#06432F',
    marginBottom: 4,
  },
  emptyCartSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 16,
  },
  exploreMedsBtn: {
    backgroundColor: '#075C40',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 18,
  },
  exploreMedsBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  cartItemsScroll: {
    maxHeight: 220,
    marginTop: 10,
  },
  cartItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cartItemName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#06432F',
    marginBottom: 2,
  },
  cartItemUnit: {
    fontSize: 10.5,
    color: '#64748B',
    marginBottom: 4,
  },
  cartItemPrice: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#075C40',
  },
  cartItemEach: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '400',
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 18,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  stepBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  stepCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#06432F',
    minWidth: 20,
    textAlign: 'center',
  },
  billCard: {
    backgroundColor: '#F8FCF9',
    borderRadius: 14,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2EFE6',
    gap: 4,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  billVal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
  },
  billTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#E2EFE6',
    paddingTop: 6,
    marginTop: 2,
  },
  billTotalLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#06432F',
  },
  billTotalVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#075C40',
  },
  guaranteeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 8,
  },
  guaranteeText: {
    fontSize: 10,
    color: '#06432F',
    fontWeight: '600',
  },
  cartActionBtnsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  viewCartFullBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#075C40',
    backgroundColor: '#FFFFFF',
  },
  viewCartFullText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#075C40',
  },
  proceedCheckoutBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#075C40',
    paddingVertical: 11,
    borderRadius: 14,
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  proceedCheckoutText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // Notification Drawer Specific Styles
  unreadCountPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  unreadCountPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EF4444',
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  markReadBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#06432F',
  },
  notifPrefCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FCF9',
    borderRadius: 14,
    padding: 10,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#E2EFE6',
  },
  notifPrefTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#06432F',
  },
  notifPrefSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  notifListScroll: {
    maxHeight: 260,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  notifIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  notifItemTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#06432F',
  },
  notifItemTime: {
    fontSize: 10,
    color: '#94A3B8',
  },
  notifItemMsg: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 15,
  },
  viewFullNotifsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#E7F4EB',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#D4EAD9',
  },
  viewFullNotifsText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#06432F',
  },
  emptyNotifBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  emptyNotifIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyNotifTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  emptyNotifSub: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
  },
});

export default Header;
