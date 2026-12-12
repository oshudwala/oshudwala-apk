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
  Stethoscope,
  Building2,
  User,
  Settings,
  Calendar,
  Clock,
  Edit3,
  Users,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import StatusBadge from '../workspace/StatusBadge';
import doctorWorkspaceApi, { DAY_NAMES, formatMinutes } from '../../services/api/doctorWorkspace.api';
import {
  ProfileHeaderCard,
  OperationsConsoleBanner,
  SettingsTabCard,
  ProfileFooterCard,
  profileStyles,
} from './ProfileSharedUI';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = [
  { key: 'MALE', label: 'Male' },
  { key: 'FEMALE', label: 'Female' },
  { key: 'OTHER', label: 'Other' },
];

export default function DoctorProfileSection({
  user,
  isAuthenticated,
  updateProfile,
  onLogout,
  refreshSignal,
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('doctor'); // 'doctor' | 'chambers' | 'personal' | 'settings'
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loadingDoctor, setLoadingDoctor] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  const loadDoctor = useCallback(async () => {
    if (!user) return;
    setLoadingDoctor(true);
    try {
      const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
      setDoctorProfile(doc);
    } catch {
    } finally {
      setLoadingDoctor(false);
    }
  }, [user]);

  useEffect(() => {
    loadDoctor();
  }, [loadDoctor, refreshSignal]);

  useEffect(() => {
    if (user && !isEditing) {
      const pp = user.patientProfile || {};
      const dob = pp.dateOfBirth ?? user.dateOfBirth;
      setName(doctorProfile?.fullName || user.fullName || user.name || '');
      setEmail(doctorProfile?.email || user.email || '');
      setBloodGroup(pp.bloodGroup ?? user.bloodGroup ?? '');
      setGender(String(pp.gender ?? user.gender ?? '').toUpperCase());
      setDateOfBirth(dob ? String(dob).slice(0, 10) : '');
    }
  }, [user, doctorProfile, isEditing]);

  const handleSaveAccount = async () => {
    if (!name.trim() || name.trim().length < 2) {
      Alert.alert('Validation Error', 'Full name must be at least 2 characters.');
      return;
    }
    const trimmedDob = dateOfBirth.trim();
    if (trimmedDob && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDob)) {
      Alert.alert('Invalid Date Format', 'Date of Birth must be YYYY-MM-DD.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateProfile({
        name: name.trim(),
        fullName: name.trim(),
        email: email.trim() || null,
        gender: gender || null,
        dateOfBirth: trimmedDob || null,
        bloodGroup: bloodGroup || null,
      });
      if (res?.success) {
        setIsEditing(false);
        Alert.alert('Saved', 'Your account details were updated.');
        loadDoctor();
      } else {
        Alert.alert('Update Failed', res?.error || 'Could not update details.');
      }
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const specs = (doctorProfile?.specializations || [])
    .map((s) => s?.specialization?.name || s?.name)
    .filter(Boolean);
  const chambers = Array.isArray(doctorProfile?.pharmacies)
    ? doctorProfile.pharmacies
    : [];

  const tabs = [
    { id: 'doctor', label: 'Doctor Credentials', icon: Stethoscope },
    { id: 'chambers', label: `Chambers (${chambers.length})`, icon: Building2 },
    { id: 'personal', label: 'Personal Info', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <View style={{ gap: 14 }}>
      <ProfileHeaderCard
        name={doctorProfile?.fullName || user?.fullName || user?.name || 'Doctor'}
        roleLabel="DOCTOR"
        email={doctorProfile?.email || user?.email || 'No email registered'}
        phone={doctorProfile?.phone || user?.phone || 'N/A'}
        metaLine={`${doctorProfile?.qualifications || 'Practitioner'}${
          doctorProfile?.registrationNumber
            ? ` • Reg: ${doctorProfile.registrationNumber}`
            : ''
        }`}
        avatarUrl={doctorProfile?.avatarUrl || user?.avatar}
        verifiedLabel={doctorProfile?.isVerified ? 'VERIFIED' : ''}
        onEditPress={() => {
          setActiveTab('personal');
          setIsEditing(true);
        }}
        onLogout={onLogout}
      />

      <OperationsConsoleBanner
        roleLabel="DOCTOR"
        subtitle="Open OPD queue, appointments, patients & chamber schedules"
        onPress={() => router.replace('/(doctor)/home')}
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

      {/* TAB 1: Doctor Credentials */}
      {activeTab === 'doctor' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Clinical Profile & Credentials</Text>
              <Text style={profileStyles.tabCardSub}>
                Live practitioner directory record from backend
              </Text>
            </View>
          </View>

          {loadingDoctor ? (
            <ActivityIndicator size="small" color={colors.forestPrimary} style={{ marginVertical: 18 }} />
          ) : (
            <>
              <View style={profileStyles.infoGrid}>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Registration No.</Text>
                  <Text style={profileStyles.infoVal}>
                    {doctorProfile?.registrationNumber || 'Pending Verification'}
                  </Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Qualifications</Text>
                  <Text style={profileStyles.infoVal}>
                    {doctorProfile?.qualifications || 'MBBS'}
                  </Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Experience</Text>
                  <Text style={profileStyles.infoVal}>
                    {doctorProfile?.experienceYears != null
                      ? `${doctorProfile.experienceYears} Years`
                      : '—'}
                  </Text>
                </View>
                <View style={profileStyles.infoBox}>
                  <Text style={profileStyles.infoLabel}>Languages</Text>
                  <Text style={profileStyles.infoVal}>
                    {Array.isArray(doctorProfile?.languages) && doctorProfile.languages.length
                      ? doctorProfile.languages.join(', ')
                      : 'English, Bengali'}
                  </Text>
                </View>
                <View style={profileStyles.infoBoxFull}>
                  <Text style={profileStyles.infoLabel}>Specializations</Text>
                  <View style={styles.specRow}>
                    {specs.length > 0 ? (
                      specs.map((sp) => (
                        <View key={sp} style={styles.specChip}>
                          <Text style={styles.specText}>{sp}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={profileStyles.infoVal}>General Medicine</Text>
                    )}
                  </View>
                </View>
                {!!doctorProfile?.bio && (
                  <View style={profileStyles.infoBoxFull}>
                    <Text style={profileStyles.infoLabel}>Clinical Bio</Text>
                    <Text style={[profileStyles.infoVal, { fontWeight: '600', lineHeight: 19 }]}>
                      {doctorProfile.bio}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.noteHint}>
                Credentials and clinic assignments are verified by Platform Admin / Clinic Administrators.
              </Text>
            </>
          )}
        </View>
      )}

      {/* TAB 2: Chambers & Fees */}
      {activeTab === 'chambers' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View>
              <Text style={profileStyles.tabCardTitle}>Affiliated Chambers & Fees</Text>
              <Text style={profileStyles.tabCardSub}>
                Clinics & OPD schedules linked to your practice
              </Text>
            </View>
          </View>

          {chambers.length === 0 ? (
            <Text style={styles.emptyText}>
              No clinic chambers assigned yet. Contact your clinic or platform admin.
            </Text>
          ) : (
            chambers.map((ch) => {
              const ph = ch.pharmacy || {};
              const fee =
                ch.consultationFeePaise != null
                  ? `₹${Math.round(Number(ch.consultationFeePaise) / 100)}`
                  : 'Free';
              const schedules = Array.isArray(ch.schedules) ? ch.schedules : [];
              return (
                <View key={ch.id} style={styles.chamberCard}>
                  <View style={styles.chamberTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.chamberName}>{ph.name || 'Partner Clinic'}</Text>
                      <Text style={styles.chamberSub}>
                        {[ph.line1, ph.city].filter(Boolean).join(', ') || 'Clinic Chamber'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={styles.feeText}>{fee}</Text>
                      <StatusBadge status={ch.isActive !== false ? 'ACTIVE' : 'INACTIVE'} />
                    </View>
                  </View>

                  {schedules.length > 0 && (
                    <View style={styles.scheduleList}>
                      {schedules.map((sc) => (
                        <View key={sc.id} style={styles.schedulePill}>
                          <Clock size={11} color={colors.forestPrimary} />
                          <Text style={styles.scheduleText}>
                            {DAY_NAMES[sc.dayOfWeek] || 'Day'}: {formatMinutes(sc.startMinute)} -{' '}
                            {formatMinutes(sc.endMinute)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      )}

      {/* TAB 3: Personal Account Info */}
      {activeTab === 'personal' && (
        <View style={profileStyles.tabCard}>
          <View style={profileStyles.tabCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={profileStyles.tabCardTitle}>Personal Account Details</Text>
              <Text style={profileStyles.tabCardSub}>Synced with `/api/v1/users/profile`</Text>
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
              <TextInput
                value={name}
                onChangeText={setName}
                style={profileStyles.input}
                placeholder="Full Name"
              />
              <Text style={profileStyles.fieldLabel}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={profileStyles.input}
              />
              <Text style={profileStyles.fieldLabel}>Phone Number (Login identifier)</Text>
              <TextInput
                value={user?.phone || ''}
                editable={false}
                style={[profileStyles.input, profileStyles.disabledInput]}
              />
              <Text style={profileStyles.fieldLabel}>Gender</Text>
              <View style={profileStyles.chipsWrap}>
                {GENDERS.map((g) => (
                  <TouchableOpacity
                    key={g.key}
                    onPress={() => setGender(g.key)}
                    style={[profileStyles.chip, gender === g.key && profileStyles.chipActive]}
                  >
                    <Text
                      style={[
                        profileStyles.chipText,
                        gender === g.key && profileStyles.chipTextActive,
                      ]}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={profileStyles.fieldLabel}>Blood Group</Text>
              <View style={profileStyles.chipsWrap}>
                {BLOOD_GROUPS.map((bg) => (
                  <TouchableOpacity
                    key={bg}
                    onPress={() => setBloodGroup(bg)}
                    style={[profileStyles.chip, bloodGroup === bg && profileStyles.chipActive]}
                  >
                    <Text
                      style={[
                        profileStyles.chipText,
                        bloodGroup === bg && profileStyles.chipTextActive,
                      ]}
                    >
                      {bg}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={profileStyles.fieldLabel}>Date of Birth (YYYY-MM-DD)</Text>
              <TextInput
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
                placeholder="YYYY-MM-DD"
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
                  onPress={handleSaveAccount}
                  disabled={isSaving}
                  style={profileStyles.saveEditBtn}
                >
                  {isSaving ? (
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
                <Text style={profileStyles.infoLabel}>Full Name</Text>
                <Text style={profileStyles.infoVal}>{user?.fullName || user?.name || 'Doctor'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Email Address</Text>
                <Text style={profileStyles.infoVal}>{user?.email || 'None'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Phone</Text>
                <Text style={profileStyles.infoVal}>{user?.phone || 'N/A'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Blood Group</Text>
                <Text style={profileStyles.infoVal}>
                  {user?.patientProfile?.bloodGroup || '—'}
                </Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Gender</Text>
                <Text style={profileStyles.infoVal}>{user?.patientProfile?.gender || '—'}</Text>
              </View>
              <View style={profileStyles.infoBox}>
                <Text style={profileStyles.infoLabel}>Date of Birth</Text>
                <Text style={profileStyles.infoVal}>
                  {user?.patientProfile?.dateOfBirth
                    ? String(user.patientProfile.dateOfBirth).slice(0, 10)
                    : '—'}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* TAB 4: Settings */}
      {activeTab === 'settings' && <SettingsTabCard isAuthenticated={isAuthenticated} />}

      <ProfileFooterCard
        onLogout={onLogout}
        extraLinks={[
          {
            label: 'Today OPD Appointments',
            icon: Calendar,
            onPress: () => router.push('/(doctor)/appointments'),
          },
          {
            label: 'Live Chamber Queue',
            icon: Users,
            onPress: () => router.push('/(doctor)/queue'),
          },
          {
            label: 'My Affiliated Clinics',
            icon: Building2,
            onPress: () => router.push('/(doctor)/clinics'),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  specRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  specChip: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  specText: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  noteHint: { fontSize: 11, color: colors.textMuted, lineHeight: 16 },
  emptyText: { fontSize: 12.5, color: colors.textSecondary, paddingVertical: 8 },
  chamberCard: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  chamberTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  chamberName: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  chamberSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  feeText: { fontSize: 14, fontWeight: '900', color: colors.forestPrimary },
  scheduleList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  schedulePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scheduleText: { fontSize: 11, fontWeight: '600', color: colors.textMain },
});
