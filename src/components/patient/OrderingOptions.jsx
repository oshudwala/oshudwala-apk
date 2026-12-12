import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  useWindowDimensions,
} from 'react-native';
import {
  FileText,
  Upload,
  PhoneCall,
  MessageCircle,
  Zap,
  Sparkles,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import APP_CONFIG from '../../constants/config';
import useLanguageStore from '../../store/useLanguageStore';

export const OrderingOptions = ({ onOpenPrescription }) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useLanguageStore();

  const isWide = width >= 540;
  const isCompact = width < 360;
  const padX = isWide ? 20 : 12;

  const handleUploadPrescription = () => {
    if (typeof onOpenPrescription === 'function') {
      onOpenPrescription();
      return;
    }
    try {
      router.push('/upload-prescription');
    } catch {
      router.push('/prescriptions');
    }
  };

  const handleOrderViaCall = async () => {
    const rawPhone = APP_CONFIG.SUPPORT_PHONE || '+91 98000 00000';
    const cleanPhone = rawPhone.replace(/[^0-9+]/g, '');
    try {
      await Linking.openURL(`tel:${cleanPhone}`);
    } catch {
      Alert.alert(
        'Oshud Wala 24/7 Helpline',
        `Call our helpline at ${cleanPhone}`
      );
    }
  };

  const handleOrderOnWhatsApp = async () => {
    const rawNumber = APP_CONFIG.WHATSAPP_NUMBER || '+919800000000';
    const cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    const message = encodeURIComponent(
      APP_CONFIG.WHATSAPP_MESSAGE ||
        'Hello Oshud Wala! I would like to order medicines through WhatsApp.'
    );
    const appUrl = `whatsapp://send?phone=${cleanNumber}&text=${message}`;
    const webUrl = `https://wa.me/${cleanNumber}?text=${message}`;

    try {
      const canOpen = await Linking.canOpenURL(appUrl);
      if (canOpen) {
        await Linking.openURL(appUrl);
        return;
      }
    } catch {}

    try {
      await Linking.openURL(webUrl);
    } catch {
      Alert.alert(
        'WhatsApp Order',
        `Please message Oshud Wala on WhatsApp at +${cleanNumber}`
      );
    }
  };

  const helplineDisplay = APP_CONFIG.SUPPORT_PHONE || '+91 98000 00000';

  return (
    <View style={[styles.container, { paddingHorizontal: padX }]}>
      {/* Centered Heading Matching Web */}
      <View style={styles.headerBlock}>
        <Text style={[styles.heading, isWide && { fontSize: 22 }]}>
          {t('get_medicines_via', 'Get your medicines via')}
        </Text>
        {isWide && (
          <Text style={styles.subHeading}>
            {t(
              'get_medicines_subtitle',
              'Choose your preferred channel to order verified medicines and healthcare essentials with express home delivery'
            )}
          </Text>
        )}
      </View>

      {/* Signature Hero Card: Add Prescription */}
      <View style={styles.rowsGap}>
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handleUploadPrescription}
          style={[styles.rxHeroCard, isWide && styles.rxHeroCardWide]}
        >
          <View style={styles.rxGlowCircle} />
          <View style={styles.rxLeftRow}>
            {/* Frosted Mint/Gold Icon Badge */}
            <View style={[styles.rxIconBox, isWide && styles.rxIconBoxWide]}>
              <FileText size={isWide ? 28 : 22} color="#FDE68A" strokeWidth={2.2} />
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.rxTitleRow}>
                <View style={styles.recommendedPill}>
                  <Zap size={10} color="#06432F" />
                  <Text style={styles.recommendedTxt}>
                    {t('recommended_fastest', 'FASTEST • 30 MIN')}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.rxTitle,
                  isCompact && { fontSize: 13.5 },
                  isWide && { fontSize: 20 },
                ]}
                numberOfLines={1}
              >
                {t('add_prescription', 'Add Prescription')}
              </Text>

              <Text style={styles.rxSubtitle} numberOfLines={isWide ? 2 : 1}>
                {isWide
                  ? "Upload your doctor's prescription directly. Licensed pharmacists verify & dispatch rapidly."
                  : t('upload_prescription_sub', 'Upload Rx for pharmacist verification')}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleUploadPrescription}
            style={[styles.uploadBtn, isWide && styles.uploadBtnWide]}
          >
            <Upload size={isWide ? 16 : 13} color="#06432F" strokeWidth={2.5} />
            <Text style={[styles.uploadBtnTxt, isWide && { fontSize: 13.5 }]}>
              {isWide
                ? t('upload_prescription', 'Upload Rx')
                : t('upload', 'Upload')}
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>

        {/* BOTTOM ROW: Dual Side-by-Side Cards (Order on Call + Order on WhatsApp) */}
        <View style={styles.dualRow}>
          {/* Card 1: Order on Call */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleOrderViaCall}
            style={[styles.channelCard, isWide && styles.channelCardWide]}
          >
            <View style={styles.channelLeft}>
              <View style={[styles.channelIconBox, isWide && styles.channelIconBoxWide]}>
                <PhoneCall size={isWide ? 22 : 17} color={colors.forestPrimary} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[styles.channelTitle, isWide && { fontSize: 16 }]}
                  numberOfLines={1}
                >
                  {isWide ? t('order_via_call', 'Order on Call') : t('call_us', 'Call Us')}
                </Text>
                <Text style={styles.channelSub} numberOfLines={1}>
                  {t('helpline_247', '24/7 Helpline')}
                </Text>
                {isWide && (
                  <Text style={styles.channelExtra} numberOfLines={1}>
                    {helplineDisplay}
                  </Text>
                )}
              </View>
            </View>

            {isWide && (
              <View style={styles.roundAction}>
                <PhoneCall size={16} color={colors.forestPrimary} />
              </View>
            )}
          </TouchableOpacity>

          {/* Card 2: Order on WhatsApp */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleOrderOnWhatsApp}
            style={[
              styles.channelCard,
              styles.whatsappBorder,
              isWide && styles.channelCardWide,
            ]}
          >
            <View style={styles.channelLeft}>
              <View
                style={[
                  styles.channelIconBox,
                  styles.whatsappIconBox,
                  isWide && styles.channelIconBoxWide,
                ]}
              >
                <MessageCircle size={isWide ? 22 : 17} color="#25D366" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[styles.channelTitle, isWide && { fontSize: 16 }]}
                  numberOfLines={1}
                >
                  {isWide
                    ? t('order_on_whatsapp', 'Order on WhatsApp')
                    : t('whatsapp', 'WhatsApp')}
                </Text>
                <Text
                  style={[styles.channelSub, { color: '#059669' }]}
                  numberOfLines={1}
                >
                  {t('instant_order', 'Instant Order')}
                </Text>
                {isWide && (
                  <Text style={styles.channelExtra} numberOfLines={1}>
                    Chat with Pharmacist
                  </Text>
                )}
              </View>
            </View>

            {isWide && (
              <View style={[styles.roundAction, { backgroundColor: '#ECFDF5' }]}>
                <MessageCircle size={16} color="#25D366" />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  headerBlock: {
    alignItems: 'center',
    marginBottom: 10,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subHeading: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 520,
  },
  rowsGap: {
    gap: 10,
  },
  rxHeroCard: {
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.forestDeep,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#0A5E42',
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  rxGlowCircle: {
    position: 'absolute',
    right: -25,
    bottom: -35,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(110, 231, 183, 0.12)',
  },
  rxHeroCardWide: {
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 20,
    gap: 16,
  },
  rxLeftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  rxIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rxIconBoxWide: {
    width: 56,
    height: 56,
    borderRadius: 16,
  },
  rxTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  rxTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  recommendedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FCD34D',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  recommendedTxt: {
    fontSize: 9.5,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: 0.3,
  },
  rxSubtitle: {
    fontSize: 11,
    color: '#D1FAE5',
    marginTop: 2,
  },
  fastBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  fastBadgeTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A7F3D0',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 13,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
    flexShrink: 0,
  },
  uploadBtnWide: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 7,
  },
  uploadBtnTxt: {
    color: colors.forestDeep,
    fontSize: 12,
    fontWeight: '900',
  },
  dualRow: {
    flexDirection: 'row',
    gap: 10,
  },
  channelCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  channelCardWide: {
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  whatsappBorder: {
    borderColor: '#CBEEDB',
  },
  channelLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
  },
  channelIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#E7F4EB',
    borderWidth: 1,
    borderColor: '#CCE6D4',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  channelIconBoxWide: {
    width: 48,
    height: 48,
    borderRadius: 15,
  },
  whatsappIconBox: {
    backgroundColor: '#E8F8EE',
    borderColor: 'rgba(37, 211, 102, 0.25)',
  },
  channelTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  channelSub: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.forestPrimary,
    marginTop: 1,
  },
  channelExtra: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
    marginTop: 3,
  },
  roundAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F0F9F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});

export default OrderingOptions;
