import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Link2,
  Power,
  CheckCircle2,
  Trash2,
  Calendar,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const DAYS_LIST = [
  { label: 'Mon', dayOfWeek: 1 },
  { label: 'Tue', dayOfWeek: 2 },
  { label: 'Wed', dayOfWeek: 3 },
  { label: 'Thu', dayOfWeek: 4 },
  { label: 'Fri', dayOfWeek: 5 },
  { label: 'Sat', dayOfWeek: 6 },
  { label: 'Sun', dayOfWeek: 0 },
];

export default function AdminAssignDoctorsPanel() {
  const [viewMode, setViewMode] = useState('wizard'); // 'wizard' | 'directory'
  const [clinics, setClinics] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedClinicId, setSelectedClinicId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [feeRupees, setFeeRupees] = useState('500');
  const [selectedDays, setSelectedDays] = useState([1, 2, 3, 4, 5, 6]);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [slotDuration, setSlotDuration] = useState('15');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [ph, docs] = await Promise.all([
        adminWorkspaceApi.getPharmacies().catch(() => []),
        adminWorkspaceApi.getDoctors().catch(() => []),
      ]);
      const cls = ph.filter((p) => p.hasClinicService);
      setClinics(cls);
      setDoctors(docs);
      if (cls.length && !selectedClinicId) setSelectedClinicId(cls[0].id);
      if (docs.length && !selectedDoctorId) setSelectedDoctorId(docs[0].id);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedClinicId, selectedDoctorId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const existingAssignments = useMemo(() => {
    const out = [];
    doctors.forEach((doc) => {
      (doc.pharmacies || []).forEach((pa) => {
        out.push({
          id: pa.id,
          doctorId: doc.id,
          doctorName: doc.fullName,
          clinicId: pa.pharmacyId,
          clinicName: pa.pharmacy?.name || 'Clinic',
          fee: Math.round(Number(pa.consultationFeePaise || 0) / 100),
          isActive: pa.isActive !== false,
        });
      });
    });
    return out;
  }, [doctors]);

  const toggleDay = (d) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const handleAssign = async () => {
    if (!selectedClinicId || !selectedDoctorId) {
      Alert.alert('Select Both', 'Choose a clinic and doctor.');
      return;
    }
    setAssigning(true);
    try {
      const assignment = await adminWorkspaceApi.assignDoctor({
        pharmacyId: selectedClinicId,
        doctorId: selectedDoctorId,
        consultationFeePaise: Math.round((Number(feeRupees) || 0) * 100),
      });

      const pharmacyDoctorId = assignment?.id || assignment?.pharmacyDoctor?.id;
      if (pharmacyDoctorId && selectedDays.length > 0) {
        await Promise.allSettled(
          selectedDays.map((dayOfWeek) =>
            adminWorkspaceApi.createDoctorSchedule({
              pharmacyDoctorId,
              dayOfWeek,
              startTime: startTime.trim() || '10:00',
              endTime: endTime.trim() || '13:00',
              slotDurationMinutes: Math.max(5, parseInt(slotDuration, 10) || 15),
            })
          )
        );
      }

      await loadData(true);
      Alert.alert('Assigned', 'Doctor linked to clinic with chamber schedule.');
    } catch (err) {
      Alert.alert('Assign Failed', err?.response?.data?.message || err?.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleToggle = async (asgn) => {
    try {
      await adminWorkspaceApi.toggleDoctorAssignment(asgn.id, !asgn.isActive);
      await loadData(true);
    } catch (err) {
      Alert.alert('Update Failed', err?.response?.data?.message || err?.message);
    }
  };

  const handleRemove = (asgn) => {
    Alert.alert(
      'Remove Assignment',
      `Unassign Dr. ${asgn.doctorName} from ${asgn.clinicName}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminWorkspaceApi.unassignDoctor(asgn.id);
              await loadData(true);
            } catch (err) {
              Alert.alert('Remove Failed', err?.response?.data?.message || err?.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      {/* Sub-mode Toggle */}
      <View style={styles.subBar}>
        <TouchableOpacity
          onPress={() => setViewMode('wizard')}
          style={[styles.subBtn, viewMode === 'wizard' && styles.subBtnActive]}
        >
          <Text style={[styles.subBtnTxt, viewMode === 'wizard' && { color: '#ffffff' }]}>
            Assign Doctor & Schedule
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode('directory')}
          style={[styles.subBtn, viewMode === 'directory' && styles.subBtnActive]}
        >
          <Text style={[styles.subBtnTxt, viewMode === 'directory' && { color: '#ffffff' }]}>
            Directory ({existingAssignments.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={['#064e3b']}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : viewMode === 'wizard' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Step 1: Select Partner Clinic</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {clinics.map((c) => {
                const active = selectedClinicId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setSelectedClinicId(c.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionTitle}>Step 2: Select Doctor</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {doctors.map((d) => {
                const active = selectedDoctorId === d.id;
                return (
                  <TouchableOpacity
                    key={d.id}
                    onPress={() => setSelectedDoctorId(d.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                      Dr. {d.fullName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionTitle}>Step 3: Consultation Fee & Chamber Days</Text>
            <TextInput
              value={feeRupees}
              onChangeText={setFeeRupees}
              placeholder="Consultation Fee (₹)"
              keyboardType="numeric"
              style={styles.input}
            />

            <View style={styles.daysRow}>
              {DAYS_LIST.map((d) => {
                const active = selectedDays.includes(d.dayOfWeek);
                return (
                  <TouchableOpacity
                    key={d.dayOfWeek}
                    onPress={() => toggleDay(d.dayOfWeek)}
                    style={[styles.dayPill, active && styles.dayPillActive]}
                  >
                    <Text style={[styles.dayTxt, active && { color: '#ffffff' }]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.timeRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.miniLbl}>Start (HH:MM)</Text>
                <TextInput value={startTime} onChangeText={setStartTime} style={styles.input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.miniLbl}>End (HH:MM)</Text>
                <TextInput value={endTime} onChangeText={setEndTime} style={styles.input} />
              </View>
              <View style={{ flex: 0.8 }}>
                <Text style={styles.miniLbl}>Mins/Slot</Text>
                <TextInput
                  value={slotDuration}
                  onChangeText={setSlotDuration}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>

            <TouchableOpacity disabled={assigning} onPress={handleAssign} style={styles.primaryBtn}>
              {assigning ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={styles.btnInner}>
                  <Link2 size={15} color="#ffffff" />
                  <Text style={styles.primaryBtnTxt}>Confirm Assignment & Schedule</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        ) : existingAssignments.length === 0 ? (
          <Text style={styles.emptyTxt}>No doctor-clinic assignments found.</Text>
        ) : (
          existingAssignments.map((a) => (
            <View key={a.id} style={styles.card}>
              <View style={styles.headRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>Dr. {a.doctorName}</Text>
                  <Text style={styles.sub}>
                    {a.clinicName} • Fee ₹{a.fee}
                  </Text>
                </View>
                <StatusBadge status={a.isActive ? 'ACTIVE' : 'SUSPENDED'} />
              </View>
              <View style={styles.dirActions}>
                <TouchableOpacity onPress={() => handleToggle(a)} style={styles.toggleBtn}>
                  <Power size={13} color="#064e3b" />
                  <Text style={styles.toggleTxt}>
                    {a.isActive ? 'Pause Chamber' : 'Activate Chamber'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleRemove(a)} style={styles.delBtn}>
                  <Trash2 size={13} color="#be123c" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  subBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  subBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  subBtnActive: { backgroundColor: '#064e3b' },
  subBtnTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  sectionTitle: { fontSize: 12.5, fontWeight: '900', color: '#0f172a' },
  chipRow: { gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  chipActive: { backgroundColor: '#064e3b' },
  chipTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
  },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  dayPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  dayPillActive: { backgroundColor: '#064e3b' },
  dayTxt: { fontSize: 11, fontWeight: '800', color: '#475569' },
  timeRow: { flexDirection: 'row', gap: 8 },
  miniLbl: { fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 4 },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  primaryBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  dirActions: { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingVertical: 9,
  },
  toggleTxt: { fontSize: 11.5, fontWeight: '800', color: '#064e3b' },
  delBtn: {
    backgroundColor: '#ffe4e6',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
});
