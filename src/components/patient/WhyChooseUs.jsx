import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import {
  ShieldCheck,
  FileText,
  CalendarCheck,
  Truck,
  Lock,
  TrendingUp,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';

export const WhyChooseUs = () => {
  const { width } = useWindowDimensions();
  const { t } = useLanguageStore();

  const isTablet = width >= 640;
  const isCompact = width < 360;
  const padX = isTablet ? 20 : 12;
  const cols = isTablet ? 6 : isCompact ? 2 : 3;

  const benefits = [
    { icon: ShieldCheck, title: t('benefit_trusted_pharmacies', 'Trusted\nPharmacies') },
    { icon: FileText, title: t('benefit_prescription_upload', 'Easy Prescription\nUploads') },
    { icon: CalendarCheck, title: t('benefit_doctor_booking', 'Doctor Appointment\nBooking') },
    { icon: Truck, title: t('benefit_convenient_delivery', 'Convenient\nDelivery') },
    { icon: Lock, title: t('benefit_secure_payment', 'Secure Payment\nOptions') },
    { icon: TrendingUp, title: t('benefit_order_tracking', 'Order\nTracking') },
  ];

  const cardInnerPad = 16;
  const gap = 10;
  const tileWidth = (width - padX * 2 - cardInnerPad * 2 - gap * (cols - 1)) / cols;

  return (
    <View style={[styles.container, { paddingHorizontal: padX }]}>
      <View style={styles.card}>
        <View style={styles.headBlock}>
          <Text style={[styles.heading, isTablet && { fontSize: 21 }]}>
            {t('why_choose_title', 'Why Choose Oshud Wala?')}
          </Text>
          <Text style={styles.sub}>
            {t('why_choose_subtitle', 'Your trusted partner for better healthcare')}
          </Text>
        </View>

        <View style={[styles.grid, { gap }]}>
          {benefits.map((b, idx) => {
            const Icon = b.icon;
            return (
              <View key={idx} style={[styles.tile, { width: tileWidth }]}>
                <View style={styles.iconBox}>
                  <Icon size={20} color={colors.forestPrimary} />
                </View>
                <Text style={styles.tileTitle}>{b.title}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 16,
  },
  headBlock: {
    alignItems: 'center',
  },
  heading: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.forestDark,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  sub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 3,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#ECF4EE',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tileTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    textAlign: 'center',
    lineHeight: 14.5,
  },
});

export default WhyChooseUs;
