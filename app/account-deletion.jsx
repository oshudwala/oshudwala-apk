import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Linking,
  Share,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  UserX,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Mail,
  Send,
  Copy,
  CheckSquare,
  Square,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import useAuthStore from '../src/store/useAuthStore';

const PARTIAL_OPTIONS = [
  'Saved Delivery Addresses',
  'Uploaded Prescription Images',
  'Consultation Notes & Vitals',
  'Shopping Cart & Preferences',
  'Push Notification Tokens',
];

export default function AccountDeletionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  const topPad = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 14
  );

  const [requestType, setRequestType] = useState('FULL_DELETION'); // FULL_DELETION | PARTIAL_ERASURE
  const [partialItems, setPartialItems] = useState([
    'Saved Delivery Addresses',
    'Uploaded Prescription Images',
  ]);
  const [fullName, setFullName] = useState('');
  const [contactIdentifier, setContactIdentifier] = useState('');
  const [accountRole, setAccountRole] = useState('Patient');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.fullName || user.name || '');
      setContactIdentifier((prev) => prev || user.phone || user.email || '');
      const rawRole = typeof user.role === 'object' ? user.role?.name : user.role;
      if (rawRole) {
        const normalized = String(rawRole).replace('_', ' ');
        setAccountRole(normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase());
      }
    }
  }, [user]);

  const togglePartialOption = (opt) => {
    setPartialItems((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const buildPayload = () => {
    const cleanName = fullName.trim() || '[Your Full Name]';
    const cleanContact = contactIdentifier.trim() || '[Registered Phone / Email]';
    const scopeLabel =
      requestType === 'FULL_DELETION'
        ? 'Permanent Account Deletion'
        : `Partial Data Erasure (${partialItems.join(', ') || 'Specified Data'})`;

    const subject =
      requestType === 'FULL_DELETION'
        ? `Account Deletion Request - ${cleanContact}`
        : `Partial Data Erasure Request - ${cleanContact}`;

    const bodyLines = [
      'Dear Oshud Wala Privacy & Data Protection Team,',
      '',
      'I am writing to submit a request regarding my Oshud Wala account and personal data under the Digital Personal Data Protection Act, 2023 (DPDPA).',
      '',
      `Request Type: ${scopeLabel}`,
      `Full Name: ${cleanName}`,
      `Registered Phone / Email: ${cleanContact}`,
      `Account Type: ${accountRole}`,
      user?.id ? `User ID: ${user.id}` : null,
      reason.trim() ? `Reason: ${reason.trim()}` : null,
      '',
      requestType === 'FULL_DELETION'
        ? 'I understand that permanent account deletion is irreversible once verified and processed, and unused Oshud Coins will be forfeited.'
        : 'Please erase the selected non-statutory data records listed above while keeping my account active.',
      '',
      'Thank you,',
      cleanName,
    ].filter((l) => l !== null);

    return { subject, body: bodyLines.join('\n') };
  };

  const handleSubmitEmail = () => {
    if (!contactIdentifier.trim()) {
      Alert.alert('Required', 'Please enter your registered mobile number or email address.');
      return;
    }
    if (requestType === 'PARTIAL_ERASURE' && partialItems.length === 0) {
      Alert.alert('Select Items', 'Please choose at least one category for partial erasure.');
      return;
    }
    if (!confirmed) {
      Alert.alert('Confirmation Required', 'Please check the acknowledgment box before submitting.');
      return;
    }
    const { subject, body } = buildPayload();
    const mailUrl = `mailto:oshudwala@gmail.com?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    Linking.openURL(mailUrl).catch(() => {
      Share.share({ message: `To: oshudwala@gmail.com\nSubject: ${subject}\n\n${body}` });
    });
  };

  const handleShareOrCopy = async () => {
    const { subject, body } = buildPayload();
    const formatted = `To: oshudwala@gmail.com\nSubject: ${subject}\n\n${body}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(formatted);
        Alert.alert('Copied', 'Request template copied to clipboard.');
        return;
      } catch {}
    }
    Share.share({ message: formatted, title: subject }).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: topPad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <ArrowLeft size={20} color={colors.forestDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Account Deletion</Text>
          <Text style={styles.headerSub}>DPDPA 2023 Data Rights & Closure</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollPad,
          { paddingBottom: Math.max(insets.bottom + 24, 36) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <UserX size={14} color="#6EE7B7" />
            <Text style={styles.heroBadgeText}>DPDPA 2023 Data Rights</Text>
          </View>
          <Text style={styles.heroTitle}>Account Deletion & Erasure</Text>
          <Text style={styles.heroDesc}>
            Request permanent account closure or selective data erasure anytime via oshudwala@gmail.com.
          </Text>
        </View>

        {/* Interactive Request Form (Matching Web AccountDeletionPage) */}
        <View style={styles.card}>
          <Text style={styles.secTitle}>Submit Deletion / Erasure Request</Text>

          <View style={styles.typeToggleRow}>
            <TouchableOpacity
              style={[
                styles.typeBtn,
                requestType === 'FULL_DELETION' && styles.typeBtnActive,
              ]}
              onPress={() => setRequestType('FULL_DELETION')}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  requestType === 'FULL_DELETION' && styles.typeBtnTextActive,
                ]}
              >
                Full Account Deletion
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.typeBtn,
                requestType === 'PARTIAL_ERASURE' && styles.typeBtnActive,
              ]}
              onPress={() => setRequestType('PARTIAL_ERASURE')}
            >
              <Text
                style={[
                  styles.typeBtnText,
                  requestType === 'PARTIAL_ERASURE' && styles.typeBtnTextActive,
                ]}
              >
                Partial Data Erasure
              </Text>
            </TouchableOpacity>
          </View>

          {requestType === 'PARTIAL_ERASURE' && (
            <View style={styles.partialBox}>
              <Text style={styles.fieldLabel}>Select Data Categories to Erase</Text>
              {PARTIAL_OPTIONS.map((opt) => {
                const selected = partialItems.includes(opt);
                return (
                  <TouchableOpacity
                    key={opt}
                    style={styles.checkRow}
                    onPress={() => togglePartialOption(opt)}
                  >
                    {selected ? (
                      <CheckSquare size={17} color={colors.forestPrimary} />
                    ) : (
                      <Square size={17} color={colors.textSecondary} />
                    )}
                    <Text style={styles.checkText}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.fieldLabel}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.fieldLabel}>Registered Phone or Email *</Text>
          <TextInput
            style={styles.input}
            value={contactIdentifier}
            onChangeText={setContactIdentifier}
            placeholder="e.g. 9800000000 or name@example.com"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={styles.fieldLabel}>Reason (Optional)</Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Optional feedback"
            placeholderTextColor={colors.textSecondary}
          />

          <TouchableOpacity
            style={styles.ackRow}
            onPress={() => setConfirmed((prev) => !prev)}
          >
            {confirmed ? (
              <CheckSquare size={18} color={colors.forestPrimary} />
            ) : (
              <Square size={18} color={colors.textSecondary} />
            )}
            <Text style={styles.ackText}>
              I understand that permanent account deletion is irreversible and any unused Oshud Coins will be forfeited.
            </Text>
          </TouchableOpacity>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmitEmail}>
              <Send size={15} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>Send Deletion Email</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.copyBtn} onPress={handleShareOrCopy}>
              <Copy size={15} color={colors.forestDark} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Data Permanently Deleted */}
        <View style={styles.card}>
          <Text style={styles.secTitle}>Data Permanently Deleted</Text>
          {[
            'Identity & Login: Name, email, mobile number, password hashes, and active sessions.',
            'Profile & Health Metadata: Blood group, allergies, medical notes, and saved delivery addresses.',
            'App Engagement: Cart items, FCM push tokens, referral codes, and notifications.',
            'Non-Dispensed Uploads: Prescriptions not part of a completed Schedule H/H1 sale.',
          ].map((t, i) => (
            <View key={i} style={styles.bulletRow}>
              <CheckCircle2 size={14} color={colors.forestPrimary} style={{ marginTop: 2 }} />
              <Text style={styles.bulletText}>{t}</Text>
            </View>
          ))}
        </View>

        {/* Statutory Data Retention */}
        <View style={styles.card}>
          <View style={styles.secHeaderRow}>
            <Lock size={15} color={colors.forestPrimary} />
            <Text style={styles.secTitle}>Statutory Data Retention</Text>
          </View>
          <Text style={styles.bulletText}>
            Under Indian law (Drugs & Cosmetics Rules 1945 & GST laws), dispensed Schedule H/H1 audit logs (up to 3 years) and tax invoices (up to 8 financial years) remain archived strictly for statutory audits.
          </Text>
        </View>

        {/* Consequences */}
        <View style={styles.warnCard}>
          <View style={styles.secHeaderRow}>
            <AlertTriangle size={16} color="#B45309" />
            <Text style={[styles.secTitle, { color: '#92400E' }]}>
              Important Before Deletion
            </Text>
          </View>
          <Text style={styles.warnText}>
            Active orders, scheduled doctor consultations, and pending COD/refund settlements must finish before deletion. Unused Oshud Coins are forfeited upon permanent closure. Initial response within 48 business hours at oshudwala@gmail.com.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.emailFooterBtn}
          onPress={() => Linking.openURL('mailto:oshudwala@gmail.com')}
        >
          <Mail size={15} color="#FFFFFF" />
          <Text style={styles.submitBtnText}>oshudwala@gmail.com</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceWarm },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '900', color: colors.forestDark },
  headerSub: { fontSize: 11.5, color: colors.textSecondary },
  scroll: { flex: 1 },
  scrollPad: { padding: 16, gap: 12 },
  heroCard: {
    backgroundColor: colors.forestDark,
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(16,185,129,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroBadgeText: { fontSize: 11, fontWeight: '800', color: '#6EE7B7' },
  heroTitle: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  heroDesc: { fontSize: 12.5, color: '#D1FAE5', lineHeight: 18 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  secHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  secTitle: { fontSize: 15, fontWeight: '800', color: colors.forestDark },
  typeToggleRow: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  typeBtnActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  typeBtnText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  typeBtnTextActive: { color: '#FFFFFF' },
  partialBox: {
    backgroundColor: colors.surfaceWarm,
    padding: 10,
    borderRadius: 12,
    gap: 8,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkText: { fontSize: 12.5, fontWeight: '600', color: colors.textPrimary },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.forestDark },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  ackRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  ackText: { flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  submitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
    paddingVertical: 12,
    borderRadius: 12,
  },
  submitBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  copyBtn: {
    width: 46,
    borderRadius: 12,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  warnCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  warnText: { fontSize: 12, color: '#92400E', lineHeight: 18 },
  emailFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    borderRadius: 12,
  },
});

