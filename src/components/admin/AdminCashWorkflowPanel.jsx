import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  Bike,
  Building2,
  RefreshCw,
  Search,
  X,
  IndianRupee,
  ShoppingBag,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Wallet,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Receipt,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';
import { formatInr } from './AdminSettlementsPanel';

const mergeUniqueRiders = (sources) => {
  const merged = [];
  const keyToIndex = new Map();

  const getKeysForRider = (r) => {
    const keys = [];
    if (r.id) keys.push(`id:${r.id}`);
    if (r.userId) keys.push(`uid:${r.userId}`);
    if (r.riderId) keys.push(`rid:${r.riderId}`);
    const p10 = (r.phone || '').replace(/[^0-9]/g, '').slice(-10);
    if (p10.length >= 10) keys.push(`ph:${p10}`);
    return keys;
  };

  sources.forEach((raw) => {
    if (!raw) return;
    const keys = getKeysForRider(raw);
    let existingIdx = -1;
    for (const k of keys) {
      if (keyToIndex.has(k)) {
        existingIdx = keyToIndex.get(k);
        break;
      }
    }

    if (existingIdx >= 0) {
      const prev = merged[existingIdx];
      merged[existingIdx] = {
        ...prev,
        ...raw,
        id: prev.id || raw.id || raw.riderId || raw.userId,
        userId: prev.userId || raw.userId || raw.riderId || prev.id,
        fullName: prev.fullName || raw.fullName || raw.name || 'Rider',
        name: prev.name || raw.name || raw.fullName || 'Rider',
        phone: prev.phone || raw.phone || '',
        vehicleType: prev.vehicleType || raw.vehicleType || raw.vehicle || 'Bike',
        cashInHand: raw.cashInHand !== undefined ? raw.cashInHand : prev.cashInHand,
        totalCollectedPaise:
          raw.totalCollectedPaise !== undefined
            ? raw.totalCollectedPaise
            : prev.totalCollectedPaise,
        totalDepositedPaise:
          raw.totalDepositedPaise !== undefined
            ? raw.totalDepositedPaise
            : prev.totalDepositedPaise,
        collections: raw.collections?.length ? raw.collections : prev.collections || [],
        deposits: raw.deposits?.length ? raw.deposits : prev.deposits || [],
      };
      getKeysForRider(merged[existingIdx]).forEach((k) => keyToIndex.set(k, existingIdx));
      return;
    }

    const idx = merged.length;
    merged.push({
      ...raw,
      id: raw.id || raw.riderId || raw.userId,
      userId: raw.userId || raw.riderId || raw.id,
      fullName: raw.fullName || raw.name || 'Rider',
      name: raw.name || raw.fullName || 'Rider',
    });
    keys.forEach((k) => keyToIndex.set(k, idx));
  });

  return merged;
};

export default function AdminCashWorkflowPanel({
  pharmacies,
  platformRiders,
  allOrders,
  adminCashRiders,
  adminDeposits,
  adminPharmacyWallets,
  adminWithdrawals,
  isLoading,
  onRefreshAll,
}) {
  const [subTab, setSubTab] = useState('riders'); // 'riders' | 'pharmacies'
  const [riderSearch, setRiderSearch] = useState('');
  const [pharmacySearch, setPharmacySearch] = useState('');

  const [selectedRiderId, setSelectedRiderId] = useState(null);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(null);

  // Verification / Rejection Modal State
  // modalAction: { mode: 'VERIFY_DEPOSIT' | 'REJECT_DEPOSIT' | 'VERIFY_WITHDRAWAL' | 'REJECT_WITHDRAWAL', item }
  const [modalAction, setModalAction] = useState(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [referenceNo, setReferenceNo] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Merge unique riders from summaries + registered riders + order assignments
  const uniqueRiders = useMemo(() => {
    const fromOrders = (allOrders || [])
      .filter((o) => o.assignedRider || o.riderId)
      .map((o) => ({
        id: o.assignedRiderId || o.riderId,
        userId: o.assignedRiderId || o.riderId,
        fullName: o.assignedRiderName || o.assignedRider?.name || 'Delivery Rider',
        phone: o.assignedRiderPhone || o.assignedRider?.phone || '',
      }));
    return mergeUniqueRiders([
      ...(adminCashRiders || []),
      ...(platformRiders || []),
      ...fromOrders,
    ]);
  }, [adminCashRiders, platformRiders, allOrders]);

  const filteredRiders = useMemo(() => {
    const q = riderSearch.trim().toLowerCase();
    if (!q) return uniqueRiders;
    return uniqueRiders.filter(
      (r) =>
        (r.fullName || r.name || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.vehicleType || '').toLowerCase().includes(q)
    );
  }, [uniqueRiders, riderSearch]);

  const filteredPharmacies = useMemo(() => {
    const q = pharmacySearch.trim().toLowerCase();
    if (!q) return pharmacies || [];
    return (pharmacies || []).filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q)
    );
  }, [pharmacies, pharmacySearch]);

  useEffect(() => {
    if (!selectedRiderId && uniqueRiders.length > 0) {
      setSelectedRiderId(uniqueRiders[0].id);
    }
  }, [uniqueRiders, selectedRiderId]);

  useEffect(() => {
    if (!selectedPharmacyId && (pharmacies || []).length > 0) {
      setSelectedPharmacyId(pharmacies[0].id);
    }
  }, [pharmacies, selectedPharmacyId]);

  // Helper to match orders belonging to a specific rider
  const getRiderMatchedOrders = (riderObj) => {
    if (!riderObj) return [];
    const rId = riderObj.id;
    const uId = riderObj.userId;
    const rPhone10 = (riderObj.phone || '').replace(/[^0-9]/g, '').slice(-10);
    const rName = (riderObj.fullName || riderObj.name || '').toLowerCase().trim();

    const directOrders = (allOrders || []).filter((o) => {
      const oRiderId = o.assignedRiderId || o.riderId || o.delivery?.riderId;
      const oRiderPhone10 = (o.assignedRiderPhone || o.assignedRider?.phone || '')
        .replace(/[^0-9]/g, '')
        .slice(-10);
      const oRiderName = (o.assignedRiderName || o.assignedRider?.name || '')
        .toLowerCase()
        .trim();

      return (
        (rId && oRiderId === rId) ||
        (uId && oRiderId === uId) ||
        (rPhone10.length >= 10 && oRiderPhone10 === rPhone10) ||
        (rName && oRiderName && oRiderName.includes(rName))
      );
    });

    const summary = (adminCashRiders || []).find(
      (s) =>
        s.riderId === rId ||
        s.riderId === uId ||
        (rPhone10.length >= 10 && (s.phone || '').replace(/[^0-9]/g, '').slice(-10) === rPhone10)
    );

    const existingNums = new Set(directOrders.map((o) => o.orderNumber || o.id));
    const combined = [...directOrders];
    (summary?.collections || []).forEach((col) => {
      if (col.orderId && !existingNums.has(col.orderId)) {
        combined.push({
          id: col.orderId,
          orderNumber: col.orderId,
          customerName: col.customerName || 'Registered Patient',
          area: 'Delivery Zone',
          paymentMethod: col.paymentMethod || 'COD',
          total: Number(col.amount ?? (col.amountPaise ? Number(col.amountPaise) / 100 : 0)),
          subtotal: Number(col.amount ?? (col.amountPaise ? Number(col.amountPaise) / 100 : 0)),
          status: 'DELIVERED',
          createdAt: col.collectedAt || new Date().toISOString(),
        });
      }
    });
    return combined;
  };

  // Selected Rider Computed Metrics
  const selectedRiderObj = useMemo(
    () => uniqueRiders.find((r) => r.id === selectedRiderId) || uniqueRiders[0] || null,
    [uniqueRiders, selectedRiderId]
  );

  const selectedRiderSummary = useMemo(() => {
    if (!selectedRiderObj) return null;
    const p10 = (selectedRiderObj.phone || '').replace(/[^0-9]/g, '').slice(-10);
    return (
      (adminCashRiders || []).find(
        (s) =>
          s.riderId === selectedRiderObj.id ||
          s.riderId === selectedRiderObj.userId ||
          (p10.length >= 10 && (s.phone || '').replace(/[^0-9]/g, '').slice(-10) === p10)
      ) || null
    );
  }, [adminCashRiders, selectedRiderObj]);

  const riderOrders = useMemo(
    () => getRiderMatchedOrders(selectedRiderObj),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedRiderObj, allOrders, adminCashRiders]
  );

  const todayDateStr = new Date().toDateString();
  const completedRiderOrders = riderOrders.filter((o) => o.status === 'DELIVERED');
  const todayCodCollected = completedRiderOrders
    .filter((o) => {
      const dt = o.createdAt || o.placedAt;
      return o.paymentMethod === 'COD' && (!dt || new Date(dt).toDateString() === todayDateStr);
    })
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const totalCodCollected =
    selectedRiderSummary?.totalCollectedPaise != null
      ? Number(selectedRiderSummary.totalCollectedPaise) / 100
      : completedRiderOrders
          .filter((o) => o.paymentMethod === 'COD')
          .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const cashReceivedFromRider =
    selectedRiderSummary?.totalDepositedPaise != null
      ? Number(selectedRiderSummary.totalDepositedPaise) / 100
      : 0;

  const pendingCashInHand =
    selectedRiderSummary?.cashInHand !== undefined
      ? Number(selectedRiderSummary.cashInHand)
      : Math.max(0, totalCodCollected - cashReceivedFromRider);

  const riderDeposits = useMemo(() => {
    if (!selectedRiderObj) return [];
    const rId = selectedRiderObj.id;
    const uId = selectedRiderObj.userId;
    const p10 = (selectedRiderObj.phone || '').replace(/[^0-9]/g, '').slice(-10);

    return (adminDeposits || []).filter((d) => {
      const dRid = d.riderId || d.rider?.id;
      const dPh10 = (d.rider?.phone || '').replace(/[^0-9]/g, '').slice(-10);
      return (
        dRid === rId ||
        dRid === uId ||
        (p10.length >= 10 && dPh10 === p10)
      );
    });
  }, [adminDeposits, selectedRiderObj]);

  const pendingRiderDeposits = riderDeposits.filter(
    (d) =>
      d.rawStatus === 'SUBMITTED' ||
      d.status === 'WAITING_VERIFICATION' ||
      d.status === 'SUBMITTED'
  );

  // Selected Pharmacy Computed Metrics
  const selectedPharmacyObj = useMemo(
    () =>
      (pharmacies || []).find((p) => p.id === selectedPharmacyId) ||
      (pharmacies || [])[0] ||
      null,
    [pharmacies, selectedPharmacyId]
  );

  const pharmacyWalletMap = useMemo(() => {
    const map = new Map();
    (adminPharmacyWallets || []).forEach((pw) => {
      if (pw?.pharmacyId) map.set(pw.pharmacyId, pw);
    });
    return map;
  }, [adminPharmacyWallets]);

  const selectedPharmacyWallet = useMemo(() => {
    if (!selectedPharmacyObj) return null;
    const cleanName = (selectedPharmacyObj.name || '').toLowerCase().trim();
    return (
      pharmacyWalletMap.get(selectedPharmacyObj.id) ||
      (adminPharmacyWallets || []).find(
        (pw) => cleanName && (pw.pharmacyName || '').toLowerCase().trim() === cleanName
      ) ||
      null
    );
  }, [selectedPharmacyObj, pharmacyWalletMap, adminPharmacyWallets]);

  const pharmacyOrders = useMemo(() => {
    if (!selectedPharmacyObj) return [];
    const pid = selectedPharmacyObj.id;
    const cleanName = (selectedPharmacyObj.name || '').toLowerCase().trim();
    return (allOrders || []).filter((o) => {
      const oPid = o.pharmacyId || o.pharmacy?.id;
      const oPname = (o.pharmacyName || '').toLowerCase().trim();
      return (
        (pid && oPid === pid) ||
        (cleanName && oPname && (oPname.includes(cleanName) || cleanName.includes(oPname)))
      );
    });
  }, [selectedPharmacyObj, allOrders]);

  const nonCancelledPharmacyOrders = pharmacyOrders.filter(
    (o) => !['CANCELLED', 'REJECTED'].includes(o.status)
  );
  const perDaySales = nonCancelledPharmacyOrders
    .filter((o) => {
      const dt = o.createdAt || o.placedAt;
      return !dt || new Date(dt).toDateString() === todayDateStr;
    })
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const totalSalesAmount = nonCancelledPharmacyOrders.reduce(
    (sum, o) => sum + Number(o.total || 0),
    0
  );

  const { deliveryChargesTotal, packagingChargesTotal, platformChargesTotal } = useMemo(() => {
    let del = 0;
    let pkg = 0;
    let plt = 0;
    nonCancelledPharmacyOrders.forEach((o) => {
      const pFee = typeof o.packagingFee === 'number' && o.packagingFee > 0 ? o.packagingFee : 0;
      const plFee = typeof o.platformFee === 'number' && o.platformFee > 0 ? o.platformFee : 0;
      const dFee = typeof o.deliveryFee === 'number' && o.deliveryFee > 0 ? o.deliveryFee : 0;
      pkg += pFee;
      plt += plFee;
      del += dFee;
    });
    return {
      deliveryChargesTotal: del,
      packagingChargesTotal: pkg,
      platformChargesTotal: plt,
    };
  }, [nonCancelledPharmacyOrders]);

  const totalExtraCharges =
    deliveryChargesTotal + packagingChargesTotal + platformChargesTotal;

  const pharmacyWithdrawals = useMemo(() => {
    const staffSet = new Set(selectedPharmacyWallet?.staffUserIds || []);
    return (adminWithdrawals || []).filter((w) => {
      const isPharm =
        w.entityType === 'PHARMACY' ||
        w.method === 'OFFLINE_SETTLEMENT' ||
        (w.pharmacyId && w.pharmacyId === selectedPharmacyObj?.id);
      if (!isPharm) return false;
      if (!selectedPharmacyObj?.id) return true;
      if (w.pharmacyId) return w.pharmacyId === selectedPharmacyObj.id;
      if (w.requestedById && staffSet.has(w.requestedById)) return true;
      return !w.pharmacyName || w.pharmacyName === 'Partner Pharmacy';
    });
  }, [adminWithdrawals, selectedPharmacyObj, selectedPharmacyWallet]);

  // Action Handlers
  const openModal = (mode, item) => {
    setModalAction({ mode, item });
    setAdminPassword('');
    setShowPassword(false);
    setReferenceNo(item?.referenceNo || '');
    setRejectionReason('');
  };

  const handleConfirmModal = async () => {
    if (!modalAction) return;
    const { mode, item } = modalAction;

    if (mode === 'VERIFY_DEPOSIT') {
      if (!adminPassword.trim()) {
        Alert.alert('Password Required', 'Enter your Super Admin password to verify HUB cash deposit.');
        return;
      }
      setIsSubmitting(true);
      try {
        await adminWorkspaceApi.verifyCashDeposit(item.id, {
          decision: 'VERIFIED',
          password: adminPassword.trim(),
        });
        Alert.alert(
          'HUB Deposit Verified',
          `Verified ${formatInr(item.amount)} deposit. Rider cash in hand deducted.`
        );
        setModalAction(null);
        await onRefreshAll();
      } catch (err) {
        Alert.alert(
          'Verification Failed',
          err?.response?.data?.message || err?.message || 'Unable to verify deposit'
        );
      } finally {
        setIsSubmitting(false);
      }
    } else if (mode === 'REJECT_DEPOSIT') {
      if (rejectionReason.trim().length < 3) {
        Alert.alert('Reason Required', 'Please enter at least 3 characters for rejection reason.');
        return;
      }
      setIsSubmitting(true);
      try {
        await adminWorkspaceApi.verifyCashDeposit(item.id, {
          decision: 'REJECTED',
          rejectionReason: rejectionReason.trim(),
        });
        Alert.alert('Deposit Slip Rejected', 'Cash collections unlocked for rider resubmission.');
        setModalAction(null);
        await onRefreshAll();
      } catch (err) {
        Alert.alert(
          'Rejection Failed',
          err?.response?.data?.message || err?.message || 'Unable to reject deposit'
        );
      } finally {
        setIsSubmitting(false);
      }
    } else if (mode === 'VERIFY_WITHDRAWAL') {
      if (!adminPassword.trim()) {
        Alert.alert('Password Required', 'Enter your Super Admin password to authorize payout.');
        return;
      }
      setIsSubmitting(true);
      try {
        await adminWorkspaceApi.reviewWithdrawal(item.id, {
          decision: 'PAID',
          method: item.method || 'OFFLINE_SETTLEMENT',
          referenceNo: referenceNo.trim() || `PHARM-SETTLE-${Date.now().toString().slice(-6)}`,
          password: adminPassword.trim(),
        });
        Alert.alert('Withdrawal Settled', `Marked ${formatInr(item.amount)} as PAID.`);
        setModalAction(null);
        await onRefreshAll();
      } catch (err) {
        Alert.alert(
          'Authorization Failed',
          err?.response?.data?.message || err?.message || 'Unable to authorize withdrawal'
        );
      } finally {
        setIsSubmitting(false);
      }
    } else if (mode === 'REJECT_WITHDRAWAL') {
      if (rejectionReason.trim().length < 3) {
        Alert.alert('Reason Required', 'Please enter at least 3 characters for rejection reason.');
        return;
      }
      setIsSubmitting(true);
      try {
        await adminWorkspaceApi.reviewWithdrawal(item.id, {
          decision: 'REJECTED',
          rejectionReason: rejectionReason.trim(),
        });
        Alert.alert('Withdrawal Rejected', 'Held balance restored to pharmacy wallet.');
        setModalAction(null);
        await onRefreshAll();
      } catch (err) {
        Alert.alert(
          'Rejection Failed',
          err?.response?.data?.message || err?.message || 'Unable to reject withdrawal'
        );
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* Sub-tab Switcher & Sync Bar */}
      <View style={styles.subTabHeader}>
        <View style={styles.subTabPills}>
          <TouchableOpacity
            onPress={() => setSubTab('riders')}
            style={[styles.subTabPill, subTab === 'riders' && styles.subTabPillActive]}
          >
            <Bike
              size={15}
              color={subTab === 'riders' ? '#FFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.subTabText,
                subTab === 'riders' && styles.subTabTextActive,
              ]}
            >
              Rider Cash
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSubTab('pharmacies')}
            style={[styles.subTabPill, subTab === 'pharmacies' && styles.subTabPillActive]}
          >
            <Building2
              size={15}
              color={subTab === 'pharmacies' ? '#FFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.subTabText,
                subTab === 'pharmacies' && styles.subTabTextActive,
              ]}
            >
              Pharmacy Cash
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={onRefreshAll} style={styles.syncBtn}>
          <RefreshCw size={14} color={colors.forestPrimary} />
          <Text style={styles.syncBtnText}>Sync</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loaderText}>Loading live cash & wallet ledgers...</Text>
        </View>
      ) : subTab === 'riders' ? (
        /* ================= RIDER CASH WORKFLOW ================= */
        <View style={styles.sectionGap}>
          {/* Search & Horizontal Rider Selector */}
          <View style={styles.selectorCard}>
            <View style={styles.selectorHead}>
              <Text style={styles.selectorTitle}>Select Delivery Rider</Text>
              <Text style={styles.selectorCount}>{uniqueRiders.length} Riders</Text>
            </View>
            <View style={styles.searchWrap}>
              <Search size={14} color={colors.textMuted} />
              <TextInput
                value={riderSearch}
                onChangeText={setRiderSearch}
                placeholder="Search rider name or phone..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {!!riderSearch && (
                <TouchableOpacity onPress={() => setRiderSearch('')}>
                  <X size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCards}
            >
              {filteredRiders.map((r) => {
                const isSelected = selectedRiderObj?.id === r.id;
                const rCash = Number(r.cashInHand || 0);
                const rPendingCnt = (adminDeposits || []).filter(
                  (d) =>
                    (d.riderId === r.id || d.riderId === r.userId) &&
                    (d.rawStatus === 'SUBMITTED' || d.status === 'WAITING_VERIFICATION')
                ).length;

                return (
                  <TouchableOpacity
                    key={r.id}
                    onPress={() => setSelectedRiderId(r.id)}
                    style={[
                      styles.entityMiniCard,
                      isSelected && styles.entityMiniCardActive,
                    ]}
                  >
                    <View style={styles.entityMiniTop}>
                      <Text
                        style={[
                          styles.entityMiniName,
                          isSelected && { color: colors.forestPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {r.fullName || r.name}
                      </Text>
                      {rPendingCnt > 0 && (
                        <View style={styles.amberDotBadge}>
                          <Text style={styles.amberDotText}>{rPendingCnt} Pending</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.entityMiniSub} numberOfLines={1}>
                      {r.phone || 'No phone'}
                    </Text>
                    <View style={styles.entityMiniBottom}>
                      <Text style={styles.entityMiniLabel}>Cash in Hand</Text>
                      <Text
                        style={[
                          styles.entityMiniCash,
                          rCash > 0 ? { color: '#B45309' } : { color: '#047857' },
                        ]}
                      >
                        {formatInr(rCash, 0)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {selectedRiderObj ? (
            <>
              {/* Selected Rider Header Banner */}
              <View style={styles.bannerCard}>
                <View style={styles.bannerTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bannerName}>
                      {selectedRiderObj.fullName || selectedRiderObj.name}
                    </Text>
                    <Text style={styles.bannerMeta}>
                      {selectedRiderObj.phone || 'No phone'} •{' '}
                      {selectedRiderObj.vehicleType || 'Bike'}
                    </Text>
                  </View>
                  <StatusBadge status={pendingCashInHand > 0 ? 'PENDING' : 'VERIFIED'} />
                </View>

                {pendingRiderDeposits.length > 0 && (
                  <View style={styles.pendingBannerCta}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingBannerTitle}>
                        HUB Deposit Submitted ({pendingRiderDeposits.length})
                      </Text>
                      <Text style={styles.pendingBannerSub}>
                        Latest slip: {formatInr(pendingRiderDeposits[0].amount)} •{' '}
                        {pendingRiderDeposits[0].method || 'CASH_HANDOVER'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => openModal('VERIFY_DEPOSIT', pendingRiderDeposits[0])}
                      style={styles.verifySmallBtn}
                    >
                      <ShieldCheck size={14} color="#FFF" />
                      <Text style={styles.verifySmallBtnText}>
                        Verify HUB Deposit
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* 4 KPI Cards (2x2 Grid) */}
              <View style={styles.kpiGrid}>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>TODAY'S COD CASH</Text>
                  <Text style={styles.kpiTileVal}>{formatInr(todayCodCollected)}</Text>
                  <Text style={styles.kpiTileHint}>Collected today</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>TOTAL ORDERS</Text>
                  <Text style={styles.kpiTileVal}>{riderOrders.length}</Text>
                  <Text style={styles.kpiTileHint}>Assigned & handled</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>ORDERS COMPLETED</Text>
                  <Text style={[styles.kpiTileVal, { color: colors.forestPrimary }]}>
                    {completedRiderOrders.length}
                  </Text>
                  <Text style={styles.kpiTileHint}>Delivered orders</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>CASH RECEIVED</Text>
                  <Text style={[styles.kpiTileVal, { color: '#047857' }]}>
                    {formatInr(cashReceivedFromRider)}
                  </Text>
                  <Text style={styles.kpiTileHint}>Verified HUB deposits</Text>
                </View>
              </View>

              {/* Current Pending Cash in Hand Amber Breakdown */}
              <View style={styles.pendingCashCard}>
                <View style={styles.pendingCashTop}>
                  <View style={styles.pendingCashTitleRow}>
                    <Wallet size={17} color="#B45309" />
                    <Text style={styles.pendingCashTitle}>
                      Current Pending Cash in Hand
                    </Text>
                  </View>
                  <Text style={styles.pendingCashValue}>
                    {formatInr(pendingCashInHand)}
                  </Text>
                </View>
                <Text style={styles.pendingCashFormula}>
                  Total COD Collected ({formatInr(totalCodCollected, 0)}) − Cash Received (
                  {formatInr(cashReceivedFromRider, 0)})
                </Text>
              </View>

              {/* Rider HUB Deposit Slips */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  HUB Deposit Slips ({riderDeposits.length})
                </Text>
                {riderDeposits.length === 0 ? (
                  <Text style={styles.emptySmall}>
                    No HUB cash deposits submitted by this rider yet.
                  </Text>
                ) : (
                  riderDeposits.map((dep) => {
                    const isPending =
                      dep.rawStatus === 'SUBMITTED' ||
                      dep.status === 'WAITING_VERIFICATION';
                    return (
                      <View key={dep.id} style={styles.listRow}>
                        <View style={styles.listRowTop}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.listPrimary}>
                              {formatInr(dep.amount)} • {dep.method || 'CASH_HANDOVER'}
                            </Text>
                            <Text style={styles.listSecondary}>
                              Ref: {dep.referenceNo || 'HUB Handover'} •{' '}
                              {dep.submittedAt
                                ? new Date(dep.submittedAt).toLocaleString('en-IN')
                                : ''}
                            </Text>
                          </View>
                          <StatusBadge status={dep.rawStatus || dep.status} />
                        </View>

                        {isPending && (
                          <View style={styles.rowActions}>
                            <TouchableOpacity
                              onPress={() => openModal('VERIFY_DEPOSIT', dep)}
                              style={styles.verifyRowBtn}
                            >
                              <CheckCircle2 size={14} color="#FFF" />
                              <Text style={styles.verifyRowBtnText}>Verify Deposit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => openModal('REJECT_DEPOSIT', dep)}
                              style={styles.rejectRowBtn}
                            >
                              <XCircle size={14} color="#B91C1C" />
                              <Text style={styles.rejectRowBtnText}>Reject</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>

              {/* Rider Assigned Orders Ledger */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  Assigned Orders Ledger ({riderOrders.length})
                </Text>
                {riderOrders.length === 0 ? (
                  <Text style={styles.emptySmall}>
                    No orders assigned to this rider yet.
                  </Text>
                ) : (
                  riderOrders.map((ord) => {
                    const isCancelled = ['CANCELLED', 'REJECTED'].includes(ord.status);
                    return (
                      <View
                        key={ord.id}
                        style={[styles.listRow, isCancelled && styles.cancelledRow]}
                      >
                        <View style={styles.listRowTop}>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.listPrimary,
                                isCancelled && styles.strikeText,
                              ]}
                            >
                              #{ord.orderNumber} — {ord.customerName}
                            </Text>
                            <Text style={styles.listSecondary}>
                              {ord.paymentMethod} • {ord.area || 'Delivery'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            <Text
                              style={[
                                styles.listAmount,
                                isCancelled && styles.strikeText,
                              ]}
                            >
                              {formatInr(ord.total)}
                            </Text>
                            <StatusBadge status={ord.status} />
                          </View>
                        </View>
                        {isCancelled && (
                          <Text style={styles.cancelledTag}>Excluded from COD Cash</Text>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptySmall}>No riders registered yet.</Text>
            </View>
          )}
        </View>
      ) : (
        /* ================= PHARMACY CASH WORKFLOW ================= */
        <View style={styles.sectionGap}>
          {/* Search & Horizontal Pharmacy Selector */}
          <View style={styles.selectorCard}>
            <View style={styles.selectorHead}>
              <Text style={styles.selectorTitle}>Select Partner Pharmacy</Text>
              <Text style={styles.selectorCount}>
                {(pharmacies || []).length} Stores
              </Text>
            </View>
            <View style={styles.searchWrap}>
              <Search size={14} color={colors.textMuted} />
              <TextInput
                value={pharmacySearch}
                onChangeText={setPharmacySearch}
                placeholder="Search pharmacy name, city or phone..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {!!pharmacySearch && (
                <TouchableOpacity onPress={() => setPharmacySearch('')}>
                  <X size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCards}
            >
              {filteredPharmacies.map((p) => {
                const isSelected = selectedPharmacyObj?.id === p.id;
                const wallet = pharmacyWalletMap.get(p.id);
                const availBal = Number(wallet?.availableBalance || 0);
                const pPendingW = (adminWithdrawals || []).filter(
                  (w) =>
                    w.entityType === 'PHARMACY' &&
                    w.pharmacyId === p.id &&
                    (w.rawStatus === 'REQUESTED' ||
                      w.rawStatus === 'APPROVED' ||
                      w.status === 'WAITING_VERIFICATION')
                ).length;

                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setSelectedPharmacyId(p.id)}
                    style={[
                      styles.entityMiniCard,
                      isSelected && styles.entityMiniCardActive,
                    ]}
                  >
                    <View style={styles.entityMiniTop}>
                      <Text
                        style={[
                          styles.entityMiniName,
                          isSelected && { color: colors.forestPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {p.name}
                      </Text>
                      {pPendingW > 0 && (
                        <View style={styles.amberDotBadge}>
                          <Text style={styles.amberDotText}>{pPendingW} Req</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.entityMiniSub} numberOfLines={1}>
                      {p.city || p.phone || 'Partner Store'}
                    </Text>
                    <View style={styles.entityMiniBottom}>
                      <Text style={styles.entityMiniLabel}>Wallet Bal</Text>
                      <Text style={[styles.entityMiniCash, { color: colors.forestPrimary }]}>
                        {formatInr(availBal, 0)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {selectedPharmacyObj ? (
            <>
              {/* Pharmacy Header */}
              <View style={styles.bannerCard}>
                <View style={styles.bannerTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bannerName}>{selectedPharmacyObj.name}</Text>
                    <Text style={styles.bannerMeta}>
                      {selectedPharmacyObj.phone || 'No phone'} •{' '}
                      {selectedPharmacyObj.city || selectedPharmacyObj.line1 || 'Hub'}
                    </Text>
                  </View>
                  <StatusBadge status={selectedPharmacyObj.status || 'APPROVED'} />
                </View>
              </View>

              {/* 4 KPI Cards (2x2 Grid) */}
              <View style={styles.kpiGrid}>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>AVAILABLE BALANCE</Text>
                  <Text style={[styles.kpiTileVal, { color: colors.forestPrimary }]}>
                    {formatInr(selectedPharmacyWallet?.availableBalance || 0)}
                  </Text>
                  <Text style={styles.kpiTileHint}>Wallet withdrawable</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>PER DAY SALES (TODAY)</Text>
                  <Text style={styles.kpiTileVal}>{formatInr(perDaySales)}</Text>
                  <Text style={styles.kpiTileHint}>Today's active GMV</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>TOTAL AMOUNT OF SALES</Text>
                  <Text style={styles.kpiTileVal}>{formatInr(totalSalesAmount)}</Text>
                  <Text style={styles.kpiTileHint}>
                    {nonCancelledPharmacyOrders.length} fulfilled/active orders
                  </Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiTileLabel}>TOTAL EXTRA CHARGES</Text>
                  <Text style={[styles.kpiTileVal, { color: '#B45309' }]}>
                    {formatInr(totalExtraCharges)}
                  </Text>
                  <Text style={styles.kpiTileHint}>Delivery + Pkg + Platform</Text>
                </View>
              </View>

              {/* Extra Charges Breakdown Card */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeadRow}>
                  <Receipt size={16} color={colors.forestPrimary} />
                  <Text style={styles.sectionTitle}>Extra Charges Breakdown</Text>
                </View>
                <View style={styles.chargesRow}>
                  <View style={styles.chargeCol}>
                    <Text style={styles.chargeLabel}>Delivery Charges</Text>
                    <Text style={styles.chargeVal}>
                      {formatInr(deliveryChargesTotal)}
                    </Text>
                  </View>
                  <View style={styles.chargeCol}>
                    <Text style={styles.chargeLabel}>Packaging Fees</Text>
                    <Text style={styles.chargeVal}>
                      {formatInr(packagingChargesTotal)}
                    </Text>
                  </View>
                  <View style={styles.chargeCol}>
                    <Text style={styles.chargeLabel}>Platform Fees</Text>
                    <Text style={styles.chargeVal}>
                      {formatInr(platformChargesTotal)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Pharmacy Withdrawal Requests & Verifications */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeadRow}>
                  <AlertCircle size={16} color="#B45309" />
                  <Text style={styles.sectionTitle}>
                    Settlement & Withdrawal Verifications ({pharmacyWithdrawals.length})
                  </Text>
                </View>
                {pharmacyWithdrawals.length === 0 ? (
                  <Text style={styles.emptySmall}>
                    No offline settlement or withdrawal requests for this pharmacy yet.
                  </Text>
                ) : (
                  pharmacyWithdrawals.map((w) => {
                    const isPending =
                      w.rawStatus === 'REQUESTED' ||
                      w.rawStatus === 'APPROVED' ||
                      w.status === 'WAITING_VERIFICATION';
                    return (
                      <View key={w.id} style={styles.listRow}>
                        <View style={styles.listRowTop}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.listPrimary}>
                              {formatInr(w.amount)} • {w.paymentMethod}
                            </Text>
                            <Text style={styles.listSecondary}>
                              Requested {w.date} {w.time}
                            </Text>
                          </View>
                          <StatusBadge status={w.rawStatus || w.status} />
                        </View>
                        {isPending ? (
                          <View style={styles.rowActions}>
                            <TouchableOpacity
                              onPress={() => openModal('VERIFY_WITHDRAWAL', w)}
                              style={styles.verifyRowBtn}
                            >
                              <ShieldCheck size={14} color="#FFF" />
                              <Text style={styles.verifyRowBtnText}>Verify & Settle</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => openModal('REJECT_WITHDRAWAL', w)}
                              style={styles.rejectRowBtn}
                            >
                              <XCircle size={14} color="#B91C1C" />
                              <Text style={styles.rejectRowBtnText}>Reject</Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          !!w.referenceNo && (
                            <Text style={styles.refLine}>Ref: {w.referenceNo}</Text>
                          )
                        )}
                      </View>
                    );
                  })
                )}
              </View>

              {/* Pharmacy Orders Ledger */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                  Pharmacy Orders Ledger ({pharmacyOrders.length})
                </Text>
                {pharmacyOrders.length === 0 ? (
                  <Text style={styles.emptySmall}>
                    No orders found for this pharmacy yet.
                  </Text>
                ) : (
                  pharmacyOrders.map((ord) => {
                    const isCancelled = ['CANCELLED', 'REJECTED'].includes(ord.status);
                    const ordExtra =
                      Number(ord.deliveryFee || 0) +
                      Number(ord.packagingFee || 0) +
                      Number(ord.platformFee || 0);
                    return (
                      <View
                        key={ord.id}
                        style={[styles.listRow, isCancelled && styles.cancelledRow]}
                      >
                        <View style={styles.listRowTop}>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.listPrimary,
                                isCancelled && styles.strikeText,
                              ]}
                            >
                              #{ord.orderNumber} — {ord.customerName}
                            </Text>
                            <Text style={styles.listSecondary}>
                              Sub: {formatInr(ord.subtotal, 0)} • Extra: {formatInr(ordExtra, 0)} •{' '}
                              {ord.paymentMethod}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            <Text
                              style={[
                                styles.listAmount,
                                isCancelled && styles.strikeText,
                              ]}
                            >
                              {formatInr(ord.total)}
                            </Text>
                            <StatusBadge status={ord.status} />
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptySmall}>No pharmacies registered yet.</Text>
            </View>
          )}
        </View>
      )}

      {/* Shared Verification / Rejection Password Modal */}
      <Modal
        visible={!!modalAction}
        animationType="fade"
        transparent
        onRequestClose={() => setModalAction(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialogCard}>
            <View style={styles.modalHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <ShieldCheck
                  size={20}
                  color={
                    modalAction?.mode?.startsWith('REJECT')
                      ? colors.statusDanger
                      : colors.forestPrimary
                  }
                />
                <Text style={styles.modalTitle}>
                  {modalAction?.mode === 'VERIFY_DEPOSIT'
                    ? 'Verify HUB Cash Deposit'
                    : modalAction?.mode === 'REJECT_DEPOSIT'
                    ? 'Reject HUB Deposit Slip'
                    : modalAction?.mode === 'VERIFY_WITHDRAWAL'
                    ? 'Authorize Pharmacy Settlement'
                    : 'Reject Withdrawal Request'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalAction(null)}>
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBanner}>
              <Text style={styles.modalBannerAmt}>
                {formatInr(modalAction?.item?.amount)}
              </Text>
              <Text style={styles.modalBannerSub}>
                {modalAction?.item?.pharmacyName ||
                  modalAction?.item?.rider?.fullName ||
                  selectedRiderObj?.fullName ||
                  'Transaction Verification'}
              </Text>
            </View>

            {modalAction?.mode?.startsWith('VERIFY') ? (
              <>
                {modalAction?.mode === 'VERIFY_WITHDRAWAL' && (
                  <>
                    <Text style={styles.fieldLabel}>Settlement / UTR Reference No.</Text>
                    <TextInput
                      value={referenceNo}
                      onChangeText={setReferenceNo}
                      placeholder="e.g. NEFT-883421"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </>
                )}

                <Text style={styles.fieldLabel}>Super Admin Password *</Text>
                <View style={styles.passwordWrap}>
                  <Lock size={15} color={colors.textMuted} />
                  <TextInput
                    value={adminPassword}
                    onChangeText={setAdminPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Enter Super Admin password"
                    placeholderTextColor={colors.textMuted}
                    style={styles.passwordInput}
                  />
                  <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                    {showPassword ? (
                      <EyeOff size={16} color={colors.textSecondary} />
                    ) : (
                      <Eye size={16} color={colors.textSecondary} />
                    )}
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>Rejection Reason *</Text>
                <TextInput
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  multiline
                  numberOfLines={3}
                  placeholder="Provide reason (min 3 characters)..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                />
              </>
            )}

            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                onPress={() => setModalAction(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmModal}
                disabled={isSubmitting}
                style={[
                  styles.confirmBtn,
                  modalAction?.mode?.startsWith('REJECT') && {
                    backgroundColor: colors.statusDanger,
                  },
                ]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.confirmBtnText}>
                    {modalAction?.mode?.startsWith('REJECT')
                      ? 'Confirm Reject'
                      : 'Authorize & Verify'}
                  </Text>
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
  container: { gap: 12 },
  subTabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subTabPills: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  subTabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  subTabPillActive: { backgroundColor: colors.forestPrimary },
  subTabText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  subTabTextActive: { color: '#FFF' },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
  },
  syncBtnText: { fontSize: 12, fontWeight: '700', color: colors.forestPrimary },

  loaderBox: { paddingVertical: 42, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },

  sectionGap: { gap: 12 },
  selectorCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  selectorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  selectorCount: { fontSize: 11, fontWeight: '700', color: colors.forestSecondary },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  searchInput: { flex: 1, fontSize: 12, color: colors.textMain, padding: 0 },
  horizontalCards: { gap: 10, paddingVertical: 2 },
  entityMiniCard: {
    width: 175,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 4,
  },
  entityMiniCardActive: {
    backgroundColor: colors.mintLighter,
    borderColor: colors.forestPrimary,
    borderWidth: 1.5,
  },
  entityMiniTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  entityMiniName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: colors.textMain,
  },
  amberDotBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  amberDotText: { fontSize: 9, fontWeight: '800', color: '#B45309' },
  entityMiniSub: { fontSize: 11, color: colors.textSecondary },
  entityMiniBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  entityMiniLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '600' },
  entityMiniCash: { fontSize: 13, fontWeight: '900' },

  bannerCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  bannerName: { fontSize: 16, fontWeight: '900', color: colors.forestDark },
  bannerMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  pendingBannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pendingBannerTitle: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  pendingBannerSub: { fontSize: 11, color: '#B45309', marginTop: 1 },
  verifySmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  verifySmallBtnText: { color: '#FFF', fontSize: 11, fontWeight: '800' },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiTile: {
    width: '48.5%',
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  kpiTileLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
  kpiTileVal: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.forestDark,
    marginTop: 5,
  },
  kpiTileHint: { fontSize: 10, color: colors.textMuted, marginTop: 2 },

  pendingCashCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 4,
  },
  pendingCashTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pendingCashTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pendingCashTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  pendingCashValue: { fontSize: 18, fontWeight: '900', color: '#B45309' },
  pendingCashFormula: { fontSize: 11, color: '#B45309' },

  sectionCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  sectionHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDark },
  chargesRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  chargeCol: { flex: 1, alignItems: 'center' },
  chargeLabel: { fontSize: 10, fontWeight: '600', color: colors.textSecondary },
  chargeVal: { fontSize: 13, fontWeight: '800', color: colors.forestDark, marginTop: 3 },

  listRow: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 6,
  },
  cancelledRow: { opacity: 0.65 },
  listRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  listPrimary: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  listSecondary: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  listAmount: { fontSize: 14, fontWeight: '900', color: colors.forestPrimary },
  strikeText: { textDecorationLine: 'line-through', color: colors.textMuted },
  cancelledTag: { fontSize: 10, fontWeight: '700', color: colors.statusDanger },
  refLine: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  rowActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  verifyRowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 8,
    borderRadius: 9,
  },
  verifyRowBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  rejectRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  rejectRowBtnText: { color: '#B91C1C', fontSize: 12, fontWeight: '800' },

  emptyCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  emptySmall: { fontSize: 12, color: colors.textSecondary, paddingVertical: 4 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.55)',
    justifyContent: 'center',
  },
  dialogCard: {
    backgroundColor: '#FFF',
    margin: 18,
    borderRadius: 22,
    padding: 18,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  modalBanner: {
    backgroundColor: colors.mintLighter,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C6E7D2',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalBannerAmt: { fontSize: 21, fontWeight: '900', color: colors.forestPrimary },
  modalBannerSub: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginTop: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain, marginBottom: 5 },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textMain,
    marginBottom: 10,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  passwordInput: { flex: 1, fontSize: 13, color: colors.textMain, padding: 2 },
  dialogBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  confirmBtn: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
  },
  confirmBtnText: { fontSize: 13, fontWeight: '800', color: '#FFF' },
});
