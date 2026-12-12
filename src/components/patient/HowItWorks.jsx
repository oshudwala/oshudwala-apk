import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Search, FileText, ShoppingCart, Truck, ChevronRight } from 'lucide-react-native';
import colors from '../../theme/colors';

const STEPS = [
  {
    stepNumber: '1',
    icon: Search,
    title: 'Choose your medicine\nor healthcare service',
  },
  {
    stepNumber: '2',
    icon: FileText,
    title: 'Upload prescription\nor select a service',
  },
  {
    stepNumber: '3',
    icon: ShoppingCart,
    title: 'Confirm your order\nor appointment',
  },
  {
    stepNumber: '4',
    icon: Truck,
    title: 'Track your order\nor appointment',
  },
];

export const HowItWorks = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>How It Works</Text>

      <View style={styles.stepsContainer}>
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <React.Fragment key={step.stepNumber}>
              <View style={styles.stepItem}>
                <View style={styles.badgeWrapper}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.badgeNumber}>{step.stepNumber}</Text>
                  </View>
                  <View style={styles.iconCircle}>
                    <Icon size={18} color={colors.forestPrimary} />
                  </View>
                </View>
                <Text style={styles.stepTitle}>{step.title}</Text>
              </View>

              {index < STEPS.length - 1 && (
                <View style={styles.arrowWrapper}>
                  <ChevronRight size={14} color="#94A3B8" />
                </View>
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 18,
    paddingHorizontal: 16,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 16,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  stepsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    maxWidth: 72,
  },
  badgeWrapper: {
    position: 'relative',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepBadge: {
    position: 'absolute',
    top: -6,
    backgroundColor: colors.forestPrimary,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  badgeNumber: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.mintSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  stepTitle: {
    fontSize: 9,
    fontWeight: '600',
    color: colors.forestDark,
    textAlign: 'center',
    lineHeight: 12,
  },
  arrowWrapper: {
    paddingTop: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default HowItWorks;
