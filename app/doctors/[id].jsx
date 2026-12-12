import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Star,
  Clock,
  MapPin,
  Calendar,
  CheckCircle2,
  Stethoscope,
  Building2,
  UserCheck,
  AlertCircle,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import TopCropImage from '../../src/components/common/TopCropImage';
import { doctorService } from '../../src/services/api/doctorService';
import { appointmentService } from '../../src/services/api/appointmentService';
import useAuthStore from '../../src/store/useAuthStore';

const formatMinTo12h = (mins) => {
  const n = Number(mins);
  if (!Number.isFinite(n)) return '';
  const h24 = Math.floor(n / 60) % 24;
  const m = n % 60;
  const p = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${p}`;
};

const buildNextDays = (count = 7) => {
  const days = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    days.push({
      iso,
      dayOfWeek: d.getDay(),
      label:
        i === 0
          ? 'Today'
          : i === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dateNum: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    });
  }
  return days;
};

export default function DoctorProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuthStore();

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedChamberIdx, setSelectedChamberIdx] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState(() => buildNextDays(1)[0].iso);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [reason, setReason] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookedToken, setBookedToken] = useState(null);

  const upcomingDays = useMemo(() => buildNextDays(7), []);

  useEffect(() => {
    if (user) {
      setPatientName((prev) => prev || user.fullName || user.name || '');
      setPatientPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    doctorService
      .getDoctorById(id)
      .then((doc) => {
        setDoctor(doc || null);
      })
      .catch(() => setDoctor(null))
      .finally(() => setLoading(false));
  }, [id]);

  const chambers = Array.isArray(doctor?.pharmacies) ? doctor.pharmacies : [];
  const activeChamber = chambers[selectedChamberIdx] || null;
  const chamberSchedules = useMemo(() => {
    if (!activeChamber?.schedules) return [];
    const chosenDay = upcomingDays.find((d) => d.iso === selectedDateIso);
    const active = activeChamber.schedules.filter((s) => s?.isActive !== false);
    if (!chosenDay) return active;
    const matched = active.filter((s) => Number(s.dayOfWeek) === chosenDay.dayOfWeek);
    return matched.length > 0 ? matched : active;
  }, [activeChamber, selectedDateIso, upcomingDays]);

  const activeFee =
    activeChamber?.consultationFeePaise != null
      ? Math.round(Number(activeChamber.consultationFeePaise) / 100)
      : doctor?.fee || 0;

  const handleBook = async () => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to book a chamber token.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    const pdId = activeChamber?.id || doctor?.pharmacyDoctorId;
    if (!pdId) {
      Alert.alert('Chamber Notice', 'No active clinic schedule is linked for this doctor yet.');
      return;
    }
    if (!patientName.trim()) {
      Alert.alert('Required', 'Please enter patient full name.');
      return;
    }

    setIsBooking(true);
    try {
      const sched = selectedSchedule || chamberSchedules[0] || null;
      const slotLabel = sched
        ? `${formatMinTo12h(sched.startMinute)} - ${formatMinTo12h(sched.endMinute)}`
        : doctor?.nextAvailableSlot || undefined;

      const apt = await appointmentService.bookAppointment({
        pharmacyDoctorId: pdId,
        date: selectedDateIso,
        slotId: sched?.id,
        slotTime: slotLabel,
        startMinute: sched?.startMinute,
        endMinute: sched?.endMinute,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        reason: reason.trim() || undefined,
      });

      setBookedToken(apt?.tokenNumber || apt?.serialNumber || 'Confirmed');
      setBookingSuccess(true);
    } catch (e) {
      Alert.alert(
        'Booking Error',
        e?.response?.data?.message || e?.message || 'Could not confirm appointment.'
      );
    } finally {
      setIsBooking(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={styles.stateCenter}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.stateText}>Loading doctor profile...</Text>
        </View>
      </View>
    );
  }

  if (!doctor) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={styles.stateCenter}>
          <AlertCircle size={38} color="#DC2626" />
          <Text style={styles.stateHeading}>Doctor Not Found</Text>
          <Text style={styles.stateText}>This specialist profile could not be loaded.</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.fallbackBackBtn}>
            <Text style={styles.fallbackBackText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const availableDays = Array.isArray(doctor.availableDays) ? doctor.availableDays : [];

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        {/* Doctor Main Card */}
        <View style={styles.doctorCard}>
          {doctor.avatar ? (
            <View style={styles.doctorAvatar}>
              <TopCropImage
                source={{ uri: doctor.avatar }}
                style={{ width: '100%', height: '100%' }}
              />
            </View>
          ) : (
            <View style={styles.doctorAvatarFallback}>
              <Stethoscope size={36} color={colors.forestPrimary} />
            </View>
          )}
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={styles.doctorSpecialty}>{doctor.specialization}</Text>
          <Text style={styles.doctorDegree}>{doctor.degree}</Text>

          <View style={styles.metaRow}>
            {doctor.rating ? (
              <View style={styles.ratingBadge}>
                <Star size={13} color="#F59E0B" fill="#F59E0B" />
                <Text style={styles.ratingText}>{doctor.rating}</Text>
              </View>
            ) : null}
            {Number(doctor.experienceYears) > 0 && (
              <View style={styles.expBadge}>
                <UserCheck size={12} color={colors.forestPrimary} />
                <Text style={styles.expText}>{doctor.experienceYears} Years Exp.</Text>
              </View>
            )}
          </View>
        </View>

        {/* Chamber Selector & Address */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>Select Consultation Chamber</Text>
          {chambers.length > 0 ? (
            <View style={{ gap: 8 }}>
              {chambers.map((ch, idx) => {
                const selected = idx === selectedChamberIdx;
                const ph = ch.pharmacy || {};
                const addr = [ph.line1, ph.city, ph.state].filter(Boolean).join(', ');
                return (
                  <TouchableOpacity
                    key={ch.id || idx}
                    style={[styles.chamberTile, selected && styles.chamberTileActive]}
                    onPress={() => {
                      setSelectedChamberIdx(idx);
                      setSelectedSchedule(null);
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Building2 size={14} color={colors.forestPrimary} />
                        <Text style={styles.clinicName} numberOfLines={1}>
                          {ph.name || 'Medical Chamber'}
                        </Text>
                      </View>
                      {ch.consultationFeePaise != null && (
                        <Text style={styles.chamberFeeText}>
                          ₹{Math.round(Number(ch.consultationFeePaise) / 100)}
                        </Text>
                      )}
                    </View>
                    {!!addr && <Text style={styles.clinicAddress}>{addr}</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={styles.clinicRow}>
              <MapPin size={18} color={colors.forestPrimary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.clinicName}>{doctor.clinicName}</Text>
                {!!doctor.clinicAddress && (
                  <Text style={styles.clinicAddress}>{doctor.clinicAddress}</Text>
                )}
              </View>
            </View>
          )}
        </View>

        {/* Visit Date & Session Selection */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>Choose Date & Chamber Session</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 12 }}
          >
            {upcomingDays.map((day) => {
              const active = selectedDateIso === day.iso;
              return (
                <TouchableOpacity
                  key={day.iso}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                  onPress={() => {
                    setSelectedDateIso(day.iso);
                    setSelectedSchedule(null);
                  }}
                >
                  <Text style={[styles.dayPillTop, active && { color: '#FFFFFF' }]}>
                    {day.label}
                  </Text>
                  <Text style={[styles.dayPillDate, active && { color: '#FFFFFF' }]}>
                    {day.dateNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {chamberSchedules.length > 0 ? (
            <View style={styles.daysRow}>
              {chamberSchedules.map((s, idx) => {
                const active = selectedSchedule?.id === s.id || (!selectedSchedule && idx === 0);
                return (
                  <TouchableOpacity
                    key={s.id || idx}
                    style={[styles.slotChip, active && styles.slotChipActive]}
                    onPress={() => setSelectedSchedule(s)}
                  >
                    <Text style={[styles.slotChipTxt, active && { color: '#FFFFFF' }]}>
                      {formatMinTo12h(s.startMinute)} - {formatMinTo12h(s.endMinute)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <>
              {!!doctor.availableTime && (
                <View style={styles.scheduleRow}>
                  <Clock size={16} color={colors.forestPrimary} />
                  <Text style={styles.scheduleText}>{doctor.availableTime}</Text>
                </View>
              )}
              {availableDays.length > 0 && (
                <View style={styles.daysRow}>
                  {availableDays.map((day, idx) => (
                    <View key={idx} style={styles.dayChip}>
                      <Text style={styles.dayText}>{day}</Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>

        {/* Patient Info for Token */}
        <View style={styles.infoCard}>
          <Text style={styles.cardHeading}>Patient Information</Text>
          <TextInput
            style={styles.input}
            value={patientName}
            onChangeText={setPatientName}
            placeholder="Patient Full Name *"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={styles.input}
            value={patientPhone}
            onChangeText={setPatientPhone}
            placeholder="Mobile Number"
            keyboardType="phone-pad"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { marginBottom: 0 }]}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason / Symptoms (optional)"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        {!!doctor.about && (
          <View style={styles.infoCard}>
            <Text style={styles.cardHeading}>About Specialist</Text>
            <Text style={styles.aboutText}>{doctor.about}</Text>
          </View>
        )}
      </ScrollView>

      {/* Bottom Booking Action */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View>
          <Text style={styles.feeLabel}>Consultation Fee</Text>
          <Text style={styles.feeVal}>{activeFee > 0 ? `₹${activeFee}` : 'At Clinic'}</Text>
        </View>

        {bookingSuccess ? (
          <TouchableOpacity
            onPress={() => router.replace('/(patient)/appointments?tab=My%20Appointments')}
            style={styles.bookedBtn}
          >
            <CheckCircle2 size={16} color="#FFFFFF" />
            <Text style={styles.bookedBtnText}>
              Token #{bookedToken} (Track Queue)
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handleBook}
            disabled={isBooking}
            style={[styles.bookActionBtn, isBooking && { opacity: 0.65 }]}
          >
            {isBooking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Calendar size={16} color="#FFFFFF" />
                <Text style={styles.bookActionText}>Book Chamber Token</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  stateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: colors.surfaceBg,
  },
  stateHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
  },
  stateText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fallbackBackBtn: {
    marginTop: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  fallbackBackText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
    backgroundColor: colors.surfaceBg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  doctorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  doctorAvatar: {
    width: 96,
    height: 96,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 12,
    backgroundColor: '#EAF6ED',
  },
  doctorAvatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 22,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  doctorName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
    textAlign: 'center',
  },
  doctorSpecialty: {
    fontSize: 13,
    color: colors.forestPrimary,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  doctorDegree: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A16207',
  },
  expBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  expText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 10,
  },
  chamberTile: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  chamberTileActive: {
    backgroundColor: '#ECFDF5',
    borderColor: colors.forestPrimary,
    borderWidth: 1.5,
  },
  chamberFeeText: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.forestPrimary,
  },
  clinicRow: {
    flexDirection: 'row',
    gap: 10,
  },
  clinicName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
    flex: 1,
  },
  clinicAddress: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  dayPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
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
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  scheduleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  slotChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  slotChipTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  dayChip: {
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  dayText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.textMain,
    marginBottom: 9,
  },
  aboutText: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 8,
  },
  feeLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  feeVal: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  bookActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
  },
  bookActionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  bookedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16875B',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
  },
  bookedBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
