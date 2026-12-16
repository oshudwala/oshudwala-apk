import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  Search,
  Stethoscope,
  Building2,
  Calendar,
  MapPin,
  Clock,
  Star,
  ChevronRight,
  X,
  RefreshCw,
  AlertCircle,
  UserCheck,
  Ban,
  ShieldCheck,
  Radio,
  ArrowRight,
  Sparkles,
  Phone,
  Ticket,
  Users,
} from 'lucide-react-native';
import { Header } from '../../src/components/common/Header';
import TopCropImage from '../../src/components/common/TopCropImage';
import BookingSuccessModal from '../../src/components/patient/BookingSuccessModal';
import colors from '../../src/theme/colors';
import { doctorService } from '../../src/services/api/doctorService';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import { appointmentService } from '../../src/services/api/appointmentService';
import useAuthStore from '../../src/store/useAuthStore';
import useDoctorBookingSlots, { formatMinTo12h, isSlotOpen } from '../../src/hooks/useDoctorBookingSlots';
import { openClinicCall, openClinicMap } from '../../src/utils/clinicActions';

const TABS = [
  { key: 'Find Doctors', label: 'Doctors', icon: Stethoscope },
  { key: 'Explore Clinics', label: 'Clinics', icon: Building2 },
  { key: 'My Appointments', label: 'My Visits', icon: Calendar },
];
const TAB_KEYS = TABS.map((t) => t.key);
const TERMINAL_STATUSES = ['COMPLETED', 'CANCELLED', 'NO_SHOW'];

const getIstTodayIso = () => {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

const getAptDateIso = (apt) => {
  const raw = apt?.appointmentDate || apt?.date || apt?.slotDate;
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw))) return String(raw);
  try {
    return new Date(raw).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    return String(raw).split('T')[0];
  }
};

const formatDisplayDate = (iso) => {
  if (!iso) return 'Scheduled';
  try {
    return new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
};

const getStatusBadgeStyle = (status) => {
  const s = String(status || '').toUpperCase();
  if (s === 'CONFIRMED' || s === 'COMPLETED') {
    return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' };
  }
  if (s === 'IN_QUEUE' || s === 'IN_CONSULTATION' || s === 'CHECKED_IN') {
    return { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' };
  }
  if (s === 'CANCELLED' || s === 'NO_SHOW') {
    return { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' };
  }
  return { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
};

export default function AppointmentsScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams();
  const { user, isAuthenticated } = useAuthStore();

  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(tab) ? tab : 'Find Doctors'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [mySubTab, setMySubTab] = useState('UPCOMING');

  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [queueMap, setQueueMap] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quick Booking Modal State
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [selectedChamberIdx, setSelectedChamberIdx] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState(getIstTodayIso());
  const [patientNameInput, setPatientNameInput] = useState('');
  const [patientPhoneInput, setPatientPhoneInput] = useState('');
  const [visitReasonInput, setVisitReasonInput] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingConfirmed, setBookingConfirmed] = useState(null);

  // Cancel Appointment Modal State
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const todayIso = useMemo(() => getIstTodayIso(), []);

  useEffect(() => {
    if (tab && TAB_KEYS.includes(tab)) {
      setActiveTab(tab);
    }
  }, [tab]);

  useEffect(() => {
    if (user) {
      setPatientNameInput((prev) => prev || user.fullName || user.name || '');
      setPatientPhoneInput((prev) => prev || user.phone || '');
    }
  }, [user]);

  const fetchQueuesForAppointments = useCallback(async (aptList) => {
    const activeToday = (aptList || []).filter((apt) => {
      const status = String(apt.status || '').toUpperCase();
      return !TERMINAL_STATUSES.includes(status) && apt.pharmacyDoctorId;
    });

    if (activeToday.length === 0) {
      setQueueMap({});
      return;
    }

    const uniqueKeys = new Map();
    activeToday.forEach((apt) => {
      const dateIso = getAptDateIso(apt) || getIstTodayIso();
      const key = `${apt.pharmacyDoctorId}_${dateIso}`;
      if (!uniqueKeys.has(key)) {
        uniqueKeys.set(key, { pharmacyDoctorId: apt.pharmacyDoctorId, date: dateIso });
      }
    });

    const nextMap = {};
    await Promise.all(
      Array.from(uniqueKeys.entries()).map(async ([key, params]) => {
        try {
          const res = await appointmentService.getLiveQueue(params.pharmacyDoctorId, params.date);
          if (res) nextMap[key] = res;
        } catch {}
      })
    );
    setQueueMap(nextMap);
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        setErrorMsg('');

        const [docsRes, pharmsRes] = await Promise.all([
          doctorService.getDoctors(),
          pharmacyService.getPharmacies(),
        ]);

        const docsList = Array.isArray(docsRes) ? docsRes.filter(Boolean) : [];
        const pharmsList = Array.isArray(pharmsRes) ? pharmsRes.filter(Boolean) : [];
        const clinicList = pharmsList.filter(
          (p) => p.hasClinicService || (p.doctorsCount && p.doctorsCount > 0) || p.isFeatured
        );

        setDoctors(docsList);
        setClinics(clinicList.length > 0 ? clinicList : pharmsList);

        if (isAuthenticated) {
          try {
            const apptsRes = await appointmentService.getAppointments();
            const list = Array.isArray(apptsRes) ? apptsRes : [];
            setAppointments(list);
            fetchQueuesForAppointments(list);
          } catch (aptErr) {
            console.warn('My Appointments fetch warning:', aptErr?.message);
            setAppointments([]);
          }
        } else {
          setAppointments([]);
          setQueueMap({});
        }
      } catch (e) {
        console.warn('Appointments load warning:', e?.message);
        setErrorMsg(e?.message || 'Unable to load directory right now.');
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, fetchQueuesForAppointments]
  );

  useFocusEffect(
    useCallback(() => {
      loadData(doctors.length > 0 || clinics.length > 0);
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  const specialties = useMemo(() => {
    const set = new Set(['All']);
    doctors.forEach((doc) => {
      (doc.specializations || [doc.specialization]).filter(Boolean).forEach((s) => set.add(s));
    });
    return Array.from(set);
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const matchesSpec =
        selectedSpecialty === 'All' ||
        (doc.specializations || [doc.specialization]).some((s) => s === selectedSpecialty);
      if (!matchesSpec) return false;
      if (!q) return true;
      return (
        String(doc.name || '').toLowerCase().includes(q) ||
        String(doc.specialization || '').toLowerCase().includes(q) ||
        String(doc.clinicName || '').toLowerCase().includes(q)
      );
    });
  }, [doctors, selectedSpecialty, searchQuery]);

  const filteredClinics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clinics.filter((c) => {
      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.address || '').toLowerCase().includes(q) ||
        String(c.area || '').toLowerCase().includes(q) ||
        String(c.city || '').toLowerCase().includes(q)
      );
    });
  }, [clinics, searchQuery]);

  const myCountsAndLists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const searched = appointments.filter((apt) => {
      if (!q) return true;
      const docName = (apt.doctorName || apt.pharmacyDoctor?.doctor?.fullName || '').toLowerCase();
      const clinicName = (apt.clinicName || apt.pharmacyDoctor?.pharmacy?.name || '').toLowerCase();
      const tokenStr = String(apt.tokenNumber || apt.token || '').toLowerCase();
      return docName.includes(q) || clinicName.includes(q) || tokenStr.includes(q);
    });

    const upcoming = searched.filter((apt) => {
      const st = String(apt.status || '').toUpperCase();
      const dIso = getAptDateIso(apt);
      return !TERMINAL_STATUSES.includes(st) && (!dIso || dIso >= todayIso);
    });

    const today = searched.filter((apt) => getAptDateIso(apt) === todayIso);

    const history = searched.filter((apt) => {
      const st = String(apt.status || '').toUpperCase();
      const dIso = getAptDateIso(apt);
      return TERMINAL_STATUSES.includes(st) || (dIso && dIso < todayIso);
    });

    return { UPCOMING: upcoming, TODAY: today, HISTORY: history };
  }, [appointments, searchQuery, todayIso]);

  const activeMyList = myCountsAndLists[mySubTab] || [];

  const openQuickBook = (doc) => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to book a doctor chamber slot.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    setBookingDoctor(doc);
    setSelectedChamberIdx(0);
    setSelectedDateIso(getIstTodayIso());
    setVisitReasonInput('');

    // Ensure full doctor chambers & schedules are hydrated from backend /doctors/:id
    if (doc?.id) {
      doctorService
        .getDoctorById(doc.id)
        .then((fullDoc) => {
          if (fullDoc && Array.isArray(fullDoc.pharmacies) && fullDoc.pharmacies.length > 0) {
            setBookingDoctor((curr) => (curr?.id === fullDoc.id ? fullDoc : curr));
          }
        })
        .catch(() => {});
    }
  };

  const selectedChamber = bookingDoctor?.pharmacies?.[selectedChamberIdx] || null;
  const {
    upcomingDays,
    daySessions,
    selectedSession,
    handleSelectSession,
    visibleTimeSlots,
    selectedSlot,
    setSelectedSlot,
    loadingSlots,
    waitingCount,
    nextSerialNumber,
    currentServingToken,
  } = useDoctorBookingSlots(selectedChamber, selectedDateIso, setSelectedDateIso);

  const handleConfirmBooking = async () => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to book an appointment.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    if (!bookingDoctor) return;
    const pharmacyDoctorId = selectedChamber?.id || bookingDoctor.pharmacyDoctorId;
    if (!pharmacyDoctorId) {
      Alert.alert('No Active Chamber', 'No active clinic schedule is linked for this doctor yet.');
      return;
    }
    if (!selectedSlot) {
      Alert.alert(
        'No Open Slot',
        'No open booking slot is available for this date. Please select another date or chamber.'
      );
      return;
    }
    if (!patientNameInput.trim()) {
      Alert.alert('Missing Details', 'Please enter the patient full name.');
      return;
    }

    setIsBooking(true);
    try {
      const slotLabel =
        selectedSession?.label ||
        `${formatMinTo12h(selectedSlot.startMinute)} - ${formatMinTo12h(selectedSlot.endMinute)}`;

      const apt = await appointmentService.bookAppointment({
        pharmacyDoctorId,
        date: selectedDateIso,
        slotId: selectedSlot.id,
        slotTime: slotLabel,
        startMinute: selectedSlot.startMinute,
        endMinute: selectedSlot.endMinute,
        reason:
          `${selectedSession ? `[${selectedSession.label}] ` : ''}${visitReasonInput.trim()}`.trim() ||
          undefined,
        patientName: patientNameInput.trim(),
        patientPhone: patientPhoneInput.trim() || undefined,
      });

      const assignedToken = apt?.tokenNumber || apt?.serialNumber || nextSerialNumber;
      const ph = selectedChamber?.pharmacy || {};
      const chamberAddr = [ph.line1, ph.landmark, ph.city, ph.state].filter(Boolean).join(', ');
      const feeNum =
        selectedChamber?.consultationFeePaise != null
          ? Math.round(Number(selectedChamber.consultationFeePaise) / 100)
          : bookingDoctor.fee || 0;

      const confirmedSnapshot = {
        id: apt?.id || `APT-${Date.now().toString().slice(-6)}`,
        tokenNumber: `#${assignedToken}`,
        estimatedWait: waitingCount > 0 ? `~${waitingCount * 10} mins` : 'Next in line',
        doctorName: bookingDoctor.name || bookingDoctor.fullName || 'Specialist Doctor',
        doctorSpecialization: bookingDoctor.specialization || 'Chamber Specialist',
        clinicName: ph.name || bookingDoctor.clinicName || 'Partner Chamber',
        clinicAddress: chamberAddr || bookingDoctor.clinicAddress || '',
        date: selectedDateIso,
        slotTime: slotLabel,
        patientName: patientNameInput.trim(),
        patientPhone: patientPhoneInput.trim(),
        fee: feeNum > 0 ? `₹${feeNum}` : 'At Clinic',
      };

      setBookingDoctor(null);
      setActiveTab('My Appointments');
      setMySubTab('UPCOMING');
      setBookingConfirmed(confirmedSnapshot);
      await loadData(true);
    } catch (err) {
      Alert.alert('Booking Failed', err?.response?.data?.message || err?.message || 'Unable to confirm slot.');
    } finally {
      setIsBooking(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await appointmentService.cancelAppointment(
        cancelTarget.id,
        cancelReason.trim() || 'Cancelled by patient'
      );
      setCancelTarget(null);
      setCancelReason('');
      await loadData(true);
      Alert.alert('Cancelled', 'Your appointment has been cancelled.');
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to cancel appointment.');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <View style={styles.root}>
      <Header />

      {/* Top Forest Banner & Navigation Segment Bar */}
      <View style={styles.headerTabsSurface}>
        <View style={styles.aptHeroBanner}>
          <View style={styles.aptHeroGlow} />
          <View style={styles.aptHeroTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.heroEyebrowRow}>
                <Stethoscope size={11} color="#FDE68A" />
                <Text style={styles.heroEyebrowTxt}>VERIFIED DOCTORS & CHAMBERS</Text>
              </View>
              <Text style={styles.heroTitle}>Doctors, Clinics & Visits</Text>
              <Text style={styles.heroSub}>
                {doctors.length} Specialists • {clinics.length} Clinics • Live Queue Tokens
              </Text>
            </View>
            <TouchableOpacity style={styles.heroRefreshBtn} onPress={onRefresh}>
              <RefreshCw size={15} color="#A7F3D0" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.tabBar}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            const badgeCount =
              t.key === 'My Appointments' ? myCountsAndLists.UPCOMING.length : 0;
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.85}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                onPress={() => {
                  setActiveTab(t.key);
                  setSearchQuery('');
                }}
              >
                <Icon size={14} color={isActive ? '#FFFFFF' : colors.textSecondary} />
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {t.label}
                </Text>
                {badgeCount > 0 && (
                  <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, isActive && styles.tabBadgeTextActive]}>
                      {badgeCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={styles.contentScroll}
        contentContainerStyle={styles.scrollPad}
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
        {/* Elevated Search Bar */}
        <View style={styles.searchCard}>
          <Search size={17} color={colors.forestPrimary} />
          <TextInput
            style={styles.searchInput}
            placeholder={
              activeTab === 'Find Doctors'
                ? 'Search doctors, specialties, chambers...'
                : activeTab === 'Explore Clinics'
                ? 'Search clinics, neighborhoods, cities...'
                : 'Search doctor, clinic, or token #'
            }
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Specialty Filter Strip */}
        {activeTab === 'Find Doctors' && specialties.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.specScroll}
            contentContainerStyle={styles.specScrollContent}
          >
            {specialties.map((spec) => {
              const isSelected = selectedSpecialty === spec;
              return (
                <TouchableOpacity
                  key={spec}
                  activeOpacity={0.8}
                  style={[styles.specChip, isSelected && styles.specChipActive]}
                  onPress={() => setSelectedSpecialty(spec)}
                >
                  <Text style={[styles.specText, isSelected && styles.specTextActive]}>
                    {spec}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {errorMsg ? (
          <View style={styles.emptyCard}>
            <AlertCircle size={30} color="#DC2626" />
            <Text style={styles.emptyTitle}>Directory Unavailable</Text>
            <Text style={styles.emptySub}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primarySolidBtn} onPress={() => loadData(false)}>
              <Text style={styles.primarySolidText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.centerNote}>Loading verified healthcare directory...</Text>
          </View>
        ) : activeTab === 'Find Doctors' ? (
          <View style={styles.listGap}>
            {filteredDoctors.length === 0 ? (
              <View style={styles.emptyCard}>
                <Stethoscope size={34} color={colors.forestPrimary} />
                <Text style={styles.emptyTitle}>No Doctors Found</Text>
                <Text style={styles.emptySub}>
                  Try another specialty chip or clear your search term.
                </Text>
              </View>
            ) : (
              filteredDoctors.map((doc) => {
                const hasClinic = Boolean(doc.hasClinic ?? (Array.isArray(doc.pharmacies) && doc.pharmacies.length > 0));
                const feeDisplay = hasClinic && Number(doc.fee) > 0 ? `₹${doc.fee}` : '';
                return (
                  <View key={doc.id} style={styles.card}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => router.push(`/doctors/${doc.id}`)}
                      style={styles.docTopRow}
                    >
                      {doc.avatar ? (
                        <View style={styles.docAvatarBox}>
                          <TopCropImage
                            source={{ uri: doc.avatar }}
                            style={{ width: '100%', height: '100%' }}
                          />
                        </View>
                      ) : (
                        <View style={styles.docAvatarFallback}>
                          <Stethoscope size={26} color={colors.forestPrimary} />
                        </View>
                      )}

                      <View style={styles.docHeaderBody}>
                        <View style={styles.docTitlePriceRow}>
                          <Text style={styles.docName} numberOfLines={1}>
                            {doc.name}
                          </Text>
                          {!!feeDisplay && (
                            <View style={styles.feePill}>
                              <Text style={styles.feePillText}>{feeDisplay}</Text>
                            </View>
                          )}
                        </View>

                        <Text style={styles.docDegree} numberOfLines={1}>
                          {doc.degree}
                        </Text>

                        <View style={styles.specTagPill}>
                          <Text style={styles.specTagText} numberOfLines={1}>
                            {doc.specialization}
                          </Text>
                        </View>

                        <View style={styles.docMetaRow}>
                          {Number(doc.experienceYears) > 0 && (
                            <View style={styles.metaChip}>
                              <UserCheck size={11} color={colors.forestPrimary} />
                              <Text style={styles.metaChipTxt}>
                                {doc.experienceYears} Yrs Exp
                              </Text>
                            </View>
                          )}
                          {doc.rating ? (
                            <View style={styles.metaChip}>
                              <Star size={11} color="#D97706" fill="#D97706" />
                              <Text style={styles.metaChipTxt}>{doc.rating}</Text>
                            </View>
                          ) : null}
                          {doc.isAvailableToday && (
                            <View style={styles.availTodayBadge}>
                              <View style={styles.availTodayDot} />
                              <Text style={styles.availTodayTxt}>Available Today</Text>
                            </View>
                          )}
                          {doc.isFeatured && (
                            <View style={styles.featuredBadge}>
                              <Text style={styles.featuredBadgeTxt}>Top Specialist</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>

                    {/* Chamber Strip */}
                    {hasClinic && (
                    <View style={styles.chamberBox}>
                      <View style={styles.chamberRow}>
                        <Building2 size={14} color={colors.forestPrimary} />
                        <Text style={styles.chamberTitle} numberOfLines={1}>
                          {doc.clinicName}
                          {doc.pharmacies?.length > 1
                            ? ` (+${doc.pharmacies.length - 1} more chambers)`
                            : ''}
                        </Text>
                      </View>
                      {!!doc.clinicAddress && (
                        <View style={styles.chamberRow}>
                          <MapPin size={12} color={colors.textSecondary} />
                          <Text style={styles.chamberAddr} numberOfLines={1}>
                            {doc.clinicAddress}
                          </Text>
                        </View>
                      )}
                      {(doc.availableDays?.length > 0 || doc.availableTime) && (
                        <View style={styles.chamberRow}>
                          <Clock size={12} color={colors.forestPrimary} />
                          <Text style={styles.chamberTime} numberOfLines={1}>
                            {doc.availableDays?.length > 0 ? `${doc.availableDays.join(', ')} ` : ''}
                            {doc.availableTime ? `• ${doc.availableTime}` : ''}
                          </Text>
                        </View>
                      )}
                    </View>
                    )}

                    {/* Equal-Width Action Footer */}
                    <View style={styles.dualBtnRow}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        style={styles.secondaryBtn}
                        onPress={() => router.push(`/doctors/${doc.id}`)}
                      >
                        <Text style={styles.secondaryBtnText}>View Profile</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.primarySolidBtn}
                        onPress={() => openQuickBook(doc)}
                      >
                        <Calendar size={14} color="#FFFFFF" />
                        <Text style={styles.primarySolidText}>
                          {isAuthenticated ? 'Book Slot' : 'Sign In to Book'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        ) : activeTab === 'Explore Clinics' ? (
          <View style={styles.listGap}>
            {filteredClinics.length === 0 ? (
              <View style={styles.emptyCard}>
                <Building2 size={34} color={colors.forestPrimary} />
                <Text style={styles.emptyTitle}>No Clinics Found</Text>
                <Text style={styles.emptySub}>Try searching with another city or clinic name.</Text>
              </View>
            ) : (
              filteredClinics.map((clinic) => (
                <TouchableOpacity
                  key={clinic.id}
                  style={styles.clinicCard}
                  activeOpacity={0.88}
                  onPress={() => router.push(`/pharmacies/${clinic.id}`)}
                >
                  <View style={styles.clinicBannerBox}>
                    {clinic.image ? (
                      <TopCropImage
                        source={{ uri: clinic.image }}
                        style={{ width: '100%', height: '100%' }}
                      />
                    ) : (
                      <View style={styles.clinicBannerFallback}>
                        <Building2 size={34} color={colors.forestPrimary} />
                      </View>
                    )}

                    <View
                      style={[
                        styles.clinicStatusBadge,
                        {
                          backgroundColor:
                            clinic.liveStatus === 'CLOSED'
                              ? 'rgba(220,38,38,0.92)'
                              : 'rgba(5,150,105,0.92)',
                        },
                      ]}
                    >
                      <Text style={styles.clinicStatusBadgeTxt}>
                        {clinic.liveStatus || 'OPEN'}
                      </Text>
                    </View>

                    {clinic.isPrimary && (
                      <View style={styles.clinicHubBadge}>
                        <ShieldCheck size={11} color="#FFFFFF" />
                        <Text style={styles.clinicHubBadgeTxt}>Main Hub</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.clinicCardBody}>
                    <Text style={styles.clinicTitle} numberOfLines={1}>
                      {clinic.name}
                    </Text>

                    <View style={styles.clinicPillsRow}>
                      {clinic.doctorsCount > 0 && (
                        <View style={styles.metaChip}>
                          <Stethoscope size={12} color={colors.forestPrimary} />
                          <Text style={styles.metaChipTxt}>
                            {clinic.doctorsCount} Doctor{clinic.doctorsCount > 1 ? 's' : ''}
                          </Text>
                        </View>
                      )}
                      {!!clinic.timing && (
                        <View style={styles.metaChip}>
                          <Clock size={12} color={colors.textSecondary} />
                          <Text style={styles.metaChipTxt}>{clinic.timing}</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.clinicActionPairRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openClinicCall(clinic)}
                        style={[styles.clinicContactBtn, styles.clinicCallBtn]}
                      >
                        <Phone size={13} color={colors.forestPrimary} />
                        <Text style={styles.clinicCallBtnTxt}>Call Clinic</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openClinicMap(clinic)}
                        style={[styles.clinicContactBtn, styles.clinicMapBtn]}
                      >
                        <MapPin size={13} color="#0369A1" />
                        <Text style={styles.clinicMapBtnTxt}>Open Map</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.clinicExploreBtn}>
                      <Text style={styles.clinicExploreBtnTxt}>
                        Explore Chambers & Doctors
                      </Text>
                      <ChevronRight size={15} color="#FFFFFF" />
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        ) : !isAuthenticated ? (
          <View style={styles.guestCard}>
            <View style={styles.guestIconBadge}>
              <Calendar size={30} color="#FDE68A" />
            </View>
            <Text style={styles.guestTitle}>Sign In to View Your Visits</Text>
            <Text style={styles.guestSub}>
              Track your live chamber token number, waiting queue position, and consultation history.
            </Text>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.guestCtaBtn}
              onPress={() => router.push('/(auth)/login')}
            >
              <Text style={styles.guestCtaText}>Sign In Now</Text>
              <ArrowRight size={15} color={colors.forestDark} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listGap}>
            {/* Sub-filter Segmented Control */}
            <View style={styles.subTabRow}>
              {[
                { key: 'UPCOMING', label: `Upcoming (${myCountsAndLists.UPCOMING.length})` },
                { key: 'TODAY', label: `Today (${myCountsAndLists.TODAY.length})` },
                { key: 'HISTORY', label: `History (${myCountsAndLists.HISTORY.length})` },
              ].map((st) => {
                const active = mySubTab === st.key;
                return (
                  <TouchableOpacity
                    key={st.key}
                    activeOpacity={0.85}
                    style={[styles.subTabChip, active && styles.subTabChipActive]}
                    onPress={() => setMySubTab(st.key)}
                  >
                    <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeMyList.length === 0 ? (
              <View style={styles.emptyCard}>
                <Calendar size={34} color={colors.forestPrimary} />
                <Text style={styles.emptyTitle}>No {mySubTab.toLowerCase()} visits</Text>
                <Text style={styles.emptySub}>
                  Book a verified doctor chamber slot to get a digital queue token.
                </Text>
                <TouchableOpacity
                  style={[styles.primarySolidBtn, { paddingHorizontal: 20, flex: 0 }]}
                  onPress={() => setActiveTab('Find Doctors')}
                >
                  <Text style={styles.primarySolidText}>Find a Doctor</Text>
                </TouchableOpacity>
              </View>
            ) : (
              activeMyList.map((apt) => {
                const st = String(apt.status || 'CONFIRMED').toUpperCase();
                const isTerminal = TERMINAL_STATUSES.includes(st);
                const badgeStyle = getStatusBadgeStyle(st);
                const dateIso = getAptDateIso(apt);
                const queueKey = apt.pharmacyDoctorId
                  ? `${apt.pharmacyDoctorId}_${dateIso || todayIso}`
                  : null;
                const liveQueue = queueKey ? queueMap[queueKey] : null;
                const nowServingRaw =
                  liveQueue?.nowServingToken ??
                  liveQueue?.currentTokenNumber ??
                  liveQueue?.currentToken ??
                  liveQueue?.servingToken ??
                  (apt.currentServingToken
                    ? String(apt.currentServingToken).replace(/^#/, '')
                    : null);
                const nowServing =
                  nowServingRaw != null && nowServingRaw !== '' ? nowServingRaw : null;
                const doctorName =
                  apt.doctorName ||
                  apt.pharmacyDoctor?.doctor?.fullName ||
                  apt.doctor?.fullName ||
                  'Doctor Consultation';
                const clinicName =
                  apt.clinicName ||
                  apt.pharmacyDoctor?.pharmacy?.name ||
                  apt.pharmacy?.name ||
                  'Medical Chamber';
                const clinicId =
                  apt.clinicId || apt.pharmacyDoctor?.pharmacy?.id || apt.pharmacy?.id;

                return (
                  <View key={apt.id} style={styles.card}>
                    <View style={styles.aptHeader}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.docName}>{doctorName}</Text>
                        <Text style={styles.chamberTitle}>{clinicName}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: badgeStyle.bg,
                            borderColor: badgeStyle.border,
                          },
                        ]}
                      >
                        <View style={[styles.statusDot, { backgroundColor: badgeStyle.text }]} />
                        <Text style={[styles.statusPillText, { color: badgeStyle.text }]}>
                          {st.replace(/_/g, ' ')}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.aptDatePill}>
                      <Calendar size={13} color={colors.forestPrimary} />
                      <Text style={styles.aptDateText}>{formatDisplayDate(dateIso)}</Text>
                      {!!(apt.slotTime || apt.timeSlot) && (
                        <>
                          <Text style={styles.dotSep}>•</Text>
                          <Clock size={13} color={colors.forestPrimary} />
                          <Text style={styles.aptDateText}>{apt.slotTime || apt.timeSlot}</Text>
                        </>
                      )}
                    </View>

                    {/* Dark Forest Boarding-Pass Live Queue Card */}
                    {!isTerminal && (
                      <View style={styles.queuePass}>
                        <View style={styles.queueCol}>
                          <Text style={styles.queuePassLabel}>YOUR TOKEN</Text>
                          <Text style={styles.queuePassToken}>
                            {apt.tokenNumber != null ? `#${apt.tokenNumber}` : 'Assigned'}
                          </Text>
                        </View>
                        <View style={styles.queuePassDivider} />
                        <View style={styles.queueCol}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Radio size={11} color="#6EE7B7" />
                            <Text style={styles.queuePassLabel}>NOW SERVING</Text>
                          </View>
                          <Text style={styles.queuePassNow}>
                            {nowServing != null ? `#${nowServing}` : 'Waiting'}
                          </Text>
                        </View>
                        {liveQueue?.estimatedWaitMins != null && (
                          <>
                            <View style={styles.queuePassDivider} />
                            <View style={styles.queueCol}>
                              <Text style={styles.queuePassLabel}>EST. WAIT</Text>
                              <Text style={styles.queuePassWait}>
                                ~{liveQueue.estimatedWaitMins}m
                              </Text>
                            </View>
                          </>
                        )}
                      </View>
                    )}

                    <View style={styles.dualBtnRow}>
                      {!isTerminal && (
                        <TouchableOpacity
                          style={styles.refreshBtn}
                          onPress={() => fetchQueuesForAppointments([apt])}
                        >
                          <RefreshCw size={13} color={colors.forestPrimary} />
                          <Text style={styles.refreshBtnText}>Refresh Queue</Text>
                        </TouchableOpacity>
                      )}
                      {clinicId && (
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          onPress={() => router.push(`/pharmacies/${clinicId}`)}
                        >
                          <Text style={styles.secondaryBtnText}>Clinic Info</Text>
                        </TouchableOpacity>
                      )}
                      {!isTerminal && (
                        <TouchableOpacity
                          style={styles.cancelBtn}
                          onPress={() => {
                            setCancelTarget(apt);
                            setCancelReason('');
                          }}
                        >
                          <Ban size={13} color="#DC2626" />
                          <Text style={styles.cancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* QUICK CHAMBER BOOKING MODAL */}
      <Modal
        visible={!!bookingDoctor}
        transparent
        animationType="slide"
        onRequestClose={() => !isBooking && setBookingDoctor(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => !isBooking && setBookingDoctor(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Book Chamber Slot</Text>
                <Text style={styles.modalSub}>{bookingDoctor?.name}</Text>
              </View>
              <TouchableOpacity
                onPress={() => !isBooking && setBookingDoctor(null)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 450 }} showsVerticalScrollIndicator={false}>
              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>1. Select Visiting Chamber</Text>
                {Array.isArray(bookingDoctor?.pharmacies) && bookingDoctor.pharmacies.length > 0 ? (
                  bookingDoctor.pharmacies.map((pd, idx) => {
                    const active = idx === selectedChamberIdx;
                    const ph = pd.pharmacy || {};
                    const addr = [ph.line1, ph.landmark, ph.city, ph.state].filter(Boolean).join(', ');
                    return (
                      <TouchableOpacity
                        key={pd.id || idx}
                        style={[styles.chamberOption, active && styles.chamberOptionActive]}
                        onPress={() => {
                          setSelectedChamberIdx(idx);
                        }}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.chamberName, active && styles.chamberNameActive]}>
                            {ph.name || 'Chamber'}
                          </Text>
                          {!!addr && (
                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                              {addr}
                            </Text>
                          )}
                        </View>
                        {pd.consultationFeePaise != null && Number(pd.consultationFeePaise) > 0 && (
                          <Text style={styles.chamberFee}>
                            ₹{Math.round(Number(pd.consultationFeePaise) / 100)}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })
                ) : (
                  <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: 'italic' }}>
                    No active chambers currently registered for this doctor.
                  </Text>
                )}
              </View>

              {Array.isArray(bookingDoctor?.pharmacies) && bookingDoctor.pharmacies.length > 0 && (
                <>
              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>2. Select Visit Date</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {upcomingDays.map((day) => {
                    const active = selectedDateIso === day.iso;
                    return (
                      <TouchableOpacity
                        key={day.iso}
                        disabled={!day.isAvailable}
                        style={[
                          styles.dayPill,
                          active && styles.dayPillActive,
                          !day.isAvailable && { opacity: 0.42 },
                        ]}
                        onPress={() => {
                          setSelectedDateIso(day.iso);
                        }}
                      >
                        <Text style={[styles.dayPillTop, active && styles.dayPillTextActive]}>
                          {day.label}
                        </Text>
                        <Text style={[styles.dayPillDate, active && styles.dayPillTextActive]}>
                          {day.dateNum}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>3. Consultation Slot & Timing</Text>
                {loadingSlots ? (
                  <View style={{ paddingVertical: 14, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color={colors.forestPrimary} />
                  </View>
                ) : (
                  <>
                    {daySessions.length > 0 && (
                      <View style={[styles.slotGrid, { marginBottom: 8 }]}>
                        {daySessions.map((sess, i) => {
                          const active = selectedSession?.id === sess.id;
                          return (
                            <TouchableOpacity
                              key={sess.id || i}
                              style={[styles.slotChip, active && styles.slotChipActive]}
                              onPress={() => handleSelectSession(sess)}
                            >
                              <Text style={[styles.slotChipText, active && styles.slotChipTextActive]}>
                                Slot {i + 1}: {sess.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}

                    {visibleTimeSlots.length > 0 && (
                      <View style={styles.slotGrid}>
                        {visibleTimeSlots.map((slot, i) => {
                          const open = isSlotOpen(slot);
                          const active = selectedSlot?.id === slot.id;
                          const label =
                            slot.startTimeFormatted && slot.endTimeFormatted
                              ? `${slot.startTimeFormatted} - ${slot.endTimeFormatted}`
                              : `${formatMinTo12h(slot.startMinute)} - ${formatMinTo12h(slot.endMinute)}`;
                          return (
                            <TouchableOpacity
                              key={slot.id || i}
                              disabled={!open}
                              style={[
                                styles.slotChip,
                                active && styles.slotChipActive,
                                !open && { opacity: 0.45 },
                              ]}
                              onPress={() => setSelectedSlot(slot)}
                            >
                              <Text style={[styles.slotChipText, active && styles.slotChipTextActive]}>
                                {label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}

                    {selectedSlot ? (
                      <View style={styles.modalQueueBar}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ticket size={14} color={colors.forestPrimary} />
                          <Text style={styles.modalQueueSerial}>
                            Next Serial #{nextSerialNumber}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Text style={styles.modalQueueMeta}>
                            Now: {currentServingToken ? `#${currentServingToken}` : '—'}
                          </Text>
                          <Text style={styles.modalQueueMeta}>
                            In Queue: {waitingCount}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <Text style={styles.closedSlotHint}>
                        No open slots for {selectedDateIso}. Please select another date.
                      </Text>
                    )}
                  </>
                )}
              </View>

              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>Patient Name *</Text>
                <TextInput
                  style={styles.modalInput}
                  value={patientNameInput}
                  onChangeText={setPatientNameInput}
                  placeholder="Enter patient full name"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>Contact Phone</Text>
                <TextInput
                  style={styles.modalInput}
                  value={patientPhoneInput}
                  onChangeText={setPatientPhoneInput}
                  placeholder="10-digit mobile number"
                  keyboardType="phone-pad"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              <View style={styles.modalField}>
                <Text style={styles.fieldLabel}>Symptoms / Visit Reason (Optional)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={visitReasonInput}
                  onChangeText={setVisitReasonInput}
                  placeholder="e.g. Fever & cough since 2 days"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
                </>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.confirmBookingBtn,
                (isBooking || !selectedSlot) && styles.disabledBtn,
              ]}
              onPress={handleConfirmBooking}
              disabled={isBooking || !selectedSlot}
            >
              {isBooking ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBookingText}>Confirm Appointment</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <BookingSuccessModal
        visible={Boolean(bookingConfirmed)}
        booking={bookingConfirmed}
        onClose={() => setBookingConfirmed(null)}
        onViewAppointments={() => {
          setBookingConfirmed(null);
          setActiveTab('My Appointments');
          setMySubTab('UPCOMING');
        }}
      />

      {/* CANCEL APPOINTMENT MODAL */}
      <Modal
        visible={!!cancelTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !isCancelling && setCancelTarget(null)}
      >
        <View style={styles.modalOverlayCenter}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !isCancelling && setCancelTarget(null)}
          />
          <View style={styles.dialogCard}>
            <View style={styles.dialogTitleRow}>
              <AlertCircle size={20} color="#DC2626" />
              <Text style={styles.dialogTitle}>Cancel Appointment</Text>
            </View>
            <Text style={styles.dialogDesc}>
              Are you sure you want to cancel your appointment with{' '}
              <Text style={{ fontWeight: '700' }}>
                {cancelTarget?.doctorName ||
                  cancelTarget?.pharmacyDoctor?.doctor?.fullName ||
                  'this doctor'}
              </Text>
              ?
            </Text>
            <TextInput
              style={styles.modalInput}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Reason for cancellation (optional)"
              placeholderTextColor={colors.textSecondary}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={styles.dialogKeepBtn}
                onPress={() => setCancelTarget(null)}
                disabled={isCancelling}
              >
                <Text style={styles.dialogKeepText}>Keep Slot</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, isCancelling && styles.disabledBtn]}
                onPress={handleConfirmCancel}
                disabled={isCancelling}
              >
                <Text style={styles.dialogCancelText}>
                  {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surfaceBg,
  },
  headerTabsSurface: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
    gap: 10,
  },
  aptHeroBanner: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 14,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  aptHeroGlow: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  aptHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  heroEyebrowTxt: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 11.5,
    color: '#D1FAE5',
    marginTop: 2,
  },
  heroRefreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCard: {
    overflow: 'hidden',
    backgroundColor: colors.forestDark,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  guestIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    fontSize: 18.5,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  guestSub: {
    fontSize: 12.5,
    color: '#D1FAE5',
    textAlign: 'center',
    lineHeight: 18,
  },
  guestCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FCD34D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 13,
    marginTop: 4,
  },
  guestCtaText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#EDF4EF',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 11,
  },
  tabBtnActive: {
    backgroundColor: colors.forestPrimary,
    elevation: 2,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  tabBadge: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tabBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  tabBadgeTextActive: {
    color: '#FFFFFF',
  },
  contentScroll: {
    flex: 1,
  },
  scrollPad: {
    padding: 14,
    paddingBottom: 36,
    gap: 12,
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: '#DCE8E0',
    gap: 9,
    elevation: 1,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textMain,
  },
  specScroll: {
    marginBottom: 2,
  },
  specScrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  specChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E6DC',
  },
  specChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  specText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  specTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  listGap: {
    gap: 14,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 10,
  },
  centerNote: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#DCE8E0',
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  emptySub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 12,
    elevation: 2,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  docTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  docAvatarBox: {
    width: 68,
    height: 76,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#CFE5D6',
  },
  docAvatarFallback: {
    width: 68,
    height: 76,
    borderRadius: 14,
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#CFE5D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docHeaderBody: {
    flex: 1,
    gap: 4,
  },
  docTitlePriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docName: {
    fontSize: 15.5,
    fontWeight: '900',
    color: colors.forestDark,
    flex: 1,
  },
  feePill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  feePillText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#065F46',
  },
  docDegree: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  specTagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F0F9F3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  specTagText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  docMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  availTodayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  availTodayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  availTodayTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  metaChipTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  featuredBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  featuredBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
  },
  chamberBox: {
    backgroundColor: '#F6FAF7',
    borderWidth: 1,
    borderColor: '#E1EFE6',
    borderRadius: 12,
    padding: 11,
    gap: 5,
  },
  chamberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  chamberTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
    flex: 1,
  },
  chamberAddr: {
    fontSize: 11.5,
    color: colors.textSecondary,
    flex: 1,
  },
  chamberTime: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.forestPrimary,
    flex: 1,
  },
  dualBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    backgroundColor: '#FFFFFF',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  primarySolidBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.forestPrimary,
  },
  primarySolidText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  clinicCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    elevation: 2,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  clinicBannerBox: {
    height: 148,
    width: '100%',
    backgroundColor: '#EAF6ED',
    position: 'relative',
  },
  clinicBannerFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clinicStatusBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  clinicStatusBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  clinicHubBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(6,78,59,0.92)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  clinicHubBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  clinicCardBody: {
    padding: 14,
    gap: 8,
  },
  clinicTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestDark,
  },
  clinicPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  clinicExploreBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  clinicExploreBtnTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  clinicActionPairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  clinicContactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  clinicCallBtn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  clinicCallBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  clinicMapBtn: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  clinicMapBtnTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369A1',
  },
  modalQueueBar: {
    marginTop: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalQueueSerial: {
    fontSize: 12.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  modalQueueMeta: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  closedSlotHint: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  subTabRow: {
    flexDirection: 'row',
    backgroundColor: '#E5EFE8',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  subTabChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  subTabChipActive: {
    backgroundColor: colors.forestPrimary,
  },
  subTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  subTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  aptHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  aptDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: '#F6FAF7',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  aptDateText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  dotSep: {
    color: colors.textSecondary,
    fontWeight: '700',
  },
  queuePass: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064E3B',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  queueCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  queuePassDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  queuePassLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 0.4,
  },
  queuePassToken: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  queuePassNow: {
    fontSize: 17,
    fontWeight: '900',
    color: '#6EE7B7',
  },
  queuePassWait: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FDE68A',
  },
  refreshBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  cancelBtn: {
    flex: 0.9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#DC2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  modalSub: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.forestPrimary,
  },
  modalCloseBtn: {
    padding: 6,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 16,
  },
  modalField: {
    marginBottom: 14,
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  chamberOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
  },
  chamberOptionActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: '#ECFDF5',
  },
  chamberName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMain,
  },
  chamberNameActive: {
    color: colors.forestDark,
  },
  chamberFee: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  dayPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
    marginRight: 8,
    alignItems: 'center',
  },
  dayPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  dayPillTop: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  dayPillDate: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  dayPillTextActive: {
    color: '#FFFFFF',
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
  },
  slotChipActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  slotChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMain,
  },
  slotChipTextActive: {
    color: '#FFFFFF',
  },
  modalInput: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textMain,
  },
  confirmBookingBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmBookingText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  dialogTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#991B1B',
  },
  dialogDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  dialogKeepBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
  },
  dialogKeepText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMain,
  },
  dialogCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#DC2626',
  },
  dialogCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
