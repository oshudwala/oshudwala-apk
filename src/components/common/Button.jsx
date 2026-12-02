import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from 'react-native';
import colors from '../../theme/colors';

export const Button = ({
  title,
  onPress,
  variant = 'primary', // 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size = 'md', // 'sm' | 'md' | 'lg'
  icon: IconComponent,
  iconPosition = 'left',
  disabled = false,
  loading = false,
  style,
  textStyle,
}) => {
  const getContainerStyles = () => {
    const list = [styles.base, styles[`size_${size}`]];
    if (variant === 'primary') list.push(styles.variant_primary);
    if (variant === 'secondary') list.push(styles.variant_secondary);
    if (variant === 'outline') list.push(styles.variant_outline);
    if (variant === 'ghost') list.push(styles.variant_ghost);
    if (variant === 'danger') list.push(styles.variant_danger);
    if (disabled || loading) list.push(styles.disabled);
    if (style) list.push(style);
    return list;
  };

  const getTextColor = () => {
    if (variant === 'primary') return colors.textWhite;
    if (variant === 'secondary') return colors.forestPrimary;
    if (variant === 'outline') return colors.forestPrimary;
    if (variant === 'ghost') return colors.textMain;
    if (variant === 'danger') return colors.textWhite;
    return colors.textWhite;
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={disabled || loading ? undefined : onPress}
      style={getContainerStyles()}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <>
          {IconComponent && iconPosition === 'left' && (
            <IconComponent size={size === 'sm' ? 14 : 17} color={getTextColor()} style={styles.iconLeft} />
          )}
          <Text style={[styles.textBase, styles[`textSize_${size}`], { color: getTextColor() }, textStyle]}>
            {title}
          </Text>
          {IconComponent && iconPosition === 'right' && (
            <IconComponent size={size === 'sm' ? 14 : 17} color={getTextColor()} style={styles.iconRight} />
          )}
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  size_sm: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  size_md: {
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  size_lg: {
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  variant_primary: {
    backgroundColor: colors.forestPrimary,
  },
  variant_secondary: {
    backgroundColor: colors.mintLight,
  },
  variant_outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
  },
  variant_ghost: {
    backgroundColor: 'transparent',
  },
  variant_danger: {
    backgroundColor: colors.statusDanger,
  },
  disabled: {
    opacity: 0.55,
  },
  textBase: {
    fontWeight: '600',
  },
  textSize_sm: {
    fontSize: 12,
  },
  textSize_md: {
    fontSize: 14,
  },
  textSize_lg: {
    fontSize: 16,
    fontWeight: '700',
  },
  iconLeft: {
    marginRight: 6,
  },
  iconRight: {
    marginLeft: 6,
  },
});

export default Button;
