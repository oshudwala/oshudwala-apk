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
import { ArrowLeft, Phone, Mail, Clock } from 'lucide-react-native';
import colors from '../src/theme/colors';
import APP_CONFIG from '../src/constants/config';

export default function HelpCenterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPad = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 14
  );

  const supportPhone = APP_CONFIG.SUPPORT_PHONE || '+91 85150 52274';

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
          <Text style={styles.headerTitle}>Need help?</Text>
          <Text style={styles.headerSub}>We are here for your health & happiness</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollPad, { paddingBottom: Math.max(insets.bottom + 24, 36) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Customer Support */}
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <View style={styles.iconBox}>
              <Phone size={20} color="#047857" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.cardTitle}>Customer Support</Text>
                <View style={styles.livePill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>24Ã—7 Available</Text>
                </View>
              </View>
              <Text style={styles.cardDesc}>
                Talk to our support team for order, delivery, appointment or payment issues.
              </Text>
              <View style={styles.timingRow}>
                <Clock size={14} color="#059669" />
                <Text style={styles.timingText}>Timings: 24Ã—7 Available â€¢ All Days</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.ctaGreen}
                onPress={() => Linking.openURL(`tel:${supportPhone.replace(/[^+\d]/g, '')}`)}
              >
                <Phone size={15} color="#FFFFFF" />
                <Text style={styles.ctaText}>8515052274</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Email Us */}
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <View style={styles.iconBox}>
              <Mail size={20} color="#047857" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.cardTitle}>Email Us</Text>
                <View style={styles.livePill}>
                  <Text style={styles.liveText}>24Ã—7 Support</Text>
                </View>
              </View>
              <Text style={styles.cardDesc}>
                Email our support team for order, delivery, appointment or payment issues.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.ctaGreen}
                onPress={() => Linking.openURL('mailto:oshudwala@gmail.com')}
              >
                <Mail size={15} color="#FFFFFF" />
                <Text style={styles.ctaText}>oshudwala@gmail.com</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Pharmacy Assistance */}
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <View style={[styles.iconBox, { backgroundColor: '#EFF6FF' }]}>
              <Phone size={20} color="#0284C7" />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.cardTitle}>Pharmacy Assistance</Text>
                <View style={[styles.livePill, { backgroundColor: '#EFF6FF' }]}>
                  <View style={[styles.liveDot, { backgroundColor: '#0EA5E9' }]} />
                  <Text style={[styles.liveText, { color: '#0369A1' }]}>24Ã—7 Available</Text>
                </View>
              </View>
              <Text style={styles.cardDesc}>
                Reach out to our Oshud Wala partner pharmacy desk directly for on-ground help.
              </Text>
              <View style={styles.timingRow}>
                <Clock size={14} color="#0284C7" />
                <Text style={styles.timingText}>Timings: 24Ã—7 Available â€¢ All Days</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.ctaGreen, { backgroundColor: '#0284C7' }]}
                onPress={() => Linking.openURL('tel:+918515052274')}
              >
                <Phone size={15} color="#FFFFFF" />
                <Text style={styles.ctaText}>8515052274</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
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
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#475569' },
  scroll: { flex: 1 },
  scrollPad: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  liveText: { fontSize: 10.5, fontWeight: '800', color: '#047857' },
  cardDesc: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  timingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  timingText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  ctaGreen: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#047857',
    paddingVertical: 11,
    borderRadius: 12,
  },
  ctaText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
});

