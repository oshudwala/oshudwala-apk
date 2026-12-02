import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Star, Zap, ArrowRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';

export const PharmacyCard = ({ pharmacy }) => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handlePress = () => {
    router.push({
      pathname: '/(patient)/pharmacies/[id]',
      params: { id: pharmacy.id },
    });
  };

  return (
    <View style={styles.card}>
      {/* Storefront Image */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: pharmacy.image }}
          style={styles.image}
          resizeMode="cover"
        />
      </View>

      {/* Info Container */}
      <View style={styles.infoContainer}>
        <Text style={styles.name} numberOfLines={1}>
          {pharmacy.name}
        </Text>

        {/* Rating */}
        <View style={styles.ratingRow}>
          <Star size={13} color="#F59E0B" fill="#F59E0B" />
          <Text style={styles.ratingText}>
            {pharmacy.rating} <Text style={styles.reviewCount}>({pharmacy.reviewCount}+)</Text>
          </Text>
        </View>

        {/* Delivery Status Badge */}
        <View style={styles.deliveryBadge}>
          <Zap size={11} color={colors.forestPrimary} fill={colors.forestPrimary} />
          <Text style={styles.deliveryText}>{t('delivery_available', 'Delivery Available')}</Text>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handlePress}
          style={styles.actionButton}
        >
          <Text style={styles.actionButtonText}>{t('view_pharmacy', 'View Pharmacy')}</Text>
          <ArrowRight size={12} color={colors.forestPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 175,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginRight: 12,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 95,
    backgroundColor: '#F3F4F6',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  infoContainer: {
    padding: 10,
    alignItems: 'flex-start',
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMain,
  },
  reviewCount: {
    fontSize: 10,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 10,
  },
  deliveryText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.forestPrimary,
  },
  actionButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mintLight,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D4EAD9',
    gap: 4,
  },
  actionButtonText: {
    color: colors.forestPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
});

export default PharmacyCard;
