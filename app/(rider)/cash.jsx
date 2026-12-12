import React, { useState, useEffect } from 'react';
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
import { StatusBar } from 'expo-status-bar';
import { Coins, Building2, CheckCircle2, Clock, ShieldCheck } from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import useRiderStore from '../../src/store/useRiderStore';
import { riderService } from '../../src/services/api/riderService';
import { StatusBadge } from '../../src/components/workspace';

export default function RiderCashScreen() {
  const { cashSummary, loadDeliveries, isLoading } = useRiderStore();
  const [depositAmount, setDepositAmount] = useState('');
  const [referenceNote, setReferenceNote] = useState('Central Hub Cash Depot Remittance');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadDeliveries();
  }, []);

  useEffect(() => {
    const inHand = Number(cashSummary?.cashInHand || 0);
    setDepositAmount(inHand > 0 ? String(inHand) : '');
  }, [cashSummary?.cashInHand]);

  const cashInHand = Number(cashSummary?.cashInHand || 0);
  const collections = Array.isArray(cashSummary?.collections) ? cashSummary.collections : [];
  const deposits = Array.isArray(cashSummary?.deposits) ? cashSummary.deposits : [];

  const handleRemit = async () => {
    const amount = Number(depositAmount);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid deposit amount greater than ₹0.');
      return;
    }
    if (amount > cashInHand) {
      Alert.alert(
        'Amount Exceeded',
        `Deposit amount (₹${amount.toFixed(2)}) exceeds physical COD cash in hand (₹${cashInHand.toFixed(2)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await riderService.submitCashDeposit({
        amount,
        method: 'CASH_HANDOVER',
        referenceNo: referenceNote.trim() || 'Hub Cash Depot Remittance',
      });
      await loadDeliveries();
      Alert.alert(
        'Remittance Submitted',
        `COD deposit slip for ₹${amount.toFixed(2)} submitted for Super Admin verification.`
      );
    } catch (err) {
      Alert.alert('Submission Failed', err?.message || 'Could not submit COD deposit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
          />
        }
      >
        <Text style={styles.heading}>Cash in Hand & Hub Remittance</Text>
        <Text style={styles.subheading}>
          COD payments collected at doorstep (UPI orders excluded automatically)
        </Text>

        {/* COD Balance Banner */}
        <View style={styles.cashBanner}>
          <View style={styles.cashIconBox}>
            <Coins size={26} color="#92400E" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cashLabel}>PHYSICAL CASH IN HAND (COD)</Text>
            <Text style={styles.cashValue}>₹{cashInHand.toFixed(2)}</Text>
            <View style={styles.shieldRow}>
              <ShieldCheck size={12} color="#92400E" />
              <Text style={styles.cashNote}>
                {collections.length} COD order(s) collected • Auto-deducted on Admin verify
              </Text>
            </View>
          </View>
        </View>

        {/* Submit Handover Slip Card */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Building2 size={18} color={colors.forestPrimary} />
            <Text style={styles.cardTitle}>Cash Handover Depot</Text>
          </View>

          <Text style={styles.fieldLabel}>Deposit Amount (₹)</Text>
          <TextInput
            style={styles.amountInput}
            keyboardType="numeric"
            placeholder="0.00"
            value={depositAmount}
            onChangeText={setDepositAmount}
          />

          <Text style={styles.fieldLabel}>Remittance Hub / Reference</Text>
          <TextInput
            style={styles.textInput}
            value={referenceNote}
            onChangeText={setReferenceNote}
            placeholder="Central Hub Cash Depot"
          />

          <TouchableOpacity
            onPress={handleRemit}
            disabled={submitting || cashInHand <= 0}
            style={[
              styles.submitBtn,
              (submitting || cashInHand <= 0) && { backgroundColor: '#94A3B8' },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.submitBtnText}>Submit Cash Remittance Slip</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* COD Collections List */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>COD Collections ({collections.length})</Text>
          {collections.length === 0 ? (
            <Text style={styles.emptyText}>No COD collections recorded yet.</Text>
          ) : (
            collections.map((c) => (
              <View key={c.id} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Order #{c.orderId}</Text>
                  <Text style={styles.rowSub}>
                    {c.customerName} •{' '}
                    {c.collectedAt ? new Date(c.collectedAt).toLocaleDateString('en-IN') : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.rowAmt}>₹{Number(c.amount || 0).toFixed(2)}</Text>
                  <StatusBadge status={c.status || 'COLLECTED'} />
                </View>
              </View>
            ))
          )}
        </View>

        {/* Deposit Slips List */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Deposit History ({deposits.length})</Text>
          {deposits.length === 0 ? (
            <Text style={styles.emptyText}>No remittance deposits submitted yet.</Text>
          ) : (
            deposits.map((d) => (
              <View key={d.id} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{d.referenceNo || d.method || 'Cash Deposit'}</Text>
                  <Text style={styles.rowSub}>
                    {d.submittedAt ? new Date(d.submittedAt).toLocaleDateString('en-IN') : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.rowAmt}>
                    ₹{Number(d.amount || (d.amountPaise ? d.amountPaise / 100 : 0)).toFixed(2)}
                  </Text>
                  <StatusBadge status={d.status} />
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.forestDark },
  scrollContent: { padding: 16, paddingBottom: 40, backgroundColor: '#F8FAFC', flexGrow: 1 },
  heading: { fontSize: 20, fontWeight: '800', color: colors.forestDeep },
  subheading: { fontSize: 12, color: colors.textSecondary, marginTop: 2, marginBottom: 14 },
  cashBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 14,
  },
  cashIconBox: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashLabel: { fontSize: 10, fontWeight: '800', color: '#92400E', letterSpacing: 0.4 },
  cashValue: { fontSize: 26, fontWeight: '900', color: '#78350F', marginTop: 2 },
  shieldRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  cashNote: { fontSize: 11, color: '#92400E', flex: 1 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDeep, marginBottom: 4 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textMain, marginTop: 8, marginBottom: 5 },
  amountInput: {
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  textInput: {
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: '#D97706',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  submitBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  emptyText: { fontSize: 12, color: colors.textMuted, paddingVertical: 10 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: colors.forestDeep },
  rowSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  rowAmt: { fontSize: 13.5, fontWeight: '800', color: colors.forestDeep },
});
