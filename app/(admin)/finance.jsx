import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Wallet, Receipt, AlertTriangle } from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import AdminSettlementsPanel from '../../src/components/admin/AdminSettlementsPanel';
import AdminCashWorkflowPanel from '../../src/components/admin/AdminCashWorkflowPanel';
import adminWorkspaceApi from '../../src/services/api/adminWorkspace.api';
import colors from '../../src/theme/colors';

const getCurrentIstMonthKey = () => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    if (y && m) return `${y}-${m}`;
  } catch {
    // Fallback below if Intl timeZone is unavailable
  }
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getRecentMonthOptions = (count = 6) => {
  const [curY, curM] = getCurrentIstMonthKey().split('-').map(Number);
  const opts = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(curY, curM - 1 - i, 15));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }).format(dt);
    opts.push({
      key: `${y}-${m}`,
      label: i === 0 ? `${label} (Current)` : label,
    });
  }
  return opts;
};

export default function AdminFinanceScreen() {
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].key);
  const [mainTab, setMainTab] = useState('settlements'); // 'settlements' | 'cash-workflow'

  const [refreshing, setRefreshing] = useState(false);
  const [isLoadingSettlements, setIsLoadingSettlements] = useState(true);
  const [isLoadingCashData, setIsLoadingCashData] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Settlements State
  const [financeOverview, setFinanceOverview] = useState(null);
  const [ridersPayments, setRidersPayments] = useState([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState([]);

  // Cash Workflow State
  const [pharmacies, setPharmacies] = useState([]);
  const [platformRiders, setPlatformRiders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [adminCashRiders, setAdminCashRiders] = useState([]);
  const [adminDeposits, setAdminDeposits] = useState([]);
  const [adminPharmacyWallets, setAdminPharmacyWallets] = useState([]);

  const loadSettlementsData = useCallback(async (monthKey) => {
    setIsLoadingSettlements(true);
    try {
      const [overviewRes, wdRes] = await Promise.allSettled([
        adminWorkspaceApi.getFinanceOverview(monthKey),
        adminWorkspaceApi.getWithdrawals(),
      ]);

      if (overviewRes.status === 'fulfilled' && overviewRes.value) {
        setFinanceOverview(overviewRes.value);
        setRidersPayments(
          Array.isArray(overviewRes.value.ridersPayments)
            ? overviewRes.value.ridersPayments
            : Array.isArray(overviewRes.value.riders)
            ? overviewRes.value.riders
            : []
        );
      }
      if (wdRes.status === 'fulfilled') {
        setAdminWithdrawals(Array.isArray(wdRes.value) ? wdRes.value : []);
      }

      if (overviewRes.status === 'rejected' && wdRes.status === 'rejected') {
        setLoadError('Unable to reach backend settlements service. Pull down to retry.');
      } else {
        setLoadError('');
      }
    } finally {
      setIsLoadingSettlements(false);
    }
  }, []);

  const loadCashWorkflowData = useCallback(async () => {
    setIsLoadingCashData(true);
    try {
      const [
        pharmRes,
        ridersRes,
        ordersRes,
        depositsRes,
        cashRidersRes,
        pwRes,
        wdRes,
      ] = await Promise.allSettled([
        adminWorkspaceApi.getPharmacies(),
        adminWorkspaceApi.getRiders(),
        adminWorkspaceApi.getOrders({ limit: 250 }),
        adminWorkspaceApi.getCashDeposits(),
        adminWorkspaceApi.getRiderCashSummaries(),
        adminWorkspaceApi.getAdminPharmacyWallets(),
        adminWorkspaceApi.getWithdrawals(),
      ]);

      if (pharmRes.status === 'fulfilled') {
        setPharmacies(Array.isArray(pharmRes.value) ? pharmRes.value : []);
      }
      if (ridersRes.status === 'fulfilled') {
        setPlatformRiders(Array.isArray(ridersRes.value) ? ridersRes.value : []);
      }
      if (ordersRes.status === 'fulfilled') {
        setAllOrders(Array.isArray(ordersRes.value) ? ordersRes.value : []);
      }
      if (depositsRes.status === 'fulfilled') {
        setAdminDeposits(Array.isArray(depositsRes.value) ? depositsRes.value : []);
      }
      if (cashRidersRes.status === 'fulfilled') {
        setAdminCashRiders(Array.isArray(cashRidersRes.value) ? cashRidersRes.value : []);
      }
      if (pwRes.status === 'fulfilled') {
        setAdminPharmacyWallets(Array.isArray(pwRes.value) ? pwRes.value : []);
      }
      if (wdRes.status === 'fulfilled') {
        setAdminWithdrawals(Array.isArray(wdRes.value) ? wdRes.value : []);
      }
    } finally {
      setIsLoadingCashData(false);
    }
  }, []);

  const refreshAll = useCallback(
    async (monthToLoad = selectedMonth) => {
      await Promise.all([
        loadSettlementsData(monthToLoad),
        loadCashWorkflowData(),
      ]);
    },
    [selectedMonth, loadSettlementsData, loadCashWorkflowData]
  );

  useFocusEffect(
    useCallback(() => {
      refreshAll(selectedMonth);
    }, [refreshAll, selectedMonth])
  );

  const handleMonthChange = (monthKey) => {
    setSelectedMonth(monthKey);
    loadSettlementsData(monthKey);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll(selectedMonth);
    setRefreshing(false);
  };

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        title="Finance & Cash Operations"
        subtitle="Settlements, wallets & COD reconciliation"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* Top-Level Segmented Navigation */}
        <View style={styles.mainTabsWrap}>
          <TouchableOpacity
            onPress={() => setMainTab('settlements')}
            style={[
              styles.mainTabBtn,
              mainTab === 'settlements' && styles.mainTabBtnActive,
            ]}
          >
            <Wallet
              size={16}
              color={mainTab === 'settlements' ? '#FFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.mainTabText,
                mainTab === 'settlements' && styles.mainTabTextActive,
              ]}
            >
              Settlements & Wallet
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setMainTab('cash-workflow')}
            style={[
              styles.mainTabBtn,
              mainTab === 'cash-workflow' && styles.mainTabBtnActive,
            ]}
          >
            <Receipt
              size={16}
              color={mainTab === 'cash-workflow' ? '#FFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.mainTabText,
                mainTab === 'cash-workflow' && styles.mainTabTextActive,
              ]}
            >
              Cash Workflow
            </Text>
          </TouchableOpacity>
        </View>

        {!!loadError && (
          <View style={styles.errorBanner}>
            <AlertTriangle size={16} color={colors.statusDanger} />
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        )}

        {mainTab === 'settlements' ? (
          <AdminSettlementsPanel
            monthOptions={monthOptions}
            selectedMonth={selectedMonth}
            onSelectMonth={handleMonthChange}
            financeOverview={financeOverview}
            ridersPayments={ridersPayments}
            withdrawals={adminWithdrawals}
            isLoading={isLoadingSettlements}
            onRefreshAll={() => refreshAll(selectedMonth)}
          />
        ) : (
          <AdminCashWorkflowPanel
            pharmacies={pharmacies}
            platformRiders={platformRiders}
            allOrders={allOrders}
            adminCashRiders={adminCashRiders}
            adminDeposits={adminDeposits}
            adminPharmacyWallets={adminPharmacyWallets}
            adminWithdrawals={adminWithdrawals}
            isLoading={isLoadingCashData}
            onRefreshAll={() => refreshAll(selectedMonth)}
          />
        )}

        <View style={{ height: 28 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  scroll: { flex: 1 },
  content: { padding: 14, gap: 14 },
  mainTabsWrap: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 15,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 5,
  },
  mainTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 11,
  },
  mainTabBtnActive: { backgroundColor: colors.forestPrimary },
  mainTabText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  mainTabTextActive: { color: '#FFF' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.statusDanger },
});
