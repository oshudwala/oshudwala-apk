import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import colors from '../../theme/colors';

const SCHEME_MAP = {
  forest: { iconBg: '#E7F4EB', iconColor: '#075C40' },
  emerald: { iconBg: '#D1FAE5', iconColor: '#047857' },
  blue: { iconBg: '#DBEAFE', iconColor: '#1D4ED8' },
  amber: { iconBg: '#FEF3C7', iconColor: '#B45309' },
  rose: { iconBg: '#FFE4E6', iconColor: '#BE123C' },
  purple: { iconBg: '#F3E8FF', iconColor: '#7E22CE' },
};

export const MetricCard = ({
  title,
  value,
  change,
  trend = 'up',
  caption,
  icon: Icon,
  colorScheme = 'forest',
  onPress,
  style,
}) => {
  const scheme = SCHEME_MAP[colorScheme] || SCHEME_MAP.forest;
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.card, style]}
    >
      <View style={styles.topRow}>
        <View style={styles.textBlock}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
        </View>
        {Icon ? (
          <View style={[styles.iconBox, { backgroundColor: scheme.iconBg }]}>
            <Icon size={18} color={scheme.iconColor} />
          </View>
        ) : null}
      </View>

      {(change !== undefined || caption) && (
        <View style={styles.footerRow}>
          {change !== undefined && (
            <View
              style={[
                styles.changePill,
                {
                  backgroundColor:
                    trend === 'up'
                      ? '#ECFDF5'
                      : trend === 'down'
                      ? '#FFF1F2'
                      : '#F1F5F9',
                },
              ]}
            >
              {trend === 'up' && <TrendingUp size={11} color="#047857" />}
              {trend === 'down' && <TrendingDown size={11} color="#BE123C" />}
              {trend === 'neutral' && <Minus size={11} color="#475569" />}
              <Text
                style={[
                  styles.changeText,
                  {
                    color:
                      trend === 'up'
                        ? '#047857'
                        : trend === 'down'
                        ? '#BE123C'
                        : '#475569',
                  },
                ]}
              >
                {change}
              </Text>
            </View>
          )}
          {caption ? (
            <Text style={styles.caption} numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
        </View>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  changeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  caption: {
    flex: 1,
    fontSize: 10.5,
    color: colors.textMuted,
  },
});

export default MetricCard;
