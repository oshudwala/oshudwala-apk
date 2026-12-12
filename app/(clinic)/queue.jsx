import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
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
  Linking,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Play,
  SkipForward,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Phone,
  Printer,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Stethoscope,
  Megaphone,
  PauseCircle,
  PlayCircle,
  ListOrdered,
  X,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import clinicWorkspaceApi, {
  getTodayIso,
  getLocalDateIso,
  shareOrPrintTokenSlip,
} from '../../src/services/api/clinicWorkspace.api';
import { useAuthStore } from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

const QUEUE_CANCEL_REASONS = [
  'Patient requested cancellation',
  'Doctor emergency / unavailable',
  'Duplicate booking',
  'Patient no-show after multiple calls',
  'Clinic closed / technical issue',
  'Other',
];

const QUEUE_TABS = [
  { key: 'ALL', label: 'Active Queue' },
  { key: 'IN_CONSULTATION', label: 'Serving' },
  { key: 'WAITING', label: 'Waiting' },
  { key: 'NO_SHOW', label: 'Skipped' },
  { key: 'COMPLETED', label: 'History' },
];

const addDaysToIso = (isoDate, delta) => {
  const [y, m, d] = String(isoDate || getTodayIso())
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateIso(dt);
};

export default function ClinicLiveQueueScreen() {
  const { pdId } = useLocalSearchParams();
  const { rawRole } = useAuthStore();

  const initialSnap = clinicWorkspaceApi.getCachedSnapshot(getTodayIso());
  const [clinic, setClinic] = useState(initialSnap.clinic);
  const [doctors, setDoctors] = useState(initialSnap.doctors);
  const [appointments, setAppointments] = useState(initialSnap.appointments);
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [filterTab, setFilterTab] = useState('ALL');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [queueState, setQueueState] = useState('OPEN'); // OPEN | PAUSED | CLOSED

  const [loading, setLoading] = useState(!initialSnap.clinic && initialSnap.doctors.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedOnceRef = useRef(Boolean(initialSnap.clinic));
  const [busyId, setBusyId] = useState('');
  const [startingChamber, setStartingChamber] = useState(false);
  const [togglingQueueState, setTogglingQueueState] = useState(false);

  const [cancelModalToken, setCancelModalToken] = useState(null);
  const [cancelReason, setCancelReason] = useState(QUEUE_CANCEL_REASONS[0]);
  const [customCancelText, setCustomCancelText] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (pdId) {
      setSelectedDoctorId(String(pdId));
    }
  }, [pdId]);

  const loadQueueData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoading(true);
      try {
        const myClinic = await clinicWorkspaceApi.getMyClinic(isRefresh).catch(() => null);
        if (myClinic) setClinic(myClinic);

        const [docs, appts] = await Promise.all([
          clinicWorkspaceApi
            .getClinicDoctors(myClinic?.id, rawRole, false, isRefresh)
            .catch(() => []),
          clinicWorkspaceApi
            .getAllClinicAppointments([], selectedDate, isRefresh)
            .catch(() => []),
        ]);
        setDoctors(docs);
        setAppointments(appts);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        console.warn('Clinic queue load error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rawRole, selectedDate]
  );

  useFocusEffect(
    useCallback(() => {
      loadQueueData(false);
    }, [loadQueueData])
  );

  const selectedDoctor = useMemo(
    () =>
      doctors.find(
        (d) =>
          d.pharmacyDoctorId === selectedDoctorId || d.id === selectedDoctorId
      ) || null,
    [doctors, selectedDoctorId]
  );

  useEffect(() => {
    if (!selectedDoctor?.pharmacyDoctorId) return;
    clinicWorkspaceApi
      .getLiveQueue(selectedDoctor.pharmacyDoctorId, selectedDate)
      .then((q) => {
        if (q?.status) setQueueState(q.status);
        else setQueueState('OPEN');
      })
      .catch(() => setQueueState('OPEN'));
  }, [selectedDoctor?.pharmacyDoctorId, selectedDate]);

  const activeDaySessions = useMemo(() => {
    if (!selectedDoctor || !Array.isArray(selectedDoctor.schedules)) return [];
    const targetDay = new Date(`${selectedDate}T00:00:00`).getDay();
    const matches = selectedDoctor.schedules.filter((s) => {
      if (s.recurrenceType === 'DAILY') return true;
      if (s.recurrenceType === 'WEEKLY') return Number(s.dayOfWeek) === targetDay;
      if (s.recurrenceType === 'SPECIFIC_DATE') {
        return String(s.specificDate || '').slice(0, 10) === selectedDate;
      }
      return true;
    });
    const labels = matches.map((s) => `${s.startTime} - ${s.endTime}`);
    return Array.from(new Set(labels));
  }, [selectedDoctor, selectedDate]);

  const doctorTokens = useMemo(() => {
    if (!selectedDoctor) return [];
    return appointments
      .filter((a) => a.pharmacyDoctorId === selectedDoctor.pharmacyDoctorId)
      .filter((a) => {
        if (sessionFilter === 'ALL') return true;
        return !a.slotTime || a.slotTime === sessionFilter;
      })
      .sort((a, b) => (a.tokenNumber || 999) - (b.tokenNumber || 999));
  }, [appointments, selectedDoctor, sessionFilter]);

  const servingToken = useMemo(
    () => doctorTokens.find((t) => t.status === 'IN_CONSULTATION') || null,
    [doctorTokens]
  );
  const waitingList = useMemo(
    () =>
      doctorTokens.filter(
        (t) => t.status === 'BOOKED' || t.status === 'CHECKED_IN'
      ),
    [doctorTokens]
  );
  const completedList = useMemo(
    () => doctorTokens.filter((t) => t.status === 'COMPLETED'),
    [doctorTokens]
  );
  const skippedList = useMemo(
    () => doctorTokens.filter((t) => t.status === 'NO_SHOW'),
    [doctorTokens]
  );

  const visibleTokens = useMemo(() => {
    if (filterTab === 'ALL') {
      return doctorTokens.filter((t) =>
        ['IN_CONSULTATION', 'BOOKED', 'CHECKED_IN', 'NO_SHOW'].includes(t.status)
      );
    }
    if (filterTab === 'IN_CONSULTATION') {
      return doctorTokens.filter((t) => t.status === 'IN_CONSULTATION');
    }
    if (filterTab === 'WAITING') return waitingList;
    if (filterTab === 'NO_SHOW') return skippedList;
    if (filterTab === 'COMPLETED') {
      return doctorTokens.filter(
        (t) => t.status === 'COMPLETED' || t.status === 'CANCELLED'
      );
    }
    return doctorTokens;
  }, [doctorTokens, filterTab, waitingList, skippedList]);

  const handleStatusUpdate = async (token, nextStatus) => {
    setBusyId(token.id);
    try {
      await clinicWorkspaceApi.updateAppointmentStatus(token.id, nextStatus);
      await loadQueueData(true);
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err?.response?.data?.message || err?.message || 'Could not update token status.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleCallNextInChamber = async () => {
    if (!selectedDoctor) return;
    setBusyId('CALL_NEXT');
    try {
      if (servingToken) {
        await clinicWorkspaceApi.updateAppointmentStatus(
          servingToken.id,
          'COMPLETED'
        );
      }
      const next = waitingList[0];
      if (next) {
        await clinicWorkspaceApi.updateAppointmentStatus(
          next.id,
          'IN_CONSULTATION'
        );
        Alert.alert(
          'Next Token Summoned',
          `Token #${next.tokenNumber ?? '—'} (${next.patientName}) is now in consultation.`
        );
      } else {
        Alert.alert(
          'Consultation Completed',
          'Current token marked completed. Waiting lobby is now clear.'
        );
      }
      await loadQueueData(true);
    } catch (err) {
      Alert.alert(
        'Action Failed',
        err?.response?.data?.message || err?.message || 'Unable to advance queue.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleStartChamber = async () => {
    if (!selectedDoctor) return;
    setStartingChamber(true);
    try {
      const res = await clinicWorkspaceApi.startChamberQueue(
        selectedDoctor.pharmacyDoctorId,
        selectedDate
      );
      const count = res?.notifiedCount ?? 0;
      Alert.alert(
        'Chamber Started',
        `Chamber active! ${count} patient(s) notified about live queue start.`
      );
      await loadQueueData(true);
    } catch (err) {
      Alert.alert(
        'Start Failed',
        err?.response?.data?.message || err?.message || 'Could not notify queue.'
      );
    } finally {
      setStartingChamber(false);
    }
  };

  const handleToggleQueueStatus = async () => {
    if (!selectedDoctor) return;
    const nextStatus = queueState === 'PAUSED' ? 'OPEN' : 'PAUSED';
    setTogglingQueueState(true);
    try {
      await clinicWorkspaceApi.updateQueueStatus(
        selectedDoctor.pharmacyDoctorId,
        selectedDate,
        nextStatus
      );
      setQueueState(nextStatus);
    } catch (err) {
      Alert.alert(
        'Error',
        err?.response?.data?.message || 'Could not update chamber status.'
      );
    } finally {
      setTogglingQueueState(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalToken) return;
    const finalReason =
      cancelReason === 'Other' ? customCancelText.trim() || 'Cancelled by desk' : cancelReason;
    setCancelling(true);
    try {
      await clinicWorkspaceApi.cancelAppointment(cancelModalToken.id, finalReason);
      setCancelModalToken(null);
      setCustomCancelText('');
      Alert.alert('Token Cancelled', 'Appointment cancelled and queue re-ordered.');
      await loadQueueData(true);
    } catch (err) {
      Alert.alert(
        'Cancel Failed',
        err?.response?.data?.message || err?.message || 'Unable to cancel token.'
      );
    } finally {
      setCancelling(false);
    }
  };

  const handlePrintSlip = async (token) => {
    try {
      await shareOrPrintTokenSlip({
        clinicName: clinic?.name || 'OshudWala Clinic',
        clinicAddress: [clinic?.line1, clinic?.city].filter(Boolean).join(', '),
        clinicPhone: clinic?.phone || '',
        tokenNumber: token.tokenNumber,
        patientName: token.patientName,
        patientPhone: token.patientPhone,
        doctorName: selectedDoctor?.name || token.doctorName,
        specialty: selectedDoctor?.specialization || token.specialty,
        date: token.slotDate || selectedDate,
        timeSlot: token.slotTime,
        fee: token.fee || selectedDoctor?.fee || 0,
        status: token.status,
        reason: token.reason,
      });
    } catch (err) {
      Alert.alert('Slip Share Failed', err?.message || 'Unable to generate slip.');
    }
  };

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Live Token Queue"
        subtitle={
          selectedDoctor
            ? `Dr. ${String(selectedDoctor.name || '').replace(/^Dr\.?\s*/i, '')} • ${selectedDate}`
            : `${doctors.length} Chamber(s) • ${appointments.length} Booked (${selectedDate})`
        }
      />

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loadingTxt}>Loading live token queues...</Text>
        </View>
      ) : !selectedDoctor ? (
        /* ================= VIEW A: ALL CLINIC DOCTORS SUMMARY CARDS ================= */
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadQueueData(true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          <View style={styles.heroBanner}>
            <View style={styles.heroGlow} />
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroOverline}>CHAMBER CONTROL DECK</Text>
                <Text style={styles.heroTitle}>Live Doctor Queues</Text>
                <Text style={styles.heroSub}>
                  Select a consultant chamber to call tokens & notify patients
                </Text>
              </View>
              <View style={styles.liveCountBadge}>
                <View style={styles.greenDot} />
                <Text style={styles.liveCountTxt}>Total: {appointments.length}</Text>
              </View>
            </View>

            {/* Date Selector Strip */}
            <View style={styles.dateBar}>
              <TouchableOpacity
                style={styles.dateArrowBtn}
                onPress={() => setSelectedDate((d) => addDaysToIso(d, -1))}
              >
                <ChevronLeft size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dateCenterBtn}
                onPress={() => setSelectedDate(getTodayIso())}
              >
                <Text style={styles.dateValueTxt}>{selectedDate}</Text>
                {selectedDate !== getTodayIso() && (
                  <Text style={styles.tapTodayTxt}>Tap for Today</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dateArrowBtn}
                onPress={() => setSelectedDate((d) => addDaysToIso(d, 1))}
              >
                <ChevronRight size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dateRefreshBtn}
                onPress={() => loadQueueData(true)}
              >
                <RefreshCw size={14} color={colors.forestDark} />
              </TouchableOpacity>
            </View>
          </View>

          {doctors.length === 0 ? (
            <View style={styles.emptyBox}>
              <Stethoscope size={32} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No doctors assigned to clinic</Text>
              <Text style={styles.emptySub}>
                Add or assign doctors from the Management tab to launch chambers.
              </Text>
            </View>
          ) : (
            doctors.map((doc) => {
              const docList = appointments.filter(
                (a) => a.pharmacyDoctorId === doc.pharmacyDoctorId
              );
              const serving = docList.find((t) => t.status === 'IN_CONSULTATION');
              const waitingCount = docList.filter(
                (t) => t.status === 'BOOKED' || t.status === 'CHECKED_IN'
              ).length;
              const doneCount = docList.filter((t) => t.status === 'COMPLETED').length;

              return (
                <View key={doc.pharmacyDoctorId} style={styles.docQueueCard}>
                  <View style={styles.docHeaderRow}>
                    <View style={styles.docAvatar}>
                      <Text style={styles.docAvatarTxt}>
                        {String(doc.name || 'D')
                          .replace(/^Dr\.?\s*/i, '')
                          .charAt(0)
                          .toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docName} numberOfLines={1}>
                        Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                      </Text>
                      <Text style={styles.docSpec} numberOfLines={1}>
                        {doc.specialization}
                      </Text>
                    </View>
                    <View style={styles.bookedBadge}>
                      <Text style={styles.bookedBadgeTxt}>
                        {docList.length} Booked
                      </Text>
                    </View>
                  </View>

                  <View style={styles.miniGrid}>
                    <View style={[styles.miniTile, styles.miniTileServing]}>
                      <Text style={[styles.miniLbl, { color: '#065F46' }]}>
                        SERVING
                      </Text>
                      <Text style={[styles.miniVal, { color: '#064E3B' }]}>
                        {serving ? `#${serving.tokenNumber ?? '—'}` : 'Free'}
                      </Text>
                    </View>
                    <View style={[styles.miniTile, styles.miniTileWaiting]}>
                      <Text style={[styles.miniLbl, { color: '#1E40AF' }]}>
                        WAITING
                      </Text>
                      <Text style={[styles.miniVal, { color: '#1E3A8A' }]}>
                        {waitingCount}
                      </Text>
                    </View>
                    <View style={[styles.miniTile, styles.miniTileDone]}>
                      <Text style={[styles.miniLbl, { color: colors.textSecondary }]}>
                        DONE
                      </Text>
                      <Text style={[styles.miniVal, { color: colors.textMain }]}>
                        {doneCount}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.manageBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                      setSelectedDoctorId(doc.pharmacyDoctorId);
                      setSessionFilter('ALL');
                      setFilterTab('ALL');
                    }}
                  >
                    <ListOrdered size={15} color="#FFFFFF" />
                    <Text style={styles.manageBtnTxt}>Manage Chamber Queue</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>
      ) : (
        /* ================= VIEW B: DEDICATED DOCTOR QUEUE CONTROL ================= */
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadQueueData(true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          {/* Back & Doctor Header */}
          <View style={styles.controlHero}>
            <View style={styles.controlTopRow}>
              <TouchableOpacity
                style={styles.backPill}
                onPress={() => setSelectedDoctorId('')}
              >
                <ArrowLeft size={15} color="#FFFFFF" />
                <Text style={styles.backPillTxt}>All Chambers</Text>
              </TouchableOpacity>

              <View style={styles.dateMiniBar}>
                <TouchableOpacity
                  onPress={() => setSelectedDate((d) => addDaysToIso(d, -1))}
                  style={styles.miniArrow}
                >
                  <ChevronLeft size={14} color="#D1FAE5" />
                </TouchableOpacity>
                <Text style={styles.dateMiniTxt}>{selectedDate}</Text>
                <TouchableOpacity
                  onPress={() => setSelectedDate((d) => addDaysToIso(d, 1))}
                  style={styles.miniArrow}
                >
                  <ChevronRight size={14} color="#D1FAE5" />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.controlTitle}>
              Dr. {String(selectedDoctor.name || '').replace(/^Dr\.?\s*/i, '')}
            </Text>
            <Text style={styles.controlSub}>
              {selectedDoctor.specialization} • Fee ₹{selectedDoctor.fee || 0}
            </Text>

            {/* Primary Chamber Controls */}
            <View style={styles.chamberActionsRow}>
              <TouchableOpacity
                style={[styles.notifyBtn, startingChamber && { opacity: 0.65 }]}
                onPress={handleStartChamber}
                disabled={startingChamber}
                activeOpacity={0.85}
              >
                {startingChamber ? (
                  <ActivityIndicator size="small" color={colors.forestDark} />
                ) : (
                  <Megaphone size={14} color={colors.forestDark} />
                )}
                <Text style={styles.notifyBtnTxt}>Start Chamber</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.advanceBtn,
                  (busyId === 'CALL_NEXT' ||
                    (!servingToken && waitingList.length === 0)) && {
                    opacity: 0.55,
                  },
                ]}
                onPress={handleCallNextInChamber}
                disabled={
                  busyId === 'CALL_NEXT' ||
                  (!servingToken && waitingList.length === 0)
                }
                activeOpacity={0.85}
              >
                {busyId === 'CALL_NEXT' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Play size={14} color="#FFFFFF" />
                )}
                <Text style={styles.advanceBtnTxt}>
                  {servingToken ? 'Complete & Next' : 'Call Next'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.pauseToggleBtn,
                  queueState === 'PAUSED' && {
                    backgroundColor: '#FEF3C7',
                    borderColor: '#F59E0B',
                  },
                ]}
                onPress={handleToggleQueueStatus}
                disabled={togglingQueueState}
              >
                {queueState === 'PAUSED' ? (
                  <PlayCircle size={16} color="#B45309" />
                ) : (
                  <PauseCircle size={16} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Session Filter Chips (if schedules exist for this day) */}
          {activeDaySessions.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sessionRow}
            >
              <TouchableOpacity
                style={[
                  styles.sessionChip,
                  sessionFilter === 'ALL' && styles.sessionChipActive,
                ]}
                onPress={() => setSessionFilter('ALL')}
              >
                <Text
                  style={[
                    styles.sessionChipTxt,
                    sessionFilter === 'ALL' && styles.sessionChipTxtActive,
                  ]}
                >
                  All Sessions
                </Text>
              </TouchableOpacity>
              {activeDaySessions.map((sess) => (
                <TouchableOpacity
                  key={sess}
                  style={[
                    styles.sessionChip,
                    sessionFilter === sess && styles.sessionChipActive,
                  ]}
                  onPress={() => setSessionFilter(sess)}
                >
                  <Text
                    style={[
                      styles.sessionChipTxt,
                      sessionFilter === sess && styles.sessionChipTxtActive,
                    ]}
                  >
                    {sess}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* 5 KPI Summary Bar */}
          <View style={styles.kpi5Row}>
            <View style={styles.kpi5Card}>
              <Text style={styles.kpi5Num}>{doctorTokens.length}</Text>
              <Text style={styles.kpi5Lbl}>Booked</Text>
            </View>
            <View style={[styles.kpi5Card, { borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' }]}>
              <Text style={[styles.kpi5Num, { color: '#065F46' }]}>
                {servingToken ? `#${servingToken.tokenNumber ?? '—'}` : '—'}
              </Text>
              <Text style={[styles.kpi5Lbl, { color: '#047857' }]}>Serving</Text>
            </View>
            <View style={styles.kpi5Card}>
              <Text style={[styles.kpi5Num, { color: '#1D4ED8' }]}>
                {waitingList.length}
              </Text>
              <Text style={styles.kpi5Lbl}>Waiting</Text>
            </View>
            <View style={styles.kpi5Card}>
              <Text style={[styles.kpi5Num, { color: colors.forestPrimary }]}>
                {completedList.length}
              </Text>
              <Text style={styles.kpi5Lbl}>Done</Text>
            </View>
            <View style={styles.kpi5Card}>
              <Text style={[styles.kpi5Num, { color: '#B45309' }]}>
                {skippedList.length}
              </Text>
              <Text style={styles.kpi5Lbl}>Skipped</Text>
            </View>
          </View>

          {/* Status Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterTabsRow}
          >
            {QUEUE_TABS.map((t) => {
              const active = filterTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                  onPress={() => setFilterTab(t.key)}
                >
                  <Text
                    style={[
                      styles.filterTabTxt,
                      active && styles.filterTabTxtActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Token Queue List */}
          {visibleTokens.length === 0 ? (
            <View style={styles.emptyBox}>
              <ListOrdered size={28} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No tokens in this view</Text>
              <Text style={styles.emptySub}>
                Switch status tab or change the date to inspect other bookings.
              </Text>
            </View>
          ) : (
            visibleTokens.map((tok) => {
              const isBusy = busyId === tok.id;
              const isServing = tok.status === 'IN_CONSULTATION';
              const isWaiting =
                tok.status === 'BOOKED' || tok.status === 'CHECKED_IN';
              const isRecallable =
                tok.status === 'NO_SHOW' || tok.status === 'COMPLETED';

              return (
                <View
                  key={tok.id}
                  style={[styles.tokenCard, isServing && styles.tokenCardServing]}
                >
                  <View style={styles.tokenCardTop}>
                    <View
                      style={[
                        styles.tokenBadge,
                        isServing && styles.tokenBadgeServing,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tokenBadgeNum,
                          isServing && { color: '#FFFFFF' },
                        ]}
                      >
                        #{tok.tokenNumber ?? '—'}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.tokenPatientName} numberOfLines={1}>
                        {tok.patientName}
                      </Text>
                      <Text style={styles.tokenSub} numberOfLines={1}>
                        {tok.slotTime || tok.slotDate}
                        {tok.reason ? ` • ${tok.reason}` : ''}
                      </Text>
                    </View>

                    <StatusBadge status={tok.status} />
                  </View>

                  <View style={styles.tokenActionsBar}>
                    {!!tok.patientPhone && (
                      <TouchableOpacity
                        style={styles.iconActionBtn}
                        onPress={() => Linking.openURL(`tel:${tok.patientPhone}`)}
                      >
                        <Phone size={13} color={colors.forestPrimary} />
                        <Text style={styles.iconActionTxt}>{tok.patientPhone}</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => handlePrintSlip(tok)}
                    >
                      <Printer size={13} color={colors.textSecondary} />
                      <Text style={[styles.iconActionTxt, { color: colors.textSecondary }]}>
                        Slip
                      </Text>
                    </TouchableOpacity>

                    <View style={{ flex: 1 }} />

                    {isWaiting && (
                      <>
                        <TouchableOpacity
                          style={styles.callNowBtn}
                          disabled={isBusy}
                          onPress={() => handleStatusUpdate(tok, 'IN_CONSULTATION')}
                        >
                          <Play size={12} color="#FFFFFF" />
                          <Text style={styles.callNowTxt}>Call</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.skipBtn}
                          disabled={isBusy}
                          onPress={() => handleStatusUpdate(tok, 'NO_SHOW')}
                        >
                          <SkipForward size={12} color="#92400E" />
                          <Text style={styles.skipTxt}>Skip</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.cancelBtn}
                          disabled={isBusy}
                          onPress={() => setCancelModalToken(tok)}
                        >
                          <XCircle size={12} color="#991B1B" />
                        </TouchableOpacity>
                      </>
                    )}

                    {isServing && (
                      <>
                        <TouchableOpacity
                          style={styles.completeBtn}
                          disabled={isBusy}
                          onPress={() => handleStatusUpdate(tok, 'COMPLETED')}
                        >
                          <CheckCircle2 size={13} color="#FFFFFF" />
                          <Text style={styles.callNowTxt}>Complete</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.skipBtn}
                          disabled={isBusy}
                          onPress={() => handleStatusUpdate(tok, 'NO_SHOW')}
                        >
                          <SkipForward size={12} color="#92400E" />
                          <Text style={styles.skipTxt}>Skip</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    {isRecallable && (
                      <TouchableOpacity
                        style={styles.recallBtn}
                        disabled={isBusy}
                        onPress={() => handleStatusUpdate(tok, 'IN_CONSULTATION')}
                      >
                        <RotateCcw size={12} color={colors.forestPrimary} />
                        <Text style={styles.recallTxt}>Recall</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Cancel Reason Modal */}
      <Modal
        visible={Boolean(cancelModalToken)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalToken(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Cancel Token #{cancelModalToken?.tokenNumber ?? '—'}
              </Text>
              <TouchableOpacity onPress={() => setCancelModalToken(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Cancelling will automatically shift subsequent tokens up in the queue.
            </Text>

            <View style={{ gap: 8, marginVertical: 10 }}>
              {QUEUE_CANCEL_REASONS.map((r) => {
                const active = cancelReason === r;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.reasonOpt, active && styles.reasonOptActive]}
                    onPress={() => setCancelReason(r)}
                  >
                    <Text
                      style={[
                        styles.reasonOptTxt,
                        active && { color: colors.forestDark, fontWeight: '800' },
                      ]}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {cancelReason === 'Other' && (
              <TextInput
                style={styles.reasonInput}
                placeholder="Enter cancellation reason..."
                placeholderTextColor={colors.textMuted}
                value={customCancelText}
                onChangeText={setCustomCancelText}
              />
            )}

            <View style={styles.modalFoot}>
              <TouchableOpacity
                style={styles.modalGhostBtn}
                onPress={() => setCancelModalToken(null)}
              >
                <Text style={styles.modalGhostTxt}>Keep Token</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDangerBtn, cancelling && { opacity: 0.6 }]}
                onPress={handleConfirmCancel}
                disabled={cancelling}
              >
                {cancelling ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDangerTxt}>Confirm Cancel</Text>
                )}
              </TouchableOpacity>
            </View>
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
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  heroBanner: {
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
    gap: 14,
  },
  heroGlow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#075C40',
    opacity: 0.35,
    top: -45,
    right: -35,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  heroOverline: { fontSize: 10, fontWeight: '800', color: '#A7F3D0', letterSpacing: 1 },
  heroTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  heroSub: { fontSize: 11.5, color: '#D1FAE5', marginTop: 2 },
  liveCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' },
  liveCountTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    padding: 6,
  },
  dateArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenterBtn: { flex: 1, alignItems: 'center' },
  dateValueTxt: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  tapTodayTxt: { fontSize: 9.5, color: '#A7F3D0', fontWeight: '700' },
  dateRefreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#6EE7B7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docQueueCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  docHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docAvatarTxt: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  docName: { fontSize: 15, fontWeight: '800', color: colors.textMain },
  docSpec: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600' },
  bookedBadge: {
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  bookedBadgeTxt: { fontSize: 11, fontWeight: '800', color: colors.textMain },
  miniGrid: { flexDirection: 'row', gap: 8 },
  miniTile: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
  },
  miniTileServing: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  miniTileWaiting: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  miniTileDone: { backgroundColor: colors.surfaceWarm, borderColor: colors.borderSubtle },
  miniLbl: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  miniVal: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  manageBtnTxt: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  controlHero: {
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  controlTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  backPillTxt: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  dateMiniBar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniArrow: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  dateMiniTxt: { fontSize: 12, fontWeight: '700', color: '#D1FAE5' },
  controlTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  controlSub: { fontSize: 12, color: '#A7F3D0', fontWeight: '600' },
  chamberActionsRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  notifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6EE7B7',
    paddingVertical: 10,
    borderRadius: 12,
  },
  notifyBtnTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  advanceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#075C40',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  advanceBtnTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  pauseToggleBtn: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  sessionRow: { gap: 8, paddingVertical: 2 },
  sessionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.surfacePure,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  sessionChipActive: {
    backgroundColor: colors.forestDark,
    borderColor: colors.forestDark,
  },
  sessionChipTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  sessionChipTxtActive: { color: '#FFFFFF' },
  kpi5Row: { flexDirection: 'row', gap: 6 },
  kpi5Card: {
    flex: 1,
    backgroundColor: colors.surfacePure,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  kpi5Num: { fontSize: 15, fontWeight: '900', color: colors.textMain },
  kpi5Lbl: { fontSize: 9.5, fontWeight: '700', color: colors.textMuted, marginTop: 1 },
  filterTabsRow: { gap: 8 },
  filterTab: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.surfacePure,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  filterTabActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  filterTabTxt: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  filterTabTxtActive: { color: '#FFFFFF' },
  emptyBox: {
    alignItems: 'center',
    padding: 28,
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: colors.textMain },
  emptySub: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  tokenCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 11,
  },
  tokenCardServing: {
    borderColor: colors.forestPrimary,
    backgroundColor: '#F6FEF9',
  },
  tokenCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tokenBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenBadgeServing: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  tokenBadgeNum: { fontSize: 14, fontWeight: '900', color: colors.textMain },
  tokenPatientName: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  tokenSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  tokenActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  iconActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  iconActionTxt: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  callNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#047857',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  callNowTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  skipTxt: { fontSize: 11.5, fontWeight: '800', color: '#92400E' },
  cancelBtn: {
    backgroundColor: '#FEE2E2',
    padding: 6,
    borderRadius: 9,
  },
  recallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  recallTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 22,
    padding: 18,
    gap: 8,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.textMain },
  modalSub: { fontSize: 12, color: colors.textMuted },
  reasonOpt: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
  },
  reasonOptActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: colors.mintLight,
  },
  reasonOptTxt: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  reasonInput: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
  },
  modalFoot: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalGhostBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  modalGhostTxt: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  modalDangerBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
  },
  modalDangerTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});
