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
  Search,
  Play,
  Check,
  UserCheck,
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

export default function DoctorAppointmentsScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chambers, setChambers] = useState([]);
  const [selectedChamberId, setSelectedChamberId] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateScope, setDateScope] = useState('TODAY'); // 'TODAY' | 'ALL'
  const [searchQuery, setSearchQuery] = useState('');

  const todayIso = new Date().toISOString().split('T')[0];

  const loadAppointments = useCallback(
    async (pdIdOverride, scopeOverride) => {
      try {
        const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
        const list = Array.isArray(doc?.pharmacies) ? doc.pharmacies : [];
        setChambers(list);
        const targetId = pdIdOverride || selectedChamberId || list[0]?.id || null;
        if (targetId && targetId !== selectedChamberId) setSelectedChamberId(targetId);

        const scope = scopeOverride || dateScope;
        if (targetId) {
          const appts = await doctorWorkspaceApi.getChamberAppointments(
            targetId,
            scope === 'TODAY' ? todayIso : undefined
          );
          setAppointments(appts);
        } else {
          setAppointments([]);
        }
      } catch (err) {
        console.warn('Appointments load warning:', err.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, selectedChamberId, dateScope, todayIso]
  );

  useEffect(() => {
    loadAppointments();
  }, [user]);

  const handleStatusChange = async (apptId, status) => {
    try {
      await doctorWorkspaceApi.updateAppointmentStatus(apptId, status);
      await loadAppointments(selectedChamberId, dateScope);
    } catch (err) {
      Alert.alert('Action Failed', err.message || 'Could not update appointment.');
    }
  };

  const filtered = appointments.filter((a) => {
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const name = (a.patient?.fullName || '').toLowerCase();
      const phone = (a.patient?.phone || '').toLowerCase();
      const num = (a.appointmentNumber || '').toLowerCase();
      return name.includes(q) || phone.includes(q) || num.includes(q);
    }
    return true;
  });

  return (
    <View style={styles.container}>
      <WorkspaceHeader
        roleTitle="Doctor Appointments"
        subtitle="Booked OPD consultations"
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
              loadAppointments(selectedChamberId, dateScope);
            }}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Chamber Picker */}
        {chambers.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {chambers.map((ch) => (
              <TouchableOpacity
                key={ch.id}
                onPress={() => {
                  setSelectedChamberId(ch.id);
                  loadAppointments(ch.id, dateScope);
                }}
                style={[styles.chip, selectedChamberId === ch.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedChamberId === ch.id && { color: '#FFFFFF' }]}>
                  {ch.pharmacy?.name || 'Clinic'}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Scope & Search */}
        <View style={styles.scopeRow}>
          {['TODAY', 'ALL'].map((sc) => (
            <TouchableOpacity
              key={sc}
              onPress={() => {
                setDateScope(sc);
                loadAppointments(selectedChamberId, sc);
              }}
              style={[styles.scopeBtn, dateScope === sc && styles.scopeBtnActive]}
            >
              <Text style={[styles.scopeBtnText, dateScope === sc && { color: '#FFFFFF' }]}>
                {sc === 'TODAY' ? `Today (${todayIso})` : 'All Dates'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.searchBox}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search patient name, phone, or appointment #..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Status Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {['ALL', 'BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED'].map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.filterChip, statusFilter === st && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, statusFilter === st && { color: '#FFFFFF' }]}>
                {st.replace('_', ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="large" color={colors.forestPrimary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <CalendarCheck size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Appointments Found</Text>
            <Text style={styles.emptySub}>
              No consultations match the selected chamber, date, or status filter.
            </Text>
          </View>
        ) : (
          filtered.map((appt) => {
            const dateLabel = appt.appointmentDate
              ? new Date(appt.appointmentDate).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                })
              : '';
            return (
              <View key={appt.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenText}>#{appt.tokenNumber}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.patientName}>{appt.patient?.fullName || 'Patient'}</Text>
                    <Text style={styles.metaText}>
                      {appt.patient?.phone || ''} • {dateLabel}{' '}
                      {appt.slot?.startMinute != null ? `• ${formatMinutes(appt.slot.startMinute)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge status={appt.status} />
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.apptIdText}>{appt.appointmentNumber}</Text>
                  <View style={styles.actionRow}>
                    {appt.status === 'BOOKED' && (
                      <TouchableOpacity
                        onPress={() => handleStatusChange(appt.id, 'CHECKED_IN')}
                        style={styles.actionOutline}
                      >
                        <UserCheck size={12} color={colors.forestPrimary} />
                        <Text style={styles.actionOutlineText}>Check In</Text>
                      </TouchableOpacity>
                    )}
                    {['BOOKED', 'CHECKED_IN'].includes(appt.status) && (
                      <TouchableOpacity
                        onPress={() => handleStatusChange(appt.id, 'IN_CONSULTATION')}
                        style={styles.actionPrimary}
                      >
                        <Play size={12} color="#FFFFFF" />
                        <Text style={styles.actionPrimaryText}>Call In</Text>
                      </TouchableOpacity>
                    )}
                    {appt.status === 'IN_CONSULTATION' && (
                      <TouchableOpacity
                        onPress={() => handleStatusChange(appt.id, 'COMPLETED')}
                        style={styles.actionPrimary}
                      >
                        <Check size={12} color="#FFFFFF" />
                        <Text style={styles.actionPrimaryText}>Complete</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  chipRow: { gap: 8, marginBottom: 10 },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  chipActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.forestDeep },
  scopeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  scopeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  scopeBtnActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  scopeBtnText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: colors.textMain },
  filterChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  filterChipActive: { backgroundColor: colors.forestDeep, borderColor: colors.forestDeep },
  filterChipText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDeep },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tokenBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenText: { fontSize: 13, fontWeight: '900', color: colors.forestDeep },
  patientName: { fontSize: 14, fontWeight: '800', color: colors.forestDeep },
  metaText: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  apptIdText: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted },
  actionRow: { flexDirection: 'row', gap: 6 },
  actionOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.forestPrimary,
  },
  actionOutlineText: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.forestPrimary,
  },
  actionPrimaryText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
});
