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
import { useRouter } from 'expo-router';
import {
  Building2,
  ShieldCheck,
  User,
  Settings,
  Edit3,
  Clock,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import apiClient from '../../services/api/client';
import pharmacyWorkspaceApi from '../../services/api/pharmacyWorkspace.api';
import { DAY_NAMES } from '../../services/api/doctorWorkspace.api';
import {
  ProfileHeaderCard,
  OperationsConsoleBanner,
  SettingsTabCard,
  profileStyles,
} from './ProfileSharedUI';

export default function PharmacyProfileSection({
  user,
  isAuthenticated,
  updateProfile,
  onLogout,
  refreshSignal,
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('store'); // 'store' | 'license' | 'account' | 'settings'
  const [pharmacy, setPharmacy] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  // Store Edit Form State (synced with PUT /pharmacies/:id)
  const [isEditingStore, setIsEditingStore] = useState(false);
  const [isSavingStore, setIsSavingStore] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [storeEmail, setStoreEmail] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [gstin, setGstin] = useState('');

  // Account Edit Form State (synced with PUT /users/profile)
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pharm, wallet] = await Promise.all([
        pharmacyWorkspaceApi.getMyPharmacy().catch(() => null),
        pharmacyWorkspaceApi.getWallet().catch(() => ({ balance: 0 })),
      ]);
      setPharmacy(pharm);
      setWalletBalance(Number(wallet?.balance || 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  useEffect(() => {
    if (pharmacy && !isEditingStore) {
      setStoreName(pharmacy.name || '');
      setStorePhone(pharmacy.phone || '');
      setStoreEmail(pharmacy.email || '');
      setLine1(pharmacy.line1 || '');
      setLine2(pharmacy.line2 || '');
      setCity(pharmacy.city || '');
      setStateName(pharmacy.state || '');
      setPincode(pharmacy.pincode || '');
      setLicenseNumber(pharmacy.licenseNumber || '');
      setGstin(pharmacy.gstin || '');
    }
  }, [pharmacy, isEditingStore]);

  useEffect(() => {
    if (user && !isEditingAccount) {
      setOwnerName(user.fullName || user.name || '');
      setOwnerEmail(user.email || '');
    }
  }, [user, isEditingAccount]);

  const handleSaveStore = async () => {
    if (!pharmacy?.id) return;
    if (storeName.trim().length < 2 || line1.trim().length < 2) {
      Alert.alert('Validation Error', 'Store name and street address are required.');
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      Alert.alert('Validation Error', 'Pincode must be 6 digits.');
      return;
    }

    setIsSavingStore(true);
    try {
      const payload = {
        name: storeName.trim(),
        phone: storePhone.trim().replace(/[^0-9]/g, '') || undefined,
        email: storeEmail.trim() || null,
        line1: line1.trim(),
        line2: line2.trim() || null,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        pincode: pincode.trim() || undefined,
        licenseNumber: licenseNumber.trim() || null,
        gstin: gstin.trim() || null,
      };
      const res = await apiClient.put(`/pharmacies/${pharmacy.id}`, payload);
      const updated = res.data?.data ?? res.data;
      if (updated) setPharmacy(updated);
      setIsEditingStore(false);
      Alert.alert('Store Profile Updated', 'Pharmacy details saved to backend.');
    } catch (err) {
      Alert.alert('Update Failed', err?.response?.data?.message || err?.message || 'Save failed');
    } finally {
      setIsSavingStore(false);
    }
  };

  const handleSaveAccount = async () => {
    if (ownerName.trim().length < 2) {
      Alert.alert('Validation Error', 'Full name must be at least 2 characters.');
      return;
    }
    setIsSavingAccount(true);
    try {
      const res = await updateProfile({
        name: ownerName.trim(),
        fullName: ownerName.trim(),
        email: ownerEmail.trim() || null,
      });
      if (res?.success) {
        setIsEditingAccount(false);
        Alert.alert('Saved', 'Owner account updated successfully.');
      } else {
        Alert.alert('Update Failed', res?.error || 'Could not update account.');
      }
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update account.');
    } finally {
      setIsSavingAccount(false);
    }
  };

  const hoursList = Array.isArray(pharmacy?.hours) ? pharmacy.hours : [];
  const tabs = [
    { id: 'store', label: 'Store Profile', icon: Building2 },
    { id: 'license', label: 'License & Hours', icon: ShieldCheck },
    { id: 'account', label: 'Account Info', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <View style={{ gap: 14 }}>
      <ProfileHeaderCard
        name={pharmacy?.name || user?.fullName || 'Partner Pharmacy'}
        roleLabel="PHARMACY"
        email={pharmacy?.email || user?.email || 'No email'}
        phone={pharmacy?.phone || user?.phone || 'N/A'}
        metaLine={`Wallet: ₹${walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}${
          pharmacy?.city ? ` • ${pharmacy.city}` : ''
        }`}
        avatarUrl={pharmacy?.logoUrl || user?.avatar}
        verifiedLabel={pharmacy?.isPrimary ? 'PRIMARY HUB' : pharmacy?.status || ''}
        onEditPress={() => {
          setActiveTab('store');
          setIsEditingStore(true);
        }}
        onLogout={onLogout}
      />

      <OperationsConsoleBanner
        roleLabel="PHARMACY"
        subtitle="Manage medicine orders, prescriptions, pickup QR & store inventory"
        onPress={() => router.replace('/(pharmacy)/home')}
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
                setIsEditingStore(false);
                setIsEditingAccount(false);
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

      {/* TAB 1: Store Profile */}
      {activeTab === 'store' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Pharmacy Dispensary Profile</Text>
              <Text style={profileStyles.tabCardSub}>
                Synced with `/api/v1/pharmacies/my`
              </Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator size="small" color={colors.forestPrimary} style={{ marginVertical: 18 }} />
          ) : isEditingStore ? (
            <View>
              <Text style={profileStyles.fieldLabel}>Pharmacy Name *</Text>
              <TextInput value={storeName} onChangeText={setStoreName} style={profileStyles.input} />
              <Text style={profileStyles.fieldLabel}>Store Phone *</Text>
              <TextInput
                value={storePhone}
                onChangeText={setStorePhone}
                keyboardType="phone-pad"
                style={profileStyles.input}
              />
              <Text style={profileStyles.fieldLabel}>Store Email</Text>
              <TextInput
                value={storeEmail}
                onChangeText={setStoreEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={profileStyles.input}
              />
              <Text style={profileStyles.fieldLabel}>Street Address Line 1 *</Text>
              <TextInput value={line1} onChangeText={setLine1} style={profileStyles.input} />
              <Text style={profileStyles.fieldLabel}>Address Line 2 (Optional)</Text>
              <TextInput value={line2} onChangeText={setLine2} style={profileStyles.input} />
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={profileStyles.fieldLabel}>City</Text>
                  <TextInput value={city} onChangeText={setCity} style={profileStyles.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={profileStyles.fieldLabel}>State</Text>
                  <TextInput value={stateName} onChangeText={setStateName} style={profileStyles.input} />
                </View>
              </View>
              <Text style={profileStyles.fieldLabel}>Pincode (6 digits)</Text>
              <TextInput
                value={pincode}
                onChangeText={setPincode}
                keyboardType="number-pad"
                maxLength={6}
                style={profileStyles.input}
              />
              <View style={profileStyles.editBtnsRow}>
                <TouchableOpacity
                  onPress={() => setIsEditingStore(false)}
                  style={profileStyles.cancelEditBtn}
                >
                  <Text style={profileStyles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveStore}
                  disabled={isSavingStore}
                  style={profileStyles.saveEditBtn}
                >
                  {isSavingStore ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={profileStyles.saveEditText}>Save Store Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={profileStyles.infoGrid}>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Pharmacy Name</Text>
                <Text style={profileStyles.infoVal}>{pharmacy?.name || 'Partner Pharmacy'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Store Phone</Text>
                <Text style={profileStyles.infoVal}>{pharmacy?.phone || 'N/A'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Store Email</Text>
                <Text style={profileStyles.infoVal}>{pharmacy?.email || 'Not set'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Wallet Balance</Text>
                <Text style={[profileStyles.infoVal, { color: '#047857' }]}>
                  ₹{walletBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </Text>
              </View>
              <View style={profileStyles.infoBoxFull}>
                <Text style={profileStyles.infoLabel}>Dispensary Address</Text>
                <Text style={profileStyles.infoVal}>
                  {[pharmacy?.line1, pharmacy?.line2, pharmacy?.city, pharmacy?.state, pharmacy?.pincode]
                    .filter(Boolean)
                    .join(', ') || 'No address set'}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* TAB 2: License, Services & Hours */}
      {activeTab === 'license' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>License & Operating Services</Text>
              <Text style={profileStyles.tabCardSub}>Compliance credentials & store timings</Text>
            </View>
            {!isEditingStore && !!pharmacy?.id && (
              <TouchableOpacity
                onPress={() => setIsEditingStore(true)}
                style={profileStyles.editPillBtn}
              >
                <Edit3 size={13} color={colors.forestPrimary} />
                <Text style={profileStyles.editPillText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>

          {isEditingStore ? (
            <View>
              <Text style={profileStyles.fieldLabel}>Drug License Number</Text>
              <TextInput
                value={licenseNumber}
                onChangeText={setLicenseNumber}
                style={profileStyles.input}
                placeholder="e.g. DL-WB-20B/21B"
              />
              <Text style={profileStyles.fieldLabel}>GSTIN / Business Reg</Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                style={profileStyles.input}
                placeholder="15-char GSTIN"
              />
              <View style={profileStyles.editBtnsRow}>
                <TouchableOpacity
                  onPress={() => setIsEditingStore(false)}
                  style={profileStyles.cancelEditBtn}
                >
                  <Text style={profileStyles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveStore}
                  disabled={isSavingStore}
                  style={profileStyles.saveEditBtn}
                >
                  {isSavingStore ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={profileStyles.saveEditText}>Save License</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <View style={profileStyles.infoGrid}>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Drug License No.</Text>
                  <Text style={profileStyles.infoVal}>{pharmacy?.licenseNumber || '—'}</Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>GSTIN / Reg</Text>
                  <Text style={profileStyles.infoVal}>{pharmacy?.businessRegNo || pharmacy?.gstin || '—'}</Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Medicine Delivery</Text>
                  <Text style={profileStyles.infoVal}>
                    {pharmacy?.hasMedicineService !== false ? 'Enabled' : 'Disabled'}
                  </Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Clinic / OPD Chambers</Text>
                  <Text style={profileStyles.infoVal}>
                    {pharmacy?.hasClinicService ? 'Enabled' : 'Pharmacy Only'}
                  </Text>
                </View>
              </View>

              {hoursList.length > 0 && (
                <View style={styles.hoursBox}>
                  <View style={styles.hoursHead}>
                    <Clock size={14} color={colors.forestPrimary} />
                    <Text style={styles.hoursTitle}>Weekly Store Hours</Text>
                  </View>
                  {hoursList.map((h) => (
                    <View key={h.id || h.dayOfWeek} style={styles.hourRow}>
                      <Text style={styles.hourDay}>{DAY_NAMES[h.dayOfWeek] || 'Day'}</Text>
                      <Text style={styles.hourTime}>
                        {h.isClosed ? 'Closed' : `${h.openTime || '09:00'} - ${h.closeTime || '21:00'}`}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      )}

      {/* TAB 3: Owner Account Info */}
      {activeTab === 'account' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Owner / Staff Account</Text>
              <Text style={profileStyles.tabCardSub}>Synced with `/api/v1/users/profile`</Text>
            </View>
            {!isEditingAccount && (
              <TouchableOpacity
                onPress={() => setIsEditingAccount(true)}
                style={profileStyles.editPillBtn}
              >
                <Edit3 size={13} color={colors.forestPrimary} />
                <Text style={profileStyles.editPillText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>

          {isEditingAccount ? (
            <View>
              <Text style={profileStyles.fieldLabel}>Full Name *</Text>
              <TextInput value={ownerName} onChangeText={setOwnerName} style={profileStyles.input} />
              <Text style={profileStyles.fieldLabel}>Email Address</Text>
              <TextInput
                value={ownerEmail}
                onChangeText={setOwnerEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={profileStyles.input}
              />
              <Text style={profileStyles.fieldLabel}>Login Phone</Text>
              <TextInput
                value={user?.phone || ''}
                editable={false}
                style={[profileStyles.input, profileStyles.disabledInput]}
              />
              <View style={profileStyles.editBtnsRow}>
                <TouchableOpacity
                  onPress={() => setIsEditingAccount(false)}
                  style={profileStyles.cancelEditBtn}
                >
                  <Text style={profileStyles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveAccount}
                  disabled={isSavingAccount}
                  style={profileStyles.saveEditBtn}
                >
                  {isSavingAccount ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={profileStyles.saveEditText}>Save Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={profileStyles.infoGrid}>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Account Holder</Text>
                <Text style={profileStyles.infoVal}>{user?.fullName || user?.name || 'Owner'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Email</Text>
                <Text style={profileStyles.infoVal}>{user?.email || 'None'}</Text>
              </View>
              <View style={profileStyles.infoBoxFull}>
                <Text style={profileStyles.infoLabel}>Login Phone</Text>
                <Text style={profileStyles.infoVal}>{user?.phone || 'N/A'}</Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* TAB 4: Settings */}
      {activeTab === 'settings' && <SettingsTabCard isAuthenticated={isAuthenticated} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row2: { flexDirection: 'row', gap: 10 },
  hoursBox: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 6,
  },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  hoursTitle: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  hourRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  hourDay: { fontSize: 12, fontWeight: '700', color: colors.textMain },
  hourTime: { fontSize: 12, color: colors.textSecondary },
});
