import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Building2,
  MapPin,
  ShieldCheck,
  RefreshCw,
  ShoppingBag,
  FileText,
  QrCode,
  Wallet,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Phone,
  UserCheck,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import MetricCard from '../../src/components/workspace/MetricCard';
import StatusBadge from '../../src/components/workspace/StatusBadge';
import pharmacyWorkspaceApi from '../../src/services/api/pharmacyWorkspace.api';
import apiClient from '../../src/services/api/client';
import useAuthStore from '../../src/store/useAuthStore';
import colors from '../../src/theme/colors';

const STATUS_OPTIONS = [
  { key: 'OPEN', label: 'Open for Delivery', dot: '#34D399' },
  { key: 'BUSY', label: 'High Volume', dot: '#FBBF24' },
  { key: 'CLOSED', label: 'Closed', dot: '#F87171' },
];

export default function PharmacyOverviewScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [pharmacy, setPharmacy] = useState(null);
  const [storeStatus, setStoreStatus] = useState('OPEN');
  const [orders, setOrders] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [expiringCount, setExpiringCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        let pharm = await pharmacyWorkspaceApi.getMyPharmacy().catch(() => null);
        if (!pharm?.id) {
          try {
            const primRes = await apiClient.get('/pharmacies/primary');
            const primRaw = primRes.data?.data ?? primRes.data;
            if (primRaw?.id) pharm = primRaw;
          } catch {}
        }

        const pharmId = pharm?.id || user?.pharmacyId || user?.id || 'current';

        const [ordsRes, rxsRes, opStatus, stockRaw] = await Promise.all([
          pharmacyWorkspaceApi.getOrders().catch(() => []),
          pharmacyWorkspaceApi.getPrescriptions(pharm?.id).catch(() => []),
          pharmacyWorkspaceApi.getPharmacyStatus(pharmId),
          AsyncStorage.getItem(`oshud_pharmacy_counter_stock_${pharmId}`).catch(() => null),
        ]);

        setPharmacy(pharm);
        setStoreStatus(opStatus || 'OPEN');
        setOrders(Array.isArray(ordsRes) ? ordsRes : []);
        setPrescriptions(Array.isArray(rxsRes) ? rxsRes : []);

        if (stockRaw) {
          try {
            const stockList = JSON.parse(stockRaw);
            if (Array.isArray(stockList)) {
              const now = Date.now();
              const exp = stockList.filter((item) => {
                if (!item?.expiryDate) return false;
                const d = Math.ceil((new Date(item.expiryDate).getTime() - now) / 86400000);
                return Number.isFinite(d) && d <= 30;
              }).length;
              setExpiringCount(exp);
            } else {
              setExpiringCount(0);
            }
          } catch {
            setExpiringCount(0);
          }
        } else {
          setExpiringCount(0);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id, user?.pharmacyId]
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleStatusToggle = async (nextStatus) => {
    const pharmId = pharmacy?.id || user?.pharmacyId || user?.id || 'current';
    setStoreStatus(nextStatus);
    await pharmacyWorkspaceApi.updatePharmacyStatus(pharmId, nextStatus);
  };

  const pendingRxList = useMemo(
    () =>
      prescriptions.filter((p) =>
        ['SUBMITTED', 'PENDING_VERIFICATION', 'PENDING'].includes(p.status)
      ),
    [prescriptions]
  );

  const preparingOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status === 'PREPARING' || o.status === 'APPROVED_PREPARING'
      ),
    [orders]
  );

  const readyPickupOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'READY_FOR_PICKUP' ||
          o.status === 'APPROVED_PREPARED'
      ),
    [orders]
  );

  const fulfillmentOrders = useMemo(
    () =>
      orders.filter((o) =>
        [
          'PENDING_PHARMACY_REVIEW',
          'ACCEPTED',
          'PREPARING',
          'APPROVED_PREPARING',
          'READY_FOR_PICKUP',
          'APPROVED_PREPARED',
        ].includes(o.status)
      ),
    [orders]
  );

  const handleAdvanceStatus = async (order, nextStatus) => {
    setUpdatingId(order.id);
    try {
      await pharmacyWorkspaceApi.updateOrderStatus(order.backendId || order.id, nextStatus);
      await loadData(true);
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err?.data?.message || err?.message || 'Unable to update order status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const pharmacyName =
    pharmacy?.name ||
    user?.pharmacyName ||
    user?.entityData?.name ||
    user?.fullName ||
    'Oshud Wala Partner Pharmacy';
  const pharmacyLicense =
    pharmacy?.licenseNumber ||
    user?.entityData?.licenseNumber ||
    'License Verification Pending';
  const pharmacyLocation = [
    pharmacy?.line1 || user?.entityData?.line1,
    pharmacy?.city || user?.entityData?.city,
    pharmacy?.pincode || user?.entityData?.pincode
      ? `- ${pharmacy?.pincode || user?.entityData?.pincode}`
      : null,
  ]
    .filter(Boolean)
    .join(', ');
  const pharmacistOnDuty = user?.fullName || user?.name || 'Licensed In-Charge Pharmacist';
  const contactPhone = pharmacy?.phone || user?.phone || '';

  return (
    <View style={styles.screen}>
      <WorkspaceHeader roleTitle="Pharmacy Dashboard" subtitle={pharmacyName} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* Top Partner Store Info & Live Operating Status Banner (Web Parity) */}
        <View style={styles.heroCard}>
          <View style={styles.heroGlowCircle} />
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconWrap}>
              <Building2 size={24} color="#FDE68A" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.heroBadgeRow}>
                <Text style={styles.heroOverline}>VERIFIED PHARMACY PARTNER</Text>
                {pharmacy?.isPrimary && (
                  <View style={styles.primaryTag}>
                    <Text style={styles.primaryTagTxt}>PRIMARY HUB</Text>
                  </View>
                )}
              </View>
              <Text style={styles.heroName} numberOfLines={2}>
                {pharmacyName}
              </Text>
              <View style={styles.heroMetaRow}>
                <ShieldCheck size={12} color="#6EE7B7" />
                <Text style={styles.heroMetaTxt} numberOfLines={1}>
                  License: {pharmacyLicense}
                </Text>
              </View>
              {pharmacyLocation ? (
                <View style={styles.heroMetaRow}>
                  <MapPin size={12} color="#A7F3D0" />
                  <Text style={styles.heroSubTxt} numberOfLines={2}>
                    {pharmacyLocation}
                  </Text>
                </View>
              ) : null}
              <View style={styles.heroMetaRow}>
                <UserCheck size={11} color="#FDE68A" />
                <Text style={styles.heroSubTxt} numberOfLines={1}>
                  Pharmacist on Duty: {pharmacistOnDuty}
                </Text>
              </View>
              {contactPhone ? (
                <View style={styles.heroMetaRow}>
                  <Phone size={11} color="#A7F3D0" />
                  <Text style={styles.heroSubTxt}>{contactPhone}</Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity onPress={() => loadData(true)} style={styles.refreshBtn}>
              <RefreshCw size={15} color="#A7F3D0" />
            </TouchableOpacity>
          </View>

          <View style={styles.statusSwitchBar}>
            {STATUS_OPTIONS.map((opt) => {
              const active = storeStatus === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  activeOpacity={0.85}
                  onPress={() => handleStatusToggle(opt.key)}
                  style={[styles.statusOptBtn, active && styles.statusOptBtnActive]}
                >
                  <View style={[styles.statusDot, { backgroundColor: opt.dot }]} />
                  <Text
                    style={[
                      styles.statusOptTxt,
                      active && styles.statusOptTxtActive,
                    ]}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Syncing pharmacy operations from server...</Text>
          </View>
        ) : (
          <>
            {/* 4 KPI Cards — Strictly Matching Webapp (PharmacyOverview.jsx) */}
            <View style={styles.metricsGrid}>
              <View style={styles.metricHalf}>
                <MetricCard
                  title="Prescriptions to Audit"
                  value={String(pendingRxList.length)}
                  caption="awaiting approval"
                  colorScheme="rose"
                  icon={FileText}
                  onPress={() => router.push('/(pharmacy)/prescriptions')}
                />
              </View>
              <View style={styles.metricHalf}>
                <MetricCard
                  title="Orders In Packing"
                  value={String(preparingOrders.length)}
                  caption="assembly queue"
                  colorScheme="blue"
                  icon={ShoppingBag}
                  onPress={() => router.push('/(pharmacy)/orders')}
                />
              </View>
              <View style={styles.metricHalf}>
                <MetricCard
                  title="Ready for Rider Pickup"
                  value={String(readyPickupOrders.length)}
                  caption="packed & sealed"
                  colorScheme="emerald"
                  icon={QrCode}
                  onPress={() =>
                    router.push({ pathname: '/(pharmacy)/orders', params: { tab: 'qr' } })
                  }
                />
              </View>
              <View style={styles.metricHalf}>
                <MetricCard
                  title="Batches Expiring Soon"
                  value={String(expiringCount)}
                  caption="requires audit"
                  colorScheme="amber"
                  icon={AlertTriangle}
                  onPress={() => router.push('/(pharmacy)/inventory')}
                />
              </View>
            </View>

            {/* Orders Requiring Fulfillment (Web Parity) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Orders Requiring Fulfillment</Text>
                  <Text style={styles.sectionSub}>
                    Dispense, pack with tamper-proof seal, and generate pickup QR code
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.viewAllPill}
                  onPress={() => router.push('/(pharmacy)/orders')}
                >
                  <Text style={styles.viewAllTxt}>Full Orders Desk</Text>
                  <ArrowRight size={12} color={colors.forestPrimary} />
                </TouchableOpacity>
              </View>

              {fulfillmentOrders.length === 0 ? (
                <View style={styles.emptyBox}>
                  <CheckCircle2 size={24} color="#059669" />
                  <Text style={styles.emptySub}>
                    No orders currently waiting for preparation or pickup.
                  </Text>
                </View>
              ) : (
                fulfillmentOrders.map((order) => {
                  const needsApprove =
                    order.status === 'PENDING_PHARMACY_REVIEW' || order.status === 'ACCEPTED';
                  const isPreparing =
                    order.status === 'PREPARING' || order.status === 'APPROVED_PREPARING';
                  const isReady =
                    order.status === 'READY_FOR_PICKUP' || order.status === 'APPROVED_PREPARED';

                  return (
                    <View key={order.id} style={styles.queueRow}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.queueTop}>
                          <Text style={styles.orderNum}>#{order.orderNumber}</Text>
                          <StatusBadge status={order.status} />
                        </View>
                        <Text style={styles.customerName}>
                          {order.customerName} • ₹{Number(order.total || 0).toFixed(2)}
                        </Text>
                        <Text style={styles.itemsLine} numberOfLines={2}>
                          {order.items?.length
                            ? order.items
                                .map((i) => `${i.name} (x${i.qty || i.quantity || 1})`)
                                .join(', ')
                            : 'Prescription Items'}
                        </Text>
                      </View>

                      {needsApprove && (
                        <TouchableOpacity
                          disabled={updatingId === order.id}
                          onPress={() => handleAdvanceStatus(order, 'PREPARING')}
                          style={[styles.packBtn, styles.approveBtn]}
                        >
                          {updatingId === order.id ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.packBtnText}>Approve</Text>
                          )}
                        </TouchableOpacity>
                      )}

                      {isPreparing && (
                        <TouchableOpacity
                          disabled={updatingId === order.id}
                          onPress={() => handleAdvanceStatus(order, 'READY_FOR_PICKUP')}
                          style={styles.packBtn}
                        >
                          {updatingId === order.id ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <View style={styles.btnInner}>
                              <CheckCircle2 size={13} color="#FFFFFF" />
                              <Text style={styles.packBtnText}>Prepared</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      )}

                      {isReady && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() =>
                            router.push({
                              pathname: '/(pharmacy)/orders',
                              params: { tab: 'qr', orderId: order.id },
                            })
                          }
                          style={styles.handoverBtn}
                        >
                          <QrCode size={13} color="#FFFFFF" />
                          <Text style={styles.packBtnText}>Handover to Rider</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </View>

            {/* Pending Prescriptions Section (Web Parity — Replaces Ready for Rider Pickup) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.rxHeadTitle}>
                  <FileText size={16} color={colors.forestPrimary} />
                  <Text style={styles.sectionTitle}>
                    Pending Prescriptions ({pendingRxList.length})
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push('/(pharmacy)/prescriptions')}
                  style={styles.auditDeskLink}
                >
                  <Text style={styles.viewAllTxt}>Audit Desk</Text>
                </TouchableOpacity>
              </View>

              {pendingRxList.length === 0 ? (
                <View style={styles.emptyBox}>
                  <CheckCircle2 size={24} color="#059669" />
                  <Text style={styles.emptySub}>All prescriptions audited and verified!</Text>
                </View>
              ) : (
                pendingRxList.map((rx) => {
                  const meds = rx.extractedMedicines || rx.items || [];
                  return (
                    <View key={rx.id} style={styles.rxPendingCard}>
                      <View style={styles.rxPendingTop}>
                        <Text style={styles.orderNum}>
                          #{rx.prescriptionNumber || rx.id}
                        </Text>
                        <View style={styles.signOffBadge}>
                          <Text style={styles.signOffTxt}>Needs Sign-off</Text>
                        </View>
                      </View>

                      <Text style={styles.customerName}>{rx.patientName}</Text>
                      <Text style={styles.rxDocLine}>{rx.doctorName}</Text>
                      {meds.length > 0 && (
                        <Text style={styles.rxMedsLine} numberOfLines={1}>
                          {meds
                            .map((m) => m.name)
                            .slice(0, 2)
                            .join(', ')}
                          {meds.length > 2 ? ` +${meds.length - 2} more` : ''}
                        </Text>
                      )}

                      <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() =>
                          router.push({
                            pathname: '/(pharmacy)/prescriptions',
                            params: { rxId: rx.id },
                          })
                        }
                        style={styles.verifyDeckBtn}
                      >
                        <Text style={styles.verifyDeckBtnTxt}>Open Verification Deck</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </View>

            {/* Quick Access to Pharmacy Wallet & Billing (Web Parity) */}
            <View style={styles.walletCtaCard}>
              <View style={styles.walletCtaTop}>
                <View style={styles.walletIconBox}>
                  <Wallet size={20} color="#6EE7B7" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.walletCtaTitle}>Pharmacy Wallet & Billing</Text>
                  <Text style={styles.walletCtaSub}>Daily order list & bill statements</Text>
                </View>
              </View>
              <Text style={styles.walletCtaDesc}>
                Track itemized bills for all daily prescriptions and orders, request payouts, and monitor COD settlements.
              </Text>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => router.push('/(pharmacy)/wallet')}
                style={styles.walletCtaBtn}
              >
                <Text style={styles.walletCtaBtnTxt}>Open Wallet & Daily Bills</Text>
                <ArrowRight size={15} color={colors.forestDark} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  content: { padding: 14, paddingBottom: 32, gap: 14 },

  heroCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 16,
    gap: 14,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
  },
  heroGlowCircle: {
    position: 'absolute',
    right: -35,
    top: -35,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  heroOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  primaryTag: {
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  primaryTagTxt: { fontSize: 9, fontWeight: '900', color: colors.forestDark },
  heroName: { fontSize: 17.5, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  heroMetaTxt: { fontSize: 11.5, fontWeight: '700', color: '#6EE7B7', flexShrink: 1 },
  heroSubTxt: { fontSize: 11, color: '#D1FAE5', flex: 1 },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusSwitchBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.2)',
    borderRadius: 13,
    padding: 4,
    gap: 4,
  },
  statusOptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7.5,
    paddingHorizontal: 4,
    borderRadius: 9,
  },
  statusOptBtnActive: { backgroundColor: '#FFFFFF' },
  statusDot: { width: 6.5, height: 6.5, borderRadius: 3.5 },
  statusOptTxt: { fontSize: 10, fontWeight: '700', color: '#D1FAE5' },
  statusOptTxtActive: { color: colors.forestDark, fontWeight: '900' },

  loadingWrap: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },

  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricHalf: { width: '48.5%' },

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 10,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  sectionSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  viewAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  auditDeskLink: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#C5E4D0',
  },
  viewAllTxt: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },

  emptyBox: { alignItems: 'center', paddingVertical: 20, gap: 6 },
  emptySub: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },

  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 15,
    backgroundColor: '#F7FBF8',
    borderWidth: 1,
    borderColor: '#E1EFE6',
  },
  queueTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  orderNum: { fontSize: 13, fontWeight: '900', color: colors.forestDark },
  customerName: { fontSize: 12.5, fontWeight: '700', color: colors.textMain, marginTop: 3 },
  itemsLine: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },
  packBtn: {
    backgroundColor: colors.forestDark,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  approveBtn: { backgroundColor: '#059669' },
  handoverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#047857',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
  },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  packBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  rxHeadTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  rxPendingCard: {
    backgroundColor: '#F7FBF8',
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E1EFE6',
    gap: 5,
  },
  rxPendingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  signOffBadge: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  signOffTxt: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  rxDocLine: { fontSize: 11.5, color: colors.textSecondary, fontWeight: '600' },
  rxMedsLine: { fontSize: 11, color: colors.textMuted },
  verifyDeckBtn: {
    marginTop: 6,
    backgroundColor: colors.forestDark,
    paddingVertical: 9.5,
    borderRadius: 11,
    alignItems: 'center',
  },
  verifyDeckBtnTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },

  walletCtaCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  walletCtaTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  walletIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(110, 231, 183, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCtaTitle: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  walletCtaSub: { fontSize: 11, color: '#A7F3D0' },
  walletCtaDesc: { fontSize: 12, color: '#D1FAE5', lineHeight: 17 },
  walletCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6EE7B7',
    borderRadius: 13,
    paddingVertical: 11.5,
    marginTop: 2,
  },
  walletCtaBtnTxt: { fontSize: 12.5, fontWeight: '900', color: colors.forestDark },
});
