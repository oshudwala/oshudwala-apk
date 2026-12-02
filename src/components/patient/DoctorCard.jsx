import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Star } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';

export const DoctorCard = ({ doctor }) => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handlePress = () => {
    router.push({
      pathname: '/(patient)/doctors/[id]',
      params: { id: doctor.id },
    });
  };

  return (
    <View style={styles.card}>
      {/* Doctor Photo */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: doctor.avatar }}
          style={styles.image}
          resizeMode="cover"
        />
      </View>

      {/* Doctor Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.name} numberOfLines={1}>
          {doctor.name}
        </Text>
        <Text style={styles.specialty} numberOfLines={1}>
          {doctor.specialization}
        </Text>

        {/* Rating */}
        <View style={styles.ratingRow}>
          <Star size={13} color="#F59E0B" fill="#F59E0B" />
          <Text style={styles.ratingText}>
            {doctor.rating} <Text style={styles.reviewCount}>({doctor.reviewCount}+)</Text>
          </Text>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handlePress}
          style={styles.bookButton}
        >
          <Text style={styles.bookButtonText}>{t('book_appointment', 'Book Appointment')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 155,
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
    height: 110,
    backgroundColor: '#F3F4F6',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  infoContainer: {
    padding: 10,
    alignItems: 'center',
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    textAlign: 'center',
    marginBottom: 2,
  },
  specialty: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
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
  bookButton: {
    width: '100%',
    backgroundColor: colors.mintLight,
    paddingVertical: 7,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D4EAD9',
  },
  bookButtonText: {
    color: colors.forestPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
});

export default DoctorCard;
