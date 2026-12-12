import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Building2,
  Stethoscope,
  Bike,
  ShoppingBag,
  FileText,
  MessageSquare,
  RefreshCw,
  TrendingUp,
  Clock,
  Store,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  Link2,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import MetricCard from '../../src/components/workspace/MetricCard';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import adminWorkspaceApi from '../../src/services/api/adminWorkspace.api';

const formatCurrency = (val) =>
  `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

const formatSmsBalance = (val) => {
  const num = Number(val);
  if (Number.isNaN(num)) return '--';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function AdminDashboardScreen() {
  const router = useRouter();
  const [pharmacies, setPharmacies] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [riders, setRiders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [smsBalance, setSmsBalance] = useState(null);
  const [smsRefreshing, setSmsRefreshing] = useState(false);
  const [smsSyncedAt, setSmsSyncedAt] = useState('');
  const [financeOverview, setFinanceOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [phRes, docRes, ridRes, ordRes, rxRes, smsRes, finRes] =
        await Promise.all([
          adminWorkspaceApi.getPharmacies().catch(() => []),
          adminWorkspaceApi.getDoctors().catch(() => []),
          adminWorkspaceApi.getRiders().catch(() => []),
          adminWorkspaceApi.getOrders().catch(() => []),
          adminWorkspaceApi.getPrescriptions().catch(() => []),
          adminWorkspaceApi.getSmsBalance().catch(() => null),
          adminWorkspaceApi.getFinanceOverview().catch(() => null),
        ]);
      setPharmacies(phRes);
      setDoctors(docRes);
      setRiders(ridRes);
      setOrders(ordRes);
      setPrescriptions(rxRes);
      setSmsBalance(smsRes);
      if (smsRes) {
        setSmsSyncedAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      }
      setFinanceOverview(finRes);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshSmsOnly = async () => {
    setSmsRefreshing(true);
    try {
      const smsRes = await adminWorkspaceApi.getSmsBalance().catch(() => null);
      if (smsRes) {
        setSmsBalance(smsRes);
        setSmsSyncedAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
      }
    } finally {
      setSmsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const clinicsList = useMemo(
    () => pharmacies.filter((p) => p.hasClinicService),
    [pharmacies]
  );
  const medPharmaciesList = useMemo(
    () => pharmacies.filter((p) => p.hasMedicineService !== false),
    [pharmacies]
  );

  const pipelineOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && o.status !== 'REJECTED'
      ),
    [orders]
  );

  const readyUnassignedOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          (o.status === 'READY_FOR_PICKUP' || o.status === 'PREPARING') &&
          !o.assignedRider
      ),
    [orders]
  );

  const deliveredOrders = useMemo(
    () => orders.filter((o) => o.status === 'DELIVERED'),
    [orders]
  );

  const grossVolume = useMemo(() => {
    if (financeOverview?.totalOrderRevenuePaise) {
      return Number(financeOverview.totalOrderRevenuePaise) / 100;
    }
    return deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  }, [financeOverview, deliveredOrders]);

  const pendingRxList = useMemo(
    () =>
      prescriptions.filter(
        (r) => r.status === 'SUBMITTED' || r.status === 'PENDING_VERIFICATION'
      ),
    [prescriptions]
  );

  const onlineRidersCount = useMemo(
    () => riders.filter((r) => r.status === 'AVAILABLE' || r.status === 'BUSY').length,
    [riders]
  );

  const smsNumeric = Number(
    smsBalance?.balance ?? smsBalance?.credits ?? smsBalance?.walletBalance
  );
  const smsStatus = Number.isNaN(smsNumeric)
    ? 'UNKNOWN'
    : smsNumeric < 50
    ? 'CRITICAL'
    : smsNumeric < 200
    ? 'LOW'
    : 'HEALTHY';

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Super Admin Console"
        subtitle="Platform telemetry, dispatch & governance"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            colors={['#064e3b']}
          />
        }
      >
        {/* Top Control Center Hero Banner (Matching Web AdminDashboard) */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.livePillTxt}>LIVE NETWORK</Text>
            </View>
            <View style={styles.datePill}>
              <Text style={styles.datePillTxt}>{todayFormatted}</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>Super Admin Control Center</Text>
          <Text style={styles.heroSub}>
            Real-time health metrics across all clinics, pharmacies, doctors & rider fleets.
          </Text>

          <View style={styles.heroActions}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => loadDashboard(true)}
              style={styles.heroSecondaryBtn}
            >
              <RefreshCw size={14} color="#064e3b" />
              <Text style={styles.heroSecondaryTxt}>Refresh State</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(admin)/management?section=orders')}
              style={styles.heroPrimaryBtn}
            >
              <ShoppingBag size={14} color="#ffffff" />
              <Text style={styles.heroPrimaryTxt}>Dispatch Desk</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
            <Text style={styles.loadingTxt}>Syncing platform telemetry...</Text>
          </View>
        ) : (
          <>
            {/* SMS Gateway Balance Card (Matching Web SmsBalanceCard) */}
            <View style={styles.smsCard}>
              <View style={styles.smsHeaderRow}>
                <View style={styles.smsBrandRow}>
                  <View style={styles.smsIconWrap}>
                    <MessageSquare size={18} color="#15803d" />
                  </View>
                  <View>
                    <Text style={styles.smsLabel}>SMS Gateway Wallet</Text>
                    <Text style={styles.smsProvider}>APITxT OTP Gateway</Text>
                  </View>
                </View>

                <View style={styles.smsRightRow}>
                  <View
                    style={[
                      styles.smsBadge,
                      smsStatus === 'CRITICAL'
                        ? { backgroundColor: '#fee2e2', borderColor: '#fecaca' }
                        : smsStatus === 'LOW'
                        ? { backgroundColor: '#fef3c7', borderColor: '#fde68a' }
                        : { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' },
                    ]}
                  >
                    {smsStatus === 'HEALTHY' ? (
                      <CheckCircle2 size={11} color="#15803d" />
                    ) : (
                      <AlertTriangle
                        size={11}
                        color={smsStatus === 'CRITICAL' ? '#dc2626' : '#b45309'}
                      />
                    )}
                    <Text
                      style={[
                        styles.smsBadgeTxt,
                        smsStatus === 'CRITICAL'
                          ? { color: '#b91c1c' }
                          : smsStatus === 'LOW'
                          ? { color: '#92400e' }
                          : { color: '#15803d' },
                      ]}
                    >
                      {smsStatus === 'CRITICAL'
                        ? 'Critical (<₹50)'
                        : smsStatus === 'LOW'
                        ? 'Low Balance'
                        : smsStatus === 'HEALTHY'
                        ? 'Healthy & Active'
                        : 'Connected'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={refreshSmsOnly}
                    disabled={smsRefreshing}
                    style={styles.smsRefreshBtn}
                  >
                    {smsRefreshing ? (
                      <ActivityIndicator size="small" color="#064e3b" />
                    ) : (
                      <RefreshCw size={14} color="#064e3b" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.smsBalanceRow}>
                <Text style={styles.smsAmount}>
                  {formatSmsBalance(
                    smsBalance?.balance ?? smsBalance?.credits ?? smsBalance?.walletBalance
                  )}
                </Text>
                {smsSyncedAt ? (
                  <Text style={styles.smsSyncedTxt}>Synced {smsSyncedAt}</Text>
                ) : null}
              </View>

              {(smsStatus === 'CRITICAL' || smsStatus === 'LOW') && (
                <View style={styles.smsWarnBox}>
                  <AlertTriangle size={13} color="#b45309" />
                  <Text style={styles.smsWarnTxt}>
                    Recharge APITxT SMS wallet soon to avoid patient OTP login disruption.
                  </Text>
                </View>
              )}
            </View>

            {/* 4 Primary KPI Cards (Matching Web AdminDashboard 4-card grid) */}
            <View style={styles.grid}>
              <View style={styles.half}>
                <MetricCard
                  title="Gross Volume"
                  value={formatCurrency(grossVolume)}
                  caption={`${deliveredOrders.length} orders settled`}
                  colorScheme="forest"
                  icon={TrendingUp}
                  onPress={() => router.push('/(admin)/finance')}
                />
              </View>
              <View style={styles.half}>
                <MetricCard
                  title="In Pipeline"
                  value={String(pipelineOrders.length)}
                  caption={`${readyUnassignedOrders.length} awaiting rider`}
                  colorScheme="amber"
                  icon={Clock}
                  onPress={() => router.push('/(admin)/management?section=orders')}
                />
              </View>
              <View style={styles.half}>
                <MetricCard
                  title="Active Riders"
                  value={`${onlineRidersCount} / ${riders.length}`}
                  caption="Online fleet status"
                  colorScheme="blue"
                  icon={Bike}
                  onPress={() =>
                    router.push('/(admin)/management?section=entities&entityTab=riders')
                  }
                />
              </View>
              <View style={styles.half}>
                <MetricCard
                  title="Rx Pending Audit"
                  value={String(pendingRxList.length)}
                  caption={`${prescriptions.length} total uploads`}
                  colorScheme="purple"
                  icon={FileText}
                  onPress={() =>
                    router.push('/(admin)/management?section=prescriptions')
                  }
                />
              </View>
            </View>

            {/* 4 Entity Quick Access Chips (Clinics, Doctors, Pharmacists, Riders) */}
            <Text style={styles.sectionTitle}>Network Entities</Text>
            <View style={styles.entityGrid}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push('/(admin)/management?section=entities&entityTab=clinics')
                }
                style={styles.entityChip}
              >
                <View style={[styles.entityIconBox, { backgroundColor: '#dcfce7' }]}>
                  <Building2 size={17} color="#15803d" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entityCount}>{clinicsList.length}</Text>
                  <Text style={styles.entityLabel}>Clinics</Text>
                </View>
                <ArrowUpRight size={14} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push('/(admin)/management?section=entities&entityTab=doctors')
                }
                style={styles.entityChip}
              >
                <View style={[styles.entityIconBox, { backgroundColor: '#dbeafe' }]}>
                  <Stethoscope size={17} color="#1d4ed8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entityCount}>{doctors.length}</Text>
                  <Text style={styles.entityLabel}>Doctors</Text>
                </View>
                <ArrowUpRight size={14} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push('/(admin)/management?section=entities&entityTab=pharmacies')
                }
                style={styles.entityChip}
              >
                <View style={[styles.entityIconBox, { backgroundColor: '#f3e8ff' }]}>
                  <Store size={17} color="#7e22ce" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entityCount}>{medPharmaciesList.length}</Text>
                  <Text style={styles.entityLabel}>Pharmacies</Text>
                </View>
                <ArrowUpRight size={14} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push('/(admin)/management?section=entities&entityTab=riders')
                }
                style={styles.entityChip}
              >
                <View style={[styles.entityIconBox, { backgroundColor: '#fef3c7' }]}>
                  <Bike size={17} color="#b45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entityCount}>{riders.length}</Text>
                  <Text style={styles.entityLabel}>Riders</Text>
                </View>
                <ArrowUpRight size={14} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {/* Recent Order Activity Stream */}
            <View style={styles.card}>
              <View style={styles.cardHeadRow}>
                <View>
                  <Text style={styles.cardTitle}>Recent Order Activity</Text>
                  <Text style={styles.cardSub}>Live medicine fulfillment pipeline</Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push('/(admin)/management?section=orders')}
                >
                  <Text style={styles.linkTxt}>View All →</Text>
                </TouchableOpacity>
              </View>

              {recentOrders.length === 0 ? (
                <Text style={styles.emptyTxt}>No live orders found in database.</Text>
              ) : (
                recentOrders.map((ord) => (
                  <TouchableOpacity
                    key={ord.id}
                    activeOpacity={0.8}
                    onPress={() => router.push('/(admin)/management?section=orders')}
                    style={styles.orderRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderNum}>
                        #{ord.orderNumber} • {ord.customerName}
                      </Text>
                      <Text style={styles.orderMeta}>
                        {ord.pharmacyName} • {ord.items?.length || 1} item(s) • ₹
                        {Number(ord.total || 0).toFixed(0)}
                      </Text>
                      <Text style={styles.orderMeta}>
                        Rider: {ord.assignedRider?.name || 'Unassigned'}
                      </Text>
                    </View>
                    <StatusBadge status={ord.status} />
                  </TouchableOpacity>
                ))
              )}
            </View>

            {/* Doctor Queue Pulse */}
            <View style={styles.card}>
              <View style={styles.cardHeadRow}>
                <View>
                  <Text style={styles.cardTitle}>Doctor Queue Pulse</Text>
                  <Text style={styles.cardSub}>Registered practitioners & chambers</Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    router.push('/(admin)/management?section=assign-doctors')
                  }
                  style={styles.assignPillBtn}
                >
                  <Link2 size={12} color="#064e3b" />
                  <Text style={styles.assignPillTxt}>Assign</Text>
                </TouchableOpacity>
              </View>

              {doctors.length === 0 ? (
                <Text style={styles.emptyTxt}>No registered doctors yet.</Text>
              ) : (
                doctors.slice(0, 5).map((doc) => {
                  const specs = Array.isArray(doc.specializations)
                    ? doc.specializations
                        .map((s) => s.specialization?.name || s.name)
                        .filter(Boolean)
                        .join(', ')
                    : doc.specialization || 'General Physician';
                  const chamberCount = Array.isArray(doc.pharmacies)
                    ? doc.pharmacies.filter((p) => p.isActive !== false).length
                    : 0;
                  return (
                    <View key={doc.id} style={styles.docRow}>
                      <View style={styles.docAvatar}>
                        <Stethoscope size={15} color="#064e3b" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docName}>Dr. {doc.fullName}</Text>
                        <Text style={styles.docSpec} numberOfLines={1}>
                          {specs}
                        </Text>
                      </View>
                      <View style={styles.chamberBadge}>
                        <Text style={styles.chamberBadgeTxt}>
                          {chamberCount} {chamberCount === 1 ? 'Chamber' : 'Chambers'}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, paddingBottom: 40, gap: 12 },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#16a34a',
  },
  livePillTxt: { fontSize: 10, fontWeight: '900', color: '#15803d', letterSpacing: 0.5 },
  datePill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  datePillTxt: { fontSize: 10, fontWeight: '700', color: '#475569' },
  heroTitle: { fontSize: 18, fontWeight: '900', color: '#064e3b', marginTop: 2 },
  heroSub: { fontSize: 12, color: '#64748b', lineHeight: 17 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  heroSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingVertical: 10,
  },
  heroSecondaryTxt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#064e3b',
    paddingVertical: 10,
  },
  heroPrimaryTxt: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  loadingWrap: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  loadingTxt: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  smsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dcfce7',
    gap: 8,
  },
  smsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  smsBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  smsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smsLabel: { fontSize: 13, fontWeight: '900', color: '#0f172a' },
  smsProvider: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  smsRightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  smsBadgeTxt: { fontSize: 10, fontWeight: '800' },
  smsRefreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smsBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  smsAmount: { fontSize: 22, fontWeight: '900', color: '#064e3b' },
  smsSyncedTxt: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  smsWarnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fffbeb',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  smsWarnTxt: { fontSize: 11, fontWeight: '600', color: '#92400e', flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { width: '48.4%' },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: '#0f172a', marginTop: 2 },
  entityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  entityChip: {
    width: '48.4%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  entityIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityCount: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  entityLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  cardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 14, fontWeight: '900', color: '#0f172a' },
  cardSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  linkTxt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  orderNum: { fontSize: 12.5, fontWeight: '800', color: '#0f172a' },
  orderMeta: { fontSize: 11, color: '#64748b', marginTop: 2 },
  assignPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  assignPillTxt: { fontSize: 11, fontWeight: '800', color: '#064e3b' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  docAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: { fontSize: 12.5, fontWeight: '800', color: '#0f172a' },
  docSpec: { fontSize: 11, color: '#64748b' },
  chamberBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chamberBadgeTxt: { fontSize: 10, fontWeight: '800', color: '#334155' },
  emptyTxt: { fontSize: 12, color: '#64748b', paddingVertical: 14, textAlign: 'center' },
});
