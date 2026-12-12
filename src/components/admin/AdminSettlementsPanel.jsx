import React, { useMemo, useState } from 'react';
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
  Calendar,
  RefreshCw,
  ShoppingBag,
  IndianRupee,
  Bike,
  TrendingUp,
  Search,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  X,
  Send,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

export const formatInr = (val, decimals = 2) => {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

export default function AdminSettlementsPanel({
  monthOptions,
  selectedMonth,
  onSelectMonth,
  financeOverview,
  ridersPayments,
  withdrawals,
  isLoading,
  onRefreshAll,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRider, setSelectedRider] = useState(null);
  const [disburseAmount, setDisburseAmount] = useState('');
  const [disburseNote, setDisburseNote] = useState('');
  const [isDisbursing, setIsDisbursing] = useState(false);

  const [withdrawalTab, setWithdrawalTab] = useState('PENDING'); // 'PENDING' | 'ALL'
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [referenceInput, setReferenceInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isProcessingReview, setIsProcessingReview] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const metrics = useMemo(() => {
    const o = financeOverview || {};
    return {
      monthLabel: o.monthLabel || selectedMonth,
      totalOrders: Number(o.totalOrders || 0),
      lastMonthOrders: Number(o.lastMonthOrders || 0),
      orderGrowth: Number(o.orderGrowth || 0),
      totalAmountReceived: Number(o.totalAmountReceived || 0),
      lastMonthAmountReceived: Number(o.lastMonthAmountReceived || 0),
      revenueGrowth: Number(o.revenueGrowth || 0),
      riderTotal: Number(o.riderTotal || 0),
      riderGiven: Number(o.riderGiven || 0),
      riderDue: Number(o.riderDue || 0),
    };
  }, [financeOverview, selectedMonth]);

  const pendingWithdrawals = useMemo(
    () =>
      (withdrawals || []).filter(
        (w) =>
          w.rawStatus === 'REQUESTED' ||
          w.rawStatus === 'APPROVED' ||
          w.status === 'WAITING_VERIFICATION'
      ),
    [withdrawals]
  );

  const visibleWithdrawals = useMemo(
    () => (withdrawalTab === 'PENDING' ? pendingWithdrawals : withdrawals || []),
    [withdrawalTab, pendingWithdrawals, withdrawals]
  );

  const filteredRiders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ridersPayments || [];
    return (ridersPayments || []).filter(
      (r) =>
        (r.name || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.vehicle || '').toLowerCase().includes(q) ||
        (r.area || '').toLowerCase().includes(q)
    );
  }, [ridersPayments, searchQuery]);

  const openRiderDetail = (rider) => {
    setSelectedRider(rider);
    setDisburseAmount(rider.dueAmount > 0 ? String(rider.dueAmount) : '');
    setDisburseNote('');
  };

  const handleDisburse = async () => {
    if (!selectedRider) return;
    const amt = Number(disburseAmount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a disbursement amount greater than ₹0.');
      return;
    }
    setIsDisbursing(true);
    try {
      const res = await adminWorkspaceApi.disburseToRider({
        riderId: selectedRider.id,
        amount: amt,
        note: disburseNote.trim() || 'Monthly Rider Payout Disbursal',
      });
      Alert.alert(
        'Disbursal Recorded',
        `${formatInr(amt)} disbursed to ${selectedRider.name}.${res?.refNo ? ` Ref: ${res.refNo}` : ''}`
      );
      setSelectedRider(null);
      setDisburseAmount('');
      setDisburseNote('');
      await onRefreshAll();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Disbursal failed';
      Alert.alert('Disbursal Error', msg);
    } finally {
      setIsDisbursing(false);
    }
  };

  const openVerifyModal = (w) => {
    setVerifyTarget(w);
    setReferenceInput(w.referenceNo || '');
    setPasswordInput('');
    setShowPassword(false);
  };

  const handleVerifyWithdrawal = async () => {
    if (!verifyTarget) return;
    if (!passwordInput.trim()) {
      Alert.alert('Password Required', 'Enter your Super Admin password to authorize payout.');
      return;
    }
    setIsProcessingReview(true);
    try {
      await adminWorkspaceApi.reviewWithdrawal(verifyTarget.id, {
        decision: 'PAID',
        method: verifyTarget.method === 'OFFLINE_SETTLEMENT' ? 'OFFLINE_SETTLEMENT' : verifyTarget.method || 'BANK_TRANSFER',
        referenceNo:
          referenceInput.trim() ||
          `SETTLE-${Date.now().toString().slice(-6)}`,
        password: passwordInput.trim(),
      });
      Alert.alert('Payout Authorized', `Withdrawal of ${formatInr(verifyTarget.amount)} marked as PAID.`);
      setVerifyTarget(null);
      setPasswordInput('');
      setReferenceInput('');
      await onRefreshAll();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Verification failed';
      Alert.alert('Verification Failed', msg);
    } finally {
      setIsProcessingReview(false);
    }
  };

  const handleRejectWithdrawal = async () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (reason.length < 3) {
      Alert.alert('Reason Required', 'Enter a rejection reason (at least 3 characters).');
      return;
    }
    setIsProcessingReview(true);
    try {
      await adminWorkspaceApi.reviewWithdrawal(rejectTarget.id, {
        decision: 'REJECTED',
        rejectionReason: reason,
      });
      Alert.alert('Withdrawal Rejected', 'Held balance has been released back to the wallet.');
      setRejectTarget(null);
      setRejectReason('');
      await onRefreshAll();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Rejection failed';
      Alert.alert('Rejection Error', msg);
    } finally {
      setIsProcessingReview(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Billing Cycle Selector & Refresh */}
      <View style={styles.cycleCard}>
        <View style={styles.cycleTopRow}>
          <View style={styles.cycleTitleRow}>
            <Calendar size={16} color={colors.forestPrimary} />
            <Text style={styles.cycleTitle}>Monthly Billing Cycle</Text>
          </View>
          <View style={styles.cycleActions}>
            <View style={styles.reconcilePill}>
              <Text style={styles.reconcileText}>Gross Reconciliation</Text>
            </View>
            <TouchableOpacity
              onPress={onRefreshAll}
              style={styles.refreshBtn}
              accessibilityLabel="Refresh settlements"
            >
              <RefreshCw size={15} color={colors.forestPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthStrip}
        >
          {monthOptions.map((m) => {
            const active = selectedMonth === m.key;
            return (
              <TouchableOpacity
                key={m.key}
                onPress={() => onSelectMonth(m.key)}
                style={[styles.monthChip, active && styles.monthChipActive]}
              >
                <Text style={[styles.monthChipText, active && styles.monthChipTextActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.loaderText}>Syncing {metrics.monthLabel} ledger...</Text>
        </View>
      ) : (
        <>
          {/* Pending Withdrawal Verifications Alert Section */}
          {(withdrawals || []).length > 0 && (
            <View style={styles.withdrawCard}>
              <View style={styles.withdrawHeader}>
                <View style={styles.withdrawTitleWrap}>
                  <AlertCircle size={17} color="#B45309" />
                  <View>
                    <Text style={styles.withdrawTitle}>
                      Withdrawal Verifications ({pendingWithdrawals.length} Pending)
                    </Text>
                    <Text style={styles.withdrawSub}>
                      Verify rider & pharmacy payouts with Super Admin password
                    </Text>
                  </View>
                </View>

                <View style={styles.filterPills}>
                  <TouchableOpacity
                    onPress={() => setWithdrawalTab('PENDING')}
                    style={[
                      styles.filterPill,
                      withdrawalTab === 'PENDING' && styles.filterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        withdrawalTab === 'PENDING' && styles.filterPillTextActive,
                      ]}
                    >
                      Pending ({pendingWithdrawals.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setWithdrawalTab('ALL')}
                    style={[
                      styles.filterPill,
                      withdrawalTab === 'ALL' && styles.filterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        withdrawalTab === 'ALL' && styles.filterPillTextActive,
                      ]}
                    >
                      All ({withdrawals.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {visibleWithdrawals.length === 0 ? (
                <Text style={styles.emptySmall}>
                  No pending withdrawal requests right now.
                </Text>
              ) : (
                visibleWithdrawals.map((w) => {
                  const isPending =
                    w.rawStatus === 'REQUESTED' ||
                    w.rawStatus === 'APPROVED' ||
                    w.status === 'WAITING_VERIFICATION';
                  const ownerLabel =
                    w.entityType === 'PHARMACY'
                      ? w.pharmacyName
                      : w.riderName;
                  const ownerPhone =
                    w.entityType === 'PHARMACY'
                      ? w.pharmacyPhone
                      : w.riderPhone;

                  return (
                    <View key={w.id} style={styles.withdrawRow}>
                      <View style={styles.withdrawRowTop}>
                        <View style={styles.withdrawEntityWrap}>
                          <View
                            style={[
                              styles.typeBadge,
                              w.entityType === 'PHARMACY'
                                ? styles.typeBadgePharm
                                : styles.typeBadgeRider,
                            ]}
                          >
                            <Text
                              style={[
                                styles.typeBadgeText,
                                w.entityType === 'PHARMACY'
                                  ? { color: '#1D4ED8' }
                                  : { color: colors.forestPrimary },
                              ]}
                            >
                              {w.entityType}
                            </Text>
                          </View>
                          <Text style={styles.withdrawOwner} numberOfLines={1}>
                            {ownerLabel}
                          </Text>
                        </View>
                        <Text style={styles.withdrawAmt}>{formatInr(w.amount)}</Text>
                      </View>

                      <View style={styles.withdrawMetaRow}>
                        <Text style={styles.withdrawMeta}>
                          {w.paymentMethod} {ownerPhone ? `• ${ownerPhone}` : ''}
                        </Text>
                        <Text style={styles.withdrawMeta}>
                          {w.date} {w.time}
                        </Text>
                      </View>

                      {isPending ? (
                        <View style={styles.withdrawBtnRow}>
                          <TouchableOpacity
                            onPress={() => openVerifyModal(w)}
                            style={styles.verifyBtn}
                          >
                            <ShieldCheck size={14} color="#FFF" />
                            <Text style={styles.verifyBtnText}>Verify & Pay</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setRejectTarget(w);
                              setRejectReason('');
                            }}
                            style={styles.rejectBtn}
                          >
                            <XCircle size={14} color="#B91C1C" />
                            <Text style={styles.rejectBtnText}>Reject</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.settledMetaRow}>
                          <StatusBadge status={w.rawStatus || w.status} />
                          {!!w.referenceNo && (
                            <Text style={styles.refText}>Ref: {w.referenceNo}</Text>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* 3 Platform KPI Cards */}
          <View style={styles.kpiSection}>
            {/* Card 1: Total Orders Per Month */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiHead}>
                <Text style={styles.kpiLabel}>TOTAL ORDERS PER MONTH</Text>
                <View style={[styles.kpiIconBox, { backgroundColor: colors.mintLight }]}>
                  <ShoppingBag size={16} color={colors.forestPrimary} />
                </View>
              </View>
              <Text style={styles.kpiValue}>
                {metrics.totalOrders.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.kpiHint}>Platform completed & active orders</Text>
              <View style={styles.kpiFooter}>
                <View style={styles.growthBadge}>
                  <TrendingUp size={12} color={colors.forestSecondary} />
                  <Text style={styles.growthText}>
                    {metrics.orderGrowth >= 0 ? `+${metrics.orderGrowth}%` : `${metrics.orderGrowth}%`}
                  </Text>
                </View>
                <Text style={styles.kpiCompare}>
                  vs {metrics.lastMonthOrders.toLocaleString('en-IN')} last month
                </Text>
              </View>
            </View>

            {/* Card 2: Total Amounts Received */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiHead}>
                <Text style={styles.kpiLabel}>TOTAL AMOUNTS RECEIVED</Text>
                <View style={[styles.kpiIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <IndianRupee size={16} color="#047857" />
                </View>
              </View>
              <Text style={styles.kpiValue}>{formatInr(metrics.totalAmountReceived)}</Text>
              <Text style={styles.kpiHint}>
                Net collected order GMV for {metrics.monthLabel}
              </Text>
              <View style={styles.kpiFooter}>
                <View style={styles.growthBadge}>
                  <TrendingUp size={12} color="#047857" />
                  <Text style={styles.growthText}>
                    {metrics.revenueGrowth >= 0 ? `+${metrics.revenueGrowth}%` : `${metrics.revenueGrowth}%`}
                  </Text>
                </View>
                <Text style={styles.kpiCompare}>
                  vs {formatInr(metrics.lastMonthAmountReceived, 0)} last month
                </Text>
              </View>
            </View>

            {/* Card 3: Riders Monthly Settlements */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiHead}>
                <Text style={styles.kpiLabel}>RIDERS MONTHLY SETTLEMENTS</Text>
                <View style={[styles.kpiIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Bike size={16} color="#B45309" />
                </View>
              </View>
              <Text style={styles.kpiValue}>{formatInr(metrics.riderTotal)}</Text>
              <Text style={styles.kpiHint}>
                Total monthly rider delivery disbursement (₹30/order)
              </Text>
              <View style={styles.riderSplitFooter}>
                <View>
                  <Text style={styles.splitLabel}>GIVEN (PAID)</Text>
                  <Text style={[styles.splitVal, { color: '#047857' }]}>
                    {formatInr(metrics.riderGiven, 0)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.splitLabel}>DUE BALANCE</Text>
                  <Text style={[styles.splitVal, { color: '#B45309' }]}>
                    {formatInr(metrics.riderDue, 0)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Rider Fleet Monthly Earnings & Payment Status */}
          <View style={styles.fleetSection}>
            <View style={styles.fleetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fleetTitle}>
                  Rider Fleet Monthly Earnings & Status
                </Text>
                <Text style={styles.fleetSub}>
                  Monthly breakdown (₹30/order), given amounts & outstanding dues
                </Text>
              </View>
              <View style={styles.activeCountBadge}>
                <Text style={styles.activeCountText}>
                  {(ridersPayments || []).length} Active Riders
                </Text>
              </View>
            </View>

            <View style={styles.searchWrap}>
              <Search size={15} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search rider name, phone, or vehicle..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={15} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {filteredRiders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No riders matched this billing cycle.
                </Text>
              </View>
            ) : (
              filteredRiders.map((rider) => (
                <TouchableOpacity
                  key={rider.id}
                  onPress={() => openRiderDetail(rider)}
                  activeOpacity={0.8}
                  style={styles.riderCard}
                >
                  <View style={styles.riderCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.riderName}>{rider.name}</Text>
                      <Text style={styles.riderSub}>
                        {rider.phone || 'No phone'} • {rider.vehicle || 'Bike'}
                      </Text>
                      <Text style={styles.riderZone}>
                        {rider.area || 'Kolkata Metropolitan Area'}
                      </Text>
                    </View>
                    <StatusBadge status={rider.status || 'AVAILABLE'} />
                  </View>

                  <View style={styles.riderMetricsGrid}>
                    <View style={styles.riderMetricCol}>
                      <Text style={styles.riderMetricLabel}>Orders</Text>
                      <Text style={styles.riderMetricVal}>{rider.monthDeliveries}</Text>
                    </View>
                    <View style={styles.riderMetricCol}>
                      <Text style={styles.riderMetricLabel}>Total Earning</Text>
                      <Text style={styles.riderMetricVal}>
                        {formatInr(rider.totalEarning, 0)}
                      </Text>
                    </View>
                    <View style={styles.riderMetricCol}>
                      <Text style={styles.riderMetricLabel}>Given</Text>
                      <Text style={[styles.riderMetricVal, { color: '#047857' }]}>
                        {formatInr(rider.givenAmount, 0)}
                      </Text>
                    </View>
                    <View style={styles.riderMetricCol}>
                      <Text style={styles.riderMetricLabel}>Due</Text>
                      <Text
                        style={[
                          styles.riderMetricVal,
                          {
                            color:
                              Number(rider.dueAmount || 0) > 0
                                ? '#B45309'
                                : colors.textMuted,
                          },
                        ]}
                      >
                        {formatInr(rider.dueAmount, 0)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.riderCardCta}>
                    <Text style={styles.riderCardCtaText}>
                      View Daily Breakdown & Disburse Balance
                    </Text>
                    <ChevronRight size={15} color={colors.forestPrimary} />
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </>
      )}

      {/* Modal 1: Rider Monthly Detail + Daily Breakdown + Disburse */}
      <Modal
        visible={!!selectedRider}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedRider(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {selectedRider?.name} — {metrics.monthLabel}
                </Text>
                <Text style={styles.modalSub}>
                  UPI: {selectedRider?.upiId || 'N/A'} • {selectedRider?.phone || ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedRider(null)} style={styles.closeBtn}>
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: '85%' }} showsVerticalScrollIndicator={false}>
              {/* Top Stats */}
              <View style={styles.modalStatRow}>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>DELIVERIES</Text>
                  <Text style={styles.modalStatVal}>
                    {selectedRider?.monthDeliveries || 0}
                  </Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>EARNING</Text>
                  <Text style={styles.modalStatVal}>
                    {formatInr(selectedRider?.totalEarning, 0)}
                  </Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>GIVEN</Text>
                  <Text style={[styles.modalStatVal, { color: '#047857' }]}>
                    {formatInr(selectedRider?.givenAmount, 0)}
                  </Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatLabel}>DUE</Text>
                  <Text style={[styles.modalStatVal, { color: '#B45309' }]}>
                    {formatInr(selectedRider?.dueAmount, 0)}
                  </Text>
                </View>
              </View>

              {/* Inline Disburse Form */}
              <View style={styles.disburseBox}>
                <Text style={styles.disburseHeading}>Disburse Balance to Rider</Text>
                <Text style={styles.fieldLabel}>Amount to Disburse (₹)</Text>
                <TextInput
                  value={disburseAmount}
                  onChangeText={setDisburseAmount}
                  keyboardType="numeric"
                  placeholder="Enter amount (e.g. 500)"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
                <Text style={styles.fieldLabel}>Transfer Note / Reference</Text>
                <TextInput
                  value={disburseNote}
                  onChangeText={setDisburseNote}
                  placeholder="e.g. Monthly Payout / NEFT Ref"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={handleDisburse}
                  disabled={isDisbursing}
                  style={styles.primaryModalBtn}
                >
                  {isDisbursing ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Send size={15} color="#FFF" />
                      <Text style={styles.primaryModalBtnText}>Disburse Balance</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Daily Delivery Breakdown */}
              <Text style={styles.breakdownHeading}>Daily Delivery Breakdown</Text>
              {(selectedRider?.dailyBreakdown || []).length === 0 ? (
                <Text style={styles.emptySmall}>
                  No completed deliveries recorded for this month yet.
                </Text>
              ) : (
                (selectedRider?.dailyBreakdown || []).map((day, idx) => (
                  <View key={`${day.date}-${idx}`} style={styles.dailyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dailyDate}>{day.date}</Text>
                      <Text style={styles.dailyMeta}>
                        {day.deliveries} deliveries • COD Collected: {formatInr(day.codCollected, 0)}
                      </Text>
                      <Text style={styles.dailyRef}>Ref: {day.ref}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={styles.dailyEarn}>
                        {formatInr(day.dailyEarning, 0)}
                      </Text>
                      <StatusBadge status={day.status || 'DUE'} />
                    </View>
                  </View>
                ))
              )}
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Super Admin Password Verification for Withdrawal Payout */}
      <Modal
        visible={!!verifyTarget}
        animationType="fade"
        transparent
        onRequestClose={() => setVerifyTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialogCard}>
            <View style={styles.modalHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <ShieldCheck size={20} color={colors.forestPrimary} />
                <Text style={styles.modalTitle}>Authorize Payout Verification</Text>
              </View>
              <TouchableOpacity onPress={() => setVerifyTarget(null)}>
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>

            <View style={styles.summaryBanner}>
              <Text style={styles.summaryBannerLabel}>
                {verifyTarget?.entityType === 'PHARMACY'
                  ? verifyTarget?.pharmacyName
                  : verifyTarget?.riderName}
              </Text>
              <Text style={styles.summaryBannerAmount}>
                {formatInr(verifyTarget?.amount)}
              </Text>
              <Text style={styles.summaryBannerMeta}>
                Method: {verifyTarget?.paymentMethod}
              </Text>
            </View>

            <Text style={styles.fieldLabel}>UTR / Bank / Settlement Reference No.</Text>
            <TextInput
              value={referenceInput}
              onChangeText={setReferenceInput}
              placeholder="e.g. UTR-98431209"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Super Admin Password *</Text>
            <View style={styles.passwordWrap}>
              <Lock size={15} color={colors.textMuted} />
              <TextInput
                value={passwordInput}
                onChangeText={setPasswordInput}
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

            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                onPress={() => setVerifyTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleVerifyWithdrawal}
                disabled={isProcessingReview}
                style={styles.confirmBtn}
              >
                {isProcessingReview ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <CheckCircle2 size={15} color="#FFF" />
                    <Text style={styles.confirmBtnText}>Verify & Mark Paid</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal 3: Rejection Reason Modal */}
      <Modal
        visible={!!rejectTarget}
        animationType="fade"
        transparent
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialogCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Reject Withdrawal Request</Text>
              <TouchableOpacity onPress={() => setRejectTarget(null)}>
                <X size={20} color={colors.textMain} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Held amount of {formatInr(rejectTarget?.amount)} will be released back to wallet.
            </Text>
            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Rejection Reason *</Text>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={3}
              placeholder="Explain why this request is rejected..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
            />
            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                onPress={() => setRejectTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRejectWithdrawal}
                disabled={isProcessingReview}
                style={[styles.confirmBtn, { backgroundColor: colors.statusDanger }]}
              >
                {isProcessingReview ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.confirmBtnText}>Reject Request</Text>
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
  container: { gap: 14 },
  cycleCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  cycleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cycleTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cycleTitle: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  cycleActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reconcilePill: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  reconcileText: { fontSize: 10, fontWeight: '700', color: colors.forestPrimary },
  refreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthStrip: { gap: 8, paddingVertical: 2 },
  monthChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  monthChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  monthChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  monthChipTextActive: { color: '#FFF' },
  loaderBox: { paddingVertical: 42, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },

  withdrawCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 10,
  },
  withdrawHeader: { gap: 10 },
  withdrawTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  withdrawTitle: { fontSize: 14, fontWeight: '800', color: '#92400E' },
  withdrawSub: { fontSize: 11, color: '#B45309', marginTop: 1 },
  filterPills: { flexDirection: 'row', gap: 6 },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
  },
  filterPillActive: { backgroundColor: '#B45309' },
  filterPillText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  filterPillTextActive: { color: '#FFF' },
  withdrawRow: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 6,
  },
  withdrawRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  withdrawEntityWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  typeBadgePharm: { backgroundColor: '#EFF6FF' },
  typeBadgeRider: { backgroundColor: colors.mintLight },
  typeBadgeText: { fontSize: 9, fontWeight: '800' },
  withdrawOwner: { fontSize: 13, fontWeight: '800', color: colors.textMain, flex: 1 },
  withdrawAmt: { fontSize: 15, fontWeight: '900', color: colors.forestPrimary },
  withdrawMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  withdrawMeta: { fontSize: 11, color: colors.textSecondary },
  withdrawBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 9,
    borderRadius: 10,
  },
  verifyBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  rejectBtnText: { color: '#B91C1C', fontSize: 12, fontWeight: '800' },
  settledMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  refText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },

  kpiSection: { gap: 10 },
  kpiCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  kpiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.6,
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.forestDark,
    marginTop: 6,
  },
  kpiHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  kpiFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  growthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  growthText: { fontSize: 11, fontWeight: '800', color: '#047857' },
  kpiCompare: { fontSize: 11, color: colors.textSecondary },
  riderSplitFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  splitLabel: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  splitVal: { fontSize: 15, fontWeight: '800', marginTop: 2 },

  fleetSection: { gap: 10 },
  fleetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fleetTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  fleetSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  activeCountBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C6E7D2',
  },
  activeCountText: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textMain, padding: 0 },
  riderCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  riderCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  riderName: { fontSize: 15, fontWeight: '800', color: colors.textMain },
  riderSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  riderZone: { fontSize: 11, color: colors.forestSecondary, fontWeight: '600', marginTop: 2 },
  riderMetricsGrid: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  riderMetricCol: { flex: 1, alignItems: 'center' },
  riderMetricLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '600' },
  riderMetricVal: { fontSize: 13, fontWeight: '800', color: colors.textMain, marginTop: 2 },
  riderCardCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  riderCardCtaText: { fontSize: 12, fontWeight: '700', color: colors.forestPrimary },

  emptyCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  emptyText: { fontSize: 13, color: colors.textSecondary },
  emptySmall: { fontSize: 12, color: colors.textSecondary, paddingVertical: 8 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '90%',
  },
  dialogCard: {
    backgroundColor: '#FFF',
    margin: 18,
    marginBottom: 'auto',
    marginTop: 'auto',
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
  modalSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  closeBtn: { padding: 4 },
  modalStatRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  modalStatBox: {
    flex: 1,
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  modalStatLabel: { fontSize: 9, fontWeight: '800', color: colors.textSecondary },
  modalStatVal: { fontSize: 13, fontWeight: '900', color: colors.textMain, marginTop: 3 },
  disburseBox: {
    backgroundColor: colors.mintLighter,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C6E7D2',
    marginBottom: 16,
  },
  disburseHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
    marginBottom: 10,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain, marginBottom: 5 },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  primaryModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryModalBtnText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  breakdownHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 8,
  },
  dailyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  dailyDate: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  dailyMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  dailyRef: { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  dailyEarn: { fontSize: 14, fontWeight: '900', color: colors.forestPrimary },
  summaryBanner: {
    backgroundColor: colors.mintLighter,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C6E7D2',
    marginBottom: 12,
    alignItems: 'center',
  },
  summaryBannerLabel: { fontSize: 13, fontWeight: '800', color: colors.textMain },
  summaryBannerAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.forestPrimary,
    marginVertical: 2,
  },
  summaryBannerMeta: { fontSize: 11, color: colors.textSecondary },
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
  },
  confirmBtnText: { fontSize: 13, fontWeight: '800', color: '#FFF' },
});
