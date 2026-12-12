import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import {
  Bike,
  Coins,
  Wallet,
  Settings,
  Package,
  History,
  Edit3,
  Power,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import riderService from '../../services/api/riderService';
import useRiderStore from '../../store/useRiderStore';
import {
  ProfileHeaderCard,
  OperationsConsoleBanner,
  SettingsTabCard,
  ProfileFooterCard,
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

  const [activeTab, setActiveTab] = useState('courier'); // 'courier' | 'earnings' | 'settings'
  const [loadingStats, setLoadingStats] = useState(true);
  const [completedCount, setCompletedCount] = useState(0);
  const [cashInHand, setCashInHand] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);

  // Editable Rider Form State (matching Web RiderProfilePage.jsx)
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
        const phone10 = (user.phone || '').replace(/[^0-9]/g, '').slice(-10);
        setFullName(user.fullName || user.name || '');
        setEmail(user.email || '');
        setGender(String(stored.gender || pp.gender || 'MALE').toUpperCase());
        setZone(stored.zone || 'Durgapur Central Hub');
        setAddress(stored.address || '');
        setVehicleType(stored.vehicleType || VEHICLE_OPTIONS[0]);
        setVehicleNumber(stored.vehicleNumber || user?.riderProfile?.vehicleNumber || '');
        setLicenseNumber(stored.licenseNumber || user?.riderProfile?.licenseNumber || '');
        setUpiId(stored.upiId || (phone10 ? `${phone10}@upi` : ''));
      }
    } finally {
      setLoadingStats(false);
    }
  }, [user, storageKey, isEditing]);

  useEffect(() => {
    loadRiderData();
  }, [loadRiderData, refreshSignal]);

  const handleSaveProfile = async () => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      Alert.alert('Validation Error', 'Please enter your full name.');
      return;
    }

    setIsSaving(true);
    try {
      const fleetPayload = {
        gender,
        zone: zone.trim(),
        address: address.trim(),
        vehicleType,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        licenseNumber: licenseNumber.trim().toUpperCase(),
        upiId: upiId.trim(),
      };
      await AsyncStorage.setItem(storageKey, JSON.stringify(fleetPayload));

      const res = await updateProfile({
        name: fullName.trim(),
        fullName: fullName.trim(),
        email: email.trim() || null,
        gender: ['MALE', 'FEMALE', 'OTHER'].includes(gender) ? gender : 'MALE',
      });

      if (res?.success) {
        setIsEditing(false);
        Alert.alert('Profile Saved', 'Rider identity & vehicle profile updated.');
      } else {
        Alert.alert('Save Warning', res?.error || 'Fleet details saved locally.');
        setIsEditing(false);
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
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <View style={{ gap: 14 }}>
      <ProfileHeaderCard
        name={fullName || user?.fullName || user?.name || 'Delivery Partner'}
        roleLabel="RIDER"
        email={email || user?.email || 'No email registered'}
        phone={user?.phone || 'N/A'}
        metaLine={`${zone}${vehicleNumber ? ` • ${vehicleNumber}` : ''}`}
        avatarUrl={user?.avatar}
        verifiedLabel="VERIFIED"
        onEditPress={() => {
          setActiveTab('courier');
          setIsEditing(true);
        }}
        onLogout={onLogout}
      />

      {/* Online Duty Quick Strip + Dashboard Link */}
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
              onPress={() => {
                setActiveTab(tab.id);
                setIsEditing(false);
              }}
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

      {/* TAB 1: Courier Identity & Vehicle (Web RiderProfilePage Parity) */}
      {activeTab === 'courier' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Courier Identity & Vehicle</Text>
              <Text style={profileStyles.tabCardSub}>
                Personal details, operating zone & payout UPI ID
              </Text>
            </View>
            {!isEditing && (
              <TouchableOpacity
                onPress={() => setIsEditing(true)}
                style={profileStyles.editPillBtn}
              >
                <Edit3 size={13} color={colors.forestPrimary} />
                <Text style={profileStyles.editPillText}>Edit Details</Text>
              </TouchableOpacity>
            )}
          </View>

          {isEditing ? (
            <View>
              <Text style={profileStyles.fieldLabel}>Full Name *</Text>
              <TextInput value={fullName} onChangeText={setFullName} style={profileStyles.input} />

              <Text style={profileStyles.fieldLabel}>Phone Number (Login identifier)</Text>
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
                style={profileStyles.input}
              />

              <Text style={profileStyles.fieldLabel}>Courier Profile Gender</Text>
              <View style={profileStyles.chipsWrap}>
                {[
                  { k: 'MALE', l: 'Male Courier' },
                  { k: 'FEMALE', l: 'Female Courier' },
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
              <TextInput value={zone} onChangeText={setZone} style={profileStyles.input} />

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
                  style={profileStyles.saveEditBtn}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={profileStyles.saveEditText}>Save Profile Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={profileStyles.infoGrid}>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Operating Zone</Text>
                <Text style={profileStyles.infoVal}>{zone}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Courier Identity</Text>
                <Text style={profileStyles.infoVal}>{gender === 'FEMALE' ? 'Female' : 'Male'}</Text>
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
          )}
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

      {/* TAB 3: Settings */}
      {activeTab === 'settings' && <SettingsTabCard isAuthenticated={isAuthenticated} />}

      <ProfileFooterCard
        onLogout={onLogout}
        extraLinks={[
          {
            label: 'Assigned Deliveries',
            icon: Package,
            onPress: () => router.push('/(rider)/assigned-orders'),
          },
          {
            label: 'COD Cash & Hub Remittance',
            icon: Coins,
            onPress: () => router.push('/(rider)/cash'),
          },
          {
            label: 'Earnings & UPI Payouts',
            icon: Wallet,
            onPress: () => router.push('/(rider)/earnings'),
          },
          {
            label: 'Completed Delivery History',
            icon: History,
            onPress: () => router.push('/(rider)/delivery-history'),
          },
        ]}
      />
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
});
