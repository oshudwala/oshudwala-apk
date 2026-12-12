import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Users,
  Building2,
  HeartPulse,
  CheckCircle2,
  Play,
  ArrowRight,
  Stethoscope,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { WorkspaceHeader, MetricCard, StatusBadge } from '../../src/components/workspace';
import useAuthStore from '../../src/store/useAuthStore';
import doctorWorkspaceApi, { formatMinutes } from '../../src/services/api/doctorWorkspace.api';

const DOCTOR_NAV = [
  { label: 'Overview', route: '/(doctor)/home', matchEnd: '/home', icon: LayoutDashboard },
  { label: 'Live Token Queue', route: '/(doctor)/queue', matchEnd: '/queue', icon: Clock },
  { label: 'Appointments', route: '/(doctor)/appointments', matchEnd: '/appointments', icon: CalendarCheck },
  { label: 'Patient Records', route: '/(doctor)/patients', matchEnd: '/patients', icon: Users },
  { label: 'Associated Clinics', route: '/(doctor)/clinics', matchEnd: '/clinics', icon: Building2 },
];

export default function DoctorOverviewScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [selectedChamberId, setSelectedChamberId] = useState(null);
  const [queueData, setQueueData] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [updatingQueue, setUpdatingQueue] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];

  const loadWorkspace = useCallback(
    async (chamberOverride) => {
      try {
        const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
        setDoctorProfile(doc);

        const chambers = Array.isArray(doc?.pharmacies) ? doc.pharmacies : [];
        const activePdId =
          chamberOverride || selectedChamberId || chambers[0]?.id || null;
        if (activePdId && activePdId !== selectedChamberId) {
          setSelectedChamberId(activePdId);
        }

        if (activePdId) {
          const [q, appts] = await Promise.all([
            doctorWorkspaceApi.getLiveQueue(activePdId, todayIso).catch(() => null),
            doctorWorkspaceApi.getChamberAppointments(activePdId, todayIso).catch(() => []),
          ]);
          setQueueData(q);
          setAppointments(appts);
        } else {
          setQueueData(null);
          setAppointments([]);
        }
      } catch (err) {
        console.warn('Doctor overview load warning:', err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, selectedChamberId, todayIso]
  );

  useEffect(() => {
    loadWorkspace();
  }, [user]);

  const onRefresh = () => {
    setRefreshing(true);
    loadWorkspace();
  };

  const chambers = Array.isArray(doctorProfile?.pharmacies) ? doctorProfile.pharmacies : [];
  const activeChamber = chambers.find((c) => c.id === selectedChamberId) || chambers[0];

  const servingAppt = appointments.find((a) => a.status === 'IN_CONSULTATION');
  const waitingAppts = appointments.filter((a) => ['BOOKED', 'CHECKED_IN'].includes(a.status));
  const completedAppts = appointments.filter((a) => a.status === 'COMPLETED');
  const nextAppt = waitingAppts[0] || null;
  const queueStatus = queueData?.status || 'OPEN';

  const handleQueueStatusChange = async (nextStatus) => {
    if (!selectedChamberId) return;
    setUpdatingQueue(true);
    try {
      await doctorWorkspaceApi.updateQueueStatus(selectedChamberId, todayIso, nextStatus);
      setQueueData((prev) => ({ ...(prev || {}), status: nextStatus }));
      Alert.alert('Queue Updated', `Chamber queue is now ${nextStatus}.`);
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update queue status.');
    } finally {
      setUpdatingQueue(false);
    }
  };

  const handleCallNext = async () => {
    if (!nextAppt) {
      Alert.alert('Queue Empty', 'No waiting or checked-in patients in today’s queue.');
      return;
    }
    try {
      await doctorWorkspaceApi.updateAppointmentStatus(nextAppt.id, 'IN_CONSULTATION');
      await loadWorkspace(selectedChamberId);
      Alert.alert(
        'Patient Summoned',
        `Token #${nextAppt.tokenNumber} (${nextAppt.patient?.fullName || 'Patient'}) is now In Consultation.`
      );
    } catch (err) {
      Alert.alert('Action Failed', err.message || 'Could not summon next token.');
    }
  };

  const specText =
    doctorProfile?.specializations?.map((s) => s.specialization?.name).filter(Boolean).join(', ') ||
    'General Medicine';

  return (
    <View style={styles.container}>
      <WorkspaceHeader
        roleTitle="Doctor Clinical Desk"
        subtitle={doctorProfile?.fullName || user?.fullName}
        navItems={DOCTOR_NAV}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.forestPrimary]} />
        }
      >
        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loaderText}>Syncing clinical workspace...</Text>
          </View>
        ) : (
          <>
            {/* Doctor Identity & Live Queue Controls */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.docAvatar}>
                  <Stethoscope size={24} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docName}>
                    {doctorProfile?.fullName || user?.fullName || 'Doctor'}
                  </Text>
                  <Text style={styles.docSpec}>{specText}</Text>
                  <Text style={styles.docReg}>
                    {doctorProfile?.qualifications || 'MBBS'} • Reg:{' '}
                    {doctorProfile?.registrationNumber || 'Verified'}
                  </Text>
                </View>
                <StatusBadge status={queueStatus === 'OPEN' ? 'ACTIVE' : queueStatus === 'PAUSED' ? 'ON_BREAK' : 'INACTIVE'} />
              </View>

              {/* Affiliated Clinic Selector */}
              {chambers.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chamberTabs}
                >
                  {chambers.map((ch) => {
                    const active = ch.id === selectedChamberId;
                    return (
                      <TouchableOpacity
                        key={ch.id}
                        onPress={() => {
                          setSelectedChamberId(ch.id);
                          loadWorkspace(ch.id);
                        }}
                        style={[styles.chamberChip, active && styles.chamberChipActive]}
                      >
                        <Text style={[styles.chamberChipText, active && { color: '#FFFFFF' }]}>
                          {ch.pharmacy?.name || 'Clinic'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {/* Live Queue Status Controls */}
              {selectedChamberId && (
                <View style={styles.queueStatusBar}>
                  <Text style={styles.queueLabel}>LIVE CHAMBER STATUS</Text>
                  <View style={styles.queueBtnRow}>
                    {['OPEN', 'PAUSED', 'CLOSED'].map((st) => {
                      const active = queueStatus === st;
                      return (
                        <TouchableOpacity
                          key={st}
                          disabled={updatingQueue}
                          onPress={() => handleQueueStatusChange(st)}
                          style={[
                            styles.statusToggleBtn,
                            active &&
                              (st === 'OPEN'
                                ? { backgroundColor: '#16875B' }
                                : st === 'PAUSED'
                                ? { backgroundColor: '#D97706' }
                                : { backgroundColor: '#475569' }),
                          ]}
                        >
                          <Text style={[styles.statusToggleText, active && { color: '#FFFFFF' }]}>
                            {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* 4 KPI Cards (Matching Web DoctorOverview.jsx) */}
            <View style={styles.kpiGrid}>
              <MetricCard
                title="Serving Token"
                value={servingAppt ? `#${servingAppt.tokenNumber}` : 'Free'}
                caption={servingAppt?.patient?.fullName || 'No active consult'}
                icon={HeartPulse}
                colorScheme="emerald"
                style={styles.kpiItem}
              />
              <MetricCard
                title="Lobby Waiting"
                value={waitingAppts.length}
                caption={nextAppt ? `Next: #${nextAppt.tokenNumber}` : 'Queue clear'}
                icon={Clock}
                colorScheme="amber"
                style={styles.kpiItem}
              />
              <MetricCard
                title="Done Today"
                value={completedAppts.length}
                caption={`Total: ${appointments.length} appts`}
                icon={CheckCircle2}
                colorScheme="forest"
                style={styles.kpiItem}
              />
              <MetricCard
                title="Chambers"
                value={chambers.length}
                caption={activeChamber?.pharmacy?.city || 'Partner Clinics'}
                icon={Building2}
                colorScheme="blue"
                style={styles.kpiItem}
              />
            </View>

            {/* Active Patient Spotlight / Call Next */}
            <View style={styles.spotlightCard}>
              <View style={styles.spotlightHeader}>
                <Text style={styles.spotlightTitle}>
                  {servingAppt ? 'Currently In Consultation' : 'Chamber Ready for Next Patient'}
                </Text>
                {servingAppt ? (
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenBadgeText}>#{servingAppt.tokenNumber}</Text>
                  </View>
                ) : null}
              </View>

              {servingAppt ? (
                <View style={styles.servingBody}>
                  <Text style={styles.servingName}>
                    {servingAppt.patient?.fullName || 'Patient'}
                  </Text>
                  <Text style={styles.servingMeta}>
                    Phone: {servingAppt.patient?.phone || 'N/A'} • Slot:{' '}
                    {servingAppt.slot?.startMinute != null
                      ? formatMinutes(servingAppt.slot.startMinute)
                      : 'Walk-in'}
                  </Text>
                  {servingAppt.reason ? (
                    <Text style={styles.servingReason}>Reason: {servingAppt.reason}</Text>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => router.push('/(doctor)/queue')}
                    style={styles.openRoomBtn}
                  >
                    <Text style={styles.openRoomText}>Open Consultation & E-Rx Pad</Text>
                    <ArrowRight size={15} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.servingBody}>
                  <Text style={styles.servingMeta}>
                    {nextAppt
                      ? `Next in line: Token #${nextAppt.tokenNumber} (${nextAppt.patient?.fullName || 'Patient'})`
                      : 'No pending patients in today’s queue.'}
                  </Text>
                  {nextAppt && (
                    <TouchableOpacity onPress={handleCallNext} style={styles.openRoomBtn}>
                      <Play size={15} color="#FFFFFF" />
                      <Text style={styles.openRoomText}>Call Token #{nextAppt.tokenNumber} Now</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Quick Navigation Tiles */}
            <View style={styles.quickGrid}>
              <TouchableOpacity
                onPress={() => router.push('/(doctor)/queue')}
                style={styles.quickTile}
              >
                <Clock size={20} color={colors.forestPrimary} />
                <Text style={styles.quickTileTitle}>Live Queue & Rx</Text>
                <Text style={styles.quickTileSub}>{waitingAppts.length} waiting</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(doctor)/appointments')}
                style={styles.quickTile}
              >
                <CalendarCheck size={20} color="#2563EB" />
                <Text style={styles.quickTileTitle}>Appointments</Text>
                <Text style={styles.quickTileSub}>{appointments.length} today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(doctor)/patients')}
                style={styles.quickTile}
              >
                <Users size={20} color="#047857" />
                <Text style={styles.quickTileTitle}>Patient Search</Text>
                <Text style={styles.quickTileSub}>EHR History</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(doctor)/clinics')}
                style={styles.quickTile}
              >
                <Building2 size={20} color="#7E22CE" />
                <Text style={styles.quickTileTitle}>OPD Schedule</Text>
                <Text style={styles.quickTileSub}>{chambers.length} Clinics</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  loaderBox: { paddingVertical: 80, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 12.5, color: colors.textSecondary },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 14,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docAvatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: { fontSize: 16, fontWeight: '800', color: colors.forestDeep },
  docSpec: { fontSize: 12, fontWeight: '700', color: colors.forestPrimary, marginTop: 1 },
  docReg: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  chamberTabs: { gap: 8, marginTop: 12 },
  chamberChip: {
    backgroundColor: '#F0F8F2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C6E7D4',
  },
  chamberChipActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  chamberChipText: { fontSize: 11.5, fontWeight: '700', color: colors.forestDeep },
  queueStatusBar: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  queueLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  queueBtnRow: { flexDirection: 'row', gap: 8 },
  statusToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  statusToggleText: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiItem: { width: '48.4%' },
  spotlightCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#C6E7D4',
    marginBottom: 14,
  },
  spotlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  spotlightTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDeep },
  tokenBadge: {
    backgroundColor: colors.forestDeep,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  tokenBadgeText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  servingBody: { gap: 6 },
  servingName: { fontSize: 16, fontWeight: '800', color: colors.textMain },
  servingMeta: { fontSize: 12, color: colors.textSecondary },
  servingReason: { fontSize: 12, color: colors.forestPrimary, fontWeight: '600' },
  openRoomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 6,
  },
  openRoomText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickTile: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  quickTileTitle: { fontSize: 13, fontWeight: '800', color: colors.forestDeep, marginTop: 4 },
  quickTileSub: { fontSize: 11, color: colors.textSecondary },
});
