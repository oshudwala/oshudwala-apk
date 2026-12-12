import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Bike,
  Wallet,
  Power,
  X,
  CheckCircle2,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import riderService from '../../services/api/riderService';
import useRiderStore from '../../store/useRiderStore';
import {
  ProfileHeaderCard,
  OperationsConsoleBanner,
  profileStyles,
} from './ProfileSharedUI';

const VEHICLE_OPTIONS = [
  'Electric Two-Wheeler (Hero Optima)',
  'Electric Scooter (Ather / Ola)',
  'Motorcycle (Hero Splendor / Pulsar)',
  'Scooter (Honda Activa / TVS)',
  'Delivery Bicycle',
];

const RIDER_PROFILE_KEY_PREFIX = 'oshud_mobile_rider_profile_';

export default function RiderProfileSection({
  user,
  isAuthenticated,
  updateProfile,
  onLogout,
  refreshSignal,
}) {
  const router = useRouter();
  const { isOnline, toggleOnlineStatus } = useRiderStore();

  const [activeTab, setActiveTab] = useState('courier'); // 'courier' | 'earnings'
  const [loadingStats, setLoadingStats] = useState(true);
  const [completedCount, setCompletedCount] = useState(0);
  const [cashInHand, setCashInHand] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);

  // Avatar & Edit Popup Modal State
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || user?.avatarUrl || '');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('MALE');
  const [zone, setZone] = useState('Durgapur & Kolkata Hub');
  const [address, setAddress] = useState('');
  const [vehicleType, setVehicleType] = useState(VEHICLE_OPTIONS[0]);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [upiId, setUpiId] = useState('');

  const storageKey = `${RIDER_PROFILE_KEY_PREFIX}${user?.id || 'current'}`;

  const loadRiderData = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [delivRes, cashRes, walletRes, storedRaw] = await Promise.allSettled([
        riderService.getDeliveries(),
        riderService.getCashSummary(),
        riderService.getWallet(),
        AsyncStorage.getItem(storageKey),
      ]);

      if (delivRes.status === 'fulfilled') {
        const list = Array.isArray(delivRes.value) ? delivRes.value : [];
        setCompletedCount(list.filter((d) => d.deliveryStatus === 'DELIVERED').length);
      }
      if (cashRes.status === 'fulfilled' && cashRes.value) {
        const val =
          cashRes.value.cashInHand ??
          (cashRes.value.cashInHandPaise != null
            ? Number(cashRes.value.cashInHandPaise) / 100
            : 0);
        setCashInHand(Number(val || 0));
      }
      if (walletRes.status === 'fulfilled' && walletRes.value) {
        const bal =
          walletRes.value.balancePaise != null
            ? Number(walletRes.value.balancePaise) / 100
            : Number(walletRes.value.balance || 0);
        setWalletBalance(bal);
      }

      let stored = {};
      if (storedRaw.status === 'fulfilled' && storedRaw.value) {
        try {
          stored = JSON.parse(storedRaw.value) || {};
        } catch {}
      }

      if (user && !isEditing) {
        const pp = user.patientProfile || {};
        const rp = user.riderProfile || {};
        const phone10 = (user.phone || '').replace(/[^0-9]/g, '').slice(-10);
        setAvatarUrl(user.avatar || user.avatarUrl || '');
        setFullName(user.fullName || user.name || '');
        setEmail(user.email || '');
        setGender(String(pp.gender || stored.gender || 'MALE').toUpperCase());
        setZone(user.zone || stored.zone || 'Durgapur Central Hub');
        setAddress(user.address || stored.address || '');
        setVehicleType(rp.vehicleType || stored.vehicleType || VEHICLE_OPTIONS[0]);
        setVehicleNumber(rp.vehicleNumber || stored.vehicleNumber || '');
        setLicenseNumber(rp.licenseNumber || stored.licenseNumber || '');
        setUpiId(user.upiId || stored.upiId || (phone10 ? `${phone10}@upi` : ''));
      }
    } finally {
      setLoadingStats(false);
    }
  }, [user, storageKey, isEditing]);

  useEffect(() => {
    loadRiderData();
  }, [loadRiderData, refreshSignal]);

  const handleAvatarPress = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm?.granted) {
        Alert.alert(
          'Permission Needed',
          'Allow photo library access to update your profile photo.'
        );
        return;
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });

      if (picked?.canceled || !picked?.assets?.[0]?.uri) return;
      const uri = picked.assets[0].uri;

      setUploadingAvatar(true);
      try {
        const uploadedUrl = await riderService.uploadProfileImage(
          uri,
          `rider-${user?.id || Date.now()}`
        );
        if (!uploadedUrl) {
          throw new Error('Could not obtain uploaded image URL.');
        }
        const res = await updateProfile({ avatarUrl: uploadedUrl });
        if (res?.success) {
          setAvatarUrl(uploadedUrl);
          Alert.alert('Photo Updated', 'Your rider profile photo is now saved.');
        } else {
          Alert.alert('Save Failed', res?.error || 'Could not update profile photo.');
        }
      } catch (err) {
        Alert.alert(
          'Upload Failed',
          err?.response?.data?.message || err?.message || 'Unable to upload profile photo.'
        );
      } finally {
        setUploadingAvatar(false);
      }
    } catch (err) {
      Alert.alert('Photo Error', err?.message || 'Unable to open gallery.');
    }
  };

  const handleSaveProfile = async () => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      Alert.alert('Validation Error', 'Please enter your full name.');
      return;
    }

    setIsSaving(true);
    try {
      const cleanVehNo = vehicleNumber.trim().toUpperCase();
      const cleanLicNo = licenseNumber.trim().toUpperCase();
      const cleanZone = zone.trim();
      const cleanAddress = address.trim();
      const cleanUpi = upiId.trim();
      const validGender = ['MALE', 'FEMALE', 'OTHER'].includes(gender) ? gender : 'MALE';

      const fleetPayload = {
        gender: validGender,
        zone: cleanZone,
        address: cleanAddress,
        vehicleType,
        vehicleNumber: cleanVehNo,
        licenseNumber: cleanLicNo,
        upiId: cleanUpi,
      };
      await AsyncStorage.setItem(storageKey, JSON.stringify(fleetPayload));

      const res = await updateProfile({
        name: fullName.trim(),
        fullName: fullName.trim(),
        email: email.trim() || null,
        gender: validGender,
        vehicleType,
        vehicleNumber: cleanVehNo || null,
        licenseNumber: cleanLicNo || null,
        zone: cleanZone || null,
        address: cleanAddress || null,
        upiId: cleanUpi || null,
      });

      if (res?.success) {
        setIsEditing(false);
        Alert.alert('Profile Saved', 'All rider details synced to backend.');
      } else {
        Alert.alert('Save Failed', res?.error || 'Could not sync changes with backend.');
      }
    } catch (err) {
      Alert.alert('Save Error', err?.message || 'Could not save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'courier', label: 'Courier & Vehicle', icon: Bike },
    { id: 'earnings', label: 'Cash & Earnings', icon: Wallet },
  ];

  return (
    <View style={{ gap: 14 }}>
      {/* Avatar directly tappable for image upload; single Edit & single Sign Out button */}
      <ProfileHeaderCard
        name={fullName || user?.fullName || user?.name || 'Delivery Partner'}
        roleLabel="RIDER"
        email={email || user?.email || 'No email registered'}
        phone={user?.phone || 'N/A'}
        metaLine={`${zone}${vehicleNumber ? ` • ${vehicleNumber}` : ''}`}
        avatarUrl={avatarUrl || user?.avatar}
        verifiedLabel="VERIFIED"
        onAvatarPress={handleAvatarPress}
        avatarUploading={uploadingAvatar}
        onEditPress={() => setIsEditing(true)}
        onLogout={onLogout}
      />

      {/* Online Duty Quick Strip */}
      <View style={styles.dutyCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dutyTitle}>
            Duty Status: {isOnline ? 'ACTIVE & ONLINE' : 'OFFLINE'}
          </Text>
          <Text style={styles.dutySub}>
            Toggle availability to receive live dispatch orders
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={toggleOnlineStatus}
          style={[
            styles.dutyToggleBtn,
            isOnline ? { backgroundColor: colors.forestPrimary } : { backgroundColor: '#64748B' },
          ]}
        >
          <Power size={14} color="#FFFFFF" />
          <Text style={styles.dutyToggleText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </TouchableOpacity>
      </View>

      <OperationsConsoleBanner
        roleLabel="RIDER"
        subtitle="View active deliveries, pickup QR scanner & COD settlement"
        onPress={() => router.replace('/(rider)/home')}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={profileStyles.tabsRow}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.8}
              onPress={() => setActiveTab(tab.id)}
              style={[profileStyles.tabPill, active && profileStyles.tabPillActive]}
            >
              <Icon size={14} color={active ? '#FFFFFF' : colors.forestPrimary} />
              <Text style={[profileStyles.tabPillText, active && profileStyles.tabPillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* TAB 1: Courier Identity & Vehicle */}
      {activeTab === 'courier' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Courier Identity & Vehicle</Text>
              <Text style={profileStyles.tabCardSub}>
                Personal details, operating zone & payout UPI ID
              </Text>
            </View>
          </View>

          <View style={profileStyles.infoGrid}>
            <View style={profileStyles.infoBox}>
              <Text style={profileStyles.infoLabel}>Operating Zone</Text>
              <Text style={profileStyles.infoVal}>{zone || 'Not set'}</Text>
            </View>
            <View style={profileStyles.infoBox}>
              <Text style={profileStyles.infoLabel}>Courier Identity</Text>
              <Text style={profileStyles.infoVal}>
                {gender === 'FEMALE' ? 'Female' : gender === 'OTHER' ? 'Other' : 'Male'}
              </Text>
            </View>
            <View style={profileStyles.infoBoxFull}>
              <Text style={profileStyles.infoLabel}>Vehicle Type</Text>
              <Text style={profileStyles.infoVal}>{vehicleType}</Text>
            </View>
            <View style={profileStyles.infoBox}>
              <Text style={profileStyles.infoLabel}>Vehicle Reg. No.</Text>
              <Text style={profileStyles.infoVal}>{vehicleNumber || 'Not added'}</Text>
            </View>
            <View style={profileStyles.infoBox}>
              <Text style={profileStyles.infoLabel}>License No.</Text>
              <Text style={profileStyles.infoVal}>{licenseNumber || 'Not added'}</Text>
            </View>
            <View style={profileStyles.infoBoxFull}>
              <Text style={profileStyles.infoLabel}>Linked Payout UPI ID</Text>
              <Text style={profileStyles.infoVal}>{upiId || 'Not set'}</Text>
            </View>
            {!!address && (
              <View style={profileStyles.infoBoxFull}>
                <Text style={profileStyles.infoLabel}>Residential Address</Text>
                <Text style={profileStyles.infoVal}>{address}</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* TAB 2: Live Cash & Earnings */}
      {activeTab === 'earnings' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View>
              <Text style={profileStyles.tabCardTitle}>Live Fleet Cash & Wallet</Text>
              <Text style={profileStyles.tabCardSub}>
                Synced from `/deliveries/my`, `/cash/my` & `/wallet/my`
              </Text>
            </View>
          </View>

          {loadingStats ? (
            <ActivityIndicator size="small" color={colors.forestPrimary} style={{ marginVertical: 18 }} />
          ) : (
            <View style={profileStyles.infoGrid}>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Completed Deliveries</Text>
                <Text style={profileStyles.infoVal}>{completedCount}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Wallet Balance</Text>
                <Text style={[profileStyles.infoVal, { color: '#047857' }]}>
                  ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </Text>
              </View>
              <View style={profileStyles.infoBoxFull}>
                <Text style={profileStyles.infoLabel}>Pending COD Cash in Hand</Text>
                <Text style={[profileStyles.infoVal, { color: '#B45309' }]}>
                  ₹{cashInHand.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* POPUP MODAL: Edit Rider Details (NO image field here — tap profile picture directly!) */}
      <Modal
        visible={isEditing}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditing(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Edit Rider Profile</Text>
                <Text style={styles.modalSub}>
                  Updates identity, vehicle & payout details in backend
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsEditing(false)} style={styles.modalClose}>
                <X size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              <Text style={profileStyles.fieldLabel}>Full Name *</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                style={profileStyles.input}
                placeholder="Full Name"
              />

              <Text style={profileStyles.fieldLabel}>Phone Number (Login ID)</Text>
              <TextInput
                value={user?.phone || ''}
                editable={false}
                style={[profileStyles.input, profileStyles.disabledInput]}
              />

              <Text style={profileStyles.fieldLabel}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="rider@oshudwala.com"
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Courier Profile Gender</Text>
              <View style={profileStyles.chipsWrap}>
                {[
                  { k: 'MALE', l: 'Male Courier' },
                  { k: 'FEMALE', l: 'Female Courier' },
                  { k: 'OTHER', l: 'Other' },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.k}
                    onPress={() => setGender(opt.k)}
                    style={[profileStyles.chip, gender === opt.k && profileStyles.chipActive]}
                  >
                    <Text
                      style={[
                        profileStyles.chipText,
                        gender === opt.k && profileStyles.chipTextActive,
                      ]}
                    >
                      {opt.l}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={profileStyles.fieldLabel}>Operating Zone / Hub</Text>
              <TextInput
                value={zone}
                onChangeText={setZone}
                placeholder="Durgapur & Kolkata Hub"
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Residential Address</Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Street, Area, Pincode..."
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Vehicle Type & Model</Text>
              <View style={profileStyles.chipsWrap}>
                {VEHICLE_OPTIONS.map((v) => (
                  <TouchableOpacity
                    key={v}
                    onPress={() => setVehicleType(v)}
                    style={[profileStyles.chip, vehicleType === v && profileStyles.chipActive]}
                  >
                    <Text
                      style={[
                        profileStyles.chipText,
                        vehicleType === v && profileStyles.chipTextActive,
                      ]}
                    >
                      {v}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={profileStyles.fieldLabel}>Vehicle Registration Number</Text>
              <TextInput
                value={vehicleNumber}
                onChangeText={(t) => setVehicleNumber(t.toUpperCase())}
                autoCapitalize="characters"
                placeholder="e.g. WB-02-AZ-4921"
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Driving License Number</Text>
              <TextInput
                value={licenseNumber}
                onChangeText={(t) => setLicenseNumber(t.toUpperCase())}
                autoCapitalize="characters"
                placeholder="e.g. DL-WB-2022-998124"
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Linked UPI ID (For Payouts)</Text>
              <TextInput
                value={upiId}
                onChangeText={setUpiId}
                autoCapitalize="none"
                placeholder="9876543210@upi"
                style={profileStyles.input}
              />
            </ScrollView>

            <View style={profileStyles.editBtnsRow}>
              <TouchableOpacity
                onPress={() => setIsEditing(false)}
                style={profileStyles.cancelEditBtn}
              >
                <Text style={profileStyles.cancelEditText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={isSaving}
                style={[
                  profileStyles.saveEditBtn,
                  { flexDirection: 'row', gap: 6 },
                  isSaving && { opacity: 0.6 },
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckCircle2 size={15} color="#FFFFFF" />
                )}
                <Text style={profileStyles.saveEditText}>Save Profile</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  dutyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  dutyTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  dutySub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  dutyToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  dutyToggleText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  modalOverlay: {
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
    gap: 10,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.forestDark },
  modalSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
