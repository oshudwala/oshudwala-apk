import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Save,
  RotateCcw,
  Calendar,
  Clock,
  IndianRupee,
  ChevronDown,
  Check,
} from 'lucide-react-native';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const DEFAULT_BOOKING_RULES = {
  advanceBookingDays: 14,
  minAdvanceHours: 2,
  cancellationCutoffHours: 4,
  refundPercentBeforeCutoff: 100,
  refundPercentAfterCutoff: 0,
  allowPatientCancellation: true,
  convenienceFeeRupees: 0,
  paymentModeAllowed: 'BOTH',
  maxTokensPerHour: 8,
  averageConsultationMins: 10,
  walkinBufferPercent: 20,
  notifyTokensAhead: 3,
  maxRescheduleAttempts: 1,
  noShowReleaseMins: 15,
};

const OPTIONS = {
  advanceBookingDays: [
    { value: 3, label: '3 Days in advance' },
    { value: 7, label: '7 Days (1 Week) in advance' },
    { value: 14, label: '14 Days (2 Weeks) in advance' },
    { value: 30, label: '30 Days (1 Month) in advance' },
  ],
  minAdvanceHours: [
    { value: 1, label: '1 Hour before shift starts' },
    { value: 2, label: '2 Hours before shift starts' },
    { value: 4, label: '4 Hours before shift starts' },
  ],
  cancellationCutoffHours: [
    { value: 2, label: '2 Hours before slot' },
    { value: 4, label: '4 Hours before slot' },
    { value: 12, label: '12 Hours before slot' },
    { value: 24, label: '24 Hours before slot' },
  ],
  refundPercentBeforeCutoff: [
    { value: 100, label: '100% Full Refund' },
    { value: 90, label: '90% Refund (10% admin charge)' },
    { value: 80, label: '80% Refund (20% admin charge)' },
  ],
  refundPercentAfterCutoff: [
    { value: 0, label: '0% No Refund (Late cancellation)' },
    { value: 50, label: '50% Partial Refund' },
  ],
  maxTokensPerHour: [
    { value: 2, label: '2 Tokens / hour (~30 mins/patient)' },
    { value: 4, label: '4 Tokens / hour (~15 mins/patient)' },
    { value: 6, label: '6 Tokens / hour (~10 mins/patient)' },
    { value: 8, label: '8 Tokens / hour (~7.5 mins/patient)' },
    { value: 10, label: '10 Tokens / hour (~6 mins/patient)' },
    { value: 12, label: '12 Tokens / hour (~5 mins/patient)' },
    { value: 15, label: '15 Tokens / hour (~4 mins/patient)' },
    { value: 20, label: '20 Tokens / hour (~3 mins/patient)' },
  ],
  walkinBufferPercent: [
    { value: 0, label: '0% (No walk-in reservation)' },
    { value: 10, label: '10% Reserved for clinic walk-ins' },
    { value: 20, label: '20% Reserved for clinic walk-ins' },
    { value: 30, label: '30% Reserved for clinic walk-ins' },
    { value: 40, label: '40% Reserved for clinic walk-ins' },
    { value: 50, label: '50% Reserved for clinic walk-ins' },
  ],
  notifyTokensAhead: [
    { value: 2, label: '2 Tokens Ahead ("Please reach clinic")' },
    { value: 3, label: '3 Tokens Ahead ("Your turn approaching")' },
    { value: 4, label: '4 Tokens Ahead' },
  ],
  convenienceFeeRupees: [
    { value: 0, label: '₹0 (Free booking for patients)' },
    { value: 10, label: '₹10 Platform Convenience Fee' },
    { value: 15, label: '₹15 Platform Convenience Fee' },
    { value: 20, label: '₹20 Platform Convenience Fee' },
    { value: 30, label: '₹30 Platform Convenience Fee' },
    { value: 50, label: '₹50 Platform Convenience Fee' },
  ],
  paymentModeAllowed: [
    { value: 'BOTH', label: 'Online Payment OR Pay at Clinic Front Desk' },
    { value: 'ONLINE', label: 'Strictly Pre-Paid (Online Only)' },
    { value: 'OFFLINE', label: 'Pay at Clinic Only' },
  ],
};

function DropdownSelector({
  fieldKey,
  label,
  hint,
  value,
  options,
  openKey,
  setOpenKey,
  onSelect,
}) {
  const isOpen = openKey === fieldKey;
  const selectedOpt =
    options.find((o) => String(o.value) === String(value)) || options[0];

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.lbl}>{label}</Text>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setOpenKey(isOpen ? '' : fieldKey)}
        style={[styles.dropdownTrigger, isOpen && styles.dropdownTriggerOpen]}
      >
        <Text style={styles.dropdownValue} numberOfLines={1}>
          {selectedOpt ? selectedOpt.label : String(value)}
        </Text>
        <ChevronDown size={16} color="#064e3b" />
      </TouchableOpacity>

      {isOpen && (
        <View style={styles.dropdownMenu}>
          {options.map((opt) => {
            const active = String(opt.value) === String(value);
            return (
              <TouchableOpacity
                key={String(opt.value)}
                onPress={() => {
                  onSelect(opt.value);
                  setOpenKey('');
                }}
                style={[styles.dropdownItem, active && styles.dropdownItemActive]}
              >
                <Text
                  style={[
                    styles.dropdownItemTxt,
                    active && { color: '#064e3b', fontWeight: '800' },
                  ]}
                >
                  {opt.label}
                </Text>
                {active && <Check size={15} color="#064e3b" />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export default function AdminBookingRulesPanel() {
  const [rules, setRules] = useState(DEFAULT_BOOKING_RULES);
  const [openKey, setOpenKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const settings = await adminWorkspaceApi.getSettings();
      const map = new Map();
      (Array.isArray(settings) ? settings : []).forEach((s) =>
        map.set(s.key, s.value)
      );
      const saved = map.get('appointment_booking_rules');
      if (saved && typeof saved === 'object') {
        setRules({ ...DEFAULT_BOOKING_RULES, ...saved });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const handleFieldChange = (field, value) => {
    setRules((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminWorkspaceApi.saveSetting('appointment_booking_rules', rules);
      Alert.alert(
        'Saved',
        'Patient appointment booking rules updated and active across platform.'
      );
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#064e3b" />
        <Text style={styles.loadingTxt}>Loading booking governance rules...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {/* Top Header Banner matching Web */}
      <View style={styles.topHeaderCard}>
        <Text style={styles.topHeaderTitle}>Patient Appointment Booking Rules</Text>
        <Text style={styles.topHeaderSub}>
          Configure advance booking window, cancellation cutoff, queue token limits, and refund policies.
        </Text>
      </View>

      {/* Section 1: Advance Booking Timeline */}
      <View style={styles.card}>
        <View style={styles.secHeader}>
          <View style={[styles.secIconWrap, { backgroundColor: '#ecfdf5', borderColor: '#bbf7d0' }]}>
            <Calendar size={18} color="#064e3b" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.secTitle}>1. Advance Booking Timeline</Text>
            <Text style={styles.secSub}>
              Set how far in advance patients can reserve consultation slots.
            </Text>
          </View>
        </View>

        <DropdownSelector
          fieldKey="advanceBookingDays"
          label="Maximum Advance Booking Window (Days)"
          hint="Slots further than this window will appear locked for patients."
          value={rules.advanceBookingDays}
          options={OPTIONS.advanceBookingDays}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('advanceBookingDays', Number(val))}
        />

        <DropdownSelector
          fieldKey="minAdvanceHours"
          label="Minimum Advance Booking Cutoff (Hours)"
          hint="Prevents last-minute bookings when doctor might already be in transit."
          value={rules.minAdvanceHours}
          options={OPTIONS.minAdvanceHours}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('minAdvanceHours', Number(val))}
        />
      </View>

      {/* Section 2: Patient Cancellation & Refund Policy */}
      <View style={styles.card}>
        <View style={styles.secHeader}>
          <View style={[styles.secIconWrap, { backgroundColor: '#fffbeb', borderColor: '#fde68a' }]}>
            <RotateCcw size={18} color="#b45309" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.secTitle}>2. Patient Cancellation & Refund Policy</Text>
            <Text style={styles.secSub}>
              Control patient self-cancellation deadlines and wallet/payment refunds.
            </Text>
          </View>
        </View>

        <DropdownSelector
          fieldKey="cancellationCutoffHours"
          label="Cancellation Deadline Before Slot"
          value={rules.cancellationCutoffHours}
          options={OPTIONS.cancellationCutoffHours}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('cancellationCutoffHours', Number(val))}
        />

        <DropdownSelector
          fieldKey="refundPercentBeforeCutoff"
          label="Refund % (Before Deadline)"
          value={rules.refundPercentBeforeCutoff}
          options={OPTIONS.refundPercentBeforeCutoff}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('refundPercentBeforeCutoff', Number(val))}
        />

        <DropdownSelector
          fieldKey="refundPercentAfterCutoff"
          label="Refund % (After Deadline / Late)"
          value={rules.refundPercentAfterCutoff}
          options={OPTIONS.refundPercentAfterCutoff}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('refundPercentAfterCutoff', Number(val))}
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            Allow patients to self-cancel appointments from their Appointments page
          </Text>
          <Switch
            value={Boolean(rules.allowPatientCancellation)}
            onValueChange={(val) => handleFieldChange('allowPatientCancellation', val)}
            trackColor={{ true: '#064e3b', false: '#cbd5e1' }}
          />
        </View>
      </View>

      {/* Section 3: Live Queue & Chamber Token Allocation */}
      <View style={styles.card}>
        <View style={styles.secHeader}>
          <View style={[styles.secIconWrap, { backgroundColor: '#ecfdf5', borderColor: '#bbf7d0' }]}>
            <Clock size={18} color="#064e3b" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.secTitle}>3. Live Queue & Chamber Token Allocation</Text>
            <Text style={styles.secSub}>
              Regulate patient token pacing, chamber capacity, and automated queue alerts.
            </Text>
          </View>
        </View>

        <DropdownSelector
          fieldKey="maxTokensPerHour"
          label="Max Online Tokens / Hour"
          hint="Sets default token throughput pacing per consultation hour"
          value={rules.maxTokensPerHour}
          options={OPTIONS.maxTokensPerHour}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('maxTokensPerHour', Number(val))}
        />

        <DropdownSelector
          fieldKey="walkinBufferPercent"
          label="Walk-in / Emergency Reservation (%)"
          hint="Chamber slots held for clinic walk-in patients"
          value={rules.walkinBufferPercent}
          options={OPTIONS.walkinBufferPercent}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('walkinBufferPercent', Number(val))}
        />

        <DropdownSelector
          fieldKey="notifyTokensAhead"
          label="Notify Patient When Ahead"
          value={rules.notifyTokensAhead}
          options={OPTIONS.notifyTokensAhead}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('notifyTokensAhead', Number(val))}
        />
      </View>

      {/* Section 4: Fees & Payment Options */}
      <View style={styles.card}>
        <View style={styles.secHeader}>
          <View style={[styles.secIconWrap, { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' }]}>
            <IndianRupee size={18} color="#047857" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.secTitle}>4. Fees & Payment Options</Text>
            <Text style={styles.secSub}>
              Convenience fee charged on booking appointments and allowed payment channels.
            </Text>
          </View>
        </View>

        <DropdownSelector
          fieldKey="convenienceFeeRupees"
          label="Patient Platform Convenience Fee (₹)"
          hint="₹0 = Free booking for patients; or select platform charge"
          value={rules.convenienceFeeRupees}
          options={OPTIONS.convenienceFeeRupees}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('convenienceFeeRupees', Number(val))}
        />

        <DropdownSelector
          fieldKey="paymentModeAllowed"
          label="Permitted Payment Mode"
          value={rules.paymentModeAllowed}
          options={OPTIONS.paymentModeAllowed}
          openKey={openKey}
          setOpenKey={setOpenKey}
          onSelect={(val) => handleFieldChange('paymentModeAllowed', val)}
        />
      </View>

      {/* Bottom Save & Reset Actions */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          onPress={() => {
            setRules(DEFAULT_BOOKING_RULES);
            setOpenKey('');
          }}
          style={styles.resetBtn}
        >
          <RotateCcw size={15} color="#475569" />
          <Text style={styles.resetTxt}>Reset</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={saving}
          onPress={handleSave}
          style={styles.saveBtn}
        >
          {saving ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <View style={styles.rowCenter}>
              <Save size={15} color="#ffffff" />
              <Text style={styles.saveTxt}>Apply & Save Booking Rules</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, paddingBottom: 40, gap: 12 },
  loadingWrap: { paddingVertical: 60, alignItems: 'center', gap: 8 },
  loadingTxt: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  topHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  topHeaderTitle: { fontSize: 16, fontWeight: '900', color: '#064e3b' },
  topHeaderSub: { fontSize: 11.5, color: '#64748b', lineHeight: 16, marginTop: 2 },
  topSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#064e3b',
    borderRadius: 11,
    paddingVertical: 10,
  },
  topSaveTxt: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  secIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secTitle: { fontSize: 13.5, fontWeight: '900', color: '#064e3b' },
  secSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  fieldGroup: { gap: 4 },
  lbl: { fontSize: 11.5, fontWeight: '800', color: '#334155' },
  hint: { fontSize: 10.5, color: '#64748b', marginTop: 2 },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownTriggerOpen: {
    borderColor: '#064e3b',
    backgroundColor: '#ecfdf5',
  },
  dropdownValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#064e3b',
  },
  dropdownMenu: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
    marginTop: 2,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemActive: { backgroundColor: '#ecfdf5' },
  dropdownItemTxt: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#334155' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  switchLabel: { flex: 1, fontSize: 12, fontWeight: '800', color: '#064e3b' },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  resetTxt: { fontSize: 12.5, fontWeight: '800', color: '#475569' },
  saveBtn: {
    flex: 1,
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  saveTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
});
