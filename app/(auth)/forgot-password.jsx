import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Phone,
  MessageCircle,
  ArrowLeft,
  ShieldCheck,
  Headphones,
  HelpCircle,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const helplineNumber = process.env.EXPO_PUBLIC_HELPLINE_NUMBER || '+91 85150 52274';
  const whatsappNumber = process.env.EXPO_PUBLIC_HELPLINE_WHATSAPP || '+918515052274';

  const cleanHelplineNumber = helplineNumber.replace(/[^0-9]/g, '');
  const cleanWhatsappNumber = whatsappNumber.replace(/[^0-9]/g, '');

  const whatsappUrl = `https://wa.me/${cleanWhatsappNumber}?text=${encodeURIComponent(
    'Hello OshudWala Support, I forgot my account password. Please verify my details and help me reset my password.'
  )}`;

  const handleCallHelpline = async () => {
    const telUrl = `tel:+${cleanHelplineNumber}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (supported) {
        await Linking.openURL(telUrl);
      } else {
        Alert.alert('Helpline', `Please call us at ${helplineNumber}`);
      }
    } catch {
      Alert.alert('Helpline', `Please call us at ${helplineNumber}`);
    }
  };

  const handleOpenWhatsApp = async () => {
    try {
      await Linking.openURL(whatsappUrl);
    } catch {
      Alert.alert('WhatsApp Support', `Please message us on WhatsApp at ${whatsappNumber}`);
    }
  };

  const handleBackToLogin = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/login');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 32 : 16) + 16,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Brand Logo */}
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/images/emblem-dark.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          {/* Header */}
          <View style={styles.headerSection}>
            <View style={styles.iconBadge}>
              <Headphones size={24} color={colors.forestPrimary} />
            </View>
            <Text style={styles.title}>Forgot Password?</Text>
            <Text style={styles.subtitle}>
              For account security, password resets are verified manually by our support team. Please contact OshudWala Help Desk below with your registered phone number or email.
            </Text>
          </View>

          {/* Security Note */}
          <View style={styles.securityBox}>
            <ShieldCheck size={17} color={colors.forestPrimary} style={styles.securityIcon} />
            <Text style={styles.securityText}>
              Our team will check and verify your account details and share a fresh login password directly with you.
            </Text>
          </View>

          {/* Contact Action Buttons */}
          <View style={styles.actionsWrap}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleCallHelpline}
              style={styles.callBtn}
            >
              <Phone size={16} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Call Helpline: {helplineNumber}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleOpenWhatsApp}
              style={styles.whatsappBtn}
            >
              <MessageCircle size={16} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Contact on WhatsApp</Text>
            </TouchableOpacity>
          </View>

          {/* Footer Links */}
          <View style={styles.footerLinksRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleBackToLogin}
              style={styles.footerLinkBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <ArrowLeft size={14} color={colors.forestPrimary} />
              <Text style={styles.backLoginText}>Back to Login</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => router.push('/help-center')}
              style={styles.footerLinkBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <HelpCircle size={14} color="#64748B" />
              <Text style={styles.helpCenterText}>Help Center</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#EAF6ED',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 5,
    gap: 20,
  },
  logoWrap: {
    alignItems: 'center',
  },
  logoImage: {
    width: 56,
    height: 56,
  },
  headerSection: {
    alignItems: 'center',
    gap: 8,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#E7F4EB',
    borderWidth: 1,
    borderColor: '#C5E4D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#06432F',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  securityBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F6FAF7',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    borderRadius: 16,
    padding: 14,
  },
  securityIcon: {
    marginTop: 2,
  },
  securityText: {
    flex: 1,
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  actionsWrap: {
    gap: 12,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#06432F',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#059669',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  footerLinksRow: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#EEF4F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backLoginText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  helpCenterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
});
