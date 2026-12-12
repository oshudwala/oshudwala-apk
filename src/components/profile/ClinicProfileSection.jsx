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
  Stethoscope,
  User,
  Settings,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import StatusBadge from '../workspace/StatusBadge';
import clinicWorkspaceApi from '../../services/api/clinicWorkspace.api';
import {
  ProfileHeaderCard,
  OperationsConsoleBanner,
  SettingsTabCard,
  profileStyles,
} from './ProfileSharedUI';

export default function ClinicProfileSection({
  user,
  isAuthenticated,
  updateProfile,
  onLogout,
  refreshSignal,
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('clinic'); // 'clinic' | 'doctors' | 'account' | 'settings'
  const [clinic, setClinic] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const loadClinic = useCallback(async () => {
    setLoading(true);
    try {
      const c = await clinicWorkspaceApi.getMyClinic().catch(() => null);
      setClinic(c);
      if (c?.id) {
        const docs = await clinicWorkspaceApi
          .getClinicDoctors(c.id, user?.role, false)
          .catch(() => []);
        setDoctors(Array.isArray(docs) ? docs : []);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadClinic();
  }, [loadClinic, refreshSignal]);

  useEffect(() => {
    if (user && !isEditingAccount) {
      setFullName(user.fullName || user.name || '');
      setEmail(user.email || '');
    }
  }, [user, isEditingAccount]);

  const handleSaveAccount = async () => {
    if (fullName.trim().length < 2) {
      Alert.alert('Validation Error', 'Full name must be at least 2 characters.');
      return;
    }
    setIsSavingAccount(true);
    try {
      const res = await updateProfile({
        name: fullName.trim(),
        fullName: fullName.trim(),
        email: email.trim() || null,
      });
      if (res?.success) {
        setIsEditingAccount(false);
        Alert.alert('Saved', 'Clinic account info updated.');
      } else {
        Alert.alert('Update Failed', res?.error || 'Could not update account.');
      }
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update account.');
    } finally {
      setIsSavingAccount(false);
    }
  };

  const tabs = [
    { id: 'clinic', label: 'Clinic Facility', icon: Building2 },
    { id: 'doctors', label: `Doctors (${doctors.length})`, icon: Stethoscope },
    { id: 'account', label: 'Account Info', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <View style={{ gap: 14 }}>
      {/* Strictly ONE Edit Profile button & ONE Sign Out button inside ProfileHeaderCard */}
      <ProfileHeaderCard
        name={clinic?.name || user?.fullName || 'Partner Clinic'}
        roleLabel="CLINIC"
        email={clinic?.email || user?.email || 'No email'}
        phone={clinic?.phone || user?.phone || 'N/A'}
        metaLine={`${doctors.length} Doctors Assigned${clinic?.city ? ` • ${clinic.city}` : ''}`}
        avatarUrl={clinic?.logoUrl || user?.avatar}
        verifiedLabel={clinic?.status || 'ACTIVE'}
        onEditPress={() => {
          setActiveTab('account');
          setIsEditingAccount(true);
        }}
        onLogout={onLogout}
      />

      <OperationsConsoleBanner
        roleLabel="CLINIC"
        subtitle="Manage OPD live queue, appointments, walk-ins & chamber doctors"
        onPress={() => router.replace('/(clinic)/home')}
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

      {/* TAB 1: Clinic Facility */}
      {activeTab === 'clinic' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Clinic Facility Profile</Text>
              <Text style={profileStyles.tabCardSub}>
                Live clinic chamber details from backend
              </Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator size="small" color={colors.forestPrimary} style={{ marginVertical: 18 }} />
          ) : (
            <View style={profileStyles.infoGrid}>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Clinic Name</Text>
                <Text style={profileStyles.infoVal}>{clinic?.name || 'Partner Clinic'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Clinic Phone</Text>
                <Text style={profileStyles.infoVal}>{clinic?.phone || 'N/A'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Clinic Email</Text>
                <Text style={profileStyles.infoVal}>{clinic?.email || 'Not set'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>License / Reg No.</Text>
                <Text style={profileStyles.infoVal}>
                  {clinic?.licenseNumber || clinic?.businessRegNo || '—'}
                </Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>OPD Chambers</Text>
                <Text style={profileStyles.infoVal}>
                  {clinic?.hasClinicService !== false ? 'Active' : 'Inactive'}
                </Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Medicine Dispensary</Text>
                <Text style={profileStyles.infoVal}>
                  {clinic?.hasMedicineService ? 'Active' : 'OPD Only'}
                </Text>
              </View>
              <View style={profileStyles.infoBoxFull}>
                <Text style={profileStyles.infoLabel}>Clinic Address</Text>
                <Text style={profileStyles.infoVal}>
                  {[clinic?.line1, clinic?.line2, clinic?.city, clinic?.state, clinic?.pincode]
                    .filter(Boolean)
                    .join(', ') || 'No address registered'}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* TAB 2: Associated Doctors */}
      {activeTab === 'doctors' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Clinic Doctors Panel</Text>
              <Text style={profileStyles.tabCardSub}>
                Practitioners actively scheduled at this clinic
              </Text>
            </View>
          </View>

          {doctors.length === 0 ? (
            <Text style={styles.emptyText}>No doctors assigned to this clinic yet.</Text>
          ) : (
            doctors.map((doc) => (
              <View key={doc.assignmentId || doc.doctorId} style={styles.docCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docName}>{doc.name}</Text>
                  <Text style={styles.docSpec}>{doc.specialization}</Text>
                  {!!doc.qualifications && (
                    <Text style={styles.docQual}>{doc.qualifications}</Text>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.docFee}>
                    {doc.fee > 0 ? `₹${doc.fee}` : 'Free'}
                  </Text>
                  <StatusBadge status={doc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {/* TAB 3: Account Info (uses the single Edit Profile button in ProfileHeaderCard) */}
      {activeTab === 'account' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Desk / Receptionist Account</Text>
              <Text style={profileStyles.tabCardSub}>Synced with your user profile</Text>
            </View>
          </View>

          {isEditingAccount ? (
            <View>
              <Text style={profileStyles.fieldLabel}>Full Name *</Text>
              <TextInput value={fullName} onChangeText={setFullName} style={profileStyles.input} />
              <Text style={profileStyles.fieldLabel}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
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
                <Text style={profileStyles.infoLabel}>Operator Name</Text>
                <Text style={profileStyles.infoVal}>{user?.fullName || user?.name || 'Operator'}</Text>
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
  emptyText: { fontSize: 12.5, color: colors.textSecondary, paddingVertical: 8 },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  docName: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  docSpec: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600', marginTop: 2 },
  docQual: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  docFee: { fontSize: 13.5, fontWeight: '900', color: colors.forestDark },
});
