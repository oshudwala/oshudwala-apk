import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import colors from '../../theme/colors';

export const Badge = ({
  label,
  variant = 'success', // 'success' | 'warning' | 'danger' | 'info' | 'prescription' | 'otc' | 'rating'
  size = 'sm',
  icon: IconComponent,
  style,
  textStyle,
}) => {
  const getColors = () => {
    switch (variant) {
      case 'success':
        return { bg: colors.mintLight, text: colors.forestPrimary };
      case 'warning':
        return { bg: '#FEF3C7', text: '#B45309' };
      case 'danger':
        return { bg: '#FEE2E2', text: '#B91C1C' };
      case 'info':
        return { bg: '#DBEAFE', text: '#1D4ED8' };
      case 'prescription':
        return { bg: '#FEF3C7', text: '#D97706' };
      case 'otc':
        return { bg: colors.mintLight, text: colors.forestSecondary };
      case 'rating':
        return { bg: '#FEF9C3', text: '#A16207' };
      default:
        return { bg: colors.mintSoft, text: colors.textSecondary };
    }
  };

  const { bg, text } = getColors();

  return (
    <View style={[styles.badge, { backgroundColor: bg }, styles[`size_${size}`], style]}>
      {IconComponent && <IconComponent size={size === 'sm' ? 11 : 13} color={text} style={styles.icon} />}
      <Text style={[styles.text, { color: text }, styles[`text_${size}`], textStyle]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  size_sm: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  size_md: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontWeight: '700',
  },
  text_sm: {
    fontSize: 10,
  },
  text_md: {
    fontSize: 12,
  },
  icon: {
    marginRight: 4,
  },
});

export default Badge;
