import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ShieldCheck,
  Clock,
  Lock,
  CheckCircle2,
  Mail,
} from 'lucide-react-native';
import colors from '../src/theme/colors';

const POLICY_SECTIONS = [
  {
    title: '1. Introduction & Overview',
    body: 'Welcome to Oshud Wala, operated by Oshud Wala Health Technologies Pvt. Ltd., headquartered in Kolkata, West Bengal, India. This Privacy Policy explains how we collect, store, process, and safeguard your Personal Identification Information (PII) and Sensitive Personal Data or Information (SPDI) under the Digital Personal Data Protection Act, 2023 (DPDPA), Information Technology Act, 2000, and Drugs and Cosmetics Act, 1940.',
  },
  {
    title: '2. Information We Collect',
    bullets: [
      'Personal Identity & Contact: Full name, verified mobile number, email address, gender, date of birth, and full delivery addresses with landmark and pincode.',
      'Health & Prescription Records: Scanned images/PDFs of prescriptions, doctor names, prescribed medicines, and clinical notes.',
      'Consultation Details: Appointment bookings, live queue tokens, triage symptoms, and practitioner-entered vitals.',
      'Logistics & Transactional Data: Delivery geolocation coordinates, order IDs, payment identifiers, and COD settlement logs.',
    ],
  },
  {
    title: '3. How We Process Healthcare Data',
    bullets: [
      'Prescription Verification: Transmitting uploads securely to registered pharmacists to verify Schedule H/H1 medicines.',
      'Clinic Queue Tracking: Generating live digital queue tokens to minimize physical waiting-room congestion.',
      'Tamper-Proof Delivery: Routing sealed medicine pouches verified with your 4-digit delivery OTP.',
      'Refills & Updates: Sending appointment, token, and delivery alerts per your preferences.',
    ],
  },
  {
    title: '4. Prescription Confidentiality & Zero Data-Selling Policy',
    body: 'Oshud Wala strictly prohibits selling, renting, or commercially sharing patient prescriptions or diagnoses with marketers or data brokers. Prescription documents are viewable strictly by you, the verifying licensed pharmacist, and authorized treating practitioners.',
  },
  {
    title: '5. Location & Delivery Security',
    bullets: [
      'Delivery riders receive destination address and landmark details only during an active trip.',
      'Riders have zero access to clinical history or diagnostic consultation records.',
      'Packages require your 4-digit secret delivery OTP to complete handover.',
    ],
  },
  {
    title: '6. Authorized Data Sharing',
    bullets: [
      'Licensed Partner Pharmacies: Fulfillment address, items, and prescriptions required for GST billing & compliant dispensing.',
      'Registered Doctors & Clinics: Consultation details for booked chamber visits.',
      'Payment Gateways: Encrypted UPI/card transactions processed via PCI-DSS compliant partners.',
      'Statutory Mandates: Disclosures required by Drug Control or judicial orders.',
    ],
  },
  {
    title: '7. Data Security & Storage Architecture',
    bullets: [
      'TLS 1.3 encryption for all data in transit over HTTPS.',
      'AES-256 encrypted storage at rest for prescription uploads and medical records.',
      'Strict role-based access separation across patients, doctors, pharmacists, and delivery riders.',
    ],
  },
  {
    title: '8. Patient Rights & Data Control',
    bullets: [
      'Right to Access: Inspect orders, appointments, prescriptions, and wallet history in-app.',
      'Right to Correction: Edit personal details and delivery addresses anytime.',
      'Right to Erasure: Request permanent account or record deletion via Account Deletion.',
      'Right to Grievance Redressal: Dedicated compliance response within 48 business hours.',
    ],
  },
  {
    title: '9. Cookies & Session Telemetry',
    body: 'Essential tokens and local preferences are used strictly to keep your session secure, preserve your cart, and remember delivery pincodes without invasive cross-app advertising trackers.',
  },
];

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 14
  );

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
          <Text style={styles.headerTitle}>Privacy Policy</Text>
          <Text style={styles.headerSub}>Oshud Wala Healthcare Data Protection</Text>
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
            <ShieldCheck size={14} color="#6EE7B7" />
            <Text style={styles.heroBadgeText}>DPDPA 2023 Compliant</Text>
          </View>
          <Text style={styles.heroTitle}>Oshud Wala Privacy Policy</Text>
          <Text style={styles.heroDesc}>
            We hold patient health records, prescriptions, and consultations to strict medical confidentiality standards.
          </Text>
          <View style={styles.updatedRow}>
            <Clock size={12} color="#A7F3D0" />
            <Text style={styles.updatedText}>Last Updated: November 2026</Text>
          </View>
        </View>

        {POLICY_SECTIONS.map((sec) => (
          <View key={sec.title} style={styles.sectionCard}>
            <Text style={styles.secTitle}>{sec.title}</Text>
            {sec.body ? <Text style={styles.secBody}>{sec.body}</Text> : null}
            {Array.isArray(sec.bullets) &&
              sec.bullets.map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <CheckCircle2 size={14} color={colors.forestPrimary} style={{ marginTop: 2 }} />
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
          </View>
        ))}

        {/* Grievance Redressal */}
        <View style={styles.grievanceCard}>
          <View style={styles.secHeaderRow}>
            <Mail size={16} color={colors.forestPrimary} />
            <Text style={styles.secTitle}>10. Grievance Redressal Officer</Text>
          </View>
          <Text style={styles.secBody}>
            Officer: S. Sen (Head of Legal & Compliance){'\n'}
            Oshud Wala Health Technologies Pvt. Ltd.{'\n'}
            Sector V, Salt Lake City, Kolkata, WB - 700091{'\n'}
            Helpline: +91 85150 52274 (Monâ€“Fri, 10 AM â€“ 6 PM IST)
          </Text>
          <TouchableOpacity
            style={styles.emailBtn}
            onPress={() => Linking.openURL('mailto:oshudwala@gmail.com')}
          >
            <Mail size={15} color="#FFFFFF" />
            <Text style={styles.emailBtnText}>oshudwala@gmail.com</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.trustRow}>
          <View style={styles.trustItem}>
            <Lock size={14} color={colors.forestPrimary} />
            <Text style={styles.trustTxt}>256-bit Encrypted</Text>
          </View>
          <View style={styles.trustItem}>
            <ShieldCheck size={14} color={colors.forestPrimary} />
            <Text style={styles.trustTxt}>Pharmacist Verified</Text>
          </View>
        </View>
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
  updatedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  updatedText: { fontSize: 11, color: '#A7F3D0', fontWeight: '600' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  secHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDark },
  secBody: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  grievanceCard: {
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 10,
  },
  emailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  emailBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  trustRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 8,
  },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustTxt: { fontSize: 12, fontWeight: '700', color: colors.forestDark },
});

