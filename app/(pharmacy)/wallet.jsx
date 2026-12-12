import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Wallet,
  DollarSign,
  TrendingUp,
  ShoppingBag,
  ArrowUpRight,
  Search,
  Receipt,
  X,
  RefreshCw,
  ShieldCheck,
  CheckCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import pharmacyWorkspaceApi from '../../src/services/api/pharmacyWorkspace.api';
import colors from '../../src/theme/colors';

const DATE_FILTERS = [
  { id: 'today', label: "Today's Orders" },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'Last 7 Days' },
  { id: 'all', label: 'All Orders' },
];

const DATE_LABELS = {
  today: "Today's",
  yesterday: "Yesterday's",
  week: 'Last 7 Days',
  all: 'All Time',
};

const resolveOrderBill = (order) => {
  const isPickup =
    order.deliveryType === 'PICKUP' ||
    order.paymentMethod === 'IN_STORE_COUNTER' ||
    order.area === 'In-Store Counter';

  const subtotal = Number(order.subtotal ?? order.totalMrp ?? 0);
  const discount = Number(order.discount ?? 0);
  const finalMedicine = Number(order.finalMedicineAmount ?? Math.max(0, subtotal - discount));
  const packagingFee = Number(order.packagingFee ?? 6);
  const platformFee = Number(order.platformFee ?? 0);
  const deliveryFee = Number(
    order.deliveryFee !== undefined
      ? order.deliveryFee
      : isPickup
      ? 0
      : finalMedicine <= 499
      ? 30
      : 0
  );
  const isCancelled = ['CANCELLED', 'REJECTED'].includes(order.status);
  const originalGrossBill = Number(
    order.total !== undefined
      ? order.total
      : finalMedicine + packagingFee + platformFee + deliveryFee
  );
  const originalNetEarning = finalMedicine;

  if (isCancelled) {
    return {
      isCancelled: true,
      isPickup,
      totalMrp: subtotal,
      subtotal: 0,
      discount: 0,
      discountType: order.discountType || 'PERCENT',
      discountValue: order.discountValue || 0,
      packagingFee: 0,
      platformFee: 0,
      deliveryFee: 0,
      cashback: 0,
      finalMedicine: 0,
      grossBill: 0,
      finalTotal: 0,
      netEarning: 0,
      originalGrossBill,
      originalNetEarning,
    };
  }

  return {
    isCancelled: false,
    isPickup,
    totalMrp: subtotal,
    subtotal,
    discount,
    discountType: order.discountType || 'PERCENT',
    discountValue: order.discountValue || 0,
    packagingFee,
    platformFee,
    deliveryFee,
    cashback: Number(order.cashback || 0),
    finalMedicine,
    grossBill: originalGrossBill,
    finalTotal: originalGrossBill,
    netEarning: originalNetEarning,
    originalGrossBill,
    originalNetEarning,
  };
};

export default function PharmacyWalletScreen() {
  const [walletBalance, setWalletBalance] = useState(0);
  const [orders, setOrders] = useState([]);
  const [withdrawalsHistory, setWithdrawalsHistory] = useState([]);
  const [dateFilter, setDateFilter] = useState('today'); // 'today' | 'yesterday' | 'week' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBillOrder, setSelectedBillOrder] = useState(null);

  const [isLoadingBalance, setIsLoadingBalance] = useState(true);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [isLoadingWithdrawals, setIsLoadingWithdrawals] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Settlement / Withdrawal Modal (Exact Web Parity)
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);

  const fetchWallet = useCallback(async () => {
    setIsLoadingBalance(true);
    try {
      const w = await pharmacyWorkspaceApi.getWallet();
      setWalletBalance(Number(w?.balance || 0));
    } catch {
      setWalletBalance(0);
    } finally {
      setIsLoadingBalance(false);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const list = await pharmacyWorkspaceApi.getOrders();
      setOrders(Array.isArray(list) ? list : []);
    } catch {
      setOrders([]);
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  const fetchWithdrawals = useCallback(async () => {
    setIsLoadingWithdrawals(true);
    try {
      const list = await pharmacyWorkspaceApi.getWithdrawals();
      setWithdrawalsHistory(Array.isArray(list) ? list : []);
    } catch {
      setWithdrawalsHistory([]);
    } finally {
      setIsLoadingWithdrawals(false);
    }
  }, []);

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      await Promise.all([fetchWallet(), fetchOrders(), fetchWithdrawals()]);
      setRefreshing(false);
    },
    [fetchWallet, fetchOrders, fetchWithdrawals]
  );

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const todayStr = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return orders.filter((order) => {
      const orderDate = new Date(order.createdAt || Date.now());
      if (dateFilter === 'today' && orderDate.toDateString() !== todayStr) return false;
      if (dateFilter === 'yesterday' && orderDate.toDateString() !== yesterdayStr) return false;
      if (dateFilter === 'week' && orderDate < sevenDaysAgo) return false;

      if (q) {
        const hit =
          String(order.orderNumber || order.id || '').toLowerCase().includes(q) ||
          String(order.customerName || '').toLowerCase().includes(q) ||
          String(order.customerPhone || '').includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, dateFilter, searchQuery, todayStr, yesterdayStr]);

  const billableOrders = useMemo(
    () => filteredOrders.filter((o) => !['CANCELLED', 'REJECTED'].includes(o.status)),
    [filteredOrders]
  );

  const periodGrossBillings = useMemo(
    () => billableOrders.reduce((sum, o) => sum + resolveOrderBill(o).finalMedicine, 0),
    [billableOrders]
  );

  const periodNetEarnings = useMemo(
    () => billableOrders.reduce((sum, o) => sum + resolveOrderBill(o).netEarning, 0),
    [billableOrders]
  );

  const periodCompletedCount = useMemo(
    () =>
      billableOrders.filter((o) =>
        ['READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'SHIPPED'].includes(o.status)
      ).length,
    [billableOrders]
  );

  const activeLabel = DATE_LABELS[dateFilter] || "Today's";

  const handleRequestWithdrawal = async () => {
    const amount = Number(withdrawAmount);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid withdrawal amount.');
      return;
    }
    if (amount > walletBalance) {
      Alert.alert(
        'Insufficient Balance',
        `Requested amount (₹${amount.toFixed(2)}) exceeds available balance of ₹${walletBalance.toLocaleString(
          'en-IN',
          { minimumFractionDigits: 2 }
        )}.`
      );
      return;
    }

    setIsSubmittingWithdrawal(true);
    try {
      await pharmacyWorkspaceApi.requestWithdrawal({
        amountPaise: Math.round(amount * 100),
        payoutDetails: {
          method: 'OFFLINE_SETTLEMENT',
          notes: 'Pharmacy settlement payout request awaiting Super Admin password authorization',
        },
      });
      await Promise.all([fetchWallet(), fetchWithdrawals()]);
      setIsWithdrawModalOpen(false);
      setWithdrawAmount('');
      Alert.alert(
        'Withdrawal Requested',
        `Withdrawal request for ₹${amount.toLocaleString('en-IN')} submitted! Verification is pending Super Admin authorization.`
      );
    } catch (err) {
      Alert.alert(
        'Request Failed',
        err?.data?.message || err?.message || 'Withdrawal failed. Please try again.'
      );
    } finally {
      setIsSubmittingWithdrawal(false);
    }
  };

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Pharmacy Wallet"
        subtitle="Daily Billing & Settlement Console"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAll(true)}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Web Header Section + Action Buttons */}
        <View style={styles.pageHeadCard}>
          <Text style={styles.pageTitle}>
            Pharmacy Wallet &amp; Daily Billing Console
          </Text>
          <Text style={styles.pageSub}>
            Real-time settlement balances, daily order bills, statutory packaging fee, and platform charges.
          </Text>
          <View style={styles.headActionsRow}>
            <TouchableOpacity
              onPress={() => fetchOrders()}
              style={styles.outlineActionBtn}
            >
              <RefreshCw size={14} color={colors.forestDark} />
              <Text style={styles.outlineActionTxt}>Refresh</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setIsWithdrawModalOpen(true)}
              style={styles.primaryActionBtn}
            >
              <ArrowUpRight size={15} color="#FFFFFF" />
              <Text style={styles.primaryActionTxt}>Request Settlement / Withdrawal</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4 KPI Financial Overview Cards (Exact Web Parity) */}
        <View style={styles.kpiGrid}>
          {/* 1. Available Balance */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiTitle}>Available Balance</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#ECFDF5' }]}>
                <Wallet size={16} color={colors.forestPrimary} />
              </View>
            </View>
            {isLoadingBalance ? (
              <ActivityIndicator size="small" color={colors.forestPrimary} />
            ) : (
              <Text style={styles.kpiVal}>
                ₹
                {walletBalance.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
            )}
            <View style={styles.kpiCapRow}>
              <CheckCircle size={11} color="#047857" />
              <Text style={styles.kpiCapGreen}>
                Auto-synced from orders net earnings minus withdrawals
              </Text>
            </View>
          </View>

          {/* 2. Period Gross Billings */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiTitle}>{activeLabel} Gross Billings</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#D1FAE5' }]}>
                <DollarSign size={16} color="#047857" />
              </View>
            </View>
            <Text style={styles.kpiVal}>
              ₹
              {periodGrossBillings.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
            <Text style={styles.kpiCapMuted}>
              Final medicine amount (after discount) across {billableOrders.length} orders
            </Text>
          </View>

          {/* 3. Period Net Earnings */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiTitle}>{activeLabel} Net Earnings</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#CCFBF1' }]}>
                <TrendingUp size={16} color="#0F766E" />
              </View>
            </View>
            <Text style={[styles.kpiVal, { color: '#065F46' }]}>
              ₹
              {periodNetEarnings.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
            <Text style={styles.kpiCapGreen}>
              Medicine amount only. Packaging, delivery &amp; platform fee not included
            </Text>
          </View>

          {/* 4. Orders Dispensed */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiTitle}>Orders Dispensed ({activeLabel})</Text>
              <View style={[styles.kpiIconBox, { backgroundColor: '#FEF3C7' }]}>
                <ShoppingBag size={16} color="#B45309" />
              </View>
            </View>
            <Text style={styles.kpiVal}>
              {periodCompletedCount} / {billableOrders.length}
            </Text>
            <Text style={styles.kpiCapMuted}>Dispensed &amp; packaged at counter</Text>
          </View>
        </View>

        {/* Daily Orders & Bills Section */}
        <View style={styles.sectionCard}>
          {/* Filter Tabs + Search Input */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterTabsRow}
          >
            {DATE_FILTERS.map((tab) => {
              const active = dateFilter === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setDateFilter(tab.id)}
                  style={[styles.dateTabBtn, active && styles.dateTabBtnActive]}
                >
                  <Text
                    style={[
                      styles.dateTabTxt,
                      active && styles.dateTabTxtActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.searchBar}>
            <Search size={15} color={colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search order ref or customer..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={15} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.toolbarDivider} />

          {isLoadingOrders && orders.length === 0 ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.forestPrimary} />
              <Text style={styles.loadingTxt}>Loading order billings...</Text>
            </View>
          ) : filteredOrders.length === 0 ? (
            <View style={styles.emptyBlock}>
              <ShoppingBag size={30} color={colors.textMuted} />
              <Text style={styles.emptyTxt}>
                No orders found for the selected time filter.
              </Text>
            </View>
          ) : (
            filteredOrders.map((order) => {
              const bill = resolveOrderBill(order);
              const isPickup = order.deliveryType === 'PICKUP';

              return (
                <View
                  key={order.id}
                  style={[
                    styles.orderBillCard,
                    bill.isCancelled && styles.orderBillCardCancelled,
                  ]}
                >
                  <View style={styles.orderCardTop}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.orderIdRow}>
                        <Text
                          style={[
                            styles.orderIdMono,
                            bill.isCancelled && styles.cancelledStrike,
                          ]}
                        >
                          {order.orderNumber || order.id}
                        </Text>
                        {bill.isCancelled && (
                          <View style={styles.cancelledBadge}>
                            <Text style={styles.cancelledBadgeTxt}>
                              Cancelled by{' '}
                              {order.cancelledByLabel ||
                                (order.cancelledByRole === 'RIDER'
                                  ? 'Rider'
                                  : order.cancelledByRole === 'SUPER_ADMIN'
                                  ? 'Admin'
                                  : 'Patient')}
                            </Text>
                          </View>
                        )}
                        <Text style={styles.timeMini}>
                          {new Date(order.createdAt || Date.now()).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                        <View
                          style={[
                            styles.typePill,
                            { backgroundColor: isPickup ? '#CCFBF1' : '#DBEAFE' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.typePillTxt,
                              { color: isPickup ? '#115E59' : '#1E40AF' },
                            ]}
                          >
                            {isPickup ? 'Counter Pickup' : 'Home Delivery'}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.orderCustomerTxt}>
                        {order.customerName}{' '}
                        {!!order.customerPhone && (
                          <Text style={styles.orderPhoneSub}>({order.customerPhone})</Text>
                        )}
                      </Text>
                      <Text style={styles.orderItemsSummary} numberOfLines={1}>
                        {order.items?.map((i) => i.name).join(', ') || 'Prescribed Medicines'}
                      </Text>
                    </View>
                  </View>

                  {bill.isCancelled ? (
                    <View style={styles.cancelledBreakdownBox}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cancelledLabel}>Cancelled Order</Text>
                        <Text style={styles.cancelledStrikeVal}>
                          ₹{bill.originalGrossBill.toFixed(2)}{' '}
                          <Text style={styles.cancelledZero}>₹0.00</Text>
                        </Text>
                      </View>
                      <View style={styles.cancelledCreditBox}>
                        <Text style={styles.cancelledCreditTitle}>WALLET CREDIT</Text>
                        <Text style={styles.cancelledCreditVal}>₹0.00 (Excluded)</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.billStrip}>
                      <View style={styles.billMiniCell}>
                        <Text style={styles.billMiniKey}>Gross Bill (Patient)</Text>
                        <Text style={styles.billMiniVal}>₹{bill.grossBill.toFixed(2)}</Text>
                      </View>
                      {bill.discount > 0 && (
                        <View style={styles.billMiniCell}>
                          <Text style={[styles.billMiniKey, { color: '#059669' }]}>
                            Disc ({bill.discountValue}%)
                          </Text>
                          <Text style={[styles.billMiniVal, { color: '#047857' }]}>
                            -₹{bill.discount.toFixed(2)}
                          </Text>
                        </View>
                      )}
                      <View style={styles.billMiniCell}>
                        <Text style={styles.billMiniKey}>Platform Fee</Text>
                        <Text style={styles.billMiniVal}>₹{bill.platformFee.toFixed(2)}</Text>
                      </View>
                      <View style={styles.billMiniCell}>
                        <Text style={styles.billMiniKey}>Delivery Chg</Text>
                        <Text
                          style={[
                            styles.billMiniVal,
                            bill.deliveryFee > 0 && { color: '#92400E' },
                          ]}
                        >
                          ₹{bill.deliveryFee.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.netEarningCell}>
                        <Text style={styles.netEarningTitle}>NET PHARMACY EARNING</Text>
                        <Text style={styles.netEarningVal}>₹{bill.netEarning.toFixed(2)}</Text>
                      </View>
                    </View>
                  )}

                  <View style={styles.viewBillRow}>
                    <TouchableOpacity
                      onPress={() => setSelectedBillOrder(order)}
                      style={styles.viewBillBtn}
                    >
                      <Receipt size={14} color={colors.forestDark} />
                      <Text style={styles.viewBillTxt}>View Bill</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Withdrawals & Super Admin Disbursals History (Exact Web Parity) */}
        <View style={styles.sectionCard}>
          <View style={styles.historyHeadBlock}>
            <View style={styles.historyTitleRow}>
              <ShieldCheck size={18} color={colors.forestPrimary} />
              <Text style={styles.historyTitle}>
                Withdrawals &amp; Super Admin Disbursals History
              </Text>
            </View>
            <Text style={styles.historySub}>
              Settlement payouts requested, live Super Admin verification status, and completed disbursals.
            </Text>
            <TouchableOpacity
              onPress={fetchWithdrawals}
              disabled={isLoadingWithdrawals}
              style={styles.refreshWithdrawBtn}
            >
              <RefreshCw size={13} color={colors.forestDark} />
              <Text style={styles.refreshWithdrawTxt}>
                {isLoadingWithdrawals ? 'Refreshing...' : 'Refresh Withdrawals'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.toolbarDivider} />

          {withdrawalsHistory.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Clock size={24} color={colors.textMuted} />
              <Text style={styles.emptyTxt}>No withdrawal requests submitted yet.</Text>
            </View>
          ) : (
            withdrawalsHistory.map((w) => {
              const amt = Number(w.amountPaise || 0) / 100 || Number(w.amount || 0);
              const isPending =
                w.status === 'REQUESTED' || w.status === 'WAITING_VERIFICATION';
              const isPaid = w.status === 'PAID' || w.status === 'APPROVED';
              const isRejected = w.status === 'REJECTED';

              return (
                <View key={w.id} style={styles.withdrawItem}>
                  <View style={styles.withdrawTop}>
                    <Text style={styles.withdrawReqId}>
                      REQ-{String(w.id || '').slice(0, 8).toUpperCase()}
                    </Text>
                    <Text style={styles.withdrawDate}>
                      {new Date(w.requestedAt || w.createdAt || Date.now()).toLocaleString(
                        'en-GB',
                        {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}
                    </Text>
                    <View style={styles.methodTag}>
                      <Text style={styles.methodTagTxt}>
                        {w.payoutDetails?.method || 'OFFLINE_SETTLEMENT'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.withdrawNote}>
                    {w.payoutDetails?.notes || 'Pharmacy Settlement Reconcile'}
                  </Text>

                  <View style={styles.withdrawBottom}>
                    <Text style={styles.withdrawAmt}>
                      ₹{amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </Text>

                    {isPending && (
                      <View style={styles.statusPendingPill}>
                        <Clock size={13} color="#B45309" />
                        <Text style={styles.statusPendingTxt}>
                          Processing (Awaiting Admin Verification)
                        </Text>
                      </View>
                    )}

                    {isPaid && (
                      <View style={styles.statusPaidPill}>
                        <CheckCircle2 size={13} color="#047857" />
                        <Text style={styles.statusPaidTxt}>
                          Success (Verified &amp; Disbursed)
                        </Text>
                      </View>
                    )}

                    {isRejected && (
                      <View style={styles.statusRejPill}>
                        <Text style={styles.statusRejTxt}>Rejected</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Detailed Order Bill Breakdown Modal (Exact Web Parity) */}
      <Modal
        visible={Boolean(selectedBillOrder)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedBillOrder(null)}
      >
        <View style={styles.overlayCenter}>
          {selectedBillOrder && (() => {
            const bill = resolveOrderBill(selectedBillOrder);
            return (
              <View style={styles.billModalCard}>
                <View style={styles.modalHead}>
                  <View>
                    <Text style={styles.modalTitle}>Order Bill Breakdown</Text>
                    <Text style={styles.modalSubMono}>
                      Ref: {selectedBillOrder.orderNumber || selectedBillOrder.id}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedBillOrder(null)}>
                    <X size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 12 }}>
                  <View style={styles.custBox}>
                    <Text style={styles.custName}>{selectedBillOrder.customerName}</Text>
                    {!!selectedBillOrder.customerPhone && (
                      <Text style={styles.custSub}>{selectedBillOrder.customerPhone}</Text>
                    )}
                    <Text style={styles.custAddr}>
                      {selectedBillOrder.area || selectedBillOrder.address || 'Saved address'}
                    </Text>
                  </View>

                  <View style={{ gap: 6 }}>
                    <Text style={styles.itemsHeading}>ITEMS DISPENSED</Text>
                    <View style={styles.itemsListBox}>
                      {(selectedBillOrder.items || []).map((it, idx) => (
                        <View key={it.id || idx} style={styles.itemRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemName}>{it.name}</Text>
                            <Text style={styles.itemQty}>
                              Qty: {it.qty || it.quantity || 1}
                            </Text>
                          </View>
                          <Text style={styles.itemAmt}>
                            ₹
                            {(
                              (Number(it.price) || 0) * (Number(it.qty || it.quantity) || 1)
                            ).toFixed(2)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {bill.isCancelled ? (
                    <View style={styles.cancelBox}>
                      <View style={styles.cancelHeadRow}>
                        <Text style={styles.cancelTitle}>
                          ORDER CANCELLED — NO WALLET CREDIT
                        </Text>
                        <View style={styles.voidTag}>
                          <Text style={styles.voidTagTxt}>VOID</Text>
                        </View>
                      </View>
                      <View style={styles.billLine}>
                        <Text style={styles.cancelKey}>Original Bill Amount:</Text>
                        <Text style={styles.cancelOld}>
                          ₹{bill.originalGrossBill.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.cancelNetRow}>
                        <Text style={styles.cancelNetLbl}>NET PHARMACY EARNING:</Text>
                        <Text style={styles.cancelNetVal}>₹0.00</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.summaryBox}>
                      <View style={styles.billLine}>
                        <Text style={styles.billKey}>Total MRP:</Text>
                        <Text style={styles.billVal}>₹{bill.totalMrp.toFixed(2)}</Text>
                      </View>
                      <View style={styles.billLine}>
                        <Text style={[styles.billKey, { color: '#047857', fontWeight: '700' }]}>
                          {bill.discountType === 'PERCENT'
                            ? `Discount (${bill.discountValue || 0}%):`
                            : 'Discount (Flat):'}
                        </Text>
                        <Text style={[styles.billVal, { color: '#047857', fontWeight: '700' }]}>
                          -₹{bill.discount.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.billLine}>
                        <Text style={styles.billKey}>Packaging Charges (Fixed):</Text>
                        <Text style={styles.billVal}>+₹{bill.packagingFee.toFixed(2)}</Text>
                      </View>
                      <View style={styles.billLine}>
                        <Text style={styles.billKey}>Delivery Charges:</Text>
                        <Text
                          style={[
                            styles.billVal,
                            { color: bill.deliveryFee > 0 ? '#92400E' : '#047857' },
                          ]}
                        >
                          {bill.deliveryFee > 0 ? `+₹${bill.deliveryFee.toFixed(2)}` : 'FREE'}
                        </Text>
                      </View>
                      {bill.cashback > 0 && (
                        <View style={styles.cashbackStrip}>
                          <Text style={styles.cashbackTxt}>
                            Wallet Cashback (2% credited to patient):
                          </Text>
                          <Text style={styles.cashbackTxt}>
                            +₹{bill.cashback.toFixed(2)}
                          </Text>
                        </View>
                      )}
                      <View style={styles.grossRow}>
                        <Text style={styles.grossLbl}>GROSS BILL (Patient Payable):</Text>
                        <Text style={styles.grossVal}>₹{bill.grossBill.toFixed(2)}</Text>
                      </View>

                      <View style={styles.platInfoBox}>
                        <View style={styles.billLine}>
                          <Text style={styles.billKey}>Platform Fee (in patient bill):</Text>
                          <Text style={styles.billVal}>+₹{bill.platformFee.toFixed(2)}</Text>
                        </View>
                        <Text style={styles.platNote}>
                          Platform fee, packaging and delivery are not part of pharmacy earning.
                        </Text>
                      </View>

                      <View style={styles.netModalRow}>
                        <Text style={styles.netModalLbl}>
                          NET PHARMACY EARNING (Medicine after discount):
                        </Text>
                        <Text style={styles.netModalVal}>₹{bill.netEarning.toFixed(2)}</Text>
                      </View>

                      <Text style={styles.paymentModeTxt}>
                        PAYMENT MODE: {selectedBillOrder.paymentMethod || 'COD'}
                      </Text>
                    </View>
                  )}
                </ScrollView>

                <TouchableOpacity
                  onPress={() => setSelectedBillOrder(null)}
                  style={styles.closeModalBtn}
                >
                  <Text style={styles.closeModalTxt}>Close</Text>
                </TouchableOpacity>
              </View>
            );
          })()}
        </View>
      </Modal>

      {/* Settlement / Withdrawal Modal (Exact Web Parity — Direct Offline Settlement) */}
      <Modal
        visible={isWithdrawModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsWithdrawModalOpen(false)}
      >
        <View style={styles.overlayCenter}>
          <View style={styles.withdrawModalCard}>
            <View style={styles.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Request Wallet Settlement</Text>
                <Text style={styles.withdrawModalSub}>
                  Offline &amp; personal settlement with pharmacy partner
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsWithdrawModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.availBox}>
              <Text style={styles.availLbl}>Available for Payout:</Text>
              <Text style={styles.availVal}>
                ₹
                {walletBalance.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
            </View>

            <View style={{ gap: 5 }}>
              <Text style={styles.inputLabel}>Withdrawal Amount (₹)</Text>
              <TextInput
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                keyboardType="numeric"
                placeholder="Enter amount (₹)"
                placeholderTextColor={colors.textMuted}
                style={styles.amountInput}
              />
            </View>

            <View style={styles.offlineBanner}>
              <View style={styles.offlineHead}>
                <ShieldCheck size={16} color="#B45309" />
                <Text style={styles.offlineTitle}>Direct Offline / Personal Reconcile</Text>
              </View>
              <Text style={styles.offlineDesc}>
                Settlements are processed offline and personally. No bank or UPI input required.
              </Text>
            </View>

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                disabled={isSubmittingWithdrawal}
                onPress={() => setIsWithdrawModalOpen(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={isSubmittingWithdrawal}
                onPress={handleRequestWithdrawal}
                style={styles.confirmBtn}
              >
                {isSubmittingWithdrawal ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmTxt}>Confirm Payout Request</Text>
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
  content: { padding: 14, gap: 14, paddingBottom: 34 },

  pageHeadCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 8,
  },
  pageTitle: { fontSize: 18, fontWeight: '900', color: colors.forestDark },
  pageSub: { fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 },
  headActionsRow: { flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  outlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9.5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  outlineActionTxt: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.forestPrimary,
  },
  primaryActionTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 6,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  kpiTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 },
  kpiTitle: { fontSize: 10.5, fontWeight: '800', color: colors.textSecondary, textTransform: 'uppercase', flex: 1 },
  kpiIconBox: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiVal: { fontSize: 19, fontWeight: '900', color: colors.forestDark },
  kpiCapRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  kpiCapGreen: { fontSize: 10, color: '#047857', fontWeight: '600', flex: 1 },
  kpiCapMuted: { fontSize: 10, color: colors.textSecondary, lineHeight: 13 },

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 15,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 11,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  filterTabsRow: { gap: 6 },
  dateTabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#F7FBF8',
    borderWidth: 1,
    borderColor: '#E2EFE7',
  },
  dateTabBtnActive: { backgroundColor: colors.forestDark, borderColor: colors.forestDark },
  dateTabTxt: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  dateTabTxtActive: { color: '#FFFFFF', fontWeight: '800' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F7FBF8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: colors.textMain },
  toolbarDivider: { height: 1, backgroundColor: '#E2EFE7' },

  loadingWrap: { paddingVertical: 30, alignItems: 'center', gap: 8 },
  loadingTxt: { fontSize: 12, color: colors.textSecondary },
  emptyBlock: { paddingVertical: 28, alignItems: 'center', gap: 7 },
  emptyTxt: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },

  orderBillCard: {
    backgroundColor: '#F7FBF8',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 10,
  },
  orderBillCardCancelled: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
    borderLeftWidth: 4,
    borderLeftColor: '#E11D48',
  },
  orderCardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  orderIdMono: { fontSize: 12.5, fontWeight: '900', color: colors.forestDark },
  cancelledStrike: { textDecorationLine: 'line-through', color: '#BE123C' },
  cancelledBadge: {
    backgroundColor: '#FFE4E6',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  cancelledBadgeTxt: { fontSize: 9.5, fontWeight: '800', color: '#9F1239' },
  timeMini: { fontSize: 10.5, color: colors.textMuted },
  typePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  typePillTxt: { fontSize: 9.5, fontWeight: '800' },
  orderCustomerTxt: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark, marginTop: 2 },
  orderPhoneSub: { fontWeight: '500', color: colors.textSecondary },
  orderItemsSummary: { fontSize: 11, color: colors.textSecondary },

  billStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  billMiniCell: { minWidth: 64 },
  billMiniKey: { fontSize: 9.5, color: colors.textMuted },
  billMiniVal: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  netEarningCell: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  netEarningTitle: { fontSize: 8.5, fontWeight: '900', color: '#065F46' },
  netEarningVal: { fontSize: 13.5, fontWeight: '900', color: '#064E3B' },

  cancelledBreakdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  cancelledLabel: { fontSize: 10, color: '#E11D48' },
  cancelledStrikeVal: { fontSize: 11.5, textDecorationLine: 'line-through', color: '#FB7185' },
  cancelledZero: { textDecorationLine: 'none', color: '#BE123C', fontWeight: '900' },
  cancelledCreditBox: { borderLeftWidth: 1, borderLeftColor: '#FECDD3', paddingLeft: 10 },
  cancelledCreditTitle: { fontSize: 9, fontWeight: '800', color: '#BE123C' },
  cancelledCreditVal: { fontSize: 12, fontWeight: '900', color: '#9F1239' },

  viewBillRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  viewBillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  viewBillTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },

  historyHeadBlock: { gap: 4 },
  historyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  historyTitle: { fontSize: 14.5, fontWeight: '900', color: colors.forestDark, flex: 1 },
  historySub: { fontSize: 11, color: colors.textSecondary },
  refreshWithdrawBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  refreshWithdrawTxt: { fontSize: 11.5, fontWeight: '800', color: colors.forestDark },

  withdrawItem: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: 6,
  },
  withdrawTop: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  withdrawReqId: { fontSize: 12, fontWeight: '900', color: colors.forestDark },
  withdrawDate: { fontSize: 10.5, color: colors.textMuted },
  methodTag: {
    backgroundColor: '#F3FAF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  methodTagTxt: { fontSize: 9.5, fontWeight: '800', color: colors.textSecondary },
  withdrawNote: { fontSize: 11.5, color: colors.textSecondary },
  withdrawBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  withdrawAmt: { fontSize: 15, fontWeight: '900', color: colors.forestDark },
  statusPendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPendingTxt: { fontSize: 10.5, fontWeight: '800', color: '#92400E' },
  statusPaidPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPaidTxt: { fontSize: 10.5, fontWeight: '800', color: '#065F46' },
  statusRejPill: {
    backgroundColor: '#FFE4E6',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusRejTxt: { fontSize: 10.5, fontWeight: '800', color: '#BE123C' },

  /* Modals */
  overlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(9, 47, 37, 0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  billModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 12,
    maxHeight: '90%',
  },
  withdrawModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 13,
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: colors.forestDark },
  modalSubMono: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  withdrawModalSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },

  custBox: { backgroundColor: '#F7FBF8', borderRadius: 12, padding: 11, gap: 2 },
  custName: { fontSize: 13, fontWeight: '800', color: colors.forestDark },
  custSub: { fontSize: 11.5, color: colors.textSecondary },
  custAddr: { fontSize: 11, color: colors.textMuted },

  itemsHeading: { fontSize: 11, fontWeight: '800', color: colors.forestDark },
  itemsListBox: { backgroundColor: '#F7FBF8', borderRadius: 12, padding: 10, gap: 6 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#E2EFE7',
  },
  itemName: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  itemQty: { fontSize: 10.5, color: colors.textMuted },
  itemAmt: { fontSize: 12.5, fontWeight: '800', color: colors.forestPrimary },

  summaryBox: {
    backgroundColor: '#F3FAF5',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    gap: 6,
  },
  billLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  billKey: { fontSize: 11.5, color: colors.textSecondary },
  billVal: { fontSize: 12, fontWeight: '700', color: colors.forestDark },
  cashbackStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#D1FAE5',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cashbackTxt: { fontSize: 10.5, fontWeight: '800', color: '#065F46' },
  grossRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 2,
    borderTopColor: '#A7F3D0',
    paddingTop: 7,
    marginTop: 2,
  },
  grossLbl: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },
  grossVal: { fontSize: 13.5, fontWeight: '900', color: colors.forestDark },
  platInfoBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#C5E4D0',
    gap: 3,
  },
  platNote: { fontSize: 10, color: colors.textMuted },
  netModalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: 11,
    padding: 10,
    gap: 8,
  },
  netModalLbl: { fontSize: 11, fontWeight: '900', color: '#064E3B', flex: 1 },
  netModalVal: { fontSize: 15, fontWeight: '900', color: '#047857' },
  paymentModeTxt: { fontSize: 10, color: colors.textMuted, textAlign: 'right' },

  cancelBox: {
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#FECDD3',
    gap: 7,
  },
  cancelHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  cancelTitle: { fontSize: 11, fontWeight: '900', color: '#9F1239', flex: 1 },
  voidTag: { backgroundColor: '#FFE4E6', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 },
  voidTagTxt: { fontSize: 9.5, fontWeight: '900', color: '#9F1239' },
  cancelKey: { fontSize: 11.5, color: '#E11D48' },
  cancelOld: { fontSize: 11.5, textDecorationLine: 'line-through', color: '#E11D48' },
  cancelNetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#FECDD3',
    paddingTop: 6,
  },
  cancelNetLbl: { fontSize: 12.5, fontWeight: '900', color: '#881337' },
  cancelNetVal: { fontSize: 13.5, fontWeight: '900', color: '#881337' },

  closeModalBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingVertical: 10.5,
    alignItems: 'center',
  },
  closeModalTxt: { fontSize: 12.5, fontWeight: '800', color: colors.forestDark },

  availBox: {
    backgroundColor: '#F3FAF5',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    borderRadius: 14,
    padding: 12,
    gap: 2,
  },
  availLbl: { fontSize: 11.5, color: colors.textSecondary },
  availVal: { fontSize: 20, fontWeight: '900', color: colors.forestDark },
  inputLabel: { fontSize: 12, fontWeight: '800', color: colors.forestDark },
  amountInput: {
    backgroundColor: '#F7FBF8',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '800',
    color: colors.textMain,
  },
  offlineBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  offlineHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  offlineTitle: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  offlineDesc: { fontSize: 11, color: '#92400E', lineHeight: 15 },

  modalBtnRow: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  confirmBtn: {
    flex: 1.6,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
  },
  confirmTxt: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
});
