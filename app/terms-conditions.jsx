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
  Scale,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Mail,
} from 'lucide-react-native';
import colors from '../src/theme/colors';

const TERMS_SECTIONS = [
  {
    title: '1. Acceptance of Terms & Eligibility',
    body: 'These Terms constitute a binding agreement between you and Oshud Wala Health Technologies Pvt. Ltd. By accessing the Oshud Wala platform, booking consultations, or placing orders, you confirm that you are at least 18 years old or acting with legal guardian authority under the Indian Contract Act, 1872.',
  },
  {
    title: '2. Platform Nature & Medical Disclaimer',
    body: 'Oshud Wala acts as a digital healthcare intermediary connecting users with licensed retail pharmacies (Drugs and Cosmetics Act, 1940), NMC-registered doctors, diagnostic clinics, and independent delivery partners. Note: Oshud Wala is NOT an emergency medical service â€” call 102 / 108 for emergencies.',
  },
  {
    title: '3. Prescription Dispensation & Pharmacy Rules',
    bullets: [
      'Schedule H, H1, and Schedule X medicines strictly require a valid legible prescription from a Registered Medical Practitioner.',
      'Every prescription undergoes verification by a licensed pharmacist who may call for clarification or reject expired/unclear uploads.',
      'Cold-chain storage guidelines apply for temperature-sensitive medicines such as insulin.',
    ],
  },
  {
    title: '4. Doctor Consultations & Queue Tokens',
    bullets: [
      'Live queue tokens reflect clinic estimates and may shift for urgent medical cases.',
      'Clinical diagnoses and treatments are solely the independent judgment of the consulting practitioner.',
    ],
  },
  {
    title: '5. Pricing, Payments & GST Invoices',
    bullets: [
      'Displayed prices follow MRP inclusive of applicable GST, net of eligible discounts or Oshud Coins.',
      'Both Cash on Delivery (COD) and digital UPI/card payments are supported.',
    ],
  },
  {
    title: '6. Express Delivery & 4-Digit OTP Handover',
    bullets: [
      'Medicines ship in sealed tamper-evident pouches.',
      'Couriers require your unique 4-digit Delivery OTP to complete parcel handover safely.',
    ],
  },
  {
    title: '7. Returns, Replacements & Refunds',
    bullets: [
      'Eligible Claims: Damaged, expired, or incorrect items reported within 48 hours of delivery with photos.',
      'Non-Returnable: Refrigerated items (insulin/vaccines) and opened strips once tamper seals are broken.',
      'Approved refunds process within 3â€“5 business days.',
    ],
  },
  {
    title: '8. Prohibited Conduct',
    bullets: [
      'No forged/altered prescriptions or impersonation of medical personnel.',
      'No misuse of COD orders or abusive conduct toward riders, pharmacists, or clinic staff.',
    ],
  },
  {
    title: '9. Limitation of Liability',
    body: 'Oshud Wala is not liable for manufacturer drug reactions prescribed independently by practitioners, force majeure weather delays, or inaccurate delivery details entered by users.',
  },
  {
    title: '10. Governing Law & Jurisdiction',
    body: 'Governed by the laws of India, with exclusive jurisdiction vested in competent courts in Kolkata, West Bengal, India.',
  },
];

export default function TermsConditionsScreen() {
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
          <Text style={styles.headerTitle}>Terms & Conditions</Text>
          <Text style={styles.headerSub}>Oshud Wala User Agreement</Text>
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
            <Scale size={14} color="#6EE7B7" />
            <Text style={styles.heroBadgeText}>Healthcare User Agreement</Text>
          </View>
          <Text style={styles.heroTitle}>Terms & Conditions of Service</Text>
          <Text style={styles.heroDesc}>
            Please review these terms governing doctor bookings, pharmaceutical orders, and express delivery.
          </Text>
          <View style={styles.updatedRow}>
            <Clock size={12} color="#A7F3D0" />
            <Text style={styles.updatedText}>Last Updated: November 2026</Text>
          </View>
        </View>

        <View style={styles.emergencyBanner}>
          <AlertTriangle size={16} color="#B45309" />
          <Text style={styles.emergencyText}>
            Non-Emergency Notice: For life-threatening emergencies, call 102 / 108 immediately.
          </Text>
        </View>

        {TERMS_SECTIONS.map((sec) => (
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

        <TouchableOpacity
          style={styles.emailBtn}
          onPress={() => Linking.openURL('mailto:oshudwala@gmail.com')}
        >
          <Mail size={15} color="#FFFFFF" />
          <Text style={styles.emailBtnText}>Legal Contact: oshudwala@gmail.com</Text>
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
  updatedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  updatedText: { fontSize: 11, color: '#A7F3D0', fontWeight: '600' },
  emergencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
  },
  emergencyText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#92400E' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 8,
  },
  secTitle: { fontSize: 14.5, fontWeight: '800', color: colors.forestDark },
  secBody: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  emailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emailBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});

