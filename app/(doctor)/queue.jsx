import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Users,
  Building2,
  Play,
  Plus,
  Trash2,
  CheckCircle2,
  UserCheck,
  XCircle,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { WorkspaceHeader, StatusBadge } from '../../src/components/workspace';
import useAuthStore from '../../src/store/useAuthStore';
import doctorWorkspaceApi, { formatMinutes } from '../../src/services/api/doctorWorkspace.api';

const DOCTOR_NAV = [
  { label: 'Overview', route: '/(doctor)/home', matchEnd: '/home', icon: LayoutDashboard },
  { label: 'Live Token Queue', route: '/(doctor)/queue', matchEnd: '/queue', icon: Clock },
  { label: 'Appointments', route: '/(doctor)/appointments', matchEnd: '/appointments', icon: CalendarCheck },
  { label: 'Patient Records', route: '/(doctor)/patients', matchEnd: '/patients', icon: Users },
  { label: 'Associated Clinics', route: '/(doctor)/clinics', matchEnd: '/clinics', icon: Building2 },
];

export default function DoctorQueueScreen() {
  const { user } = useAuthStore();
  const todayIso = new Date().toISOString().split('T')[0];

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chambers, setChambers] = useState([]);
  const [selectedChamberId, setSelectedChamberId] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [submitting, setSubmitting] = useState(false);

  // Clinical Consultation Form for IN_CONSULTATION token
  const [vitals, setVitals] = useState({ bp: '', pulse: '', temp: '', weight: '', spO2: '' });
  const [diagnosis, setDiagnosis] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [advice, setAdvice] = useState('');
  const [medicines, setMedicines] = useState([{ name: '', dosage: '1 tab twice daily', duration: '5 days' }]);

  const loadQueue = useCallback(
    async (pdIdOverride) => {
      try {
        const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
        const list = Array.isArray(doc?.pharmacies) ? doc.pharmacies : [];
        setChambers(list);
        const targetId = pdIdOverride || selectedChamberId || list[0]?.id || null;
        if (targetId && targetId !== selectedChamberId) setSelectedChamberId(targetId);

        if (targetId) {
          const appts = await doctorWorkspaceApi.getChamberAppointments(targetId, todayIso);
          setAppointments(appts);
        } else {
          setAppointments([]);
        }
      } catch (err) {
        console.warn('Queue load error:', err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, selectedChamberId, todayIso]
  );

  useEffect(() => {
    loadQueue();
  }, [user]);

  const servingToken = appointments.find((a) => a.status === 'IN_CONSULTATION');
  const nextWaiting = appointments.find((a) => ['CHECKED_IN', 'BOOKED'].includes(a.status));

  const handleTransition = async (apptId, nextStatus, notesObj) => {
    setSubmitting(true);
    try {
      await doctorWorkspaceApi.updateAppointmentStatus(apptId, nextStatus, notesObj);
      await loadQueue(selectedChamberId);
      if (nextStatus === 'COMPLETED') {
        setVitals({ bp: '', pulse: '', temp: '', weight: '', spO2: '' });
        setDiagnosis('');
        setSymptoms('');
        setAdvice('');
        setMedicines([{ name: '', dosage: '1 tab twice daily', duration: '5 days' }]);
        Alert.alert('Consultation Completed', 'Clinical notes and e-prescription saved to appointment record.');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update appointment status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteConsultation = () => {
    if (!servingToken) return;
    const notesPayload = {
      vitals,
      symptoms: symptoms.trim(),
      diagnosis: diagnosis.trim(),
      medicines: medicines.filter((m) => m.name.trim()),
      advice: advice.trim(),
      completedAt: new Date().toISOString(),
    };
    handleTransition(servingToken.id, 'COMPLETED', notesPayload);
  };

  const filtered = appointments.filter((a) => {
    if (activeFilter === 'ALL') return true;
    return a.status === activeFilter;
  });

  return (
    <View style={styles.container}>
      <WorkspaceHeader
        roleTitle="Live Token Queue"
        subtitle={`Queue Date: ${todayIso}`}
        navItems={DOCTOR_NAV}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadQueue(selectedChamberId);
            }}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Chamber selector */}
        {chambers.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chamberRow}>
            {chambers.map((ch) => (
              <TouchableOpacity
                key={ch.id}
                onPress={() => {
                  setSelectedChamberId(ch.id);
                  loadQueue(ch.id);
                }}
                style={[styles.chamberBtn, selectedChamberId === ch.id && styles.chamberBtnActive]}
              >
                <Text style={[styles.chamberBtnText, selectedChamberId === ch.id && { color: '#FFFFFF' }]}>
                  {ch.pharmacy?.name || 'Clinic'}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.forestPrimary} style={{ marginTop: 50 }} />
        ) : (
          <>
            {/* Active Consultation Room Pad */}
            {servingToken ? (
              <View style={styles.consultCard}>
                <View style={styles.consultTop}>
                  <View style={styles.tokenCircle}>
                    <Text style={styles.tokenCircleText}>#{servingToken.tokenNumber}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.consultPatientName}>
                      {servingToken.patient?.fullName || 'Patient'}
                    </Text>
                    <Text style={styles.consultPatientMeta}>
                      {servingToken.patient?.phone || ''} • {servingToken.appointmentNumber}
                    </Text>
                  </View>
                  <StatusBadge status="IN_CONSULTATION" />
                </View>

                <Text style={styles.padSectionLabel}>RECORD CLINICAL VITALS</Text>
                <View style={styles.vitalsGrid}>
                  <TextInput
                    style={styles.vitalInput}
                    placeholder="BP (120/80)"
                    value={vitals.bp}
                    onChangeText={(v) => setVitals({ ...vitals, bp: v })}
                  />
                  <TextInput
                    style={styles.vitalInput}
                    placeholder="Pulse (bpm)"
                    keyboardType="numeric"
                    value={vitals.pulse}
                    onChangeText={(v) => setVitals({ ...vitals, pulse: v })}
                  />
                  <TextInput
                    style={styles.vitalInput}
                    placeholder="Temp (°F)"
                    keyboardType="numeric"
                    value={vitals.temp}
                    onChangeText={(v) => setVitals({ ...vitals, temp: v })}
                  />
                  <TextInput
                    style={styles.vitalInput}
                    placeholder="SpO2 (%)"
                    keyboardType="numeric"
                    value={vitals.spO2}
                    onChangeText={(v) => setVitals({ ...vitals, spO2: v })}
                  />
                </View>

                <Text style={styles.padSectionLabel}>SYMPTOMS & DIAGNOSIS</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Presenting symptoms..."
                  value={symptoms}
                  onChangeText={setSymptoms}
                />
                <TextInput
                  style={[styles.textInput, { marginTop: 8 }]}
                  placeholder="Clinical diagnosis..."
                  value={diagnosis}
                  onChangeText={setDiagnosis}
                />

                <View style={styles.rxHeader}>
                  <Text style={styles.padSectionLabel}>E-PRESCRIPTION MEDICINES</Text>
                  <TouchableOpacity
                    onPress={() =>
                      setMedicines([...medicines, { name: '', dosage: '1 tab twice daily', duration: '5 days' }])
                    }
                    style={styles.addMedBtn}
                  >
                    <Plus size={12} color={colors.forestPrimary} />
                    <Text style={styles.addMedText}>Add Medicine</Text>
                  </TouchableOpacity>
                </View>

                {medicines.map((med, idx) => (
                  <View key={idx} style={styles.medRow}>
                    <TextInput
                      style={[styles.textInput, { flex: 1.4 }]}
                      placeholder="Medicine name"
                      value={med.name}
                      onChangeText={(val) => {
                        const copy = [...medicines];
                        copy[idx].name = val;
                        setMedicines(copy);
                      }}
                    />
                    <TextInput
                      style={[styles.textInput, { flex: 1 }]}
                      placeholder="Dosage"
                      value={med.dosage}
                      onChangeText={(val) => {
                        const copy = [...medicines];
                        copy[idx].dosage = val;
                        setMedicines(copy);
                      }}
                    />
                    {medicines.length > 1 && (
                      <TouchableOpacity
                        onPress={() => setMedicines(medicines.filter((_, i) => i !== idx))}
                        style={{ padding: 6 }}
                      >
                        <Trash2 size={15} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}

                <TextInput
                  style={[styles.textInput, { marginTop: 8 }]}
                  placeholder="Clinical advice / follow-up..."
                  value={advice}
                  onChangeText={setAdvice}
                />

                <View style={styles.consultActions}>
                  <TouchableOpacity
                    disabled={submitting}
                    onPress={() => handleTransition(servingToken.id, 'NO_SHOW')}
                    style={styles.noShowBtn}
                  >
                    <XCircle size={15} color="#BE123C" />
                    <Text style={styles.noShowText}>No Show</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={submitting}
                    onPress={handleCompleteConsultation}
                    style={styles.completeBtn}
                  >
                    <CheckCircle2 size={16} color="#FFFFFF" />
                    <Text style={styles.completeBtnText}>
                      {submitting ? 'Saving...' : 'Complete & Save Notes'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.callNextBox}>
                <Text style={styles.callNextTitle}>No Active Patient in Chamber</Text>
                <Text style={styles.callNextSub}>
                  {nextWaiting
                    ? `Next waiting: Token #${nextWaiting.tokenNumber} (${nextWaiting.patient?.fullName || 'Patient'})`
                    : 'Queue is clear for today.'}
                </Text>
                {nextWaiting && (
                  <TouchableOpacity
                    disabled={submitting}
                    onPress={() => handleTransition(nextWaiting.id, 'IN_CONSULTATION')}
                    style={styles.callNextBtn}
                  >
                    <Play size={15} color="#FFFFFF" />
                    <Text style={styles.callNextBtnText}>
                      Call Token #{nextWaiting.tokenNumber} to Chamber
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {['ALL', 'BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED'].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setActiveFilter(st)}
                  style={[styles.filterPill, activeFilter === st && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, activeFilter === st && { color: '#FFFFFF' }]}>
                    {st.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Token List */}
            {filtered.length === 0 ? (
              <View style={styles.emptyBox}>
                <Clock size={32} color={colors.textMuted} />
                <Text style={styles.emptyText}>No tokens in this view for {todayIso}.</Text>
              </View>
            ) : (
              filtered.map((appt) => (
                <View key={appt.id} style={styles.tokenRowCard}>
                  <View style={styles.tokenNumBox}>
                    <Text style={styles.tokenNumText}>#{appt.tokenNumber}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowPatientName}>{appt.patient?.fullName || 'Patient'}</Text>
                    <Text style={styles.rowMeta}>
                      {appt.slot?.startMinute != null ? formatMinutes(appt.slot.startMinute) : ''} •{' '}
                      {appt.patient?.phone || ''}
                    </Text>
                    <StatusBadge status={appt.status} style={{ marginTop: 4 }} />
                  </View>
                  <View style={styles.rowActions}>
                    {appt.status === 'BOOKED' && (
                      <TouchableOpacity
                        onPress={() => handleTransition(appt.id, 'CHECKED_IN')}
                        style={styles.rowBtnOutline}
                      >
                        <UserCheck size={13} color={colors.forestPrimary} />
                        <Text style={styles.rowBtnOutlineText}>Check In</Text>
                      </TouchableOpacity>
                    )}
                    {['BOOKED', 'CHECKED_IN'].includes(appt.status) && !servingToken && (
                      <TouchableOpacity
                        onPress={() => handleTransition(appt.id, 'IN_CONSULTATION')}
                        style={styles.rowBtnPrimary}
                      >
                        <Play size={12} color="#FFFFFF" />
                        <Text style={styles.rowBtnPrimaryText}>Call</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  chamberRow: { gap: 8, marginBottom: 12 },
  chamberBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  chamberBtnActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  chamberBtnText: { fontSize: 12, fontWeight: '700', color: colors.forestDeep },
  consultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    marginBottom: 14,
  },
  consultTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  tokenCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.forestDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenCircleText: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  consultPatientName: { fontSize: 15, fontWeight: '800', color: colors.forestDeep },
  consultPatientMeta: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  padSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 6,
  },
  vitalsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vitalInput: {
    width: '48.2%',
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  textInput: {
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
  },
  rxHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  addMedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  addMedText: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  consultActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  noShowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  noShowText: { fontSize: 12, fontWeight: '800', color: '#BE123C' },
  completeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  completeBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  callNextBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 14,
  },
  callNextTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDeep },
  callNextSub: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  callNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 12,
  },
  callNextBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  filterRow: { gap: 8, marginBottom: 12 },
  filterPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  filterPillActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  filterPillText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  emptyBox: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyText: { fontSize: 12.5, color: colors.textSecondary },
  tokenRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 10,
  },
  tokenNumBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenNumText: { fontSize: 13.5, fontWeight: '900', color: colors.forestDeep },
  rowPatientName: { fontSize: 13.5, fontWeight: '800', color: colors.forestDeep },
  rowMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  rowActions: { flexDirection: 'row', gap: 6 },
  rowBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.forestPrimary,
  },
  rowBtnOutlineText: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  rowBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: colors.forestPrimary,
  },
  rowBtnPrimaryText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
});
