import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
  Modal,
  Alert,
  ScrollView,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MapPin,
  ChevronDown,
  Bell,
  ShoppingBag,
  Globe,
  User,
  Calendar,
  Package,
  Bike,
  LogOut,
  X,
  Check,
  Building2,
  Stethoscope,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Truck,
  ArrowRight,
  Tag,
  ExternalLink,
  CheckCheck,
  LogIn,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLocationStore from '../../store/useLocationStore';
import useCartStore from '../../store/useCartStore';
import useAuthStore from '../../store/useAuthStore';
import useLanguageStore from '../../store/useLanguageStore';
import ROLES from '../../constants/roles';
import notificationApi from '../../services/api/notification.api';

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

export const Header = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentLocation, openSelector } = useLocationStore();
  const { user, logout, isAuthenticated } = useAuthStore();
  const { language, setLanguage, toggleLanguage, t, initLanguage } = useLanguageStore();

  // Cart Store integrations
  const {
    items: cartItems = [],
    updateQuantity,
    removeItem,
    getSubtotal,
    getTotal,
    deliveryFee = 40,
    discountAmount = 0,
    fetchCart,
  } = useCartStore();

  const cartItemCount = cartItems.reduce((acc, i) => acc + (i.quantity || 0), 0);
  const subtotal =
    typeof getSubtotal === 'function'
      ? getSubtotal()
      : cartItems.reduce((acc, i) => acc + (i.discountPrice || i.price || 0) * (i.quantity || 1), 0);
  const total =
    typeof getTotal === 'function'
      ? getTotal()
      : Math.max(0, subtotal + (deliveryFee || 40) - (discountAmount || 0));
  const hasPrescriptionRequired = cartItems.some((item) => item.prescriptionRequired);

  // Modals state
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  // Fetch real notifications and unread count from backend
  const loadNotifications = async () => {
    try {
      setIsLoadingNotifs(true);
      const res = await notificationApi.getNotifications({ limit: 15 }, user);
      if (res && Array.isArray(res.items)) {
        setNotifications(res.items);
        setUnreadNotifCount(res.unreadCount || 0);
      }
    } catch (e) {
      console.warn('Backend notification fetch notice:', e?.message || e);
    } finally {
      setIsLoadingNotifs(false);
    }
  };

  useEffect(() => {
    initLanguage();
    if (typeof fetchCart === 'function') {
      fetchCart();
    }
    loadNotifications();
  }, [user]);

  const handleMarkAllRead = async () => {
    setUnreadNotifCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationApi.markAllAsRead(user);
    } catch (e) {}
  };

  const handleNotificationPress = async (item) => {
    if (!item.isRead) {
      await notificationApi.markAsRead(item.id, user);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadNotifCount((prev) => Math.max(0, prev - 1));
    }
    setIsNotifModalOpen(false);
    if (item.link) {
      navigateTo(item.link);
    } else {
      navigateTo('/(patient)/profile/notifications');
    }
  };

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

  const handleOpenCart = () => {
    setIsCartModalOpen(true);
  };

  const handleLogout = () => {
    setIsProfileModalOpen(false);
    Alert.alert(t('sign_out', 'Sign Out'), 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: t('sign_out', 'Sign Out'),
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handleSwitchToRider = () => {
    setIsProfileModalOpen(false);
    if (user?.role === ROLES.RIDER) {
      router.replace('/(rider)/home');
    } else {
      Alert.alert(
        'Rider Access Required',
        'Your account is currently registered as a Patient. Rider access requires official administrator onboarding.',
        [{ text: 'OK' }]
      );
    }
  };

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

        {/* Right Action Icons: Notification, Cart, Profile */}
        <View style={styles.actionsGroup}>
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

          {/* Cart Icon - Always visible, opens Cart Drawer instantly */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.iconButton}
            onPress={handleOpenCart}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <ShoppingBag size={17} color={colors.forestDark} />
            {cartItemCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.badgeText}>{cartItemCount}</Text>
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

      {/* 1. CART DRAWER BOTTOM SHEET MODAL (Matching Web App CartDrawer) */}
      <Modal
        visible={isCartModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsCartModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setIsCartModalOpen(false)}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalSheet, styles.drawerSheet]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <View style={styles.drawerTopBar}>
              <View style={styles.drawerTitleRow}>
                <View style={styles.drawerIconBadge}>
                  <ShoppingBag size={18} color="#06432F" />
                </View>
                <View>
                  <Text style={styles.drawerHeading}>{t('your_cart', 'Your Cart')}</Text>
                  <Text style={styles.drawerSub}>
                    {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} selected
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setIsCartModalOpen(false)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Prescription Requirement Notice */}
            {hasPrescriptionRequired && (
              <View style={styles.prescriptionNoticeBox}>
                <AlertTriangle size={15} color="#D97706" style={{ marginTop: 1 }} />
                <Text style={styles.prescriptionNoticeText}>
                  <Text style={{ fontWeight: '800' }}>Prescription Required: </Text>
                  One or more items require a doctor's prescription before delivery.
                </Text>
              </View>
            )}

            {/* Items List */}
            {cartItems.length === 0 ? (
              <View style={styles.emptyCartBox}>
                <View style={styles.emptyCartIconWrap}>
                  <ShoppingBag size={38} color="#94A3B8" />
                </View>
                <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
                <Text style={styles.emptyCartSub}>
                  Explore verified medicines and healthcare essentials to start adding items.
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    setIsCartModalOpen(false);
                    navigateTo('/(patient)/shop');
                  }}
                  style={styles.exploreMedsBtn}
                >
                  <Text style={styles.exploreMedsBtnText}>Explore Medicines</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ScrollView
                  style={styles.cartItemsScroll}
                  showsVerticalScrollIndicator={false}
                >
                  {cartItems.map((item) => (
                    <View key={item.id} style={styles.cartItemCard}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.cartItemName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.cartItemUnit} numberOfLines={1}>
                          {item.unit || item.genericName || 'Standard Pack'}
                        </Text>
                        <Text style={styles.cartItemPrice}>
                          ₹{(item.discountPrice || item.price) * item.quantity}{' '}
                          <Text style={styles.cartItemEach}>
                            (₹{item.discountPrice || item.price} each)
                          </Text>
                        </Text>
                      </View>

                      {/* Quantity Stepper Controller */}
                      <View style={styles.stepperWrap}>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => updateQuantity(item.id, -1)}
                          style={styles.stepBtn}
                        >
                          {item.quantity === 1 ? (
                            <Trash2 size={13} color="#EF4444" />
                          ) : (
                            <Minus size={13} color="#06432F" />
                          )}
                        </TouchableOpacity>
                        <Text style={styles.stepCount}>{item.quantity}</Text>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => updateQuantity(item.id, 1)}
                          style={styles.stepBtn}
                        >
                          <Plus size={13} color="#06432F" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                {/* Bill Summary */}
                <View style={styles.billCard}>
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Subtotal</Text>
                    <Text style={styles.billVal}>₹{subtotal}</Text>
                  </View>
                  <View style={styles.billRow}>
                    <Text style={styles.billLabel}>Delivery Fee</Text>
                    <Text style={styles.billVal}>
                      {deliveryFee === 0 ? (
                        <Text style={{ color: '#16A34A', fontWeight: '800' }}>FREE</Text>
                      ) : (
                        `₹${deliveryFee}`
                      )}
                    </Text>
                  </View>
                  {discountAmount > 0 && (
                    <View style={styles.billRow}>
                      <Text style={[styles.billLabel, { color: '#16A34A' }]}>Discount</Text>
                      <Text style={[styles.billVal, { color: '#16A34A' }]}>-₹{discountAmount}</Text>
                    </View>
                  )}
                  <View style={[styles.billRow, styles.billTotalRow]}>
                    <Text style={styles.billTotalLabel}>Total Amount</Text>
                    <Text style={styles.billTotalVal}>₹{total}</Text>
                  </View>
                </View>

                {/* 100% Genuine Guarantee */}
                <View style={styles.guaranteeRow}>
                  <ShieldCheck size={13} color="#075C40" />
                  <Text style={styles.guaranteeText}>
                    100% Genuine Medicine Guarantee from Licensed Pharmacies
                  </Text>
                </View>

                {/* Dual Action Buttons (View Page & Checkout) */}
                <View style={styles.cartActionBtnsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setIsCartModalOpen(false);
                      navigateTo('/(patient)/cart', '/(patient)/cart/index');
                    }}
                    style={styles.viewCartFullBtn}
                  >
                    <Text style={styles.viewCartFullText}>View Full Cart</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setIsCartModalOpen(false);
                      navigateTo('/(patient)/checkout/index', '/(patient)/cart');
                    }}
                    style={styles.proceedCheckoutBtn}
                  >
                    <Text style={styles.proceedCheckoutText}>Checkout</Text>
                    <ArrowRight size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* 2. NOTIFICATIONS DRAWER BOTTOM SHEET MODAL (Matching Web App NotificationsDropdown) */}
      <Modal
        visible={isNotifModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotifModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setIsNotifModalOpen(false)}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalSheet, styles.drawerSheet]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Notifications Header */}
            <View style={styles.drawerTopBar}>
              <View style={styles.drawerTitleRow}>
                <View style={[styles.drawerIconBadge, { backgroundColor: '#EFF6FF' }]}>
                  <Bell size={18} color="#2563EB" />
                </View>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.drawerHeading}>{t('notifications', 'Notifications')}</Text>
                    {unreadNotifCount > 0 && (
                      <View style={styles.unreadCountPill}>
                        <Text style={styles.unreadCountPillText}>{unreadNotifCount} unread</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.drawerSub}>Real-time medicine and chamber updates</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {unreadNotifCount > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleMarkAllRead}
                    style={styles.markReadBtn}
                  >
                    <CheckCheck size={13} color="#06432F" />
                    <Text style={styles.markReadBtnText}>Mark read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setIsNotifModalOpen(false)}
                  style={styles.modalCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={18} color="#64748B" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Push Notifications Device Sync Toggle */}
            <View style={styles.notifPrefCard}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.notifPrefTitle}>Device Push Alerts</Text>
                <Text style={styles.notifPrefSub}>Live order dispatch & chamber token advances</Text>
              </View>
              <Switch
                value={pushEnabled}
                onValueChange={setPushEnabled}
                trackColor={{ false: '#D1D5DB', true: colors.forestPrimary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Notification Items List */}
            {notifications.length === 0 ? (
              <View style={styles.emptyNotifBox}>
                <View style={styles.emptyNotifIconWrap}>
                  <Bell size={36} color="#94A3B8" />
                </View>
                <Text style={styles.emptyNotifTitle}>No notifications yet</Text>
                <Text style={styles.emptyNotifSub}>
                  You are all caught up with your orders and appointments.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.notifListScroll} showsVerticalScrollIndicator={false}>
                {notifications.map((item) => {
                  const styleMeta = getCategoryIcon(item.category);
                  const IconComponent = styleMeta.icon;
                  const timeFormatted = item.createdAt
                    ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.75}
                      onPress={() => handleNotificationPress(item)}
                      style={[styles.notifCard, !item.isRead && { backgroundColor: '#F0FDF4' }]}
                    >
                      <View style={[styles.notifIconWrap, { backgroundColor: styleMeta.bgColor }]}>
                        <IconComponent size={18} color={styleMeta.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.notifTitleRow}>
                          <Text style={[styles.notifItemTitle, !item.isRead && { fontWeight: '700' }]}>
                            {item.title}
                          </Text>
                          {timeFormatted ? (
                            <Text style={styles.notifItemTime}>{timeFormatted}</Text>
                          ) : null}
                        </View>
                        <Text style={styles.notifItemMsg} numberOfLines={2}>
                          {item.desc || item.body}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* View Full Settings Page Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setIsNotifModalOpen(false);
                navigateTo('/(patient)/notifications', '/(patient)/profile/notifications');
              }}
              style={styles.viewFullNotifsBtn}
            >
              <Text style={styles.viewFullNotifsText}>View Full Notifications & Preferences</Text>
              <ExternalLink size={13} color="#06432F" />
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* 3. LANGUAGE & PROFILE ACTION SHEET MODAL */}
      <Modal
        visible={isProfileModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsProfileModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setIsProfileModalOpen(false)}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalSheet}
            onPress={(e) => e.stopPropagation()}
          >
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
                  <Text style={styles.modalUserPhone} numberOfLines={1}>
                    {isAuthenticated
                      ? (user?.phone || user?.email || '+91 98000 00000')
                      : 'Sign in to access your orders & prescriptions'}
                  </Text>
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
                    🇬🇧 English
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
                    🇧🇩 বাংলা (Bengali)
                  </Text>
                  {language === 'bn' && <Check size={14} color="#FFFFFF" />}
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Navigation Items */}
            <View style={styles.menuLinksList}>
              {isAuthenticated ? (
                <>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/profile/index', '/(patient)/profile');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <User size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('my_profile', 'My Profile')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/doctors/index', '/(patient)/appointments');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Stethoscope size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('find_doctors_title', 'Find Doctors')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/pharmacies/index', '/(patient)/appointments');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Building2 size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('explore_clinics_title', 'Explore Clinics')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/orders');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Package size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('nav_orders', 'Orders & Deliveries')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleSwitchToRider}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Bike size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('switch_to_rider', 'Switch to Rider App')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleLogout}
                    style={[styles.menuItem, { borderBottomWidth: 0 }]}
                  >
                    <View style={[styles.menuItemIcon, { backgroundColor: '#FEE2E2' }]}>
                      <LogOut size={16} color="#B91C1C" />
                    </View>
                    <Text style={[styles.menuItemText, { color: '#B91C1C', fontWeight: '700' }]}>
                      {t('sign_out', 'Sign Out')}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/doctors/index', '/(patient)/appointments');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Stethoscope size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('find_doctors_title', 'Find Doctors')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      navigateTo('/(patient)/pharmacies/index', '/(patient)/appointments');
                    }}
                    style={styles.menuItem}
                  >
                    <View style={styles.menuItemIcon}>
                      <Building2 size={16} color={colors.forestPrimary} />
                    </View>
                    <Text style={styles.menuItemText}>{t('explore_clinics_title', 'Explore Clinics')}</Text>
                  </TouchableOpacity>

                  {/* Sign In / Register Button Inside Profile Modal */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      setIsProfileModalOpen(false);
                      router.push('/(auth)/login');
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
                </>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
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
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: -0.3,
  },
  brandTagline: {
    fontSize: 8.5,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: -2,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    maxWidth: 110,
    gap: 3,
    flexShrink: 1,
  },
  locationContainerSmall: {
    maxWidth: 85,
    paddingHorizontal: 6,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMain,
    flexShrink: 1,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mintSoft,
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
