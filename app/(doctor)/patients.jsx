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
} from 'react-native';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Users,
  Building2,
  Search,
  X,
  HeartPulse,
  FileText,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { WorkspaceHeader, StatusBadge } from '../../src/components/workspace';
import useAuthStore from '../../src/store/useAuthStore';
import doctorWorkspaceApi, { parseDoctorNotes } from '../../src/services/api/doctorWorkspace.api';

const DOCTOR_NAV = [
  { label: 'Overview', route: '/(doctor)/home', matchEnd: '/home', icon: LayoutDashboard },
  { label: 'Live Token Queue', route: '/(doctor)/queue', matchEnd: '/queue', icon: Clock },
  { label: 'Appointments', route: '/(doctor)/appointments', matchEnd: '/appointments', icon: CalendarCheck },
  { label: 'Patient Records', route: '/(doctor)/patients', matchEnd: '/patients', icon: Users },
  { label: 'Associated Clinics', route: '/(doctor)/clinics', matchEnd: '/clinics', icon: Building2 },
];

export default function DoctorPatientsScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [patients, setPatients] = useState([]);
  const [searchResults, setSearchResults] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const loadChamberPatients = useCallback(async () => {
    try {
      const doc = await doctorWorkspaceApi.resolveMyDoctorProfile(user);
      const chambers = Array.isArray(doc?.pharmacies) ? doc.pharmacies : [];
      const allApptsNested = await Promise.all(
        chambers.map((c) => doctorWorkspaceApi.getChamberAppointments(c.id).catch(() => []))
      );
      const allAppts = allApptsNested.flat();

      // Group appointments by patient ID to build live EHR history
      const byPatient = new Map();
      allAppts.forEach((a) => {
        const pid = a.patient?.id || a.patientId;
        if (!pid) return;
        const parsedNotes = parseDoctorNotes(a.doctorNotes);
        if (!byPatient.has(pid)) {
          byPatient.set(pid, {
            id: pid,
            fullName: a.patient?.fullName || 'Patient',
            phone: a.patient?.phone || '',
            visits: [],
          });
        }
        byPatient.get(pid).visits.push({
          id: a.id,
          date: a.appointmentDate,
          status: a.status,
          tokenNumber: a.tokenNumber,
          reason: a.reason,
          notes: parsedNotes,
        });
      });
      setPatients(Array.from(byPatient.values()));
    } catch (err) {
      console.warn('Patients EHR load warning:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadChamberPatients();
  }, [loadChamberPatients]);

  const handleBackendSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const list = await doctorWorkspaceApi.searchPatients(searchQuery);
      setSearchResults(
        list.map((u) => {
          const existing = patients.find((p) => p.id === u.id);
          return existing || { id: u.id, fullName: u.fullName, phone: u.phone, email: u.email, visits: [] };
        })
      );
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const displayList = searchResults !== null ? searchResults : patients;

  return (
    <View style={styles.container}>
      <WorkspaceHeader
        roleTitle="Patient EHR Records"
        subtitle="Clinical visits & global patient search"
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
              loadChamberPatients();
            }}
            colors={[colors.forestPrimary]}
          />
        }
      >
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search patient phone, name, or ID..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={(txt) => {
                setSearchQuery(txt);
                if (!txt.trim()) setSearchResults(null);
              }}
              onSubmitEditing={handleBackendSearch}
            />
            {searchQuery ? (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults(null);
                }}
              >
                <X size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity onPress={handleBackendSearch} style={styles.searchBtn}>
            <Text style={styles.searchBtnText}>{searching ? '...' : 'Search'}</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.forestPrimary} style={{ marginTop: 40 }} />
        ) : displayList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Users size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Patient Records Found</Text>
            <Text style={styles.emptySub}>
              Patients you consult or look up via directory search will appear here.
            </Text>
          </View>
        ) : (
          displayList.map((pat) => {
            const latestVisit = pat.visits?.[0];
            return (
              <TouchableOpacity
                key={pat.id}
                activeOpacity={0.85}
                onPress={() => setSelectedPatient(pat)}
                style={styles.card}
              >
                <View style={styles.cardRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(pat.fullName || 'P').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.patientName}>{pat.fullName}</Text>
                    <Text style={styles.patientPhone}>{pat.phone || pat.email || 'No contact'}</Text>
                  </View>
                  <View style={styles.visitsBadge}>
                    <Text style={styles.visitsBadgeText}>{pat.visits?.length || 0} Visits</Text>
                  </View>
                </View>

                {latestVisit?.notes?.diagnosis ? (
                  <Text style={styles.diagText} numberOfLines={1}>
                    Latest Diagnosis: {latestVisit.notes.diagnosis}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* EHR Detail Modal */}
      <Modal
        visible={Boolean(selectedPatient)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedPatient(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalTop}>
              <View>
                <Text style={styles.modalTitle}>{selectedPatient?.fullName}</Text>
                <Text style={styles.modalSub}>{selectedPatient?.phone || ''}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedPatient(null)} style={styles.closeBtn}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(!selectedPatient?.visits || selectedPatient.visits.length === 0) ? (
                <Text style={{ fontSize: 12.5, color: colors.textSecondary, paddingVertical: 20 }}>
                  No recorded chamber visits with clinical notes yet.
                </Text>
              ) : (
                selectedPatient.visits.map((v) => (
                  <View key={v.id} style={styles.visitCard}>
                    <View style={styles.visitTop}>
                      <Text style={styles.visitDate}>
                        {v.date ? new Date(v.date).toLocaleDateString('en-IN') : 'Visit'} • Token #{v.tokenNumber}
                      </Text>
                      <StatusBadge status={v.status} />
                    </View>
                    {v.notes?.vitals && (
                      <View style={styles.vitalsRow}>
                        <HeartPulse size={13} color="#BE123C" />
                        <Text style={styles.vitalsSummary}>
                          BP: {v.notes.vitals.bp || '-'} • HR: {v.notes.vitals.pulse || '-'} • Temp:{' '}
                          {v.notes.vitals.temp || '-'} • SpO2: {v.notes.vitals.spO2 || '-'}%
                        </Text>
                      </View>
                    )}
                    {v.notes?.diagnosis ? (
                      <Text style={styles.visitLine}>
                        <Text style={{ fontWeight: '800' }}>Diagnosis:</Text> {v.notes.diagnosis}
                      </Text>
                    ) : null}
                    {Array.isArray(v.notes?.medicines) && v.notes.medicines.length > 0 && (
                      <View style={styles.rxListBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                          <FileText size={12} color={colors.forestPrimary} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.forestDeep }}>
                            Prescribed Medicines:
                          </Text>
                        </View>
                        {v.notes.medicines.map((m, idx) => (
                          <Text key={idx} style={styles.medLine}>
                            • {m.name} — {m.dosage} ({m.duration})
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13 },
  searchBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: 'center',
  },
  searchBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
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
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: colors.forestPrimary },
  patientName: { fontSize: 14, fontWeight: '800', color: colors.forestDeep },
  patientPhone: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  visitsBadge: {
    backgroundColor: '#F0F8F2',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  visitsBadgeText: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },
  diagText: { fontSize: 11.5, color: colors.forestPrimary, marginTop: 8, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 67, 47, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '82%',
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4F0',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDeep },
  modalSub: { fontSize: 11.5, color: colors.textSecondary },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visitCard: {
    backgroundColor: '#FAFCFA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 10,
  },
  visitTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  visitDate: { fontSize: 12, fontWeight: '800', color: colors.forestDeep },
  vitalsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  vitalsSummary: { fontSize: 11, color: '#9F1239', fontWeight: '600' },
  visitLine: { fontSize: 12, color: colors.textMain, marginTop: 2 },
  rxListBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E2EFE6',
  },
  medLine: { fontSize: 11.5, color: colors.textSecondary, marginBottom: 2 },
});
