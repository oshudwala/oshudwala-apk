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
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  X,
  Users,
  Stethoscope,
  IndianRupee,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const DATE_FILTERS = [
  { key: 'ALL', label: 'All Dates' },
  { key: 'TODAY', label: 'Today' },
  { key: 'TOMORROW', label: 'Tomorrow' },
];

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'BOOKED', label: 'Booked' },
  { key: 'CHECKED_IN', label: 'Checked In' },
  { key: 'IN_PROGRESS', label: 'In Chamber' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'NO_SHOW', label: 'No Show' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const formatSlotMinutes = (mins) => {
  if (mins == null) return '';
  const m = Number(mins);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return `${hh}:${String(rem).padStart(2, '0')} ${ampm}`;
};

export default function AdminAppointmentsPanel() {
  const [appointments, setAppointments] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [clinicFilter, setClinicFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [list, phList] = await Promise.all([
        adminWorkspaceApi.getAllAppointments({ limit: 200 }).catch(() => []),
        adminWorkspaceApi.getPharmacies().catch(() => []),
      ]);
      setAppointments(list);
      setClinics(phList.filter((p) => p.hasClinicService));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (clinicFilter !== 'ALL' && a.pharmacyId !== clinicFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      const d = String(a.slotDate || '').slice(0, 10);
      if (dateFilter === 'TODAY' && d !== todayStr) return false;
      if (dateFilter === 'TOMORROW' && d !== tomorrowStr) return false;
      if (!q) return true;
      return (
        String(a.patientName || '').toLowerCase().includes(q) ||
        String(a.patientPhone || '').toLowerCase().includes(q) ||
        String(a.doctorName || '').toLowerCase().includes(q) ||
        String(a.clinicName || '').toLowerCase().includes(q) ||
        String(a.tokenNumber || '').includes(q)
      );
    });
  }, [appointments, clinicFilter, statusFilter, dateFilter, search, todayStr, tomorrowStr]);

  const kpis = useMemo(() => {
    const waiting = appointments.filter(
      (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
    ).length;
    const inChamber = appointments.filter((a) => a.status === 'IN_PROGRESS').length;
    const completed = appointments.filter((a) => a.status === 'COMPLETED').length;
    const feeVolume = appointments
      .filter((a) => a.status !== 'CANCELLED')
      .reduce((sum, a) => sum + Number(a.consultationFeePaise || 0) / 100, 0);
    return { total: appointments.length, waiting, inChamber, completed, feeVolume };
  }, [appointments]);

  const handleStatus = async (apt, status) => {
    try {
      await adminWorkspaceApi.updateAppointmentStatus(apt.id, status);
      await loadData(true);
    } catch (err) {
      Alert.alert('Update Failed', err?.response?.data?.message || err?.message);
    }
  };

  const handleCancel = async (apt) => {
    Alert.alert(
      'Cancel Appointment',
      `Cancel token #${apt.tokenNumber || 'OPD'} for ${apt.patientName}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminWorkspaceApi.cancelAppointment(
                apt.id,
                'Cancelled by Super Admin'
              );
              await loadData(true);
            } catch (err) {
              Alert.alert('Cancel Failed', err?.response?.data?.message || err?.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      {/* Filter Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={15} color="#64748b" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search patient, token #, doctor, clinic..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {DATE_FILTERS.map((d) => {
            const active = dateFilter === d.key;
            return (
              <TouchableOpacity
                key={d.key}
                onPress={() => setDateFilter(d.key)}
                style={[styles.chip, active && { backgroundColor: '#0f766e' }]}
              >
                <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          {clinics.map((c) => {
            const active = clinicFilter === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setClinicFilter(active ? 'ALL' : c.id)}
                style={[styles.chip, active && { backgroundColor: '#1d4ed8' }]}
              >
                <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {STATUS_FILTERS.map((s) => {
            const active = statusFilter === s.key;
            return (
              <TouchableOpacity
                key={s.key}
                onPress={() => setStatusFilter(s.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
        {/* 5 KPI Strip matching Web AdminAppointmentsPage */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Users size={14} color="#064e3b" />
            <Text style={styles.kpiVal}>{kpis.total}</Text>
            <Text style={styles.kpiLbl}>Bookings</Text>
          </View>
          <View style={styles.kpiCard}>
            <Clock size={14} color="#b45309" />
            <Text style={styles.kpiVal}>{kpis.waiting}</Text>
            <Text style={styles.kpiLbl}>Waiting Lounge</Text>
          </View>
          <View style={styles.kpiCard}>
            <Stethoscope size={14} color="#1d4ed8" />
            <Text style={styles.kpiVal}>{kpis.inChamber}</Text>
            <Text style={styles.kpiLbl}>In Chamber</Text>
          </View>
          <View style={styles.kpiCard}>
            <CheckCircle2 size={14} color="#15803d" />
            <Text style={styles.kpiVal}>{kpis.completed}</Text>
            <Text style={styles.kpiLbl}>Completed</Text>
          </View>
          <View style={styles.kpiCard}>
            <IndianRupee size={14} color="#7e22ce" />
            <Text style={styles.kpiVal}>₹{Math.round(kpis.feeVolume)}</Text>
            <Text style={styles.kpiLbl}>Fee Volume</Text>
          </View>
        </ScrollView>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : filtered.length === 0 ? (
          <Text style={styles.emptyTxt}>No appointments match selected filters.</Text>
        ) : (
          filtered.map((apt) => (
            <View key={apt.id} style={styles.card}>
              <View style={styles.head}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {apt.patientName} •{' '}
                    <Text style={{ color: '#064e3b' }}>
                      {apt.tokenNumber ? `Token #${apt.tokenNumber}` : 'OPD'}
                    </Text>
                  </Text>
                  <Text style={styles.sub}>
                    Dr. {apt.doctorName} @ {apt.clinicName}
                  </Text>
                  <Text style={styles.sub}>
                    {String(apt.slotDate || '').slice(0, 10)}{' '}
                    {apt.startMinute != null ? `• ${formatSlotMinutes(apt.startMinute)}` : ''}
                    {apt.patientPhone ? ` • ${apt.patientPhone}` : ''}
                  </Text>
                </View>
                <StatusBadge status={apt.status} />
              </View>

              {(apt.status === 'BOOKED' ||
                apt.status === 'CHECKED_IN' ||
                apt.status === 'IN_PROGRESS') && (
                <View style={styles.actions}>
                  {apt.status === 'BOOKED' && (
                    <TouchableOpacity
                      onPress={() => handleStatus(apt, 'CHECKED_IN')}
                      style={[styles.actBtn, { backgroundColor: '#1d4ed8' }]}
                    >
                      <Text style={styles.btnTxt}>Check In</Text>
                    </TouchableOpacity>
                  )}
                  {apt.status === 'CHECKED_IN' && (
                    <TouchableOpacity
                      onPress={() => handleStatus(apt, 'IN_PROGRESS')}
                      style={[styles.actBtn, { backgroundColor: '#7e22ce' }]}
                    >
                      <Text style={styles.btnTxt}>In Chamber</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => handleStatus(apt, 'COMPLETED')}
                    style={[styles.actBtn, { backgroundColor: '#064e3b' }]}
                  >
                    <CheckCircle2 size={13} color="#ffffff" />
                    <Text style={styles.btnTxt}>Complete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleStatus(apt, 'NO_SHOW')}
                    style={[styles.actBtn, { backgroundColor: '#f59e0b' }]}
                  >
                    <Text style={styles.btnTxt}>No Show</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleCancel(apt)}
                    style={styles.rejectBtn}
                  >
                    <XCircle size={13} color="#be123c" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  toolbar: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a' },
  chipRow: { gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  chipActive: { backgroundColor: '#064e3b' },
  chipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  kpiRow: { gap: 8, paddingBottom: 2 },
  kpiCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    minWidth: 104,
    gap: 3,
  },
  kpiVal: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  kpiLbl: { fontSize: 10.5, fontWeight: '700', color: '#64748b' },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 6, marginTop: 4 },
  actBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  btnTxt: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  rejectBtn: {
    backgroundColor: '#ffe4e6',
    borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
