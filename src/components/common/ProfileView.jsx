import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  TextInput,
  ActivityIndicator,
  Switch,
  RefreshControl,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  User,
  MapPin,
  FileText,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
  Globe,
  Check,
  Edit3,
  LayoutDashboard,
  Plus,
  Trash2,
  Star,
  ArrowRight,
  LogIn,
  RefreshCw,
  X,
  ShieldCheck,
  UserX,
  Mail,
  Phone,
  Droplet,
  Calendar,
  HeartPulse,
  AlertCircle,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import useAuthStore from '../../store/useAuthStore';
import useLanguageStore from '../../store/useLanguageStore';
import ROLES, { normalizeRole, getRoleDefaultRoute } from '../../constants/roles';
import { navigateSafeBack } from '../../hooks/useRoleSecurityGuard';
import { resetStackAndNavigate } from '../../utils/roleSecurity';
import userApi from '../../services/api/user.api';
import notificationApi from '../../services/api/notification.api';
import DoctorProfileSection from '../profile/DoctorProfileSection';
import PharmacyProfileSection from '../profile/PharmacyProfileSection';
import ClinicProfileSection from '../profile/ClinicProfileSection';
import RiderProfileSection from '../profile/RiderProfileSection';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = [
  { key: 'MALE', label: 'Male' },
  { key: 'FEMALE', label: 'Female' },
  { key: 'OTHER', label: 'Other' },
];
const ADDRESS_TAGS = ['Home', 'Office', 'Parents'];

export default function ProfileView({ showBackBar = true }) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, updateProfile, refreshUserProfile, logout } = useAuthStore();
  const { language, setLanguage, t } = useLanguageStore();

  const [refreshing, setRefreshing] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  // Modals: Edit Profile, Saved Addresses Popup, Settings & Notifications Popup
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddressesPopupOpen, setIsAddressesPopupOpen] = useState(false);
  const [isSettingsPopupOpen, setIsSettingsPopupOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');

  // Saved Addresses & Form Modal State
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [newTag, setNewTag] = useState('Home');
  const [newRecipient, setNewRecipient] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newLine1, setNewLine1] = useState('');
  const [newCity, setNewCity] = useState('Durgapur');
  const [newState, setNewState] = useState('West Bengal');
  const [newPincode, setNewPincode] = useState('713216');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // Notification Preferences State
  const [pushEnabled, setPushEnabled] = useState(true);
  const [prefsLoading, setPrefsLoading] = useState(false);

  const resolvedRole = normalizeRole(user?.role);
  const isStaffWorkspaceUser = isAuthenticated && resolvedRole !== ROLES.PATIENT;

  const statusBarHeight =
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : insets.top;
  const topPadding = Math.max(insets.top, statusBarHeight, 14);

  useEffect(() => {
    if (user && !isEditModalOpen) {
      const pp = user.patientProfile || {};
      const dob = pp.dateOfBirth ?? user.dateOfBirth;
      setName(user.fullName || user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
      setBloodGroup(pp.bloodGroup ?? user.bloodGroup ?? '');
      setGender(String(pp.gender ?? user.gender ?? '').toUpperCase());
      setDateOfBirth(dob ? String(dob).slice(0, 10) : '');
      setAllergies(pp.allergies ?? user.allergies ?? '');
      setMedicalNotes(pp.medicalNotes ?? user.medicalNotes ?? '');
    }
  }, [user, isEditModalOpen]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshUserProfile().catch(() => {});
    }
  }, [isAuthenticated, refreshUserProfile]);

  const loadAddresses = useCallback(async () => {
    if (!isAuthenticated) return;
    setAddressesLoading(true);
    try {
      const data = await userApi.getAddresses();
      setAddresses(Array.isArray(data) ? data : []);
    } catch {
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, [isAuthenticated]);

  const loadNotifPrefs = useCallback(async () => {
    if (!isAuthenticated) return;
    setPrefsLoading(true);
    try {
      const data = await notificationApi.getPreferences();
      if (data?.globalSettings?.pushEnabled !== undefined) {
        setPushEnabled(Boolean(data.globalSettings.pushEnabled));
      }
    } catch {
    } finally {
      setPrefsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (isAddressesPopupOpen) loadAddresses();
    if (isSettingsPopupOpen) loadNotifPrefs();
  }, [isAddressesPopupOpen, isSettingsPopupOpen, isAuthenticated, loadAddresses, loadNotifPrefs]);

  useEffect(() => {
    if (params?.tab === 'addresses') setIsAddressesPopupOpen(true);
    if (params?.tab === 'settings') setIsSettingsPopupOpen(true);
  }, [params?.tab]);

  const onRefresh = async () => {
    setRefreshing(true);
    setRefreshSignal((s) => s + 1);
    if (isAuthenticated) {
      await refreshUserProfile();
      if (isAddressesPopupOpen) await loadAddresses();
      if (isSettingsPopupOpen) await loadNotifPrefs();
    }
    setRefreshing(false);
  };

  const handleGoBack = () => {
    navigateSafeBack(router, isAuthenticated, resolvedRole, '/account-profile');
  };

  const handleSaveProfile = async () => {
    if (!name.trim() || name.trim().length < 2) {
      Alert.alert('Validation Error', 'Please enter your full name (at least 2 characters).');
      return;
    }
    const trimmedDob = dateOfBirth.trim();
    if (trimmedDob && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDob)) {
      Alert.alert('Invalid Date Format', 'Date of Birth must be in YYYY-MM-DD format.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateProfile({
        name: name.trim(),
        fullName: name.trim(),
        email: email.trim() || null,
        gender: gender ? gender.toUpperCase() : null,
        dateOfBirth: trimmedDob || null,
        bloodGroup: bloodGroup || null,
        allergies: allergies.trim() || null,
        medicalNotes: medicalNotes.trim() || null,
      });
      if (res?.success) {
        setIsEditModalOpen(false);
        Alert.alert('Profile Updated', 'Your profile details were updated successfully.');
      } else {
        Alert.alert('Update Failed', res?.error || 'Could not update profile.');
      }
    } catch (err) {
      Alert.alert('Update Failed', err?.message || 'Could not update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const openAddAddressModal = () => {
    setEditingAddressId(null);
    setNewTag('Home');
    setNewRecipient(user?.fullName || user?.name || '');
    setNewPhone(user?.phone || '');
    setNewLine1('');
    setNewCity('Durgapur');
    setNewState('West Bengal');
    setNewPincode('713216');
    setNewIsDefault(false);
    setIsAddressModalOpen(true);
  };

  const openEditAddressModal = (addr) => {
    setEditingAddressId(addr.id);
    setNewTag(addr.label || 'Home');
    setNewRecipient(addr.fullName || '');
    setNewPhone(addr.phone || '');
    setNewLine1(addr.line1 || '');
    setNewCity(addr.city || '');
    setNewState(addr.state || '');
    setNewPincode(addr.pincode || '');
    setNewIsDefault(Boolean(addr.isDefault));
    setIsAddressModalOpen(true);
  };

  const handleSaveAddress = async () => {
    if (isSavingAddress) return;
    const contactPhone = (newPhone || user?.phone || '').trim().replace(/[^0-9]/g, '');
    if (!newLine1.trim() || !newCity.trim() || !newState.trim()) {
      Alert.alert('Validation Error', 'Please fill street address, city, and state.');
      return;
    }
    if (!/^\d{6}$/.test(newPincode.trim())) {
      Alert.alert('Validation Error', 'Pincode must be exactly 6 digits.');
      return;
    }
    if (contactPhone.length < 10) {
      Alert.alert('Validation Error', 'Please enter a valid 10-digit phone number.');
      return;
    }

    const payload = {
      label: newTag,
      fullName: (newRecipient || user?.fullName || 'Patient').trim(),
      phone: contactPhone,
      line1: newLine1.trim(),
      city: newCity.trim(),
      state: newState.trim(),
      pincode: newPincode.trim(),
      isDefault: newIsDefault,
    };

    setIsSavingAddress(true);
    try {
      if (editingAddressId) {
        await userApi.updateAddress(editingAddressId, payload);
        Alert.alert('Success', 'Address updated successfully.');
      } else {
        await userApi.addAddress(payload);
        Alert.alert('Success', 'Address saved to your account.');
      }
      setIsAddressModalOpen(false);
      setEditingAddressId(null);
      await loadAddresses();
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Failed to save address.');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      await userApi.updateAddress(id, { isDefault: true });
      await loadAddresses();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update default address.');
    }
  };

  const handleDeleteAddress = (id) => {
    Alert.alert('Delete Address', 'Remove this saved delivery address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await userApi.deleteAddress(id);
            await loadAddresses();
          } catch (err) {
            Alert.alert('Error', err?.message || 'Failed to delete address.');
          }
        },
      },
    ]);
  };

  const handleTogglePush = async (enabled) => {
    setPushEnabled(enabled);
    try {
      await notificationApi.updatePreferences({
        globalSettings: { pushEnabled: enabled },
      });
    } catch (err) {
      setPushEnabled(!enabled);
      Alert.alert('Error', err?.message || 'Failed to update notification preferences.');
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          resetStackAndNavigate(router, '/(auth)/login');
        },
      },
    ]);
  };

  const viewBloodGroup = user?.patientProfile?.bloodGroup || user?.bloodGroup || 'Not Set';
  const viewGenderRaw = user?.patientProfile?.gender || user?.gender || '';
  const viewGender = viewGenderRaw
    ? String(viewGenderRaw).charAt(0).toUpperCase() + String(viewGenderRaw).slice(1).toLowerCase()
    : 'Not Set';
  const rawDob = user?.patientProfile?.dateOfBirth || user?.dateOfBirth;
  const viewDob = rawDob ? String(rawDob).slice(0, 10) : 'Not Set';
  const viewAllergies = user?.patientProfile?.allergies || user?.allergies || '';
  const viewNotes = user?.patientProfile?.medicalNotes || user?.medicalNotes || '';

  return (
    <View style={styles.screen}>
      {/* Branded Top Header Bar (OshudWala Logo + Name, Back Button) */}
      {showBackBar && (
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
      )}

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
        {!isAuthenticated ? (
          <View style={styles.guestCard}>
            <View style={styles.profileGlowCircle} />
            <View style={styles.guestIconWrap}>
              <User size={28} color="#FDE68A" />
            </View>
            <Text style={styles.guestTitle}>Sign in to OshudWala</Text>
            <Text style={styles.guestSub}>
              Access your health profile, saved delivery addresses, prescriptions, and Oshud Coin wallet.
            </Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(auth)/login')}
              style={styles.guestLoginBtn}
            >
              <LogIn size={16} color={colors.forestDark} />
              <Text style={styles.guestLoginBtnText}>Sign In / Register with OTP</Text>
            </TouchableOpacity>
          </View>
        ) : resolvedRole === ROLES.DOCTOR ? (
          <DoctorProfileSection
            user={user}
            isAuthenticated={isAuthenticated}
            updateProfile={updateProfile}
            onLogout={handleLogout}
            refreshSignal={refreshSignal}
          />
        ) : resolvedRole === ROLES.PHARMACY ? (
          <PharmacyProfileSection
            user={user}
            isAuthenticated={isAuthenticated}
            updateProfile={updateProfile}
            onLogout={handleLogout}
            refreshSignal={refreshSignal}
          />
        ) : resolvedRole === ROLES.CLINIC ? (
          <ClinicProfileSection
            user={user}
            isAuthenticated={isAuthenticated}
            updateProfile={updateProfile}
            onLogout={handleLogout}
            refreshSignal={refreshSignal}
          />
        ) : resolvedRole === ROLES.RIDER ? (
          <RiderProfileSection
            user={user}
            isAuthenticated={isAuthenticated}
            updateProfile={updateProfile}
            onLogout={handleLogout}
            refreshSignal={refreshSignal}
          />
        ) : (
          <>
            {/* Signature Forest Profile Hero Card */}
            <View style={styles.profileCard}>
              <View style={styles.profileGlowCircle} />
              <View style={styles.profileTopRow}>
                {user?.avatar ? (
                  <Image source={{ uri: user.avatar }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarInitial}>
                      {(user?.fullName || user?.name || 'U').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}

                <View style={styles.userInfo}>
                  <View style={styles.nameRoleRow}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {user?.fullName || user?.name || 'User'}
                    </Text>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>
                        {resolvedRole.replace('_', ' ')}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {user?.email || 'No email registered'}
                  </Text>
                  <View style={styles.heroQuickPills}>
                    <View style={styles.heroQuickChip}>
                      <Phone size={10} color="#6EE7B7" />
                      <Text style={styles.heroQuickTxt}>{user?.phone || 'N/A'}</Text>
                    </View>
                    <View style={styles.heroBloodChip}>
                      <Droplet size={10} color="#FCA5A5" />
                      <Text style={styles.heroBloodTxt}>{viewBloodGroup}</Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Edit Profile & Logout Actions (Single Edit Profile + Single Sign Out) */}
              <View style={styles.headerActionRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setIsEditModalOpen(true)}
                  style={styles.headerEditBtn}
                >
                  <Edit3 size={14} color={colors.forestDark} />
                  <Text style={styles.headerEditText}>Edit Profile</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleLogout}
                  style={styles.headerLogoutBtn}
                >
                  <LogOut size={14} color="#FECDD3" />
                  <Text style={styles.headerLogoutText}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Staff/Admin Dashboard Banner */}
            {isStaffWorkspaceUser && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.replace(getRoleDefaultRoute(resolvedRole))}
                style={styles.workspaceBanner}
              >
                <View style={styles.workspaceIconWrap}>
                  <LayoutDashboard size={20} color="#34D399" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.workspaceBannerTitle}>
                    {resolvedRole.replace('_', ' ')} Operations Console
                  </Text>
                  <Text style={styles.workspaceBannerSub}>
                    Open live orders, management, inventory & finance workspace
                  </Text>
                </View>
                <ArrowRight size={18} color="#34D399" />
              </TouchableOpacity>
            )}

            {/* Improved Personal & Health Information Card */}
            <View style={styles.tabCard}>
              <View style={styles.infoSectionHeader}>
                <View style={styles.infoSectionIcon}>
                  <HeartPulse size={16} color={colors.forestPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tabCardTitle}>Personal & Health Profile</Text>
                  <Text style={styles.tabCardSub}>Verified patient details for prescriptions & consultations</Text>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <View style={styles.infoBox}>
                  <View style={styles.infoLabelRow}>
                    <User size={12} color={colors.forestPrimary} />
                    <Text style={styles.infoLabel}>Full Name</Text>
                  </View>
                  <Text style={styles.infoVal} numberOfLines={1}>
                    {user?.fullName || user?.name || 'User'}
                  </Text>
                </View>

                <View style={styles.infoBox}>
                  <View style={styles.infoLabelRow}>
                    <Phone size={12} color={colors.forestPrimary} />
                    <Text style={styles.infoLabel}>Mobile</Text>
                  </View>
                  <Text style={styles.infoVal} numberOfLines={1}>
                    {user?.phone || 'Not set'}
                  </Text>
                </View>

                <View style={[styles.infoBox, { width: '100%' }]}>
                  <View style={styles.infoLabelRow}>
                    <Mail size={12} color={colors.forestPrimary} />
                    <Text style={styles.infoLabel}>Email Address</Text>
                  </View>
                  <Text style={styles.infoVal} numberOfLines={1}>
                    {user?.email || 'Not added yet'}
                  </Text>
                </View>

                <View style={styles.infoBox}>
                  <View style={styles.infoLabelRow}>
                    <Droplet size={12} color="#DC2626" />
                    <Text style={styles.infoLabel}>Blood Group</Text>
                  </View>
                  <Text style={[styles.infoVal, viewBloodGroup !== 'Not Set' && { color: '#B91C1C' }]}>
                    {viewBloodGroup}
                  </Text>
                </View>

                <View style={styles.infoBox}>
                  <View style={styles.infoLabelRow}>
                    <User size={12} color={colors.forestPrimary} />
                    <Text style={styles.infoLabel}>Gender</Text>
                  </View>
                  <Text style={styles.infoVal}>{viewGender}</Text>
                </View>

                <View style={[styles.infoBox, { width: '100%' }]}>
                  <View style={styles.infoLabelRow}>
                    <Calendar size={12} color={colors.forestPrimary} />
                    <Text style={styles.infoLabel}>Date of Birth</Text>
                  </View>
                  <Text style={styles.infoVal}>{viewDob}</Text>
                </View>

                {!!viewAllergies && (
                  <View style={[styles.medicalAlertBox, { width: '100%' }]}>
                    <View style={styles.infoLabelRow}>
                      <AlertCircle size={13} color="#D97706" />
                      <Text style={[styles.infoLabel, { color: '#92400E' }]}>Known Allergies</Text>
                    </View>
                    <Text style={[styles.infoVal, { color: '#78350F', fontSize: 13 }]}>
                      {viewAllergies}
                    </Text>
                  </View>
                )}

                {!!viewNotes && (
                  <View style={[styles.medicalNoteBox, { width: '100%' }]}>
                    <View style={styles.infoLabelRow}>
                      <FileText size={13} color="#0369A1" />
                      <Text style={[styles.infoLabel, { color: '#0369A1' }]}>Medical Notes</Text>
                    </View>
                    <Text style={[styles.infoVal, { color: '#0C4A6E', fontSize: 13 }]}>
                      {viewNotes}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </>
        )}

        {/* Menu List: Saved Addresses (Popup), Setting & Notification (Popup), Help & Support, Privacy Policy, Terms & Conditions, Account Deletion */}
        <View style={styles.menuGroup}>
          {isAuthenticated && resolvedRole === ROLES.PATIENT && (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => setIsAddressesPopupOpen(true)}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBadge, { backgroundColor: '#ECFDF5' }]}>
                  <MapPin size={16} color={colors.forestPrimary} />
                </View>
                <Text style={styles.menuText}>Saved Addresses</Text>
              </View>
              <ChevronRight size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setIsSettingsPopupOpen(true)}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: '#EFF6FF' }]}>
                <Bell size={16} color="#0284C7" />
              </View>
              <Text style={styles.menuText}>Setting & Notification</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/help-center')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: '#F0FDF4' }]}>
                <HelpCircle size={16} color={colors.forestPrimary} />
              </View>
              <Text style={styles.menuText}>Help & Support</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/privacy-policy')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: '#F0FDFA' }]}>
                <ShieldCheck size={16} color="#0F766E" />
              </View>
              <Text style={styles.menuText}>Privacy Policy</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/terms-conditions')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: '#F8FAFC' }]}>
                <FileText size={16} color="#334155" />
              </View>
              <Text style={styles.menuText}>Terms & Conditions</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, { borderBottomWidth: 0 }]}
            onPress={() => router.push('/account-deletion')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: '#FEF2F2' }]}>
                <UserX size={16} color="#DC2626" />
              </View>
              <Text style={[styles.menuText, { color: '#DC2626', fontWeight: '700' }]}>
                Account Deletion
              </Text>
            </View>
            <ChevronRight size={16} color="#DC2626" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* POPUP MODAL 1: EDIT PROFILE */}
      <Modal
        visible={isEditModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => !isSaving && setIsEditModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Edit Personal & Health Info</Text>
                <Text style={styles.modalSub}>Keep your health details accurate for consultations</Text>
              </View>
              <TouchableOpacity
                onPress={() => !isSaving && setIsEditModalOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Full Name *</Text>
                  <TextInput
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter your full name"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="email@example.com"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Phone Number (Login ID)</Text>
                  <TextInput
                    style={[styles.input, styles.disabledInput]}
                    value={phone}
                    editable={false}
                  />
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Blood Group</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.bloodRow}
                  >
                    <TouchableOpacity
                      onPress={() => setBloodGroup('')}
                      style={[styles.bgChip, !bloodGroup && styles.bgChipActive]}
                    >
                      <Text style={[styles.bgChipText, !bloodGroup && styles.bgChipTextActive]}>
                        Not set
                      </Text>
                    </TouchableOpacity>
                    {BLOOD_GROUPS.map((bg) => (
                      <TouchableOpacity
                        key={bg}
                        onPress={() => setBloodGroup(bg)}
                        style={[styles.bgChip, bloodGroup === bg && styles.bgChipActive]}
                      >
                        <Text
                          style={[styles.bgChipText, bloodGroup === bg && styles.bgChipTextActive]}
                        >
                          {bg}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Gender</Text>
                  <View style={styles.chipsWrap}>
                    <TouchableOpacity
                      onPress={() => setGender('')}
                      style={[styles.bgChip, !gender && styles.bgChipActive]}
                    >
                      <Text style={[styles.bgChipText, !gender && styles.bgChipTextActive]}>
                        Not set
                      </Text>
                    </TouchableOpacity>
                    {GENDERS.map((g) => (
                      <TouchableOpacity
                        key={g.key}
                        onPress={() => setGender(g.key)}
                        style={[styles.bgChip, gender === g.key && styles.bgChipActive]}
                      >
                        <Text
                          style={[styles.bgChipText, gender === g.key && styles.bgChipTextActive]}
                        >
                          {g.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Date of Birth (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.input}
                    value={dateOfBirth}
                    onChangeText={setDateOfBirth}
                    placeholder="e.g. 1995-08-15"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Known Allergies (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={allergies}
                    onChangeText={setAllergies}
                    placeholder="e.g. Penicillin, Sulfa, Peanuts"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Medical Notes (Optional)</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
                    value={medicalNotes}
                    onChangeText={setMedicalNotes}
                    multiline
                    placeholder="e.g. Diabetic, Hypertension"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>

                <View style={styles.editBtnsRow}>
                  <TouchableOpacity
                    onPress={() => setIsEditModalOpen(false)}
                    style={styles.cancelEditBtn}
                    disabled={isSaving}
                  >
                    <Text style={styles.cancelEditText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveProfile}
                    disabled={isSaving}
                    style={styles.saveEditBtn}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveEditText}>Save Changes</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* POPUP MODAL 2: SAVED ADDRESSES LIST */}
      <Modal
        visible={isAddressesPopupOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsAddressesPopupOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Saved Delivery Addresses</Text>
                <Text style={styles.modalSub}>Manage your doorstep delivery locations</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => {
                    setIsAddressesPopupOpen(false);
                    setTimeout(() => openAddAddressModal(), 150);
                  }}
                  style={styles.addAddrBtn}
                >
                  <Plus size={13} color="#FFFFFF" />
                  <Text style={styles.addAddrText}>Add New</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setIsAddressesPopupOpen(false)}
                  style={styles.closeBtn}
                >
                  <X size={20} color={colors.textMain} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              {addressesLoading ? (
                <ActivityIndicator
                  size="small"
                  color={colors.forestPrimary}
                  style={{ marginVertical: 24 }}
                />
              ) : addresses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MapPin size={30} color={colors.textMuted} />
                  <Text style={styles.emptyText}>
                    No saved delivery addresses yet. Tap &quot;Add New&quot; above to add one.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10, paddingBottom: 8 }}>
                  {addresses.map((addr) => (
                    <View
                      key={addr.id}
                      style={[styles.addrItem, addr.isDefault && styles.addrItemDefault]}
                    >
                      <View style={styles.addrTopRow}>
                        <View style={styles.addrTagRow}>
                          <View style={styles.addrTag}>
                            <Text style={styles.addrTagText}>{addr.label || 'Address'}</Text>
                          </View>
                          {addr.isDefault && (
                            <View style={styles.defaultTag}>
                              <Star size={10} color="#FFFFFF" />
                              <Text style={styles.defaultTagText}>Default</Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.addrActions}>
                          <TouchableOpacity
                            onPress={() => {
                              setIsAddressesPopupOpen(false);
                              setTimeout(() => openEditAddressModal(addr), 150);
                            }}
                          >
                            <Text style={styles.setDefaultText}>Edit</Text>
                          </TouchableOpacity>
                          {!addr.isDefault && (
                            <TouchableOpacity onPress={() => handleSetDefaultAddress(addr.id)}>
                              <Text style={styles.setDefaultText}>Set Default</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity onPress={() => handleDeleteAddress(addr.id)}>
                            <Trash2 size={15} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={styles.addrName}>{addr.fullName}</Text>
                      <Text style={styles.addrLine}>
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} -{' '}
                        {addr.pincode}
                      </Text>
                      <Text style={styles.addrPhone}>{addr.phone}</Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* POPUP MODAL 3: SETTINGS & NOTIFICATION PREFERENCES */}
      <Modal
        visible={isSettingsPopupOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsSettingsPopupOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Setting & Notification</Text>
                <Text style={styles.modalSub}>Manage language and live order/token alerts</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsSettingsPopupOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12, paddingBottom: 12 }}>
              <View style={styles.languageBox}>
                <View style={styles.languageHeader}>
                  <Globe size={17} color={colors.forestPrimary} />
                  <Text style={styles.languageTitle}>Platform Language / ভাষা</Text>
                </View>
                <View style={styles.langChoicesRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setLanguage('en')}
                    style={[
                      styles.langOptionBtn,
                      language === 'en' && styles.langOptionBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.langOptionText,
                        language === 'en' && styles.langOptionTextActive,
                      ]}
                    >
                      English (EN)
                    </Text>
                    {language === 'en' && <Check size={14} color="#FFFFFF" />}
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setLanguage('bn')}
                    style={[
                      styles.langOptionBtn,
                      language === 'bn' && styles.langOptionBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.langOptionText,
                        language === 'bn' && styles.langOptionTextActive,
                      ]}
                    >
                      বাংলা (BN)
                    </Text>
                    {language === 'bn' && <Check size={14} color="#FFFFFF" />}
                  </TouchableOpacity>
                </View>
              </View>

              {isAuthenticated && (
                <View style={styles.prefSwitchRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.prefSwitchTitle}>Push Notifications</Text>
                    <Text style={styles.prefSwitchSub}>
                      Live updates on chamber tokens and delivery arrivals
                    </Text>
                  </View>
                  {prefsLoading ? (
                    <ActivityIndicator size="small" color={colors.forestPrimary} />
                  ) : (
                    <Switch
                      value={pushEnabled}
                      onValueChange={handleTogglePush}
                      trackColor={{ false: '#CBD5E1', true: colors.forestPrimary }}
                      thumbColor="#FFFFFF"
                    />
                  )}
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setIsSettingsPopupOpen(false);
                  setTimeout(() => router.push('/inbox-notifications'), 150);
                }}
                style={styles.inboxShortcutBtn}
              >
                <Bell size={16} color={colors.forestPrimary} />
                <Text style={styles.inboxShortcutTxt}>Open Full Notifications & Alert History</Text>
                <ArrowRight size={15} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add / Edit Delivery Address Modal (Web ProfilePage Parity) */}
      <Modal
        visible={isAddressModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsAddressModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingAddressId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
                </Text>
                <Text style={styles.modalSub}>
                  Save home, office, or family address to your account
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsAddressModalOpen(false)}
                style={styles.closeBtn}
              >
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Address Label</Text>
              <View style={styles.tagRow}>
                {ADDRESS_TAGS.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    onPress={() => setNewTag(tag)}
                    style={[styles.tagChip, newTag === tag && styles.tagChipActive]}
                  >
                    <Text
                      style={[
                        styles.tagChipText,
                        newTag === tag && styles.tagChipTextActive,
                      ]}
                    >
                      {tag}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Recipient Name *</Text>
              <TextInput
                value={newRecipient}
                onChangeText={setNewRecipient}
                placeholder="Full Name"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Contact Phone *</Text>
              <TextInput
                value={newPhone}
                onChangeText={setNewPhone}
                keyboardType="phone-pad"
                placeholder="10-digit mobile number"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Street Address Line 1 *</Text>
              <TextInput
                value={newLine1}
                onChangeText={setNewLine1}
                multiline
                numberOfLines={2}
                placeholder="Flat, Building, Road, Area..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
              />

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>City *</Text>
                  <TextInput
                    value={newCity}
                    onChangeText={setNewCity}
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>State *</Text>
                  <TextInput
                    value={newState}
                    onChangeText={setNewState}
                    style={styles.input}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Pincode (6 digits) *</Text>
              <TextInput
                value={newPincode}
                onChangeText={setNewPincode}
                keyboardType="number-pad"
                maxLength={6}
                style={styles.input}
              />

              <View style={styles.defaultSwitchRow}>
                <Text style={styles.defaultSwitchLabel}>Set as default delivery address</Text>
                <Switch
                  value={newIsDefault}
                  onValueChange={setNewIsDefault}
                  trackColor={{ false: '#CBD5E1', true: colors.forestPrimary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.editBtnsRow}>
                <TouchableOpacity
                  onPress={() => setIsAddressModalOpen(false)}
                  style={styles.cancelEditBtn}
                >
                  <Text style={styles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveAddress}
                  disabled={isSavingAddress}
                  style={styles.saveEditBtn}
                >
                  {isSavingAddress ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveEditText}>
                      {editingAddressId ? 'Update Address' : 'Save Address'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  scrollContent: { padding: 14, paddingBottom: 40, gap: 14 },

  guestCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    gap: 11,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 5,
  },
  guestIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF' },
  guestSub: { fontSize: 12.5, color: '#D1FAE5', textAlign: 'center', lineHeight: 18 },
  guestLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FCD34D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
  },
  guestLoginBtnText: { color: colors.forestDark, fontSize: 13.5, fontWeight: '900' },

  profileCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  profileGlowCircle: {
    position: 'absolute',
    right: -35,
    top: -35,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  profileTopRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2.5,
    borderColor: '#6EE7B7',
  },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(110, 231, 183, 0.18)',
    borderWidth: 2.5,
    borderColor: '#6EE7B7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 26,
    fontWeight: '900',
    color: '#6EE7B7',
  },
  userInfo: { flex: 1, gap: 4 },
  nameRoleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  userName: { fontSize: 18.5, fontWeight: '900', color: '#FFFFFF' },
  roleBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
  },
  roleBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#FDE68A' },
  userEmail: { fontSize: 12, color: '#D1FAE5' },
  heroQuickPills: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  heroQuickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroQuickTxt: { fontSize: 11, fontWeight: '700', color: '#ECFDF5' },
  heroBloodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroBloodTxt: { fontSize: 11, fontWeight: '800', color: '#FECACA' },
  headerActionRow: { flexDirection: 'row', gap: 10 },
  headerEditBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6EE7B7',
    paddingVertical: 11,
    borderRadius: 13,
  },
  headerEditText: { fontSize: 13, fontWeight: '900', color: colors.forestDark },
  headerLogoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(225, 29, 72, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(254, 205, 211, 0.35)',
    paddingVertical: 11,
    borderRadius: 13,
  },
  headerLogoutText: { fontSize: 13, fontWeight: '800', color: '#FFE4E6' },
  infoSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  infoSectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  medicalAlertBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  medicalNoteBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  menuIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inboxShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 12,
    borderRadius: 12,
  },
  inboxShortcutTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
  },

  workspaceBanner: {
    backgroundColor: colors.forestDark,
    borderRadius: 18,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  workspaceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workspaceBannerTitle: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  workspaceBannerSub: { fontSize: 11.5, color: '#A7F3D0', marginTop: 2 },

  tabsRow: { gap: 8, paddingVertical: 2 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 13,
  },
  tabPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  tabPillText: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  tabPillTextActive: { color: '#FFFFFF' },

  tabCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 12,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tabCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  tabCardTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  tabCardSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editPillText: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },
  iconPillBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addAddrText: { color: '#FFF', fontSize: 12, fontWeight: '800' },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  infoBox: {
    width: '48.2%',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  infoLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  infoVal: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark, marginTop: 3 },

  formStack: { gap: 10 },
  fieldWrap: { gap: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain, marginBottom: 4 },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textMain,
    marginBottom: 8,
  },
  disabledInput: {
    backgroundColor: '#F1F5F9',
    color: '#64748B',
  },
  bloodRow: { gap: 7, paddingVertical: 2 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  bgChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  bgChipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  bgChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  bgChipTextActive: { color: '#FFFFFF' },
  editBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelEditBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  cancelEditText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  saveEditBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
  },
  saveEditText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },

  emptyBox: { paddingVertical: 20, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center' },
  addrItem: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 5,
  },
  addrItemDefault: { borderColor: colors.forestPrimary, borderWidth: 1.5 },
  addrTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addrTagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addrTag: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  addrTagText: { fontSize: 10.5, fontWeight: '800', color: colors.forestPrimary },
  defaultTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  defaultTagText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  addrActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  setDefaultText: { fontSize: 11.5, fontWeight: '700', color: colors.forestPrimary },
  addrName: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  addrLine: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  addrPhone: { fontSize: 11.5, color: colors.textMuted },

  walletHeroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  walletHeroLabel: { fontSize: 12, fontWeight: '700', color: '#D1FAE5' },
  walletCoinsBig: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  walletRupeeText: { fontSize: 13, fontWeight: '600', color: '#A7F3D0' },
  walletHeroSub: { fontSize: 11.5, color: '#D1FAE5', lineHeight: 16 },
  fullWalletBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.mintLighter,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#C6E7D2',
  },
  fullWalletBtnText: { fontSize: 13, fontWeight: '800', color: colors.forestPrimary },

  languageBox: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  languageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  languageTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  langChoicesRow: { flexDirection: 'row', gap: 8 },
  langOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 10,
    borderRadius: 11,
  },
  langOptionBtnActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  langOptionText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  langOptionTextActive: { color: '#FFFFFF' },

  prefSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  prefSwitchTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  prefSwitchSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },

  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    overflow: 'hidden',
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuText: { fontSize: 13.5, fontWeight: '600', color: colors.textMain },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '88%',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  modalSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  closeBtn: { padding: 4 },
  tagRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tagChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  tagChipActive: { backgroundColor: colors.mintLight, borderColor: colors.forestPrimary },
  tagChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  tagChipTextActive: { color: colors.forestPrimary },
  rowInputs: { flexDirection: 'row', gap: 10 },
  defaultSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  defaultSwitchLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textMain },
});
