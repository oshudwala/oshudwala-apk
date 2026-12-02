import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Alert } from 'react-native';
import { FileText, MessageCircle, Phone, ArrowRight, Sparkles } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import APP_CONFIG from '../../constants/config';
import useLanguageStore from '../../store/useLanguageStore';

export const OrderingOptions = () => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handleUploadPrescription = () => {
    try {
      router.push('/(patient)/prescriptions/upload');
    } catch {
      router.push('/(patient)/prescriptions');
    }
  };

  const handleOrderOnWhatsApp = async () => {
    const rawNumber = APP_CONFIG.WHATSAPP_NUMBER || '8801700000000';
    const cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    const message = encodeURIComponent(
      APP_CONFIG.WHATSAPP_MESSAGE ||
        'Hello Oshud Wala! I would like to order medicines.'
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
    } catch (e) {
      Alert.alert(
        'WhatsApp Order',
        `Please message Oshud Wala on WhatsApp at +${cleanNumber}`
      );
    }
  };

  const handleOrderViaCall = async () => {
    const rawPhone = APP_CONFIG.SUPPORT_PHONE || '09612000000';
    const cleanPhone = rawPhone.replace(/[^0-9+]/g, '');
    const telUrl = `tel:${cleanPhone}`;

    try {
      await Linking.openURL(telUrl);
    } catch (e) {
      Alert.alert(
        'Oshud Wala 24/7 Helpline',
        `Call our customer care hotline at ${cleanPhone}`
      );
    }
  };

  return (
    <View style={styles.container}>
      {/* Centered Heading with Decorative Divider Lines */}
      <View style={styles.headerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.sectionTitle}>
          {t('get_medicines_via', 'Get your medicines via')}
        </Text>
        <View style={styles.dividerLine} />
      </View>

      {/* 3 Ordering Cards Row — Entire Card Clickable */}
      <View style={styles.cardsRow}>
        {/* Option 1: Add Prescription */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleUploadPrescription}
          style={[styles.card, styles.prescriptionCard]}
        >
          <View style={styles.iconContainer}>
            <FileText size={22} color={colors.forestPrimary} strokeWidth={2.2} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {t('add_prescription', 'Add Prescription')}
            </Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {t('upload_prescription_sub', 'Upload prescription')}
            </Text>
          </View>
          <View style={styles.actionButton}>
            <Text style={styles.actionBtnText}>{t('upload', 'Upload')}</Text>
            <ArrowRight size={11} color="#FFFFFF" strokeWidth={2.5} />
          </View>
        </TouchableOpacity>

        {/* Option 2: Order on WhatsApp */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleOrderOnWhatsApp}
          style={[styles.card, styles.whatsappCard]}
        >
          <View style={[styles.iconContainer, styles.whatsappIconBg]}>
            <MessageCircle size={22} color="#15803D" strokeWidth={2.2} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {t('order_on_whatsapp', 'Order on WhatsApp')}
            </Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {t('place_order_via_whatsapp', 'Place order via WhatsApp')}
            </Text>
          </View>
          <View style={[styles.actionButton, styles.whatsappBtn]}>
            <Text style={styles.actionBtnText}>{t('chat_now', 'Chat Now')}</Text>
            <ArrowRight size={11} color="#FFFFFF" strokeWidth={2.5} />
          </View>
        </TouchableOpacity>

        {/* Option 3: Order via Call */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleOrderViaCall}
          style={[styles.card, styles.callCard]}
        >
          <View style={[styles.iconContainer, styles.callIconBg]}>
            <Phone size={21} color={colors.forestPrimary} strokeWidth={2.2} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {t('order_via_call', 'Order via Call')}
            </Text>
            <Text style={styles.cardDesc} numberOfLines={2}>
              {t('call_to_place_order', 'Call to place order')}
            </Text>
          </View>
          <View style={styles.actionButton}>
            <Text style={styles.actionBtnText}>{t('call_now', 'Call Now')}</Text>
            <ArrowRight size={11} color="#FFFFFF" strokeWidth={2.5} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#D7E8DC',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#06432F',
    marginHorizontal: 12,
    letterSpacing: -0.2,
  },
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.2,
    borderColor: '#E2EFE5',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    minHeight: 160,
  },
  prescriptionCard: {
    backgroundColor: '#FAFCFA',
    borderColor: '#D4EAD9',
  },
  whatsappCard: {
    backgroundColor: '#FAFCFA',
    borderColor: '#D4EAD9',
  },
  callCard: {
    backgroundColor: '#FAFCFA',
    borderColor: '#D4EAD9',
  },
  iconContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#D1E8D7',
  },
  whatsappIconBg: {
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  callIconBg: {
    backgroundColor: '#E7F4EB',
    borderColor: '#D1E8D7',
  },
  cardInfo: {
    alignItems: 'center',
    marginBottom: 10,
    width: '100%',
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#06432F',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 3,
  },
  cardDesc: {
    fontSize: 9.5,
    color: '#657B6F',
    textAlign: 'center',
    lineHeight: 13,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#075C40',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    width: '100%',
    shadowColor: '#075C40',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 1,
  },
  whatsappBtn: {
    backgroundColor: '#15803D',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
});

export default OrderingOptions;
