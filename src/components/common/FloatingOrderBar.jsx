import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  Animated,
  Platform,
} from 'react-native';
import { FileText, MessageCircle, Phone, ArrowUpRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import APP_CONFIG from '../../constants/config';
import useLanguageStore from '../../store/useLanguageStore';

export const FloatingOrderBar = ({ visible = false }) => {
  const router = useRouter();
  const { t, isBengali } = useLanguageStore();

  const slideAnim = useRef(new Animated.Value(80)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 80,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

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
        'Oshud Wala Helpline',
        `Call customer care at ${cleanPhone}`
      );
    }
  };

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <View style={styles.floatingBar}>
        {/* Button 1: Add Prescription */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleUploadPrescription}
          style={[styles.actionPill, styles.prescriptionPill]}
        >
          <FileText size={15} color="#A7F3D0" strokeWidth={2.4} />
          <Text style={styles.prescriptionText}>
            {isBengali ? 'প্রেসক্রিপশন দিন' : 'Upload Rx'}
          </Text>
        </TouchableOpacity>

        {/* Button 2: WhatsApp */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOrderOnWhatsApp}
          style={[styles.actionPill, styles.whatsappPill]}
        >
          <MessageCircle size={15} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.whatsappText}>
            {isBengali ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
          </Text>
        </TouchableOpacity>

        {/* Button 3: Call Hotline */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOrderViaCall}
          style={[styles.actionPill, styles.callPill]}
        >
          <Phone size={14} color="#06432F" strokeWidth={2.4} />
          <Text style={styles.callText}>
            {isBengali ? 'কল করুন' : 'Call 24/7'}
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    zIndex: 999,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.2,
    borderColor: '#CCE5D3',
    gap: 6,
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 18,
    gap: 5,
  },
  prescriptionPill: {
    backgroundColor: '#06432F',
  },
  prescriptionText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  whatsappPill: {
    backgroundColor: '#15803D',
  },
  whatsappText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  callPill: {
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#C7E4CF',
  },
  callText: {
    color: '#06432F',
    fontSize: 11.5,
    fontWeight: '800',
  },
});

export default FloatingOrderBar;
