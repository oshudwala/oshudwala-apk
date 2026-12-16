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
  Ticket,
  Radio,
  Users,
  LogIn,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import TopCropImage from '../../src/components/common/TopCropImage';
import BookingSuccessModal from '../../src/components/patient/BookingSuccessModal';
import { doctorService } from '../../src/services/api/doctorService';
import { appointmentService } from '../../src/services/api/appointmentService';
import useAuthStore from '../../src/store/useAuthStore';
import useDoctorBookingSlots, { formatMinTo12h, isSlotOpen } from '../../src/hooks/useDoctorBookingSlots';

export default function DoctorProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuthStore();

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedChamberIdx, setSelectedChamberIdx] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [reason, setReason] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookedToken, setBookedToken] = useState(null);
  const [bookingConfirmed, setBookingConfirmed] = useState(null);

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

  const {
    upcomingDays,
    daySessions,
    selectedSession,
    handleSelectSession,
    slots,
    visibleTimeSlots,
    selectedSlot,
    setSelectedSlot,
    loadingSlots,
    waitingCount,
    nextSerialNumber,
    currentServingToken,
    refreshSlotsAndQueue,
  } = useDoctorBookingSlots(activeChamber, selectedDateIso, setSelectedDateIso);

  const activeFee =
    activeChamber?.consultationFeePaise != null
      ? Math.round(Number(activeChamber.consultationFeePaise) / 100)
      : doctor?.fee || 0;

  const handleBook = async () => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to book a doctor appointment.', [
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
    if (!selectedDateIso) {
      Alert.alert('Select Date', 'Please choose an appointment date.');
      return;
    }
    if (!selectedSlot) {
      Alert.alert(
        'No Open Slot',
        'Queue or booking slots are closed for this date. Please pick another date or time slot.'
      );
      return;
    }
    if (!patientName.trim()) {
      Alert.alert('Required', 'Please enter patient full name.');
      return;
    }

    setIsBooking(true);
    try {
      const slotLabel =
        selectedSession?.label ||
        `${formatMinTo12h(selectedSlot.startMinute)} - ${formatMinTo12h(selectedSlot.endMinute)}`;

      const apt = await appointmentService.bookAppointment({
        pharmacyDoctorId: pdId,
        date: selectedDateIso,
        slotId: selectedSlot.id,
        slotTime: slotLabel,
        startMinute: selectedSlot.startMinute,
        endMinute: selectedSlot.endMinute,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        reason: `${selectedSession ? `[${selectedSession.label}] ` : ''}${reason.trim()}`.trim() || undefined,
      });

      const assignedToken = apt?.tokenNumber || apt?.serialNumber || nextSerialNumber;
      const ph = activeChamber?.pharmacy || {};
      const chamberAddr = [ph.line1, ph.landmark, ph.city, ph.state].filter(Boolean).join(', ');
      setBookedToken(assignedToken);
      setBookingSuccess(true);
      setBookingConfirmed({
        id: apt?.id || `APT-${Date.now().toString().slice(-6)}`,
        tokenNumber: `#${assignedToken}`,
        estimatedWait: waitingCount > 0 ? `~${waitingCount * 10} mins` : 'Next in line',
        doctorName: doctor.name || doctor.fullName || 'Specialist Doctor',
        doctorSpecialization: doctor.specialization || 'Chamber Specialist',
        clinicName: ph.name || doctor.clinicName || 'Partner Health Chamber',
        clinicAddress: chamberAddr || doctor.clinicAddress || '',
        date: selectedDateIso,
        slotTime: slotLabel,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        fee: activeFee > 0 ? `₹${activeFee}` : 'At Clinic',
      });
      refreshSlotsAndQueue(false);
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

        {/* Step 1: Select Visiting Chamber (matches WebApp BookAppointmentPage) */}
        <View style={styles.infoCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.cardHeading, { marginBottom: 0 }]}>
              1. Select Visiting Chamber
            </Text>
            {chambers.length > 1 && (
              <View style={styles.liveBadge}>
                <Text style={styles.liveBadgeTxt}>{chambers.length} Locations</Text>
              </View>
            )}
          </View>

          {chambers.length === 0 ? (
            <Text style={[styles.clinicAddress, { marginTop: 10, fontStyle: 'italic' }]}>
              No active chambers currently registered for this doctor.
            </Text>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {chambers.map((ch, idx) => {
                const selected = idx === selectedChamberIdx;
                const ph = ch.pharmacy || {};
                const addr = [ph.line1, ph.landmark, ph.city, ph.state].filter(Boolean).join(', ');
                const feeNum =
                  ch.consultationFeePaise != null
                    ? Math.round(Number(ch.consultationFeePaise) / 100)
                    : null;
                return (
                  <TouchableOpacity
                    key={ch.id || idx}
                    activeOpacity={0.85}
                    onPress={() => setSelectedChamberIdx(idx)}
                    style={[styles.chamberTile, selected && styles.chamberTileActive]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Building2 size={14} color={colors.forestPrimary} />
                        <Text style={styles.clinicName} numberOfLines={1}>
                          {ph.name || 'Partner Health Chamber'}
                        </Text>
                      </View>
                      {feeNum != null && feeNum > 0 && (
                        <Text style={styles.chamberFeeText}>₹{feeNum}</Text>
                      )}
                    </View>
                    {!!addr && (
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 3 }}>
                        <MapPin size={12} color={colors.forestPrimary} style={{ marginTop: 2 }} />
                        <Text style={[styles.clinicAddress, { flex: 1 }]}>{addr}</Text>
                      </View>
                    )}
                    {!!ph.phone && (
                      <Text style={[styles.clinicAddress, { marginTop: 2 }]}>
                        Phone: {ph.phone}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {chambers.length > 0 && (
          <>
            {/* Step 2: Select Appointment Date (14-Day Live Schedule Calendar) */}
            <View style={styles.infoCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.cardHeading, { marginBottom: 0 }]}>2. Select Appointment Date</Text>
                <Text style={styles.scheduleSyncNote}>Live schedule</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 10 }}
              >
                {upcomingDays.map((day) => {
                  const active = selectedDateIso === day.iso;
                  return (
                    <TouchableOpacity
                      key={day.iso}
                      disabled={!day.isAvailable}
                      style={[
                        styles.dayPill,
                        active && styles.dayPillActive,
                        !day.isAvailable && styles.dayPillDisabled,
                      ]}
                      onPress={() => {
                        setSelectedDateIso(day.iso);
                      }}
                    >
                      <Text style={[styles.dayPillTop, active && { color: '#FFFFFF' }]}>
                        {day.label}
                      </Text>
                      <Text style={[styles.dayPillDate, active && { color: '#FFFFFF' }]}>
                        {day.dateNum}
                      </Text>
                      {!day.isAvailable && (
                        <Text style={styles.dayOffTag}>Off</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Step 3: Select Consultation Session, Time Slot & Live Queue Status */}
            <View style={styles.infoCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.cardHeading, { marginBottom: 0 }]}>
                  3. Slot, Timing & Live Queue
                </Text>
                {loadingSlots ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <ActivityIndicator size="small" color={colors.forestPrimary} />
                    <Text style={styles.scheduleSyncNote}>Syncing...</Text>
                  </View>
                ) : (
                  <View style={styles.liveBadge}>
                    <Radio size={11} color="#047857" />
                    <Text style={styles.liveBadgeTxt}>Live Sync</Text>
                  </View>
                )}
              </View>

              {loadingSlots ? (
                <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={colors.forestPrimary} />
                  <Text style={[styles.scheduleSyncNote, { marginTop: 6 }]}>
                    Fetching doctor consultation timings & available tokens...
                  </Text>
                </View>
              ) : (
                <>
                  {daySessions.length > 0 && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={styles.subFieldLabel}>Consultation Sessions ({selectedDateIso})</Text>
                      <View style={styles.daysRow}>
                        {daySessions.map((sess, idx) => {
                          const active = selectedSession?.id === sess.id;
                          return (
                            <TouchableOpacity
                              key={sess.id || idx}
                              style={[styles.slotChip, active && styles.slotChipActive]}
                              onPress={() => handleSelectSession(sess)}
                            >
                              <Text style={[styles.slotChipTxt, active && { color: '#FFFFFF' }]}>
                                Slot {idx + 1}: {sess.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {visibleTimeSlots.length > 0 && (
                    <View style={{ marginTop: 12 }}>
                      <Text style={styles.subFieldLabel}>Available Time Windows</Text>
                      <View style={styles.daysRow}>
                        {visibleTimeSlots.map((slot, idx) => {
                          const open = isSlotOpen(slot);
                          const active = selectedSlot?.id === slot.id;
                          const label =
                            slot.startTimeFormatted && slot.endTimeFormatted
                              ? `${slot.startTimeFormatted} - ${slot.endTimeFormatted}`
                              : `${formatMinTo12h(slot.startMinute)} - ${formatMinTo12h(slot.endMinute)}`;
                          const rem =
                            slot.availableCapacity != null
                              ? slot.availableCapacity
                              : Math.max(0, Number(slot.capacity || 0) - Number(slot.bookedCount || 0));
                          return (
                            <TouchableOpacity
                              key={slot.id || idx}
                              disabled={!open}
                              style={[
                                styles.timeWindowPill,
                                active && styles.slotChipActive,
                                !open && { opacity: 0.45, backgroundColor: '#F1F5F9' },
                              ]}
                              onPress={() => setSelectedSlot(slot)}
                            >
                              <Clock size={12} color={active ? '#FFFFFF' : colors.forestPrimary} />
                              <Text style={[styles.slotChipTxt, active && { color: '#FFFFFF' }]}>
                                {label}
                              </Text>
                              <Text style={[styles.capTag, active && { color: '#D1FAE5' }]}>
                                {open ? `(${rem} left)` : '(Full)'}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {!selectedSlot ? (
                    <View style={styles.closedQueueCard}>
                      <Ticket size={24} color="#64748B" />
                      <Text style={styles.closedQueueTitle}>No open slots on {selectedDateIso}</Text>
                      <Text style={styles.closedQueueSub}>
                        Select another date above to view open consultation timings for this chamber.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.liveQueueRow}>
                      <View style={styles.queueStatMain}>
                        <Text style={styles.queueStatMainLabel}>YOUR SERIAL</Text>
                        <Text style={styles.queueStatMainVal}>#{nextSerialNumber}</Text>
                      </View>
                      <View style={styles.queueStatLight}>
                        <Text style={styles.queueStatLightLabel}>NOW SERVING</Text>
                        <Text style={styles.queueStatLightVal}>
                          {currentServingToken ? `#${currentServingToken}` : '—'}
                        </Text>
                      </View>
                      <View style={styles.queueStatLight}>
                        <Text style={styles.queueStatLightLabel}>IN QUEUE</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                          <Users size={13} color={colors.forestPrimary} />
                          <Text style={styles.queueStatLightVal}>{waitingCount}</Text>
                        </View>
                      </View>
                    </View>
                  )}
                </>
              )}
            </View>

            {/* Patient Info for Token */}
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>4. Patient Information</Text>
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
          </>
        )}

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
          {chambers.length > 0 && activeFee > 0 ? (
            <>
              <Text style={styles.feeLabel}>Consultation Fee</Text>
              <Text style={styles.feeVal}>₹{activeFee}</Text>
            </>
          ) : null}
        </View>

        {chambers.length === 0 ? (
          <View style={[styles.bookActionBtn, { backgroundColor: '#94A3B8' }]}>
            <Text style={styles.bookActionText}>No Chamber Assigned</Text>
          </View>
        ) : bookingSuccess ? (
          <TouchableOpacity
            onPress={() => router.replace('/(patient)/appointments?tab=My%20Appointments')}
            style={styles.bookedBtn}
          >
            <CheckCircle2 size={16} color="#FFFFFF" />
            <Text style={styles.bookedBtnText}>
              Token #{bookedToken} (Track Queue)
            </Text>
          </TouchableOpacity>
        ) : !isAuthenticated ? (
          <TouchableOpacity
            onPress={() => router.push('/(auth)/login')}
            style={styles.bookActionBtn}
          >
            <LogIn size={16} color="#FFFFFF" />
            <Text style={styles.bookActionText}>Sign In to Book</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handleBook}
            disabled={isBooking || !selectedSlot}
            style={[styles.bookActionBtn, (isBooking || !selectedSlot) && { opacity: 0.55 }]}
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

      <BookingSuccessModal
        visible={Boolean(bookingConfirmed)}
        booking={bookingConfirmed}
        onClose={() => setBookingConfirmed(null)}
        onViewAppointments={() => {
          setBookingConfirmed(null);
          router.replace('/(patient)/appointments?tab=My%20Appointments');
        }}
      />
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  scheduleSyncNote: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  liveBadgeTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
  },
  subFieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  dayPillDisabled: {
    opacity: 0.42,
    backgroundColor: '#F1F5F9',
  },
  dayOffTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    marginTop: 2,
  },
  timeWindowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  capTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  closedQueueCard: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  closedQueueTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 2,
  },
  closedQueueSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  liveQueueRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  queueStatMain: {
    flex: 1,
    backgroundColor: colors.forestPrimary,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  queueStatMainLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#A7F3D0',
  },
  queueStatMainVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 2,
  },
  queueStatLight: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  queueStatLightLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  queueStatLightVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestDark,
    marginTop: 2,
  },
  chamberContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  miniContactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniCallBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#A7F3D0',
  },
  miniCallTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDark,
  },
  miniMapBtn: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  miniMapTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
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
