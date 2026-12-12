import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Stethoscope,
  Users,
  CheckCircle2,
  UserPlus,
  Calendar,
  ListOrdered,
  Play,
  Tv,
  ArrowRight,
  Building2,
  Clock,
  MapPin,
  X,
  RefreshCw,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import clinicWorkspaceApi, { getTodayIso } from '../../src/services/api/clinicWorkspace.api';
import { useAuthStore } from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

export default function ClinicDashboardScreen() {
  const router = useRouter();
  const { user, rawRole } = useAuthStore();

  const initialSnap = clinicWorkspaceApi.getCachedSnapshot(getTodayIso());
  const [clinic, setClinic] = useState(initialSnap.clinic);
  const [doctors, setDoctors] = useState(initialSnap.doctors);
  const [appointments, setAppointments] = useState(initialSnap.appointments);
  const [loading, setLoading] = useState(!initialSnap.clinic && initialSnap.doctors.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [callingNext, setCallingNext] = useState(false);
  const [showLobbyTv, setShowLobbyTv] = useState(false);
  const hasLoadedOnceRef = useRef(Boolean(initialSnap.clinic));

  const loadDashboard = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoading(true);

      try {
        const today = getTodayIso();
        // Run clinic/doctors & today's appointments in parallel where possible
        const myClinic = await clinicWorkspaceApi.getMyClinic(isManualRefresh).catch(() => null);
        if (myClinic) setClinic(myClinic);

        const [docs, appts] = await Promise.all([
          clinicWorkspaceApi
            .getClinicDoctors(myClinic?.id, rawRole, false, isManualRefresh)
            .catch(() => []),
          clinicWorkspaceApi
            .getAllClinicAppointments([], today, isManualRefresh)
            .catch(() => []),
        ]);

        setDoctors(docs);
        setAppointments(appts);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        console.warn('Clinic dashboard load error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rawRole]
  );

  useFocusEffect(
    useCallback(() => {
      loadDashboard(false);
    }, [loadDashboard])
  );

  const inConsultation = useMemo(
    () => appointments.filter((a) => a.status === 'IN_CONSULTATION'),
    [appointments]
  );
  const waitingLobby = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
      ),
    [appointments]
  );
  const completedToday = useMemo(
    () => appointments.filter((a) => a.status === 'COMPLETED'),
    [appointments]
  );
  const activeDoctors = useMemo(
    () => doctors.filter((d) => d.isActive !== false),
    [doctors]
  );

  const handleCallNextGlobal = async () => {
    const nextToken = waitingLobby[0];
    if (!nextToken) {
      Alert.alert('Queue Clear', 'No waiting patients to summon right now.');
      return;
    }
    setCallingNext(true);
    try {
      await clinicWorkspaceApi.updateAppointmentStatus(nextToken.id, 'IN_CONSULTATION');
      Alert.alert(
        'Token Called',
        `Token #${nextToken.tokenNumber || '—'} (${nextToken.patientName}) summoned to Dr. ${String(
          nextToken.doctorName || ''
        ).replace(/^Dr\.?\s*/i, '')}'s chamber.`
      );
      await loadDashboard(true);
    } catch (err) {
      Alert.alert(
        'Call Failed',
        err?.response?.data?.message || err?.message || 'Unable to summon token.'
      );
    } finally {
      setCallingNext(false);
    }
  };

  const handleQuickComplete = async (appt) => {
    try {
      await clinicWorkspaceApi.updateAppointmentStatus(appt.id, 'COMPLETED');
      loadDashboard(true);
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to complete consultation.');
    }
  };

  const clinicAddress = [clinic?.line1, clinic?.city].filter(Boolean).join(', ');

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Clinic Front Desk"
        subtitle={clinic?.name || 'OPD & Token Operations'}
      />

      {loading && !refreshing && doctors.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loadingText}>Loading clinic OPD desk...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadDashboard(true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          {/* Front Desk Hero Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroGlow} />
            <View style={styles.heroTop}>
              <View style={styles.eyebrowRow}>
                <View style={styles.liveDot} />
                <Text style={styles.eyebrowTxt}>ACTIVE OPD QUEUE DESK</Text>
              </View>
              <TouchableOpacity
                style={styles.heroIconBtn}
                onPress={() => loadDashboard(true)}
                activeOpacity={0.8}
              >
                <RefreshCw size={15} color="#A7F3D0" />
              </TouchableOpacity>
            </View>

            <Text style={styles.heroTitle} numberOfLines={2}>
              {clinic?.name || 'Partner Clinic'} Front Desk
            </Text>

            <View style={styles.heroMetaRow}>
              <MapPin size={12} color="#A7F3D0" />
              <Text style={styles.heroMetaTxt} numberOfLines={1}>
                {clinicAddress || 'Clinic Address Not Configured'} • Coordinator:{' '}
                {user?.fullName || 'Front Desk'}
              </Text>
            </View>

            <View style={styles.heroActionRow}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                activeOpacity={0.85}
                onPress={() => router.push('/(clinic)/registration')}
              >
                <UserPlus size={14} color={colors.forestDark} />
                <Text style={styles.heroPrimaryTxt}>Walk-In Reg</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                activeOpacity={0.85}
                onPress={() => router.push('/(clinic)/appointments')}
              >
                <Calendar size={14} color="#FFFFFF" />
                <Text style={styles.heroSecondaryTxt}>Check-In</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                activeOpacity={0.85}
                onPress={() => setShowLobbyTv(true)}
              >
                <Tv size={14} color="#A7F3D0" />
                <Text style={[styles.heroSecondaryTxt, { color: '#A7F3D0' }]}>
                  Lobby TV
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4 KPI Grid — Equal 2x2 Layout with Crisp Visible Numbers */}
          <View style={styles.kpiRow}>
            <TouchableOpacity
              style={styles.kpiCard}
              activeOpacity={0.85}
              onPress={() => router.push('/(clinic)/queue')}
            >
              <View style={styles.kpiTop}>
                <View style={[styles.kpiIconBox, { backgroundColor: '#D1FAE5' }]}>
                  <Stethoscope size={17} color="#047857" />
                </View>
                <Text style={[styles.kpiValue, { color: '#065F46' }]}>
                  {inConsultation.length}
                </Text>
              </View>
              <Text style={styles.kpiTitle}>In Consultation</Text>
              <Text style={styles.kpiCaption}>Active chambers right now</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.kpiCard}
              activeOpacity={0.85}
              onPress={() => router.push('/(clinic)/queue')}
            >
              <View style={styles.kpiTop}>
                <View style={[styles.kpiIconBox, { backgroundColor: '#DBEAFE' }]}>
                  <Users size={17} color="#1D4ED8" />
                </View>
                <Text style={[styles.kpiValue, { color: '#1E3A8A' }]}>
                  {waitingLobby.length}
                </Text>
              </View>
              <Text style={styles.kpiTitle}>Waiting Lobby</Text>
              <Text style={styles.kpiCaption}>Patients in OPD queue</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.kpiRow}>
            <TouchableOpacity
              style={styles.kpiCard}
              activeOpacity={0.85}
              onPress={() => router.push('/(clinic)/appointments')}
            >
              <View style={styles.kpiTop}>
                <View style={[styles.kpiIconBox, { backgroundColor: '#F3E8FF' }]}>
                  <CheckCircle2 size={17} color="#7E22CE" />
                </View>
                <Text style={[styles.kpiValue, { color: '#6B21A8' }]}>
                  {completedToday.length}
                </Text>
              </View>
              <Text style={styles.kpiTitle}>Completed Today</Text>
              <Text style={styles.kpiCaption}>Consultations finished</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.kpiCard}
              activeOpacity={0.85}
              onPress={() => router.push('/(clinic)/doctors')}
            >
              <View style={styles.kpiTop}>
                <View style={[styles.kpiIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Building2 size={17} color="#B45309" />
                </View>
                <Text style={[styles.kpiValue, { color: '#92400E' }]}>
                  {activeDoctors.length}
                </Text>
              </View>
              <Text style={styles.kpiTitle}>Doctors On Duty</Text>
              <Text style={styles.kpiCaption}>{doctors.length} total assigned</Text>
            </TouchableOpacity>
          </View>

          {/* Live Token Queue Monitor */}
          <View style={styles.panelCard}>
            <View style={styles.panelHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Live Token Queue Monitor</Text>
                <Text style={styles.panelSub}>
                  Today's patient sequence ({appointments.length} total)
                </Text>
              </View>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => router.push('/(clinic)/queue')}
              >
                <Text style={styles.linkBtnTxt}>Chamber Deck</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.callNextBannerBtn,
                (callingNext || waitingLobby.length === 0) && { opacity: 0.55 },
              ]}
              onPress={handleCallNextGlobal}
              disabled={callingNext || waitingLobby.length === 0}
              activeOpacity={0.85}
            >
              {callingNext ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Play size={15} color="#FFFFFF" />
              )}
              <Text style={styles.callNextBannerTxt}>
                {waitingLobby.length > 0
                  ? `Call Next Token (#${waitingLobby[0].tokenNumber || '—'} · ${
                      waitingLobby[0].patientName
                    })`
                  : 'No Waiting Tokens to Summon'}
              </Text>
            </TouchableOpacity>

            {appointments.length === 0 ? (
              <View style={styles.emptyBox}>
                <ListOrdered size={28} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No OPD tokens today</Text>
                <Text style={styles.emptySub}>
                  Book a walk-in patient or check upcoming appointments to start the queue.
                </Text>
              </View>
            ) : (
              appointments.slice(0, 8).map((tok) => (
                <View key={tok.id} style={styles.tokenRow}>
                  <View
                    style={[
                      styles.tokenCircle,
                      tok.status === 'IN_CONSULTATION' && styles.tokenCircleActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tokenCircleTxt,
                        tok.status === 'IN_CONSULTATION' && { color: '#FFFFFF' },
                      ]}
                    >
                      #{tok.tokenNumber ?? '—'}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.tokenPatient} numberOfLines={1}>
                      {tok.patientName}
                    </Text>
                    <Text style={styles.tokenMeta} numberOfLines={1}>
                      Dr. {String(tok.doctorName || '').replace(/^Dr\.?\s*/i, '')}
                      {tok.slotTime ? ` • ${tok.slotTime}` : ''}
                    </Text>
                  </View>

                  <View style={styles.tokenRightCol}>
                    <StatusBadge status={tok.status} />
                    {tok.status === 'IN_CONSULTATION' && (
                      <TouchableOpacity
                        style={styles.miniDoneBtn}
                        onPress={() => handleQuickComplete(tok)}
                      >
                        <Text style={styles.miniDoneTxt}>Finish</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Chamber Occupancy Section */}
          <View style={styles.panelCard}>
            <View style={styles.panelHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Chamber Occupancy</Text>
                <Text style={styles.panelSub}>
                  Live status & waiting counts per assigned consultant
                </Text>
              </View>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => router.push('/(clinic)/doctors')}
              >
                <Text style={styles.linkBtnTxt}>Roster</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            {doctors.length === 0 ? (
              <View style={styles.emptyBox}>
                <Stethoscope size={28} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No doctors assigned yet</Text>
                <Text style={styles.emptySub}>
                  Open the Management tab to onboard or assign platform doctors.
                </Text>
              </View>
            ) : (
              doctors.map((doc) => {
                const docAppts = appointments.filter(
                  (a) => a.pharmacyDoctorId === doc.pharmacyDoctorId
                );
                const serving = docAppts.find((a) => a.status === 'IN_CONSULTATION');
                const waitingCount = docAppts.filter(
                  (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
                ).length;
                const doneCount = docAppts.filter((a) => a.status === 'COMPLETED').length;

                return (
                  <View key={doc.pharmacyDoctorId} style={styles.chamberCard}>
                    <View style={styles.chamberTop}>
                      {doc.imageUrl ? (
                        <Image source={{ uri: doc.imageUrl }} style={styles.docAvatarImg} />
                      ) : (
                        <View style={styles.docAvatar}>
                          <Text style={styles.docAvatarTxt}>
                            {String(doc.name || 'D')
                              .replace(/^Dr\.?\s*/i, '')
                              .charAt(0)
                              .toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docName} numberOfLines={1}>
                          Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                        </Text>
                        <Text style={styles.docSpec} numberOfLines={1}>
                          {doc.specialization}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.chamberPill,
                          serving
                            ? styles.pillConsulting
                            : doc.isActive === false
                            ? styles.pillInactive
                            : styles.pillFree,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chamberPillTxt,
                            serving
                              ? { color: '#065F46' }
                              : doc.isActive === false
                              ? { color: '#991B1B' }
                              : { color: colors.textSecondary },
                          ]}
                        >
                          {doc.isActive === false
                            ? 'Paused'
                            : serving
                            ? 'Consulting'
                            : 'Chamber Free'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.chamberStatsRow}>
                      <View style={styles.chamberStatBox}>
                        <Text style={styles.chamberStatLbl}>Serving</Text>
                        <Text style={styles.chamberStatVal}>
                          {serving ? `#${serving.tokenNumber ?? '—'}` : 'Idle'}
                        </Text>
                      </View>
                      <View style={styles.chamberStatBox}>
                        <Text style={styles.chamberStatLbl}>Waiting</Text>
                        <Text style={styles.chamberStatVal}>{waitingCount}</Text>
                      </View>
                      <View style={styles.chamberStatBox}>
                        <Text style={styles.chamberStatLbl}>Done</Text>
                        <Text style={styles.chamberStatVal}>{doneCount}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.manageQueueMiniBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/(clinic)/queue',
                            params: { pdId: doc.pharmacyDoctorId },
                          })
                        }
                      >
                        <Text style={styles.manageQueueMiniTxt}>Deck</Text>
                        <ArrowRight size={12} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* Lobby TV Display Board Modal */}
      <Modal
        visible={showLobbyTv}
        animationType="slide"
        onRequestClose={() => setShowLobbyTv(false)}
      >
        <View style={styles.tvScreen}>
          <View style={styles.tvHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.eyebrowRow}>
                <View style={styles.liveDot} />
                <Text style={styles.eyebrowTxt}>LOBBY WAITING ROOM DISPLAY</Text>
              </View>
              <Text style={styles.tvTitle} numberOfLines={1}>
                {clinic?.name || 'OshudWala Clinic'} OPD Board
              </Text>
            </View>
            <TouchableOpacity
              style={styles.tvCloseBtn}
              onPress={() => setShowLobbyTv(false)}
            >
              <X size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.tvContent}>
            {doctors.length === 0 ? (
              <View style={styles.tvEmpty}>
                <Clock size={32} color="#A7F3D0" />
                <Text style={styles.tvEmptyTxt}>No active chambers configured</Text>
              </View>
            ) : (
              doctors.map((doc) => {
                const docAppts = appointments.filter(
                  (a) => a.pharmacyDoctorId === doc.pharmacyDoctorId
                );
                const serving = docAppts.find((a) => a.status === 'IN_CONSULTATION');
                const nextUp = docAppts.filter(
                  (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
                );
                return (
                  <View key={doc.pharmacyDoctorId} style={styles.tvCard}>
                    <View style={styles.tvCardLeft}>
                      <Text style={styles.tvDocName}>
                        Dr. {String(doc.name || '').replace(/^Dr\.?\s*/i, '')}
                      </Text>
                      <Text style={styles.tvDocSpec}>{doc.specialization}</Text>
                      <Text style={styles.tvNextTxt}>
                        Next Up:{' '}
                        {nextUp.length > 0
                          ? nextUp
                              .slice(0, 3)
                              .map((x) => `#${x.tokenNumber || '—'}`)
                              .join(', ')
                          : 'Queue Empty'}
                      </Text>
                    </View>
                    <View style={styles.tvTokenBox}>
                      <Text style={styles.tvTokenLbl}>NOW SERVING</Text>
                      <Text style={styles.tvTokenNum}>
                        {serving ? `#${serving.tokenNumber ?? '—'}` : 'FREE'}
                      </Text>
                      <Text style={styles.tvPatientName} numberOfLines={1}>
                        {serving ? serving.patientName : `${nextUp.length} waiting`}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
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
    top: -50,
    right: -40,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399' },
  eyebrowTxt: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#A7F3D0',
  },
  heroIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
  },
  heroMetaTxt: { fontSize: 11.5, color: '#D1FAE5', flex: 1 },
  heroActionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#6EE7B7',
    paddingVertical: 10,
    borderRadius: 12,
  },
  heroPrimaryTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  heroSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroSecondaryTxt: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 5,
    elevation: 2,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  kpiTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textMain,
  },
  kpiCaption: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  panelCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  panelTitle: { fontSize: 15, fontWeight: '800', color: colors.textMain },
  panelSub: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.mintLight,
  },
  linkBtnTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestPrimary },
  callNextBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  callNextBannerTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: colors.textMain },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  tokenCircle: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenCircleActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  tokenCircleTxt: { fontSize: 13, fontWeight: '900', color: colors.textMain },
  tokenPatient: { fontSize: 13.5, fontWeight: '700', color: colors.textMain },
  tokenMeta: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  tokenRightCol: { alignItems: 'flex-end', gap: 5 },
  miniDoneBtn: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  miniDoneTxt: { fontSize: 10.5, fontWeight: '800', color: colors.forestPrimary },
  chamberCard: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  chamberTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docAvatarTxt: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  docName: { fontSize: 14, fontWeight: '800', color: colors.textMain },
  docSpec: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600' },
  chamberPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  pillConsulting: { backgroundColor: '#D1FAE5' },
  pillFree: { backgroundColor: '#E2E8F0' },
  pillInactive: { backgroundColor: '#FEE2E2' },
  chamberPillTxt: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  chamberStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chamberStatBox: {
    flex: 1,
    backgroundColor: colors.surfacePure,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chamberStatLbl: { fontSize: 9.5, fontWeight: '700', color: colors.textMuted },
  chamberStatVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textMain,
    marginTop: 1,
  },
  manageQueueMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestDark,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  manageQueueMiniTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  tvScreen: { flex: 1, backgroundColor: '#051B14', paddingTop: 44 },
  tvHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  tvTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginTop: 3 },
  tvCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tvContent: { padding: 16, gap: 12 },
  tvEmpty: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  tvEmptyTxt: { fontSize: 14, color: '#D1FAE5', fontWeight: '600' },
  tvCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#092F25',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.22)',
    gap: 12,
  },
  tvCardLeft: { flex: 1, gap: 3 },
  tvDocName: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  tvDocSpec: { fontSize: 12, color: '#A7F3D0', fontWeight: '600' },
  tvNextTxt: { fontSize: 11.5, color: '#D1FAE5', marginTop: 4 },
  tvTokenBox: {
    minWidth: 115,
    backgroundColor: '#075C40',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
  },
  tvTokenLbl: { fontSize: 9, fontWeight: '800', color: '#A7F3D0', letterSpacing: 1 },
  tvTokenNum: { fontSize: 26, fontWeight: '900', color: '#FFFFFF', marginVertical: 2 },
  tvPatientName: { fontSize: 11, color: '#ECFDF5', fontWeight: '600', maxWidth: 105 },
});
