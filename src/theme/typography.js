import { Platform } from 'react-native';

const fontFamily = {
  heading: Platform.select({
    ios: 'Manrope-Bold',
    android: 'Manrope-Bold',
    default: 'System',
  }),
  headingMedium: Platform.select({
    ios: 'Manrope-SemiBold',
    android: 'Manrope-SemiBold',
    default: 'System',
  }),
  body: Platform.select({
    ios: 'Inter-Regular',
    android: 'Inter-Regular',
    default: 'System',
  }),
  bodyMedium: Platform.select({
    ios: 'Inter-Medium',
    android: 'Inter-Medium',
    default: 'System',
  }),
  bodyBold: Platform.select({
    ios: 'Inter-SemiBold',
    android: 'Inter-SemiBold',
    default: 'System',
  }),
};

export const typography = {
  fontFamily,
  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    display: 28,
    hero: 34,
  },
  lineHeights: {
    xs: 15,
    sm: 18,
    base: 22,
    md: 24,
    lg: 26,
    xl: 28,
    xxl: 32,
    display: 36,
    hero: 42,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
  },
};

export default typography;
