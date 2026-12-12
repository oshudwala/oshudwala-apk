import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  Image,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Stethoscope,
  UserPlus,
  Search,
  CheckCircle2,
  Plus,
  Trash2,
  Edit3,
  Clock,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Power,
  X,
  Users,
  Link2,
  Camera,
  Check,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import clinicWorkspaceApi, {
  getTodayIso,
  parseTimeToMinutes,
} from '../../src/services/api/clinicWorkspace.api';
import { useAuthStore } from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

const DAYS_OF_WEEK = [
  { val: 1, short: 'Mon', label: 'Monday' },
  { val: 2, short: 'Tue', label: 'Tuesday' },
  { val: 3, short: 'Wed', label: 'Wednesday' },
  { val: 4, short: 'Thu', label: 'Thursday' },
  { val: 5, short: 'Fri', label: 'Friday' },
  { val: 6, short: 'Sat', label: 'Saturday' },
  { val: 0, short: 'Sun', label: 'Sunday' },
];

const RECURRENCE_TYPES = [
  { key: 'WEEKLY', label: 'Weekly Days' },
  { key: 'DAILY', label: 'Daily' },
  { key: 'MONTHLY_WEEK_DAY', label: 'Monthly' },
  { key: 'SPECIFIC_DATE', label: 'Specific Date' },
];

const TIME_PRESETS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '11:00 AM',
  '01:00 PM',
  '02:00 PM',
  '05:00 PM',
  '06:00 PM',
  '08:00 PM',
  '09:00 PM',
];

const EMPTY_ONBOARD_FORM = {
  fullName: '',
  phone: '',
  email: '',
  qualifications: '',
  registrationNumber: '',
  experienceYears: '',
  fee: '',
  imageUrl: '',
  localImageUri: '',
  selectedSpecIds: [],
  customSpec: '',
};

export default function ClinicManagementScreen() {
  const router = useRouter();
  const { rawRole } = useAuthStore();

  const initialSnap = clinicWorkspaceApi.getCachedSnapshot(getTodayIso());
  const [activeTab, setActiveTab] = useState('availability'); // 'availability' | 'manage' | 'assign'
  const [clinic, setClinic] = useState(initialSnap.clinic);
  const [doctors, setDoctors] = useState(initialSnap.doctors);
  const [todayAppts, setTodayAppts] = useState(initialSnap.appointments);
  const [globalDoctors, setGlobalDoctors] = useState(initialSnap.globalDoctors);
  const [specializations, setSpecializations] = useState(initialSnap.specializations);

  const [loading, setLoading] = useState(
    !initialSnap.clinic && initialSnap.doctors.length === 0
  );
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const hasLoadedOnceRef = useRef(Boolean(initialSnap.clinic));

  // Tab 2: Add / Remove Doctors state
  const [manageSearch, setManageSearch] = useState('');
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [onboardSaving, setOnboardSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [onboardForm, setOnboardForm] = useState(EMPTY_ONBOARD_FORM);

  const [editDoctor, setEditDoctor] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    qualifications: '',
    registrationNumber: '',
    experienceYears: '',
    fee: '',
    imageUrl: '',
    localImageUri: '',
    selectedSpecIds: [],
  });

  // Schedule Modal state (Availability Tab)
  const [scheduleDoctor, setScheduleDoctor] = useState(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState('WEEKLY');
  const [selectedDays, setSelectedDays] = useState([1, 3, 5]);
  const [weekOfMonth, setWeekOfMonth] = useState(1);
  const [specificDate, setSpecificDate] = useState(getTodayIso());
  const [startTime, setStartTime] = useState('10:00 AM');
  const [endTime, setEndTime] = useState('01:00 PM');
  const [slotDuration, setSlotDuration] = useState('15');
  const [slotCapacity, setSlotCapacity] = useState('25');

  // Tab 3: Assign Doctors state
  const [assignView, setAssignView] = useState('wizard'); // 'wizard' | 'directory'
  const [assignStep, setAssignStep] = useState(1);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignSpecFilter, setAssignSpecFilter] = useState('ALL');
  const [selectedPlatformDoc, setSelectedPlatformDoc] = useState(null);
  const [assignFee, setAssignFee] = useState('');
  const [assignRecurrence, setAssignRecurrence] = useState('WEEKLY');
  const [assignDays, setAssignDays] = useState([1, 3, 5]);
  const [assignStartTime, setAssignStartTime] = useState('10:00 AM');
  const [assignEndTime, setAssignEndTime] = useState('01:00 PM');
  const [assignCapacity, setAssignCapacity] = useState('25');
  const [assigning, setAssigning] = useState(false);
  const [directorySearch, setDirectorySearch] = useState('');

  const loadManagementData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoading(true);
      try {
        const myClinic = await clinicWorkspaceApi.getMyClinic(isRefresh).catch(() => null);
        if (myClinic) setClinic(myClinic);

        const [docs, gDocs, specs, appts] = await Promise.all([
          clinicWorkspaceApi
            .getClinicDoctors(myClinic?.id, rawRole, true, isRefresh)
            .catch(() => []),
          clinicWorkspaceApi.getGlobalDoctors('', isRefresh).catch(() => []),
          clinicWorkspaceApi.getSpecializations(isRefresh).catch(() => []),
          clinicWorkspaceApi
            .getAllClinicAppointments([], getTodayIso(), isRefresh)
            .catch(() => []),
        ]);
        setDoctors(docs);
        setGlobalDoctors(gDocs);
        setSpecializations(specs);
        setTodayAppts(appts);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        console.warn('Clinic management load error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rawRole]
  );

  useFocusEffect(
    useCallback(() => {
      loadManagementData(false);
    }, [loadManagementData])
  );

  const assignedDoctorIds = useMemo(
    () => new Set(doctors.map((d) => d.doctorId).filter(Boolean)),
    [doctors]
  );

  const availableSpecFilters = useMemo(() => {
    const names = new Set();
    globalDoctors
      .filter((d) => !assignedDoctorIds.has(d.id))
      .forEach((d) => {
        (d.specializations || []).forEach((s) => {
          if (s) names.add(s);
        });
      });
    return Array.from(names).slice(0, 8);
  }, [globalDoctors, assignedDoctorIds]);

  const availablePlatformDocs = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return globalDoctors
      .filter((d) => !assignedDoctorIds.has(d.id))
      .filter((d) => {
        if (assignSpecFilter !== 'ALL') {
          const matchesSpec = (d.specializations || []).some(
            (s) => s.toLowerCase() === assignSpecFilter.toLowerCase()
          );
          if (!matchesSpec) return false;
        }
        if (!q) return true;
        return (
          String(d.name || '').toLowerCase().includes(q) ||
          String(d.specialization || '').toLowerCase().includes(q) ||
          String(d.registrationNumber || '').toLowerCase().includes(q) ||
          String(d.qualifications || '').toLowerCase().includes(q)
        );
      });
  }, [globalDoctors, assignedDoctorIds, assignSearch, assignSpecFilter]);

  const filteredManageDoctors = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.specialization || '').toLowerCase().includes(q) ||
        String(d.phone || '').includes(q)
    );
  }, [doctors, manageSearch]);

  const filteredDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.specialization || '').toLowerCase().includes(q)
    );
  }, [doctors, directorySearch]);

  const pickDoctorPhoto = async (mode) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm?.granted) {
        Alert.alert(
          'Permission Required',
          'Allow photo library access to upload a doctor profile photo.'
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

      if (mode === 'onboard') {
        setOnboardForm((p) => ({ ...p, localImageUri: uri }));
      } else {
        setEditForm((p) => ({ ...p, localImageUri: uri }));
      }

      setUploadingPhoto(true);
      try {
        const uploadedUrl = await clinicWorkspaceApi.uploadDoctorImage(
          uri,
          `doctor-${Date.now()}`
        );
        if (uploadedUrl) {
          if (mode === 'onboard') {
            setOnboardForm((p) => ({ ...p, imageUrl: uploadedUrl }));
          } else {
            setEditForm((p) => ({ ...p, imageUrl: uploadedUrl }));
          }
        }
      } catch (err) {
        Alert.alert(
          'Upload Notice',
          err?.response?.data?.message ||
            'Could not upload photo to cloud storage. You can retry picking the photo.'
        );
      } finally {
        setUploadingPhoto(false);
      }
    } catch (err) {
      Alert.alert('Image Picker Error', err?.message || 'Unable to open gallery.');
    }
  };

  const handleToggleActive = async (doc) => {
    const nextActive = !doc.isActive;
    setBusyId(doc.assignmentId);
    try {
      await clinicWorkspaceApi.toggleAssignmentStatus(doc.assignmentId, nextActive);
      await loadManagementData(true);
    } catch (err) {
      Alert.alert(
        'Status Update Failed',
        err?.response?.data?.message || err?.message || 'Unable to change status.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleRemoveDoctor = (doc) => {
    Alert.alert(
      'Remove Doctor from Clinic',
      `Remove Dr. ${String(doc.name || '').replace(/^Dr\.?\s*/i, '')} from ${
        clinic?.name || 'this clinic'
      }? If appointment history exists, the doctor will be deactivated cleanly.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setBusyId(doc.assignmentId);
            try {
              const res = await clinicWorkspaceApi.removeDoctorAssignment(doc.assignmentId);
              Alert.alert(
                res?.mode === 'DELETED' ? 'Doctor Removed' : 'Doctor Deactivated',
                res?.mode === 'DELETED'
                  ? 'Assignment removed permanently.'
                  : 'Existing appointments detected — assignment deactivated cleanly.'
              );
              await loadManagementData(true);
            } catch (err) {
              Alert.alert(
                'Remove Failed',
                err?.response?.data?.message || err?.message || 'Could not remove doctor.'
              );
            } finally {
              setBusyId('');
            }
          },
        },
      ]
    );
  };

  const handleDeleteSchedule = (doc, sch) => {
    Alert.alert(
      'Delete OPD Schedule',
      `Remove ${sch.dayName} (${sch.startTime} – ${sch.endTime}) for Dr. ${String(
        doc.name || ''
      ).replace(/^Dr\.?\s*/i, '')}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusyId(sch.id);
            try {
              await clinicWorkspaceApi.deleteSchedule(sch.id);
              await loadManagementData(true);
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err?.response?.data?.message || 'Could not delete schedule.'
              );
            } finally {
              setBusyId('');
            }
          },
        },
      ]
    );
  };

  const handleSaveSchedule = async () => {
    if (!scheduleDoctor) return;
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (startMin == null || endMin == null || startMin >= endMin) {
      Alert.alert(
        'Invalid Time Window',
        'Please select or enter valid start and end times (e.g. 09:30 AM to 01:30 PM).'
      );
      return;
    }

    const dur = Math.max(5, Math.min(240, parseInt(slotDuration || '15', 10) || 15));
    const cap = Math.max(1, Math.min(50, parseInt(slotCapacity || '25', 10) || 25));
    const validFrom = getTodayIso();

    setSavingSchedule(true);
    try {
      if (recurrenceType === 'WEEKLY') {
        const days = selectedDays.length > 0 ? selectedDays : [1];
        for (const dayOfWeek of days) {
          await clinicWorkspaceApi.createScheduleAndGenerateSlots({
            pharmacyDoctorId: scheduleDoctor.pharmacyDoctorId,
            recurrenceType: 'WEEKLY',
            dayOfWeek,
            startMinute: startMin,
            endMinute: endMin,
            slotDurationMinutes: dur,
            slotCapacity: cap,
            validFrom,
          });
        }
      } else if (recurrenceType === 'DAILY') {
        await clinicWorkspaceApi.createScheduleAndGenerateSlots({
          pharmacyDoctorId: scheduleDoctor.pharmacyDoctorId,
          recurrenceType: 'DAILY',
          startMinute: startMin,
          endMinute: endMin,
          slotDurationMinutes: dur,
          slotCapacity: cap,
          validFrom,
        });
      } else if (recurrenceType === 'MONTHLY_WEEK_DAY') {
        const day = selectedDays[0] ?? 6;
        await clinicWorkspaceApi.createScheduleAndGenerateSlots({
          pharmacyDoctorId: scheduleDoctor.pharmacyDoctorId,
          recurrenceType: 'MONTHLY_WEEK_DAY',
          weekOfMonth: Number(weekOfMonth) || 1,
          dayOfWeek: day,
          startMinute: startMin,
          endMinute: endMin,
          slotDurationMinutes: dur,
          slotCapacity: cap,
          validFrom,
        });
      } else if (recurrenceType === 'SPECIFIC_DATE') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(specificDate.trim())) {
          Alert.alert('Invalid Date', 'Specific date must be YYYY-MM-DD');
          setSavingSchedule(false);
          return;
        }
        await clinicWorkspaceApi.createScheduleAndGenerateSlots({
          pharmacyDoctorId: scheduleDoctor.pharmacyDoctorId,
          recurrenceType: 'SPECIFIC_DATE',
          specificDate: specificDate.trim(),
          startMinute: startMin,
          endMinute: endMin,
          slotDurationMinutes: dur,
          slotCapacity: cap,
          validFrom,
        });
      }

      setScheduleDoctor(null);
      Alert.alert('Schedule Saved', 'Consultation schedule and OPD slots generated.');
      await loadManagementData(true);
    } catch (err) {
      Alert.alert(
        'Schedule Error',
        err?.response?.data?.message || err?.message || 'Could not create schedule.'
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleOnboardDoctor = async () => {
    if (!clinic?.id) {
      Alert.alert('Clinic Not Ready', 'Could not resolve active clinic ID.');
      return;
    }
    if (uploadingPhoto) {
      Alert.alert('Please Wait', 'Doctor photo upload is still finishing.');
      return;
    }
    const cleanPhone = onboardForm.phone.replace(/\D/g, '').slice(-10);
    const cleanEmail = onboardForm.email.trim();
    if (onboardForm.fullName.trim().length < 2) {
      Alert.alert('Validation', "Enter the doctor's full name.");
      return;
    }
    if (cleanPhone.length < 10 && !cleanEmail) {
      Alert.alert('Validation', 'Provide a 10-digit phone number or email address.');
      return;
    }

    const customName = onboardForm.customSpec.trim();
    if (onboardForm.selectedSpecIds.length === 0 && !customName) {
      Alert.alert('Validation', 'Select at least one specialization or enter one.');
      return;
    }

    setOnboardSaving(true);
    try {
      await clinicWorkspaceApi.onboardDoctor({
        pharmacyId: clinic.id,
        fullName: onboardForm.fullName.trim(),
        phone: cleanPhone.length >= 10 ? cleanPhone : null,
        email: cleanEmail || null,
        qualifications: onboardForm.qualifications.trim() || null,
        registrationNumber: onboardForm.registrationNumber.trim() || null,
        experienceYears: onboardForm.experienceYears
          ? Number(onboardForm.experienceYears)
          : null,
        consultationFeePaise: Math.round(Number(onboardForm.fee || 0) * 100),
        imageUrl: onboardForm.imageUrl || null,
        ...(onboardForm.selectedSpecIds.length > 0
          ? { specializationIds: onboardForm.selectedSpecIds }
          : { specialization: customName }),
      });

      setShowOnboardModal(false);
      setOnboardForm(EMPTY_ONBOARD_FORM);
      Alert.alert('Doctor Added', 'Doctor onboarded and saved to your clinic roster.');
      await loadManagementData(true);
    } catch (err) {
      Alert.alert(
        'Onboard Failed',
        err?.response?.data?.message || err?.message || 'Unable to onboard doctor.'
      );
    } finally {
      setOnboardSaving(false);
    }
  };

  const openEditModal = (doc) => {
    setEditDoctor(doc);
    setEditForm({
      fullName: String(doc.name || ''),
      phone: String(doc.phone || ''),
      email: String(doc.email || ''),
      qualifications: String(doc.qualifications || ''),
      registrationNumber: String(doc.registrationNumber || ''),
      experienceYears: doc.experienceYears != null ? String(doc.experienceYears) : '',
      fee: doc.fee != null ? String(doc.fee) : '',
      imageUrl: String(doc.imageUrl || ''),
      localImageUri: '',
      selectedSpecIds: Array.isArray(doc.specializationIds) ? doc.specializationIds : [],
    });
  };

  const handleSaveEditDoctor = async () => {
    if (!editDoctor || !clinic?.id) return;
    if (uploadingPhoto) {
      Alert.alert('Please Wait', 'Doctor photo upload is still finishing.');
      return;
    }
    if (editForm.fullName.trim().length < 2) {
      Alert.alert('Validation', 'Full name must be at least 2 characters.');
      return;
    }
    setEditSaving(true);
    try {
      const cleanPhone = editForm.phone.replace(/\D/g, '').slice(-10);
      await clinicWorkspaceApi.updateDoctor(editDoctor.doctorId, {
        fullName: editForm.fullName.trim(),
        phone: cleanPhone.length >= 10 ? cleanPhone : null,
        email: editForm.email.trim() || null,
        qualifications: editForm.qualifications.trim() || null,
        registrationNumber: editForm.registrationNumber.trim() || null,
        experienceYears: editForm.experienceYears
          ? Number(editForm.experienceYears)
          : null,
        consultationFeePaise: Math.round(Number(editForm.fee || 0) * 100),
        imageUrl: editForm.imageUrl || null,
        ...(editForm.selectedSpecIds.length > 0
          ? { specializationIds: editForm.selectedSpecIds }
          : {}),
      });

      await clinicWorkspaceApi
        .assignDoctor({
          pharmacyId: clinic.id,
          doctorId: editDoctor.doctorId,
          consultationFeePaise: Math.round(Number(editForm.fee || 0) * 100),
        })
        .catch(() => {});

      setEditDoctor(null);
      Alert.alert('Updated', 'Doctor credentials, photo, and clinic fee saved.');
      await loadManagementData(true);
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err?.response?.data?.message || err?.message || 'Unable to update doctor.'
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleCompleteAssignWizard = async () => {
    if (!clinic?.id || !selectedPlatformDoc) return;
    if (assignFee.trim() === '' || Number.isNaN(Number(assignFee))) {
      Alert.alert('Consultation Fee Required', 'Please enter a valid clinic consultation fee (₹).');
      return;
    }
    const startMin = parseTimeToMinutes(assignStartTime);
    const endMin = parseTimeToMinutes(assignEndTime);
    if (startMin == null || endMin == null || startMin >= endMin) {
      Alert.alert('Invalid Time', 'Check chamber start and end timing.');
      return;
    }

    setAssigning(true);
    try {
      const res = await clinicWorkspaceApi.assignDoctor({
        pharmacyId: clinic.id,
        doctorId: selectedPlatformDoc.id,
        consultationFeePaise: Math.round(Number(assignFee) * 100),
      });

      const pdId = res?.id || res?.pharmacyDoctor?.id;
      if (pdId) {
        const cap = Math.max(1, Math.min(50, parseInt(assignCapacity || '25', 10) || 25));
        const validFrom = getTodayIso();
        if (assignRecurrence === 'DAILY') {
          await clinicWorkspaceApi
            .createScheduleAndGenerateSlots({
              pharmacyDoctorId: pdId,
              recurrenceType: 'DAILY',
              startMinute: startMin,
              endMinute: endMin,
              slotDurationMinutes: 15,
              slotCapacity: cap,
              validFrom,
            })
            .catch(() => {});
        } else {
          const days = assignDays.length > 0 ? assignDays : [1, 3, 5];
          for (const d of days) {
            await clinicWorkspaceApi
              .createScheduleAndGenerateSlots({
                pharmacyDoctorId: pdId,
                recurrenceType: 'WEEKLY',
                dayOfWeek: d,
                startMinute: startMin,
                endMinute: endMin,
                slotDurationMinutes: 15,
                slotCapacity: cap,
                validFrom,
              })
              .catch(() => {});
          }
        }
      }

      Alert.alert(
        'Doctor Assigned',
        `Dr. ${String(selectedPlatformDoc.name || '').replace(/^Dr\.?\s*/i, '')} assigned with chamber schedule.`
      );
      setSelectedPlatformDoc(null);
      setAssignFee('');
      setAssignStep(1);
      setAssignView('directory');
      await loadManagementData(true);
    } catch (err) {
      Alert.alert(
        'Assign Failed',
        err?.response?.data?.message || err?.message || 'Unable to assign doctor.'
      );
    } finally {
      setAssigning(false);
    }
  };

  const toggleDayInList = (dayVal, list, setter) => {
    if (list.includes(dayVal)) {
      if (list.length > 1) setter(list.filter((d) => d !== dayVal));
    } else {
      setter([...list, dayVal]);
    }
  };

  const toggleSpecId = (specId, list, setter) => {
    if (list.includes(specId)) setter(list.filter((id) => id !== specId));
    else setter([...list, specId]);
  };

  const renderAvatar = (doc, size = 44) =>
    doc?.imageUrl ? (
      <Image
        source={{ uri: doc.imageUrl }}
        style={{
          width: size,
          height: size,
          borderRadius: 13,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
        }}
      />
    ) : (
      <View
        style={[
          styles.docAvatar,
          { width: size, height: size, borderRadius: 13 },
        ]}
      >
        <Text style={styles.docAvatarTxt}>
          {String(doc?.name || 'D')
            .replace(/^Dr\.?\s*/i, '')
            .charAt(0)
            .toUpperCase()}
        </Text>
      </View>
    );

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Doctor Management"
        subtitle={`${clinic?.name || 'Clinic'} • ${doctors.length} Assigned`}
      />

      {/* Top Forest Banner + Fixed Non-Scrolling 3-Column Segmented Tab Bar */}
      <View style={styles.topBand}>
        <View style={styles.heroCard}>
          <View style={styles.heroGlow} />
          <Text style={styles.heroOverline}>ROSTER & CHAMBER CONTROLS</Text>
          <Text style={styles.heroTitle}>Clinic Doctors Management</Text>
          <Text style={styles.heroSub}>
            Control availability, add/remove clinic staff & assign platform doctors
          </Text>

          <View style={styles.subTabsGrid}>
            {[
              {
                key: 'availability',
                label: `Availability (${doctors.length})`,
                icon: Clock,
              },
              {
                key: 'manage',
                label: 'Add / Remove',
                icon: Users,
              },
              {
                key: 'assign',
                label: 'Assign',
                icon: Link2,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.subTabBtn, active && styles.subTabBtnActive]}
                  onPress={() => setActiveTab(t.key)}
                  activeOpacity={0.85}
                >
                  <Icon
                    size={13}
                    color={active ? colors.forestDark : '#D1FAE5'}
                  />
                  <Text
                    style={[styles.subTabTxt, active && styles.subTabTxtActive]}
                    numberOfLines={1}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {loading && !refreshing && doctors.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loadingTxt}>Loading clinic doctors & schedules...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadManagementData(true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          {/* ================= SUB-TAB 1: DOCTORS AVAILABILITY & SCHEDULES ================= */}
          {activeTab === 'availability' && (
            <>
              {doctors.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Stethoscope size={30} color={colors.textMuted} />
                  <Text style={styles.emptyTitle}>No doctors assigned yet</Text>
                  <Text style={styles.emptySub}>
                    Use Add / Remove or Assign tab to populate your OPD roster.
                  </Text>
                </View>
              ) : (
                doctors.map((doc) => {
                  const docAppts = todayAppts.filter(
                    (a) => a.pharmacyDoctorId === doc.pharmacyDoctorId
                  );
                  const serving = docAppts.find((a) => a.status === 'IN_CONSULTATION');
                  const waitingCount = docAppts.filter(
                    (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
                  ).length;

                  return (
                    <View key={doc.pharmacyDoctorId} style={styles.card}>
                      <View style={styles.cardHead}>
                        {renderAvatar(doc)}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.docName}>
                            Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                          </Text>
                          <Text style={styles.docSpec}>{doc.specialization}</Text>
                          <Text style={styles.docMeta}>
                            Fee ₹{doc.fee || 0}
                            {doc.experienceYears != null ? ` • ${doc.experienceYears} yrs exp` : ''}
                          </Text>
                        </View>
                        <StatusBadge
                          status={
                            serving
                              ? 'IN_CONSULTATION'
                              : doc.isActive
                              ? 'AVAILABLE'
                              : 'INACTIVE'
                          }
                        />
                      </View>

                      <View style={styles.liveChamberBar}>
                        <View style={styles.chamberMetric}>
                          <Text style={styles.chamberMetricLbl}>NOW IN CHAMBER</Text>
                          <Text style={styles.chamberMetricVal}>
                            {serving ? `Token #${serving.tokenNumber ?? '—'}` : 'Chamber Free'}
                          </Text>
                        </View>
                        <View style={styles.chamberMetric}>
                          <Text style={styles.chamberMetricLbl}>LOBBY WAITING</Text>
                          <Text style={styles.chamberMetricVal}>{waitingCount} Patients</Text>
                        </View>
                      </View>

                      <View style={styles.schedulesBox}>
                        <View style={styles.schedulesHeader}>
                          <Text style={styles.schedulesTitle}>
                            Chamber Schedules ({doc.schedules?.length || 0})
                          </Text>
                          <TouchableOpacity
                            style={styles.addSchBtn}
                            onPress={() => setScheduleDoctor(doc)}
                          >
                            <Plus size={12} color="#FFFFFF" />
                            <Text style={styles.addSchTxt}>Add Schedule</Text>
                          </TouchableOpacity>
                        </View>

                        {!doc.schedules || doc.schedules.length === 0 ? (
                          <Text style={styles.noSchTxt}>
                            No recurring schedule set — add a schedule to accept bookings.
                          </Text>
                        ) : (
                          doc.schedules.map((sch) => (
                            <View key={sch.id} style={styles.schRow}>
                              <View style={styles.schPill}>
                                <Calendar size={11} color={colors.forestPrimary} />
                                <Text style={styles.schDayTxt}>{sch.dayName}</Text>
                              </View>
                              <Text style={styles.schTimeTxt}>
                                {sch.startTime} – {sch.endTime}
                              </Text>
                              <TouchableOpacity
                                style={styles.schDelBtn}
                                disabled={busyId === sch.id}
                                onPress={() => handleDeleteSchedule(doc, sch)}
                              >
                                <Trash2 size={13} color="#DC2626" />
                              </TouchableOpacity>
                            </View>
                          ))
                        )}
                      </View>

                      <View style={styles.cardFooterRow}>
                        <TouchableOpacity
                          style={[
                            styles.toggleActiveBtn,
                            !doc.isActive && styles.toggleActivateBtn,
                          ]}
                          disabled={busyId === doc.assignmentId}
                          onPress={() => handleToggleActive(doc)}
                        >
                          <Power
                            size={13}
                            color={doc.isActive ? '#B45309' : '#065F46'}
                          />
                          <Text
                            style={[
                              styles.toggleActiveTxt,
                              { color: doc.isActive ? '#B45309' : '#065F46' },
                            ]}
                          >
                            {doc.isActive ? 'Pause Duty' : 'Activate Duty'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.openDeckBtn}
                          onPress={() =>
                            router.push({
                              pathname: '/(clinic)/queue',
                              params: { pdId: doc.pharmacyDoctorId },
                            })
                          }
                        >
                          <Text style={styles.openDeckTxt}>Open Queue Deck</Text>
                          <ArrowRight size={13} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </>
          )}

          {/* ================= SUB-TAB 2: ADD / REMOVE DOCTORS ================= */}
          {activeTab === 'manage' && (
            <>
              <View style={styles.toolbarCard}>
                <View style={styles.searchBox}>
                  <Search size={15} color={colors.forestPrimary} />
                  <TextInput
                    style={styles.searchInput}
                    value={manageSearch}
                    onChangeText={setManageSearch}
                    placeholder="Search clinic doctors..."
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <TouchableOpacity
                  style={styles.onboardBtn}
                  onPress={() => setShowOnboardModal(true)}
                >
                  <UserPlus size={14} color="#FFFFFF" />
                  <Text style={styles.onboardBtnTxt}>Add Doctor</Text>
                </TouchableOpacity>
              </View>

              {filteredManageDoctors.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Users size={28} color={colors.textMuted} />
                  <Text style={styles.emptyTitle}>No doctors found</Text>
                  <Text style={styles.emptySub}>
                    Tap "+ Add Doctor" to onboard a new doctor with photo & credentials.
                  </Text>
                </View>
              ) : (
                filteredManageDoctors.map((doc) => (
                  <View key={doc.assignmentId} style={styles.card}>
                    <View style={styles.cardHead}>
                      {renderAvatar(doc)}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docName}>
                          Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                        </Text>
                        <Text style={styles.docSpec}>{doc.specialization}</Text>
                        <Text style={styles.docMeta}>
                          {doc.qualifications || 'Credentials pending'}
                          {doc.registrationNumber ? ` • Reg: ${doc.registrationNumber}` : ''}
                        </Text>
                      </View>
                      <StatusBadge status={doc.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </View>

                    <View style={styles.manageInfoStrip}>
                      <Text style={styles.manageInfoTxt}>
                        Fee: ₹{doc.fee || 0}
                        {doc.phone ? ` • ${doc.phone}` : ''}
                        {doc.email ? ` • ${doc.email}` : ''}
                      </Text>
                    </View>

                    <View style={styles.cardFooterRow}>
                      <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() => openEditModal(doc)}
                      >
                        <Edit3 size={13} color={colors.forestDark} />
                        <Text style={styles.editBtnTxt}>Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.toggleActiveBtn,
                          !doc.isActive && styles.toggleActivateBtn,
                        ]}
                        disabled={busyId === doc.assignmentId}
                        onPress={() => handleToggleActive(doc)}
                      >
                        <Power
                          size={13}
                          color={doc.isActive ? '#B45309' : '#065F46'}
                        />
                        <Text
                          style={[
                            styles.toggleActiveTxt,
                            { color: doc.isActive ? '#B45309' : '#065F46' },
                          ]}
                        >
                          {doc.isActive ? 'Deactivate' : 'Activate'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.removeBtn}
                        disabled={busyId === doc.assignmentId}
                        onPress={() => handleRemoveDoctor(doc)}
                      >
                        <Trash2 size={13} color="#DC2626" />
                        <Text style={styles.removeBtnTxt}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {/* ================= SUB-TAB 3: ASSIGN DOCTORS (100% REAL BACKEND) ================= */}
          {activeTab === 'assign' && (
            <>
              <View style={styles.assignModeBar}>
                <TouchableOpacity
                  style={[
                    styles.modePill,
                    assignView === 'wizard' && styles.modePillActive,
                  ]}
                  onPress={() => setAssignView('wizard')}
                >
                  <Text
                    style={[
                      styles.modePillTxt,
                      assignView === 'wizard' && styles.modePillTxtActive,
                    ]}
                  >
                    Assign Platform Doctor ({availablePlatformDocs.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modePill,
                    assignView === 'directory' && styles.modePillActive,
                  ]}
                  onPress={() => setAssignView('directory')}
                >
                  <Text
                    style={[
                      styles.modePillTxt,
                      assignView === 'directory' && styles.modePillTxtActive,
                    ]}
                  >
                    Assigned ({doctors.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {assignView === 'wizard' ? (
                <View style={styles.card}>
                  <View style={styles.wizardStepsHeader}>
                    {[1, 2].map((s) => (
                      <View
                        key={s}
                        style={[
                          styles.wizStepChip,
                          assignStep === s && styles.wizStepActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.wizStepTxt,
                            assignStep === s && { color: '#FFFFFF' },
                          ]}
                        >
                          {s === 1 ? '1. Pick Verified Doctor' : '2. Clinic Fee & Schedule'}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {assignStep === 1 ? (
                    <View style={{ gap: 10 }}>
                      <View style={styles.searchBox}>
                        <Search size={15} color={colors.forestPrimary} />
                        <TextInput
                          style={styles.searchInput}
                          value={assignSearch}
                          onChangeText={setAssignSearch}
                          placeholder="Search doctors by name, specialty, or Reg No..."
                          placeholderTextColor={colors.textMuted}
                        />
                      </View>

                      {availableSpecFilters.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 6 }}
                        >
                          <TouchableOpacity
                            style={[
                              styles.specFilterPill,
                              assignSpecFilter === 'ALL' && styles.specFilterActive,
                            ]}
                            onPress={() => setAssignSpecFilter('ALL')}
                          >
                            <Text
                              style={[
                                styles.specFilterTxt,
                                assignSpecFilter === 'ALL' && { color: '#FFFFFF' },
                              ]}
                            >
                              All
                            </Text>
                          </TouchableOpacity>
                          {availableSpecFilters.map((sp) => (
                            <TouchableOpacity
                              key={sp}
                              style={[
                                styles.specFilterPill,
                                assignSpecFilter === sp && styles.specFilterActive,
                              ]}
                              onPress={() => setAssignSpecFilter(sp)}
                            >
                              <Text
                                style={[
                                  styles.specFilterTxt,
                                  assignSpecFilter === sp && { color: '#FFFFFF' },
                                ]}
                              >
                                {sp}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}

                      {availablePlatformDocs.length === 0 ? (
                        <View style={styles.emptyBoxInner}>
                          <Stethoscope size={24} color={colors.textMuted} />
                          <Text style={styles.emptyTitle}>No Unassigned Doctors Found</Text>
                          <Text style={styles.emptySub}>
                            Every matching doctor from the platform directory is already assigned to {clinic?.name || 'this clinic'}. Use "Add / Remove" to onboard a new doctor.
                          </Text>
                        </View>
                      ) : (
                        availablePlatformDocs.map((gd) => {
                          const picked = selectedPlatformDoc?.id === gd.id;
                          return (
                            <TouchableOpacity
                              key={gd.id}
                              style={[
                                styles.platformDocRow,
                                picked && styles.platformDocRowActive,
                              ]}
                              activeOpacity={0.85}
                              onPress={() => {
                                setSelectedPlatformDoc(gd);
                                setAssignFee(gd.fee != null ? String(gd.fee) : '');
                                setAssignStep(2);
                              }}
                            >
                              {renderAvatar(gd, 42)}
                              <View style={{ flex: 1 }}>
                                <Text style={styles.docName}>
                                  Dr. {String(gd.name || '').replace(/^Dr\.?\s*/i, '')}
                                </Text>
                                <Text style={styles.docSpec}>{gd.specialization}</Text>
                                <Text style={styles.docMeta}>
                                  {gd.registrationNumber ? `Reg: ${gd.registrationNumber}` : 'Platform Registered'}
                                  {gd.qualifications ? ` • ${gd.qualifications}` : ''}
                                  {gd.experienceYears != null ? ` • ${gd.experienceYears} yrs` : ''}
                                </Text>
                              </View>
                              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                {gd.fee != null && (
                                  <View style={styles.feeMiniPill}>
                                    <Text style={styles.feeMiniTxt}>₹{gd.fee}</Text>
                                  </View>
                                )}
                                <ArrowRight size={15} color={colors.forestPrimary} />
                              </View>
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      <View style={styles.pickedBanner}>
                        {renderAvatar(selectedPlatformDoc, 40)}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickedLbl}>SELECTED DOCTOR</Text>
                          <Text style={styles.pickedName}>
                            Dr. {String(selectedPlatformDoc?.name || '').replace(/^Dr\.?\s*/i, '')}
                          </Text>
                          <Text style={styles.pickedSpec}>
                            {selectedPlatformDoc?.specialization}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.changeBtn}
                          onPress={() => setAssignStep(1)}
                        >
                          <ArrowLeft size={12} color={colors.forestPrimary} />
                          <Text style={styles.changeTxt}>Change</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={styles.twoColRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Clinic Fee (₹) *</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={assignFee}
                            onChangeText={setAssignFee}
                            keyboardType="numeric"
                            placeholder="e.g. 500"
                            placeholderTextColor={colors.textMuted}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Slot Capacity</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={assignCapacity}
                            onChangeText={setAssignCapacity}
                            keyboardType="numeric"
                            placeholder="25"
                            placeholderTextColor={colors.textMuted}
                          />
                        </View>
                      </View>

                      <View>
                        <Text style={styles.fieldLabel}>Schedule Recurrence</Text>
                        <View style={styles.chipWrap}>
                          {['WEEKLY', 'DAILY'].map((r) => (
                            <TouchableOpacity
                              key={r}
                              style={[
                                styles.pickChip,
                                assignRecurrence === r && styles.pickChipActive,
                              ]}
                              onPress={() => setAssignRecurrence(r)}
                            >
                              <Text
                                style={[
                                  styles.pickChipTxt,
                                  assignRecurrence === r && { color: '#FFFFFF' },
                                ]}
                              >
                                {r === 'WEEKLY' ? 'Weekly Selected Days' : 'Daily'}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>

                      {assignRecurrence === 'WEEKLY' && (
                        <View>
                          <Text style={styles.fieldLabel}>Chamber Days</Text>
                          <View style={styles.chipWrap}>
                            {DAYS_OF_WEEK.map((d) => {
                              const active = assignDays.includes(d.val);
                              return (
                                <TouchableOpacity
                                  key={d.val}
                                  style={[
                                    styles.dayChip,
                                    active && styles.dayChipActive,
                                  ]}
                                  onPress={() =>
                                    toggleDayInList(d.val, assignDays, setAssignDays)
                                  }
                                >
                                  <Text
                                    style={[
                                      styles.dayChipTxt,
                                      active && { color: '#FFFFFF' },
                                    ]}
                                  >
                                    {d.short}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      )}

                      <View style={styles.twoColRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Start (e.g. 10:00 AM)</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={assignStartTime}
                            onChangeText={setAssignStartTime}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>End (e.g. 01:00 PM)</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={assignEndTime}
                            onChangeText={setAssignEndTime}
                          />
                        </View>
                      </View>

                      <TouchableOpacity
                        style={[styles.primarySaveBtn, assigning && { opacity: 0.6 }]}
                        disabled={assigning}
                        onPress={handleCompleteAssignWizard}
                      >
                        {assigning ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <CheckCircle2 size={15} color="#FFFFFF" />
                        )}
                        <Text style={styles.primarySaveTxt}>
                          Confirm & Assign Doctor
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <View style={styles.searchBox}>
                    <Search size={15} color={colors.forestPrimary} />
                    <TextInput
                      style={styles.searchInput}
                      value={directorySearch}
                      onChangeText={setDirectorySearch}
                      placeholder="Filter assigned clinic doctors..."
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>

                  {filteredDirectory.length === 0 ? (
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptySub}>No assigned doctors match your search.</Text>
                    </View>
                  ) : (
                    filteredDirectory.map((doc) => (
                      <View key={doc.assignmentId} style={styles.card}>
                        <View style={styles.cardHead}>
                          {renderAvatar(doc)}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.docName}>
                              Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                            </Text>
                            <Text style={styles.docSpec}>{doc.specialization}</Text>
                            <Text style={styles.docMeta}>
                              Fee ₹{doc.fee || 0} • {doc.schedules?.length || 0} schedule(s)
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.removeBtn}
                            onPress={() => handleRemoveDoctor(doc)}
                          >
                            <Trash2 size={13} color="#DC2626" />
                            <Text style={styles.removeBtnTxt}>Unassign</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* ================= MODAL: ADD SCHEDULE ================= */}
      <Modal
        visible={Boolean(scheduleDoctor)}
        transparent
        animationType="slide"
        onRequestClose={() => setScheduleDoctor(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Add OPD Schedule</Text>
                <Text style={styles.modalSub}>
                  Dr. {String(scheduleDoctor?.name || '').replace(/^Dr\.?\s*/i, '')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setScheduleDoctor(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: 12 }}>
              <View>
                <Text style={styles.fieldLabel}>Schedule Pattern</Text>
                <View style={styles.chipWrap}>
                  {RECURRENCE_TYPES.map((rt) => (
                    <TouchableOpacity
                      key={rt.key}
                      style={[
                        styles.pickChip,
                        recurrenceType === rt.key && styles.pickChipActive,
                      ]}
                      onPress={() => setRecurrenceType(rt.key)}
                    >
                      <Text
                        style={[
                          styles.pickChipTxt,
                          recurrenceType === rt.key && { color: '#FFFFFF' },
                        ]}
                      >
                        {rt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {(recurrenceType === 'WEEKLY' || recurrenceType === 'MONTHLY_WEEK_DAY') && (
                <View>
                  <Text style={styles.fieldLabel}>
                    {recurrenceType === 'MONTHLY_WEEK_DAY' ? 'Select Weekday' : 'Select Days'}
                  </Text>
                  <View style={styles.chipWrap}>
                    {DAYS_OF_WEEK.map((d) => {
                      const active =
                        recurrenceType === 'MONTHLY_WEEK_DAY'
                          ? selectedDays[0] === d.val
                          : selectedDays.includes(d.val);
                      return (
                        <TouchableOpacity
                          key={d.val}
                          style={[styles.dayChip, active && styles.dayChipActive]}
                          onPress={() =>
                            recurrenceType === 'MONTHLY_WEEK_DAY'
                              ? setSelectedDays([d.val])
                              : toggleDayInList(d.val, selectedDays, setSelectedDays)
                          }
                        >
                          <Text
                            style={[styles.dayChipTxt, active && { color: '#FFFFFF' }]}
                          >
                            {d.short}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {recurrenceType === 'MONTHLY_WEEK_DAY' && (
                <View>
                  <Text style={styles.fieldLabel}>Week of Month (1 - 5)</Text>
                  <View style={styles.chipWrap}>
                    {[1, 2, 3, 4, 5].map((wk) => (
                      <TouchableOpacity
                        key={wk}
                        style={[styles.dayChip, weekOfMonth === wk && styles.dayChipActive]}
                        onPress={() => setWeekOfMonth(wk)}
                      >
                        <Text
                          style={[
                            styles.dayChipTxt,
                            weekOfMonth === wk && { color: '#FFFFFF' },
                          ]}
                        >
                          Week {wk}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {recurrenceType === 'SPECIFIC_DATE' && (
                <View>
                  <Text style={styles.fieldLabel}>Specific Date (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={specificDate}
                    onChangeText={setSpecificDate}
                    placeholder="2026-12-20"
                  />
                </View>
              )}

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Start Time</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={startTime}
                    onChangeText={setStartTime}
                    placeholder="10:00 AM"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>End Time</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={endTime}
                    onChangeText={setEndTime}
                    placeholder="01:00 PM"
                  />
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {TIME_PRESETS.map((tp) => (
                  <TouchableOpacity
                    key={tp}
                    style={styles.presetChip}
                    onPress={() => {
                      if (tp.includes('AM')) setStartTime(tp);
                      else setEndTime(tp);
                    }}
                  >
                    <Text style={styles.presetChipTxt}>{tp}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Slot Mins (5-240)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={slotDuration}
                    onChangeText={setSlotDuration}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Capacity (1-50)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={slotCapacity}
                    onChangeText={setSlotCapacity}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.primarySaveBtn, savingSchedule && { opacity: 0.6 }]}
              disabled={savingSchedule}
              onPress={handleSaveSchedule}
            >
              {savingSchedule ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <CheckCircle2 size={15} color="#FFFFFF" />
              )}
              <Text style={styles.primarySaveTxt}>Save Schedule & Generate Slots</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: ONBOARD NEW DOCTOR (WITH PHOTO UPLOAD) ================= */}
      <Modal
        visible={showOnboardModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowOnboardModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View>
                <Text style={styles.modalTitle}>Add New Clinic Doctor</Text>
                <Text style={styles.modalSub}>Register credentials & photo to DB</Text>
              </View>
              <TouchableOpacity onPress={() => setShowOnboardModal(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 11 }}>
              {/* Profile Photo Upload Card (Webapp ImageDropzone parity) */}
              <View style={styles.photoPickerBox}>
                {onboardForm.imageUrl || onboardForm.localImageUri ? (
                  <Image
                    source={{ uri: onboardForm.imageUrl || onboardForm.localImageUri }}
                    style={styles.photoPreview}
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Camera size={22} color={colors.forestPrimary} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.photoTitle}>Doctor Profile Photo</Text>
                  <Text style={styles.photoSub}>
                    {uploadingPhoto
                      ? 'Uploading photo to cloud...'
                      : onboardForm.imageUrl
                      ? 'Uploaded & ready to save'
                      : 'Square portrait photo (JPG / PNG)'}
                  </Text>
                  <View style={styles.photoBtnRow}>
                    <TouchableOpacity
                      style={styles.photoPickBtn}
                      disabled={uploadingPhoto}
                      onPress={() => pickDoctorPhoto('onboard')}
                    >
                      {uploadingPhoto ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.photoPickTxt}>
                          {onboardForm.imageUrl ? 'Change Photo' : 'Choose Photo'}
                        </Text>
                      )}
                    </TouchableOpacity>
                    {(Boolean(onboardForm.imageUrl) || Boolean(onboardForm.localImageUri)) && (
                      <TouchableOpacity
                        style={styles.photoClearBtn}
                        onPress={() =>
                          setOnboardForm((p) => ({
                            ...p,
                            imageUrl: '',
                            localImageUri: '',
                          }))
                        }
                      >
                        <Text style={styles.photoClearTxt}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>

              <View>
                <Text style={styles.fieldLabel}>Full Name *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={onboardForm.fullName}
                  onChangeText={(v) => setOnboardForm((p) => ({ ...p, fullName: v }))}
                  placeholder="e.g. Dr. Ananya Sen"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Phone (10 digits) *</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={onboardForm.phone}
                    onChangeText={(v) =>
                      setOnboardForm((p) => ({
                        ...p,
                        phone: v.replace(/[^\d]/g, '').slice(0, 10),
                      }))
                    }
                    keyboardType="phone-pad"
                    placeholder="9876543210"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Consult Fee (₹)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={onboardForm.fee}
                    onChangeText={(v) => setOnboardForm((p) => ({ ...p, fee: v }))}
                    keyboardType="numeric"
                    placeholder="500"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <View>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={onboardForm.email}
                  onChangeText={(v) => setOnboardForm((p) => ({ ...p, email: v }))}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="doctor@clinic.in"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Qualifications</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={onboardForm.qualifications}
                    onChangeText={(v) =>
                      setOnboardForm((p) => ({ ...p, qualifications: v }))
                    }
                    placeholder="MBBS, MD"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Exp (Years)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={onboardForm.experienceYears}
                    onChangeText={(v) =>
                      setOnboardForm((p) => ({ ...p, experienceYears: v }))
                    }
                    keyboardType="numeric"
                    placeholder="5"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <View>
                <Text style={styles.fieldLabel}>Medical Registration No.</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={onboardForm.registrationNumber}
                  onChangeText={(v) =>
                    setOnboardForm((p) => ({ ...p, registrationNumber: v }))
                  }
                  placeholder="e.g. WBMC-2021-9876"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View>
                <Text style={styles.fieldLabel}>Specializations *</Text>
                <View style={styles.chipWrap}>
                  {specializations.slice(0, 14).map((sp) => {
                    const active = onboardForm.selectedSpecIds.includes(sp.id);
                    return (
                      <TouchableOpacity
                        key={sp.id}
                        style={[styles.pickChip, active && styles.pickChipActive]}
                        onPress={() =>
                          toggleSpecId(sp.id, onboardForm.selectedSpecIds, (next) =>
                            setOnboardForm((p) => ({ ...p, selectedSpecIds: next }))
                          )
                        }
                      >
                        <Text
                          style={[styles.pickChipTxt, active && { color: '#FFFFFF' }]}
                        >
                          {sp.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  style={[styles.fieldInput, { marginTop: 8 }]}
                  value={onboardForm.customSpec}
                  onChangeText={(v) =>
                    setOnboardForm((p) => ({ ...p, customSpec: v }))
                  }
                  placeholder="Or type specialization (e.g. General Physician)"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.primarySaveBtn,
                (onboardSaving || uploadingPhoto) && { opacity: 0.6 },
              ]}
              disabled={onboardSaving || uploadingPhoto}
              onPress={handleOnboardDoctor}
            >
              {onboardSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <UserPlus size={15} color="#FFFFFF" />
              )}
              <Text style={styles.primarySaveTxt}>Onboard & Save to Clinic</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: EDIT DOCTOR (WITH PHOTO UPLOAD) ================= */}
      <Modal
        visible={Boolean(editDoctor)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditDoctor(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Edit Doctor Profile</Text>
              <TouchableOpacity onPress={() => setEditDoctor(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 450 }} contentContainerStyle={{ gap: 11 }}>
              <View style={styles.photoPickerBox}>
                {editForm.imageUrl || editForm.localImageUri ? (
                  <Image
                    source={{ uri: editForm.imageUrl || editForm.localImageUri }}
                    style={styles.photoPreview}
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Camera size={22} color={colors.forestPrimary} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.photoTitle}>Profile Photo</Text>
                  <Text style={styles.photoSub}>
                    {uploadingPhoto ? 'Uploading photo...' : 'Update doctor portrait'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.photoPickBtn, { alignSelf: 'flex-start' }]}
                    disabled={uploadingPhoto}
                    onPress={() => pickDoctorPhoto('edit')}
                  >
                    <Text style={styles.photoPickTxt}>
                      {editForm.imageUrl ? 'Change Photo' : 'Choose Photo'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                <Text style={styles.fieldLabel}>Full Name *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editForm.fullName}
                  onChangeText={(v) => setEditForm((p) => ({ ...p, fullName: v }))}
                />
              </View>
              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Phone</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={editForm.phone}
                    onChangeText={(v) => setEditForm((p) => ({ ...p, phone: v }))}
                    keyboardType="phone-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Clinic Fee (₹)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={editForm.fee}
                    onChangeText={(v) => setEditForm((p) => ({ ...p, fee: v }))}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View>
                <Text style={styles.fieldLabel}>Email</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editForm.email}
                  onChangeText={(v) => setEditForm((p) => ({ ...p, email: v }))}
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Qualifications</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={editForm.qualifications}
                    onChangeText={(v) =>
                      setEditForm((p) => ({ ...p, qualifications: v }))
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Exp (Years)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={editForm.experienceYears}
                    onChangeText={(v) =>
                      setEditForm((p) => ({ ...p, experienceYears: v }))
                    }
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View>
                <Text style={styles.fieldLabel}>Registration Number</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={editForm.registrationNumber}
                  onChangeText={(v) =>
                    setEditForm((p) => ({ ...p, registrationNumber: v }))
                  }
                />
              </View>

              {specializations.length > 0 && (
                <View>
                  <Text style={styles.fieldLabel}>Specializations</Text>
                  <View style={styles.chipWrap}>
                    {specializations.slice(0, 14).map((sp) => {
                      const active = editForm.selectedSpecIds.includes(sp.id);
                      return (
                        <TouchableOpacity
                          key={sp.id}
                          style={[styles.pickChip, active && styles.pickChipActive]}
                          onPress={() =>
                            toggleSpecId(sp.id, editForm.selectedSpecIds, (next) =>
                              setEditForm((p) => ({ ...p, selectedSpecIds: next }))
                            )
                          }
                        >
                          <Text
                            style={[styles.pickChipTxt, active && { color: '#FFFFFF' }]}
                          >
                            {sp.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.primarySaveBtn,
                (editSaving || uploadingPhoto) && { opacity: 0.6 },
              ]}
              disabled={editSaving || uploadingPhoto}
              onPress={handleSaveEditDoctor}
            >
              {editSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Check size={15} color="#FFFFFF" />
              )}
              <Text style={styles.primarySaveTxt}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  topBand: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  heroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    position: 'relative',
    gap: 5,
  },
  heroGlow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#075C40',
    opacity: 0.35,
    top: -45,
    right: -35,
  },
  heroOverline: { fontSize: 9.5, fontWeight: '800', color: '#A7F3D0', letterSpacing: 1 },
  heroTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 11.5, color: '#D1FAE5' },
  subTabsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  subTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  subTabBtnActive: {
    backgroundColor: '#6EE7B7',
    borderColor: '#6EE7B7',
  },
  subTabTxt: { fontSize: 11, fontWeight: '700', color: '#D1FAE5' },
  subTabTxtActive: { color: colors.forestDark, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 34, gap: 12 },
  card: {
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docAvatar: {
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  docAvatarTxt: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  docName: { fontSize: 15, fontWeight: '800', color: colors.textMain },
  docSpec: { fontSize: 12, fontWeight: '600', color: colors.forestPrimary },
  docMeta: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  liveChamberBar: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chamberMetric: { flex: 1 },
  chamberMetricLbl: { fontSize: 9.5, fontWeight: '800', color: colors.textMuted },
  chamberMetricVal: { fontSize: 13.5, fontWeight: '800', color: colors.textMain, marginTop: 2 },
  schedulesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  schedulesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  schedulesTitle: { fontSize: 12, fontWeight: '800', color: colors.textMain },
  addSchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  addSchTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  noSchTxt: { fontSize: 11.5, color: colors.textMuted, fontStyle: 'italic' },
  schRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfacePure,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  schPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  schDayTxt: { fontSize: 11, fontWeight: '800', color: colors.forestDark },
  schTimeTxt: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.textMain },
  schDelBtn: { padding: 4 },
  cardFooterRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  toggleActiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  toggleActivateBtn: { backgroundColor: '#D1FAE5' },
  toggleActiveTxt: { fontSize: 11.5, fontWeight: '800' },
  openDeckBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.forestDark,
    paddingVertical: 9,
    borderRadius: 10,
  },
  openDeckTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  toolbarCard: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfacePure,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain, fontWeight: '600' },
  onboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 13,
    height: 42,
    borderRadius: 12,
  },
  onboardBtnTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  manageInfoStrip: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  manageInfoTxt: { fontSize: 11.5, color: colors.textSecondary, fontWeight: '600' },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    paddingVertical: 8,
    borderRadius: 10,
  },
  editBtnTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  removeBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#DC2626' },
  assignModeBar: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.surfacePure,
    padding: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  modePillActive: { backgroundColor: colors.forestDark },
  modePillTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  modePillTxtActive: { color: '#FFFFFF', fontWeight: '800' },
  wizardStepsHeader: { flexDirection: 'row', gap: 8 },
  wizStepChip: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
  },
  wizStepActive: { backgroundColor: colors.forestPrimary },
  wizStepTxt: { fontSize: 11, fontWeight: '800', color: colors.textSecondary },
  specFilterPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  specFilterActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  specFilterTxt: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  platformDocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceWarm,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  platformDocRowActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: '#ECFDF5',
  },
  feeMiniPill: {
    backgroundColor: colors.surfacePure,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  feeMiniTxt: { fontSize: 11, fontWeight: '800', color: colors.textMain },
  pickedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pickedLbl: { fontSize: 9.5, fontWeight: '800', color: '#065F46' },
  pickedName: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  pickedSpec: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600' },
  changeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  changeTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  emptyCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
  },
  emptyBoxInner: { padding: 20, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  emptySub: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 17 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surfacePure,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
    maxHeight: '90%',
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 16.5, fontWeight: '800', color: colors.textMain },
  modalSub: { fontSize: 12, color: colors.forestPrimary, fontWeight: '700' },
  photoPickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#A7F3D0',
    borderRadius: 16,
    padding: 12,
  },
  photoPreview: {
    width: 64,
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  photoPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  photoSub: { fontSize: 11, color: colors.textMuted },
  photoBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  photoPickBtn: {
    backgroundColor: colors.forestDark,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  photoPickTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  photoClearBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  photoClearTxt: { fontSize: 11.5, fontWeight: '800', color: '#DC2626' },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary, marginBottom: 4 },
  fieldInput: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textMain,
    fontWeight: '600',
  },
  twoColRow: { flexDirection: 'row', gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pickChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  pickChipActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  pickChipTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  dayChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  dayChipTxt: { fontSize: 11.5, fontWeight: '800', color: colors.textSecondary },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.mintLight,
  },
  presetChipTxt: { fontSize: 11, fontWeight: '700', color: colors.forestDark },
  primarySaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 13,
  },
  primarySaveTxt: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
});
