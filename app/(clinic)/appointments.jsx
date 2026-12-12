import React, { useState, useCallback, useRef } from 'react';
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
import { useFocusEffect } from 'expo-router';
import {
  Search,
  Download,
  RefreshCw,
  Calendar,
  Phone,
  CheckCircle2,
  Play,
  XCircle,
  Printer,
  ChevronLeft,
  ChevronRight,
  Filter,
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

const STATUS_OPTIONS = [
  { key: 'ALL', label: 'All' },
  { key: 'BOOKED', label: 'Booked' },
  { key: 'CHECKED_IN', label: 'Checked In' },
  { key: 'IN_CONSULTATION', label: 'Consulting' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'NO_SHOW', label: 'No Show' },
];

const QUEUE_CANCEL_REASONS = [
  'Patient requested cancellation',
  'Doctor emergency / unavailable',
  'Duplicate booking',
  'Patient no-show after multiple calls',
  'Clinic closed / technical issue',
  'Other',
];

const getTomorrowIso = () => {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  return getLocalDateIso(dt);
};

export default function ClinicAppointmentsScreen() {
  const { rawRole } = useAuthStore();

  const initialSnap = clinicWorkspaceApi.getCachedSnapshot(getTodayIso());
  const [clinic, setClinic] = useState(initialSnap.clinic);
  const [doctors, setDoctors] = useState(initialSnap.doctors);
  const [items, setItems] = useState(initialSnap.appointments);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: initialSnap.appointments?.length || 0,
    totalPages: 1,
  });

  // Server filters
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState(getTodayIso());
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [loading, setLoading] = useState(!initialSnap.clinic && items.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const hasLoadedOnceRef = useRef(Boolean(initialSnap.clinic));

  const [cancelModalAppt, setCancelModalAppt] = useState(null);
  const [cancelReason, setCancelReason] = useState(QUEUE_CANCEL_REASONS[0]);
  const [customCancelText, setCustomCancelText] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadAppointments = useCallback(
    async (targetPage = page, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoading(true);
      try {
        const [myClinic, docs, res] = await Promise.all([
          clinicWorkspaceApi.getMyClinic(isRefresh).catch(() => null),
          clinicWorkspaceApi.getClinicDoctors(null, rawRole, false, isRefresh).catch(() => []),
          clinicWorkspaceApi.listAllAppointments({
            page: targetPage,
            limit: 20,
            search: search.trim(),
            date: dateFilter,
            dateFrom: dateFrom.trim(),
            dateTo: dateTo.trim(),
            pharmacyDoctorId: doctorFilter,
            status: statusFilter,
          }),
        ]);
        if (myClinic) setClinic(myClinic);
        setDoctors(docs);
        setItems(res.items || []);
        setPagination(
          res.pagination || { page: targetPage, limit: 20, total: 0, totalPages: 1 }
        );
        hasLoadedOnceRef.current = true;
      } catch (err) {
        console.warn('Appointments load error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rawRole, page, search, dateFilter, dateFrom, dateTo, doctorFilter, statusFilter]
  );

  useFocusEffect(
    useCallback(() => {
      loadAppointments(page, false);
    }, [loadAppointments, page])
  );

  const handleClearFilters = () => {
    setSearch('');
    setDateFilter('');
    setDateFrom('');
    setDateTo('');
    setDoctorFilter('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleExportCsv = async (all = false) => {
    setExporting(true);
    try {
      const result = await clinicWorkspaceApi.exportAppointmentsCsv(
        all
          ? {}
          : {
              search: search.trim(),
              date: dateFilter,
              dateFrom: dateFrom.trim(),
              dateTo: dateTo.trim(),
              pharmacyDoctorId: doctorFilter,
              status: statusFilter,
            }
      );
      Alert.alert(
        'CSV Exported',
        `${result.fileName || 'appointments.csv'} ready (${result.rowCount ?? 0} row(s)).`
      );
    } catch (err) {
      Alert.alert(
        'Export Failed',
        err?.response?.data?.message || err?.message || 'Could not export CSV.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleStatusChange = async (appt, nextStatus) => {
    setBusyId(appt.id);
    try {
      await clinicWorkspaceApi.updateAppointmentStatus(appt.id, nextStatus);
      await loadAppointments(page, true);
    } catch (err) {
      Alert.alert(
        'Action Failed',
        err?.response?.data?.message || err?.message || 'Could not update appointment.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalAppt) return;
    const finalReason =
      cancelReason === 'Other'
        ? customCancelText.trim() || 'Cancelled by clinic desk'
        : cancelReason;
    setCancelling(true);
    try {
      await clinicWorkspaceApi.cancelAppointment(cancelModalAppt.id, finalReason);
      setCancelModalAppt(null);
      setCustomCancelText('');
      Alert.alert('Cancelled', 'Appointment cancelled and queue updated.');
      await loadAppointments(page, true);
    } catch (err) {
      Alert.alert(
        'Cancel Failed',
        err?.response?.data?.message || err?.message || 'Unable to cancel appointment.'
      );
    } finally {
      setCancelling(false);
    }
  };

  const handlePrintSlip = async (appt) => {
    try {
      await shareOrPrintTokenSlip({
        clinicName: appt.clinicName || clinic?.name || 'OshudWala Clinic',
        clinicAddress: [clinic?.line1, clinic?.city].filter(Boolean).join(', '),
        clinicPhone: clinic?.phone || '',
        tokenNumber: appt.tokenNumber,
        patientName: appt.patientName,
        patientPhone: appt.patientPhone,
        doctorName: appt.doctorName,
        specialty: appt.specialty,
        date: appt.slotDate,
        timeSlot: appt.slotTime,
        fee: appt.fee,
        status: appt.status,
        reason: appt.reason,
      });
    } catch (err) {
      Alert.alert('Slip Error', err?.message || 'Unable to export slip.');
    }
  };

  const todayIso = getTodayIso();
  const tomorrowIso = getTomorrowIso();

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Clinic Appointments"
        subtitle={`${pagination.total || 0} matching booking(s)`}
      />

      <View style={styles.topControls}>
        {/* Hero Bar + Direct CSV Export Buttons matching Webapp */}
        <View style={styles.heroCard}>
          <View style={styles.heroGlow} />
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroOverline}>APPOINTMENT DIRECTORY</Text>
              <Text style={styles.heroTitle}>All Clinic Appointments</Text>
              <Text style={styles.heroSub}>
                {pagination.total} record(s) • Page {pagination.page} of{' '}
                {Math.max(1, pagination.totalPages || 1)}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.heroIconBtn}
              onPress={() => loadAppointments(page, true)}
            >
              <RefreshCw size={15} color="#A7F3D0" />
            </TouchableOpacity>
          </View>

          <View style={styles.csvActionsRow}>
            <TouchableOpacity
              style={[styles.csvPrimaryBtn, exporting && { opacity: 0.6 }]}
              onPress={() => handleExportCsv(false)}
              disabled={exporting}
              activeOpacity={0.85}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={colors.forestDark} />
              ) : (
                <Download size={13} color={colors.forestDark} />
              )}
              <Text style={styles.csvPrimaryTxt}>Export Filtered CSV</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.csvSecondaryBtn, exporting && { opacity: 0.6 }]}
              onPress={() => handleExportCsv(true)}
              disabled={exporting}
              activeOpacity={0.85}
            >
              <Download size={13} color="#FFFFFF" />
              <Text style={styles.csvSecondaryTxt}>Export All CSV</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Search & Filter Toggle */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={colors.forestPrimary} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={(txt) => {
                setSearch(txt);
                setPage(1);
              }}
              placeholder="Search patient name, phone, token..."
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              onSubmitEditing={() => loadAppointments(1, false)}
            />
            {Boolean(search) && (
              <TouchableOpacity
                onPress={() => {
                  setSearch('');
                  setPage(1);
                }}
              >
                <X size={14} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.filterToggleBtn,
              showAdvancedFilters && styles.filterToggleActive,
            ]}
            onPress={() => setShowAdvancedFilters((p) => !p)}
          >
            <Filter
              size={15}
              color={showAdvancedFilters ? '#FFFFFF' : colors.forestDark}
            />
          </TouchableOpacity>
        </View>

        {/* Quick Date Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {[
            { label: 'Today', val: todayIso },
            { label: 'Tomorrow', val: tomorrowIso },
            { label: 'All Dates', val: '' },
          ].map((d) => {
            const active = dateFilter === d.val && !dateFrom && !dateTo;
            return (
              <TouchableOpacity
                key={d.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setDateFilter(d.val);
                  setDateFrom('');
                  setDateTo('');
                  setPage(1);
                }}
              >
                <Calendar
                  size={11}
                  color={active ? '#FFFFFF' : colors.textSecondary}
                />
                <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {STATUS_OPTIONS.map((s) => {
            const active = statusFilter === s.key;
            return (
              <TouchableOpacity
                key={s.key}
                style={[styles.chip, active && styles.chipStatusActive]}
                onPress={() => {
                  setStatusFilter(s.key);
                  setPage(1);
                }}
              >
                <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Expandable Doctor & Date Range Filter Drawer */}
        {showAdvancedFilters && (
          <View style={styles.advancedBox}>
            <View style={styles.rangeRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.advLabel}>From (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.advInput}
                  value={dateFrom}
                  onChangeText={(txt) => {
                    setDateFrom(txt);
                    if (txt) setDateFilter('');
                    setPage(1);
                  }}
                  placeholder="2026-12-01"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.advLabel}>To (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.advInput}
                  value={dateTo}
                  onChangeText={(txt) => {
                    setDateTo(txt);
                    if (txt) setDateFilter('');
                    setPage(1);
                  }}
                  placeholder="2026-12-31"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            {doctors.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, marginTop: 4 }}
              >
                <TouchableOpacity
                  style={[styles.chip, !doctorFilter && styles.chipActive]}
                  onPress={() => {
                    setDoctorFilter('');
                    setPage(1);
                  }}
                >
                  <Text
                    style={[
                      styles.chipTxt,
                      !doctorFilter && styles.chipTxtActive,
                    ]}
                  >
                    All Doctors
                  </Text>
                </TouchableOpacity>
                {doctors.map((d) => {
                  const active = doctorFilter === d.pharmacyDoctorId;
                  return (
                    <TouchableOpacity
                      key={d.pharmacyDoctorId}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setDoctorFilter(d.pharmacyDoctorId);
                        setPage(1);
                      }}
                    >
                      <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
                        Dr. {String(d.name || '').replace(/^Dr\.?\s*/i, '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.advFooterRow}>
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={handleClearFilters}
              >
                <Text style={styles.clearBtnTxt}>Clear All Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {loading && !refreshing && items.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loadingTxt}>Fetching clinic appointments...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadAppointments(page, true)}
              tintColor={colors.forestPrimary}
            />
          }
        >
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Calendar size={30} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No matching appointments</Text>
              <Text style={styles.emptySub}>
                Try clearing date/status filters or register a new walk-in patient.
              </Text>
            </View>
          ) : (
            items.map((appt) => {
              const isBusy = busyId === appt.id;
              return (
                <View key={appt.id} style={styles.apptCard}>
                  <View style={styles.apptTop}>
                    <View style={styles.tokenPill}>
                      <Text style={styles.tokenPillTxt}>
                        #{appt.tokenNumber ?? '—'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.patientName} numberOfLines={1}>
                        {appt.patientName}
                      </Text>
                      <Text style={styles.docLine} numberOfLines={1}>
                        Dr. {String(appt.doctorName || '').replace(/^Dr\.?\s*/i, '')}
                        {appt.fee ? ` • ₹${appt.fee}` : ''}
                      </Text>
                    </View>
                    <StatusBadge status={appt.status} />
                  </View>

                  <View style={styles.metaStrip}>
                    <Text style={styles.metaTxt}>
                      Date: {appt.slotDate}
                      {appt.slotTime ? ` • ${appt.slotTime}` : ''}
                    </Text>
                    {!!appt.reason && (
                      <Text style={styles.reasonTxt} numberOfLines={2}>
                        Note: {appt.reason}
                      </Text>
                    )}
                    {appt.status === 'CANCELLED' && !!appt.cancelReason && (
                      <Text style={styles.cancelNoteTxt} numberOfLines={2}>
                        Cancelled: {appt.cancelReason}
                      </Text>
                    )}
                  </View>

                  <View style={styles.actionRow}>
                    {!!appt.patientPhone && (
                      <TouchableOpacity
                        style={styles.phoneBtn}
                        onPress={() => Linking.openURL(`tel:${appt.patientPhone}`)}
                      >
                        <Phone size={12} color={colors.forestPrimary} />
                        <Text style={styles.phoneBtnTxt}>{appt.patientPhone}</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.slipMiniBtn}
                      onPress={() => handlePrintSlip(appt)}
                    >
                      <Printer size={12} color={colors.textSecondary} />
                    </TouchableOpacity>

                    <View style={{ flex: 1 }} />

                    {appt.status === 'BOOKED' && (
                      <TouchableOpacity
                        style={styles.checkInBtn}
                        disabled={isBusy}
                        onPress={() => handleStatusChange(appt, 'CHECKED_IN')}
                      >
                        <CheckCircle2 size={12} color="#1E40AF" />
                        <Text style={styles.checkInTxt}>Check-In</Text>
                      </TouchableOpacity>
                    )}

                    {(appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                      <>
                        <TouchableOpacity
                          style={styles.consultBtn}
                          disabled={isBusy}
                          onPress={() => handleStatusChange(appt, 'IN_CONSULTATION')}
                        >
                          <Play size={12} color="#FFFFFF" />
                          <Text style={styles.consultTxt}>Consult</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.cancelIconBtn}
                          disabled={isBusy}
                          onPress={() => setCancelModalAppt(appt)}
                        >
                          <XCircle size={13} color="#DC2626" />
                        </TouchableOpacity>
                      </>
                    )}

                    {appt.status === 'IN_CONSULTATION' && (
                      <TouchableOpacity
                        style={styles.completeBtn}
                        disabled={isBusy}
                        onPress={() => handleStatusChange(appt, 'COMPLETED')}
                      >
                        <CheckCircle2 size={12} color="#FFFFFF" />
                        <Text style={styles.consultTxt}>Complete</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })
          )}

          {/* Pagination Footer */}
          {pagination.totalPages > 1 && (
            <View style={styles.paginationRow}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && { opacity: 0.45 }]}
                disabled={page <= 1}
                onPress={() => {
                  const p = Math.max(1, page - 1);
                  setPage(p);
                }}
              >
                <ChevronLeft size={15} color={colors.textMain} />
                <Text style={styles.pageBtnTxt}>Prev</Text>
              </TouchableOpacity>

              <Text style={styles.pageInfoTxt}>
                Page {pagination.page} of {pagination.totalPages}
              </Text>

              <TouchableOpacity
                style={[
                  styles.pageBtn,
                  page >= pagination.totalPages && { opacity: 0.45 },
                ]}
                disabled={page >= pagination.totalPages}
                onPress={() => {
                  const p = Math.min(pagination.totalPages, page + 1);
                  setPage(p);
                }}
              >
                <Text style={styles.pageBtnTxt}>Next</Text>
                <ChevronRight size={15} color={colors.textMain} />
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* Cancel Modal */}
      <Modal
        visible={Boolean(cancelModalAppt)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalAppt(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Cancel Appointment #{cancelModalAppt?.tokenNumber ?? '—'}
              </Text>
              <TouchableOpacity onPress={() => setCancelModalAppt(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 7, marginVertical: 10 }}>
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
                style={styles.advInput}
                value={customCancelText}
                onChangeText={setCustomCancelText}
                placeholder="Reason for cancellation..."
                placeholderTextColor={colors.textMuted}
              />
            )}

            <View style={styles.modalFoot}>
              <TouchableOpacity
                style={styles.modalGhostBtn}
                onPress={() => setCancelModalAppt(null)}
              >
                <Text style={styles.modalGhostTxt}>Close</Text>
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
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
    backgroundColor: colors.surfacePure,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  heroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 18,
    padding: 15,
    overflow: 'hidden',
    position: 'relative',
    gap: 10,
  },
  heroGlow: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#075C40',
    opacity: 0.35,
    top: -45,
    right: -30,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroOverline: { fontSize: 9.5, fontWeight: '800', color: '#A7F3D0', letterSpacing: 1 },
  heroTitle: { fontSize: 17.5, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  heroSub: { fontSize: 11.5, color: '#D1FAE5', marginTop: 2 },
  heroIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  csvActionsRow: { flexDirection: 'row', gap: 8 },
  csvPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6EE7B7',
    paddingVertical: 9,
    borderRadius: 11,
  },
  csvPrimaryTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },
  csvSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  csvSecondaryTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain, fontWeight: '600' },
  filterToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToggleActive: { backgroundColor: colors.forestDark },
  chipRow: { gap: 7, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipActive: { backgroundColor: colors.forestDark, borderColor: colors.forestDark },
  chipStatusActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  chipTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTxtActive: { color: '#FFFFFF' },
  advancedBox: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  rangeRow: { flexDirection: 'row', gap: 8 },
  advLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted, marginBottom: 3 },
  advInput: {
    backgroundColor: colors.surfacePure,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12.5,
    color: colors.textMain,
  },
  advFooterRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 2 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 5 },
  clearBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#DC2626' },
  listContent: { padding: 16, paddingBottom: 34, gap: 11 },
  emptyCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  emptySub: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  apptCard: {
    backgroundColor: colors.surfacePure,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  apptTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tokenPill: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenPillTxt: { fontSize: 13.5, fontWeight: '900', color: colors.forestDark },
  patientName: { fontSize: 14.5, fontWeight: '800', color: colors.textMain },
  docLine: { fontSize: 11.5, color: colors.forestPrimary, fontWeight: '600', marginTop: 1 },
  metaStrip: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 10,
    padding: 9,
    gap: 3,
  },
  metaTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  reasonTxt: { fontSize: 11.5, color: colors.textMuted },
  cancelNoteTxt: { fontSize: 11.5, color: '#DC2626', fontWeight: '600' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  phoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
  },
  phoneBtnTxt: { fontSize: 11, fontWeight: '700', color: colors.forestPrimary },
  slipMiniBtn: {
    backgroundColor: colors.surfaceWarm,
    padding: 7,
    borderRadius: 9,
  },
  checkInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  checkInTxt: { fontSize: 11.5, fontWeight: '800', color: '#1E40AF' },
  consultBtn: {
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
  consultTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  cancelIconBtn: {
    backgroundColor: '#FEE2E2',
    padding: 6,
    borderRadius: 9,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    backgroundColor: colors.surfacePure,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
  },
  pageBtnTxt: { fontSize: 12, fontWeight: '800', color: colors.textMain },
  pageInfoTxt: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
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
  modalTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textMain },
  reasonOpt: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.surfaceWarm,
  },
  reasonOptActive: {
    borderColor: colors.forestPrimary,
    backgroundColor: colors.mintLight,
  },
  reasonOptTxt: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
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
