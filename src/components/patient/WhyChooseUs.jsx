import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { ShieldCheck, FileText, UserCheck, Truck, Lock } from 'lucide-react-native';
import colors from '../../theme/colors';

const FEATURES = [
  { id: '1', title: 'Trusted\nPharmacies', icon: ShieldCheck },
  { id: '2', title: 'Easy Prescription\nUploads', icon: FileText },
  { id: '3', title: 'Doctor Appointment\nBooking', icon: UserCheck },
  { id: '4', title: 'Convenient\nDelivery', icon: Truck },
  { id: '5', title: 'Secure\nPayments', icon: Lock },
];

export const WhyChooseUs = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Why Choose Oshud Wala?</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {FEATURES.map((feat) => {
          const Icon = feat.icon;
          return (
            <View key={feat.id} style={styles.featureCard}>
              <View style={styles.iconContainer}>
                <Icon size={18} color={colors.forestPrimary} />
              </View>
              <Text style={styles.featureTitle}>{feat.title}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
    paddingHorizontal: 16,
    letterSpacing: -0.3,
  },
  scrollList: {
    paddingHorizontal: 16,
    gap: 10,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    width: 105,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  featureTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestDark,
    textAlign: 'center',
    lineHeight: 13,
  },
});

export default WhyChooseUs;
