import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Image,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Phone,
  UserCheck,
  Search,
  Stethoscope,
  Calendar,
  Clock,
  CheckCircle2,
  Printer,
  ListOrdered,
  FileText,
  Mail,
  Sparkles,
  X,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import clinicWorkspaceApi, {
  getLocalDateIso,
  shareOrPrintTokenSlip,
} from '../../src/services/api/clinicWorkspace.api';
import { useAuthStore } from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

const describeDate = (isoDate) => {
  const today = getLocalDateIso(new Date());
  const tmwDate = new Date();
  tmwDate.setDate(tmwDate.getDate() + 1);
  const tomorrow = getLocalDateIso(tmwDate);
  if (isoDate === today) return 'Today';
  if (isoDate === tomorrow) return 'Tomorrow';
  try {
    const dt = new Date(`${isoDate}T00:00:00`);
    return dt.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return isoDate;
  }
};

export default function ClinicWalkInRegistrationScreen() {
  const router = useRouter();
  const { rawRole } = useAuthStore();

  const initialSnap = clinicWorkspaceApi.getCachedSnapshot();
  const [clinic, setClinic] = useState(initialSnap.clinic);
  const [doctors, setDoctors] = useState(
    (initialSnap.doctors || []).filter((d) => d.isActive !== false)
  );
  const [loadingInit, setLoadingInit] = useState(
    !initialSnap.clinic && initialSnap.doctors.length === 0
  );
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedOnceRef = useRef(Boolean(initialSnap.clinic));

  // Step 1: Mobile lookup & patient details
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [lookupStatus, setLookupStatus] = useState('IDLE'); // IDLE | SEARCHING | FOUND | NEW

  // Step 2: Doctor
  const [pharmacyDoctorId, setPharmacyDoctorId] = useState('');

  // Step 3 & 4: Consultation dates & sessions
  const [sessionDays, setSessionDays] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSessionIdx, setSelectedSessionIdx] = useState(0);
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [bookedReceipt, setBookedReceipt] = useState(null);

  const loadDoctors = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoadingInit(true);

      try {
        const c = await clinicWorkspaceApi.getMyClinic(isRefresh).catch(() => null);
        if (c) setClinic(c);
        const docs = await clinicWorkspaceApi
          .getClinicDoctors(c?.id, rawRole, false, isRefresh)
          .catch(() => []);
        const activeDocs = docs.filter((d) => d.isActive !== false);
        setDoctors(activeDocs);
        hasLoadedOnceRef.current = true;
      } finally {
        setLoadingInit(false);
        setRefreshing(false);
      }
    },
    [rawRole]
  );

  useFocusEffect(
    useCallback(() => {
      loadDoctors(false);
    }, [loadDoctors])
  );

  // Debounced auto-lookup at 10 digits
  useEffect(() => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      setLookupStatus('IDLE');
      return;
    }
    let cancelled = false;
    setLookupStatus('SEARCHING');
    const timer = setTimeout(async () => {
      try {
        const res = await clinicWorkspaceApi.walkInLookup(cleanPhone);
        if (cancelled) return;
        if (res?.found && res?.patient) {
          setFullName(res.patient.fullName || '');
          setEmail(res.patient.email || '');
          setLookupStatus('FOUND');
        } else {
          setLookupStatus('NEW');
        }
      } catch {
        if (!cancelled) setLookupStatus('NEW');
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [phone]);

  // Fetch 30-day sessions when doctor is selected
  useEffect(() => {
    if (!pharmacyDoctorId) {
      setSessionDays([]);
      setSelectedDate('');
      setSelectedSessionIdx(0);
      setSessionsError('');
      return;
    }
    let cancelled = false;
    setLoadingSessions(true);
    setSessionsError('');

    const from = new Date();
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 29);

    (async () => {
      try {
        const data = await clinicWorkspaceApi.getDoctorSessions(
          pharmacyDoctorId,
          getLocalDateIso(from),
          getLocalDateIso(to)
        );
        if (cancelled) return;
        const days = Array.isArray(data?.days) ? data.days : [];
        setSessionDays(days);
        setSelectedSessionIdx(0);
        setSelectedDate(days.length > 0 ? days[0].date : '');
      } catch (err) {
        if (!cancelled) {
          setSessionsError(
            err?.response?.data?.message ||
              err?.message ||
              'Could not load consultation timings'
          );
          setSessionDays([]);
        }
      } finally {
        if (!cancelled) setLoadingSessions(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pharmacyDoctorId]);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.pharmacyDoctorId === pharmacyDoctorId) || null,
    [doctors, pharmacyDoctorId]
  );

  const selectedDay = useMemo(
    () => sessionDays.find((d) => d.date === selectedDate) || null,
    [sessionDays, selectedDate]
  );

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const detailsReady = cleanPhone.length === 10 && fullName.trim().length >= 2;

  const currentProgressStep = bookedReceipt
    ? 4
    : selectedDay
    ? 4
    : pharmacyDoctorId
    ? 3
    : detailsReady
    ? 2
    : 1;

  const handleBookWalkIn = async () => {
    if (!detailsReady) {
      Alert.alert(
        'Missing Patient Details',
        'Enter a valid 10-digit mobile number and patient full name.'
      );
      return;
    }
    if (!pharmacyDoctorId) {
      Alert.alert('Select Doctor', 'Please select a consulting doctor.');
      return;
    }
    if (!selectedDay) {
      Alert.alert(
        'Select Consultation Date',
        'Please pick an available consultation date for this doctor.'
      );
      return;
    }

    const activeSession = selectedDay?.sessions?.[selectedSessionIdx] || null;
    const baseNote = reason.trim() || 'Walk-in Consultation';
    const finalReason = activeSession
      ? `[${activeSession.startTime} – ${activeSession.endTime}] ${baseNote}`
      : baseNote;

    setSubmitting(true);
    try {
      const appt = await clinicWorkspaceApi.bookWalkInAppointment({
        pharmacyDoctorId,
        phone: cleanPhone,
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        date: selectedDay.date,
        reason: finalReason,
      });

      const receipt = {
        clinicName: clinic?.name || 'OshudWala Clinic',
        clinicAddress: [clinic?.line1, clinic?.city].filter(Boolean).join(', '),
        clinicPhone: clinic?.phone || '',
        doctorName: selectedDoctor?.name || 'Doctor',
        specialty: selectedDoctor?.specialization || '',
        patientName: fullName.trim(),
        patientPhone: cleanPhone,
        tokenNumber: appt?.tokenNumber ?? '—',
        date: selectedDay.date,
        timeSlot: activeSession
          ? `${activeSession.startTime} - ${activeSession.endTime}`
          : '',
        fee: selectedDoctor?.fee || 0,
        status: appt?.status || 'BOOKED',
        reason: baseNote,
      };
      setBookedReceipt(receipt);
      Alert.alert(
        'OPD Token Issued',
        `Token #${receipt.tokenNumber} assigned to ${receipt.patientName}.`
      );
      setPhone('');
      setFullName('');
      setEmail('');
      setReason('');
      setLookupStatus('IDLE');
    } catch (err) {
      Alert.alert(
        'Booking Failed',
        err?.response?.data?.message ||
          err?.message ||
          'Could not issue walk-in token.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Walk-In Registration"
        subtitle={clinic?.name || 'OPD Reception Counter'}
      />

      {loadingInit && !refreshing && doctors.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loadingTxt}>Preparing OPD walk-in counter...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadDoctors(true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          {/* Hero Header with Visual Stepper */}
          <View style={styles.heroCard}>
            <View style={styles.heroGlow} />
            <View style={styles.heroOverlineRow}>
              <Sparkles size={12} color="#6EE7B7" />
              <Text style={styles.heroOverline}>FAST OPD REGISTRATION DESK</Text>
            </View>
            <Text style={styles.heroTitle}>Walk-in Patient Registration</Text>
            <Text style={styles.heroSub}>
              Register walk-ins, lookup returning patients & issue OPD token slips instantly
            </Text>

            <View style={styles.stepperRow}>
              {[
                { num: 1, label: 'Patient' },
                { num: 2, label: 'Doctor' },
                { num: 3, label: 'Session' },
                { num: 4, label: 'Token' },
              ].map((st) => {
                const done = currentProgressStep > st.num || (st.num === 4 && bookedReceipt);
                const active = currentProgressStep === st.num;
                return (
                  <View key={st.num} style={styles.stepperItem}>
                    <View
                      style={[
                        styles.stepperDot,
                        (active || done) && styles.stepperDotActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stepperDotTxt,
                          (active || done) && { color: colors.forestDark },
                        ]}
                      >
                        {st.num}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.stepperLbl,
                        (active || done) && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                    >
                      {st.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Confirmed Booked Receipt Ticket Card */}
          {bookedReceipt && (
            <View style={styles.receiptCard}>
              <View style={styles.receiptTop}>
                <View style={styles.receiptTokenBox}>
                  <Text style={styles.receiptTokenLbl}>OPD TOKEN</Text>
                  <Text style={styles.receiptTokenNum}>
                    #{bookedReceipt.tokenNumber}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.receiptTitleRow}>
                    <CheckCircle2 size={15} color="#065F46" />
                    <Text style={styles.receiptHeading}>Booking Confirmed</Text>
                  </View>
                  <Text style={styles.receiptPatient}>
                    {bookedReceipt.patientName} • {bookedReceipt.patientPhone}
                  </Text>
                  <Text style={styles.receiptMeta}>
                    Dr. {String(bookedReceipt.doctorName || '').replace(/^Dr\.?\s*/i, '')}{' '}
                    • {bookedReceipt.date}
                    {bookedReceipt.timeSlot ? `\n${bookedReceipt.timeSlot}` : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setBookedReceipt(null)}>
                  <X size={18} color="#065F46" />
                </TouchableOpacity>
              </View>

              <View style={styles.receiptDivider} />

              <View style={styles.receiptActions}>
                <TouchableOpacity
                  style={styles.slipBtn}
                  onPress={() => shareOrPrintTokenSlip(bookedReceipt)}
                >
                  <Printer size={14} color="#FFFFFF" />
                  <Text style={styles.slipBtnTxt}>Print / Share Slip</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.queueNavBtn}
                  onPress={() => router.push('/(clinic)/queue')}
                >
                  <ListOrdered size={14} color={colors.forestDark} />
                  <Text style={styles.queueNavTxt}>Live Queue</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 1: Patient Lookup */}
          <View style={styles.stepCard}>
            <View style={styles.stepHeader}>
              <View style={[styles.stepNumBadge, detailsReady && styles.stepNumDone]}>
                <Text style={styles.stepNumTxt}>1</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Patient Mobile & Identity</Text>
                <Text style={styles.stepSub}>
                  Auto-fills existing patients when 10 digits are entered
                </Text>
              </View>
              {lookupStatus === 'SEARCHING' && (
                <ActivityIndicator size="small" color={colors.forestPrimary} />
              )}
              {lookupStatus === 'FOUND' && (
                <View style={styles.foundPill}>
                  <Text style={styles.foundPillTxt}>Returning Patient</Text>
                </View>
              )}
              {lookupStatus === 'NEW' && (
                <View style={styles.newPill}>
                  <Text style={styles.newPillTxt}>New Registration</Text>
                </View>
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Mobile Number (10 digits) *</Text>
              <View style={[styles.inputRow, cleanPhone.length === 10 && styles.inputRowReady]}>
                <Phone size={15} color={colors.forestPrimary} />
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={(txt) => setPhone(txt.replace(/[^\d]/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                />
                {cleanPhone.length === 10 && <Search size={14} color="#059669" />}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Patient Full Name *</Text>
              <View style={styles.inputRow}>
                <UserCheck size={15} color={colors.textSecondary} />
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter full name"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email Address (Optional)</Text>
              <View style={styles.inputRow}>
                <Mail size={15} color={colors.textSecondary} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="patient@example.com"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>
          </View>

          {/* STEP 2: Choose Doctor */}
          <View style={styles.stepCard}>
            <View style={styles.stepHeader}>
              <View
                style={[styles.stepNumBadge, Boolean(pharmacyDoctorId) && styles.stepNumDone]}
              >
                <Text style={styles.stepNumTxt}>2</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Select Consultant Doctor</Text>
                <Text style={styles.stepSub}>
                  {doctors.length} active consultant(s) available
                </Text>
              </View>
            </View>

            {doctors.length === 0 ? (
              <View style={styles.emptyNotice}>
                <Stethoscope size={24} color={colors.textMuted} />
                <Text style={styles.emptyNoticeTxt}>
                  No active doctors assigned. Assign a doctor in Management first.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 9 }}>
                {doctors.map((doc) => {
                  const selected = doc.pharmacyDoctorId === pharmacyDoctorId;
                  return (
                    <TouchableOpacity
                      key={doc.pharmacyDoctorId}
                      style={[styles.docPickCard, selected && styles.docPickCardActive]}
                      activeOpacity={0.85}
                      onPress={() => setPharmacyDoctorId(doc.pharmacyDoctorId)}
                    >
                      {doc.imageUrl ? (
                        <Image source={{ uri: doc.imageUrl }} style={styles.docAvatarImg} />
                      ) : (
                        <View
                          style={[
                            styles.docAvatar,
                            selected && { backgroundColor: colors.forestPrimary },
                          ]}
                        >
                          <Text
                            style={[
                              styles.docAvatarTxt,
                              selected && { color: '#FFFFFF' },
                            ]}
                          >
                            {String(doc.name || 'D')
                              .replace(/^Dr\.?\s*/i, '')
                              .charAt(0)
                              .toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docPickName}>
                          Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                        </Text>
                        <Text style={styles.docPickSpec}>{doc.specialization}</Text>
                      </View>
                      <View
                        style={[
                          styles.feeBadge,
                          selected && {
                            backgroundColor: colors.forestPrimary,
                            borderColor: colors.forestPrimary,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.feeBadgeTxt, selected && { color: '#FFFFFF' }]}
                        >
                          {doc.fee > 0 ? `₹${doc.fee}` : 'Free'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* STEP 3 & 4: Available Consultation Dates & Sessions */}
          {Boolean(pharmacyDoctorId) && (
            <View style={styles.stepCard}>
              <View style={styles.stepHeader}>
                <View style={[styles.stepNumBadge, Boolean(selectedDay) && styles.stepNumDone]}>
                  <Text style={styles.stepNumTxt}>3</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>Consultation Date & Session</Text>
                  <Text style={styles.stepSub}>
                    Real scheduled OPD timings (next 30 days)
                  </Text>
                </View>
              </View>

              {loadingSessions ? (
                <View style={styles.inlineLoader}>
                  <ActivityIndicator size="small" color={colors.forestPrimary} />
                  <Text style={styles.inlineLoaderTxt}>
                    Loading doctor consultation schedule...
                  </Text>
                </View>
              ) : sessionsError ? (
                <View style={styles.warnBox}>
                  <Text style={styles.warnBoxTxt}>{sessionsError}</Text>
                </View>
              ) : sessionDays.length === 0 ? (
                <View style={styles.warnBox}>
                  <Calendar size={18} color="#B45309" />
                  <Text style={styles.warnBoxTxt}>
                    This doctor has no active schedule slots in the next 30 days.
                    Add a schedule in Management to open bookings.
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
                  >
                    {sessionDays.map((day) => {
                      const active = day.date === selectedDate;
                      return (
                        <TouchableOpacity
                          key={day.date}
                          style={[styles.dateChipCard, active && styles.dateChipActive]}
                          onPress={() => {
                            setSelectedDate(day.date);
                            setSelectedSessionIdx(0);
                          }}
                        >
                          <Text
                            style={[
                              styles.dateChipTitle,
                              active && { color: '#FFFFFF' },
                            ]}
                          >
                            {describeDate(day.date)}
                          </Text>
                          <Text
                            style={[
                              styles.dateChipSub,
                              active && { color: '#D1FAE5' },
                            ]}
                          >
                            {day.date}
                          </Text>
                          <View
                            style={[
                              styles.sessCountPill,
                              active && { backgroundColor: 'rgba(110, 231, 183, 0.2)' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dateChipSess,
                                active && { color: '#6EE7B7' },
                              ]}
                            >
                              {day.sessions?.length || 1} Session(s)
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {selectedDay && Array.isArray(selectedDay.sessions) && (
                    <View style={{ gap: 6, marginTop: 4 }}>
                      <Text style={styles.fieldLabel}>Select Chamber Session</Text>
                      <View style={styles.sessionWrap}>
                        {selectedDay.sessions.map((s, idx) => {
                          const active = selectedSessionIdx === idx;
                          return (
                            <TouchableOpacity
                              key={`${s.startTime}-${idx}`}
                              style={[
                                styles.sessionPickBtn,
                                active && styles.sessionPickActive,
                              ]}
                              onPress={() => setSelectedSessionIdx(idx)}
                            >
                              <Clock
                                size={13}
                                color={active ? '#FFFFFF' : colors.forestPrimary}
                              />
                              <Text
                                style={[
                                  styles.sessionPickTxt,
                                  active && { color: '#FFFFFF' },
                                ]}
                              >
                                {s.startTime} – {s.endTime}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Visit Note / Symptoms (Optional)</Text>
                    <View style={styles.inputRow}>
                      <FileText size={15} color={colors.textSecondary} />
                      <TextInput
                        style={styles.input}
                        value={reason}
                        onChangeText={setReason}
                        placeholder="Fever, follow-up, prescription review..."
                        placeholderTextColor={colors.textMuted}
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.submitBtn,
                      (submitting || !detailsReady || !selectedDay) && {
                        opacity: 0.55,
                      },
                    ]}
                    disabled={submitting || !detailsReady || !selectedDay}
                    onPress={handleBookWalkIn}
                    activeOpacity={0.85}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <CheckCircle2 size={17} color="#FFFFFF" />
                    )}
                    <Text style={styles.submitBtnTxt}>
                      {submitting
                        ? 'Issuing OPD Token...'
                        : `Confirm & Issue Token${selectedDoctor?.fee ? ` (₹${selectedDoctor.fee})` : ''}`}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  heroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  heroGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#075C40',
    opacity: 0.35,
    top: -55,
    right: -40,
  },
  heroOverlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 1,
  },
  heroTitle: { fontSize: 19.5, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  heroSub: { fontSize: 11.5, color: '#D1FAE5', marginTop: 3, lineHeight: 16 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  stepperItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepperDot: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDotActive: { backgroundColor: '#6EE7B7' },
  stepperDotTxt: { fontSize: 11, fontWeight: '900', color: '#D1FAE5' },
  stepperLbl: { fontSize: 11, fontWeight: '600', color: '#A7F3D0' },
  receiptCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    gap: 12,
  },
  receiptTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  receiptTokenBox: {
    backgroundColor: colors.forestDark,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    alignItems: 'center',
  },
  receiptTokenLbl: { fontSize: 8.5, fontWeight: '800', color: '#6EE7B7', letterSpacing: 0.7 },
  receiptTokenNum: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  receiptTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  receiptHeading: { fontSize: 13.5, fontWeight: '800', color: '#065F46' },
  receiptPatient: { fontSize: 14, fontWeight: '800', color: colors.textMain, marginTop: 2 },
  receiptMeta: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
  receiptDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: '#A7F3D0',
  },
  receiptActions: { flexDirection: 'row', gap: 8 },
  slipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestDark,
    paddingVertical: 11,
    borderRadius: 12,
  },
  slipBtnTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  queueNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  queueNavTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  stepCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNumBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.forestDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumDone: { backgroundColor: colors.forestPrimary },
  stepNumTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  stepTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  stepSub: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  foundPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  foundPillTxt: { fontSize: 10, fontWeight: '800', color: '#065F46' },
  newPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  newPillTxt: { fontSize: 10, fontWeight: '800', color: '#1E40AF' },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 45,
  },
  inputRowReady: {
    borderColor: colors.forestPrimary,
    backgroundColor: '#F6FEF9',
  },
  input: { flex: 1, fontSize: 13.5, color: colors.textMain, fontWeight: '600' },
  emptyNotice: {
    alignItems: 'center',
    padding: 18,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    gap: 6,
  },
  emptyNoticeTxt: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  docPickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 15,
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
  },
  docPickCardActive: {
    backgroundColor: '#ECFDF5',
    borderColor: colors.forestPrimary,
  },
  docAvatarImg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  docAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docAvatarTxt: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  docPickName: { fontSize: 14, fontWeight: '800', color: colors.textMain },
  docPickSpec: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600' },
  feeBadge: {
    backgroundColor: colors.surfacePure,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  feeBadgeTxt: { fontSize: 12, fontWeight: '800', color: colors.textMain },
  inlineLoader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  inlineLoaderTxt: { fontSize: 12.5, color: colors.textSecondary, fontWeight: '600' },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
  },
  warnBoxTxt: { flex: 1, fontSize: 12, color: '#92400E', lineHeight: 17 },
  dateChipCard: {
    minWidth: 112,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 11,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    gap: 3,
  },
  dateChipActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  dateChipTitle: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  dateChipSub: { fontSize: 10.5, color: colors.textMuted, fontWeight: '600' },
  sessCountPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 3,
  },
  dateChipSess: { fontSize: 10, fontWeight: '800', color: colors.forestPrimary },
  sessionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sessionPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1.5,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  sessionPickActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  sessionPickTxt: { fontSize: 12, fontWeight: '700', color: colors.textMain },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  submitBtnTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
