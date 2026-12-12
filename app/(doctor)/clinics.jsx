import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Users,
  Building2,
  MapPin,
  Phone,
  Plus,
  Calendar,
  X,
  Zap,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { WorkspaceHeader, StatusBadge } from '../../src/components/workspace';
import useAuthStore from '../../src/store/useAuthStore';
import doctorWorkspaceApi, { DAY_NAMES, formatMinutes } from '../../src/services/api/doctorWorkspace.api';

const DOCTOR_NAV = [
  { label: 'Overview', route: '/(doctor)/home', matchEnd: '/home', icon: LayoutDashboard },
  { label: 'Live Token Queue', route: '/(doctor)/queue', matchEnd: '/queue', icon: Clock },
  { label: 'Appointments', route: '/(doctor)/appointments', matchEnd: '/appointments', icon: CalendarCheck },
  { label: 'Patient Records', route: '/(doctor)/patients', matchEnd: '/patients', icon: Users },
  { label: 'Associated Clinics', route: '/(doctor)/clinics', matchEnd: '/clinics', icon: Building2 },
];

export default function DoctorClinicsScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chambers, setChambers] = useState([]);
  const [schedulesByChamber, setSchedulesByChamber] = useState({});

  // Add weekly schedule modal
  const [scheduleModalChamber, setScheduleModalChamber] = useState(null);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startHour, setStartHour] = useState('10');
  const [endHour, setEndHour] = useState('13');
  const [slotDuration, setSlotDuration] = useState('15');
  const [slotCapacity, setSlotCapacity] = useState('1');
  const [saving, setSaving] = useState(false);

  const loadClinics = useCallback(async () => {
    try {
      const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
      const list = Array.isArray(doc?.pharmacies) ? doc.pharmacies : [];
      setChambers(list);

      const schedEntries = await Promise.all(
        list.map(async (c) => {
          const sched = await doctorWorkspaceApi.getSchedules(c.id).catch(() => c.schedules || []);
          return [c.id, sched];
        })
      );
      setSchedulesByChamber(Object.fromEntries(schedEntries));
    } catch (err) {
      console.warn('Doctor clinics load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadClinics();
  }, [loadClinics]);

  const handleSaveSchedule = async () => {
    if (!scheduleModalChamber) return;
    const sMin = (parseInt(startHour, 10) || 10) * 60;
    const eMin = (parseInt(endHour, 10) || 13) * 60;
    const dur = parseInt(slotDuration, 10) || 15;
    const cap = parseInt(slotCapacity, 10) || 1;
    const todayIso = new Date().toISOString().split('T')[0];

    setSaving(true);
    try {
      await doctorWorkspaceApi.createSchedule({
        pharmacyDoctorId: scheduleModalChamber.id,
        recurrenceType: 'WEEKLY',
        dayOfWeek,
        startMinute: sMin,
        endMinute: eMin,
        slotDurationMinutes: dur,
        slotCapacity: cap,
        validFrom: todayIso,
      });
      setScheduleModalChamber(null);
      await loadClinics();
      Alert.alert('Schedule Added', 'Weekly OPD schedule rule saved.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not save schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSlots = async (pharmacyDoctorId) => {
    const today = new Date();
    const nextWeek = new Date(Date.now() + 7 * 86400000);
    const fromDate = today.toISOString().split('T')[0];
    const toDate = nextWeek.toISOString().split('T')[0];
    try {
      await doctorWorkspaceApi.generateSlots(pharmacyDoctorId, fromDate, toDate);
      Alert.alert('Slots Generated', `Appointment slots generated for ${fromDate} to ${toDate}.`);
    } catch (err) {
      Alert.alert('Notice', err.message || 'Could not generate booking slots.');
    }
  };

  return (
    <View style={styles.container}>
      <WorkspaceHeader
        roleTitle="Associated Clinics & OPD"
        subtitle="Manage chamber rules & slot generation"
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
              loadClinics();
            }}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.forestPrimary} style={{ marginTop: 40 }} />
        ) : chambers.length === 0 ? (
          <View style={styles.emptyBox}>
            <Building2 size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Affiliated Clinics Yet</Text>
            <Text style={styles.emptySub}>
              Once a clinic or platform admin assigns your profile to a chamber, your schedule will appear here.
            </Text>
          </View>
        ) : (
          chambers.map((ch) => {
            const ph = ch.pharmacy || {};
            const scheds = schedulesByChamber[ch.id] || ch.schedules || [];
            const feeRs = Math.round(Number(ch.consultationFeePaise || 0) / 100);
            return (
              <View key={ch.id} style={styles.clinicCard}>
                <View style={styles.clinicHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clinicName}>{ph.name || 'Partner Clinic'}</Text>
                    <View style={styles.metaRow}>
                      <MapPin size={12} color={colors.textSecondary} />
                      <Text style={styles.metaText}>
                        {[ph.line1, ph.city].filter(Boolean).join(', ') || 'Verified Chamber'}
                      </Text>
                    </View>
                    {ph.phone ? (
                      <View style={styles.metaRow}>
                        <Phone size={12} color={colors.textSecondary} />
                        <Text style={styles.metaText}>{ph.phone}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <StatusBadge status={ch.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    <Text style={styles.feeText}>Fee: ₹{feeRs}</Text>
                  </View>
                </View>

                <View style={styles.schedHeader}>
                  <Text style={styles.schedHeading}>Weekly OPD Schedules ({scheds.length})</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => handleGenerateSlots(ch.id)}
                      style={styles.genBtn}
                    >
                      <Zap size={12} color={colors.forestPrimary} />
                      <Text style={styles.genBtnText}>Gen 7d Slots</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setScheduleModalChamber(ch)}
                      style={styles.addBtn}
                    >
                      <Plus size={12} color="#FFFFFF" />
                      <Text style={styles.addBtnText}>Add Rule</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {scheds.length === 0 ? (
                  <Text style={{ fontSize: 11.5, color: colors.textMuted, paddingVertical: 6 }}>
                    No recurring schedule rules configured yet.
                  </Text>
                ) : (
                  scheds.map((s) => (
                    <View key={s.id} style={styles.schedRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Calendar size={13} color={colors.forestPrimary} />
                        <Text style={styles.dayLabel}>
                          {s.dayOfWeek != null ? DAY_NAMES[s.dayOfWeek] : s.recurrenceType}
                        </Text>
                      </View>
                      <Text style={styles.timeLabel}>
                        {formatMinutes(s.startMinute)} - {formatMinutes(s.endMinute)} ({s.slotDurationMinutes}m)
                      </Text>
                    </View>
                  ))
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Add Schedule Modal */}
      <Modal
        visible={Boolean(scheduleModalChamber)}
        transparent
        animationType="slide"
        onRequestClose={() => setScheduleModalChamber(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>Add OPD Schedule Rule</Text>
              <TouchableOpacity onPress={() => setScheduleModalChamber(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Day of Week</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 12 }}>
              {DAY_NAMES.map((name, idx) => (
                <TouchableOpacity
                  key={name}
                  onPress={() => setDayOfWeek(idx)}
                  style={[styles.dayChip, dayOfWeek === idx && styles.dayChipActive]}
                >
                  <Text style={[styles.dayChipText, dayOfWeek === idx && { color: '#FFFFFF' }]}>
                    {name.slice(0, 3)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Start Hour (0-23)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={startHour}
                  onChangeText={setStartHour}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>End Hour (1-24)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={endHour}
                  onChangeText={setEndHour}
                />
              </View>
            </View>

            <View style={[styles.row2, { marginTop: 10 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Slot Mins (5-240)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={slotDuration}
                  onChangeText={setSlotDuration}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Capacity / Slot</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={slotCapacity}
                  onChangeText={setSlotCapacity}
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSaveSchedule}
              disabled={saving}
              style={styles.saveBtn}
            >
              <Text style={styles.saveBtnText}>
                {saving ? 'Saving Rule...' : 'Save Weekly Schedule'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDeep },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  clinicCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 14,
  },
  clinicHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  clinicName: { fontSize: 15.5, fontWeight: '800', color: colors.forestDeep, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText: { fontSize: 11.5, color: colors.textSecondary },
  feeText: { fontSize: 13, fontWeight: '800', color: colors.forestPrimary },
  schedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 8,
  },
  schedHeading: { fontSize: 12.5, fontWeight: '800', color: colors.forestDeep },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  genBtnText: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  schedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  dayLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain },
  timeLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDeep },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMain, marginBottom: 6 },
  dayChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  dayChipActive: { backgroundColor: colors.forestPrimary },
  dayChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  saveBtn: {
    backgroundColor: colors.forestPrimary,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
