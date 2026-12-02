import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowRight, Stethoscope, Building2 } from 'lucide-react-native';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';

export const DoctorsAndClinicsDirectory = () => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();

  const isSmallScreen = width < 360;

  const navigateTo = (path, fallback) => {
    try {
      router.push(path);
    } catch {
      if (fallback) router.push(fallback);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.gridRow}>
        {/* CARD 1: FIND DOCTORS */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => navigateTo('/(patient)/doctors/index', '/(patient)/appointments')}
          style={styles.card}
        >
          {/* Top Image Container */}
          <View style={styles.imageContainer}>
            <Image
              source={{
                uri: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=600',
              }}
              style={styles.cardImage}
              resizeMode="cover"
            />
            <View style={styles.imageOverlay} />
            <View style={styles.badgePill}>
              <View style={styles.dotPulse} />
              <Text style={styles.badgeText} numberOfLines={1}>
                {isBengali() ? 'বিশেষজ্ঞ ডাক্তার' : 'Specialist'}
              </Text>
            </View>
          </View>

          {/* Text Content */}
          <View style={styles.cardContent}>
            <View>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {t('find_doctors_title', 'Find Doctors')}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={2}>
                {t(
                  'find_doctors_subtitle',
                  'Browse certified specialists across General Medicine, Cardiology & more.'
                )}
              </Text>
            </View>

            {/* Action Row */}
            <View style={styles.actionRow}>
              <Text style={styles.actionText} numberOfLines={1}>
                {isSmallScreen ? t('view_all', 'View All') : t('browse_all_doctors', 'Browse Doctors')}
              </Text>
              <View style={styles.arrowCircle}>
                <ArrowRight size={12} color="#FFFFFF" />
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* CARD 2: EXPLORE CLINICS */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => navigateTo('/(patient)/pharmacies/index', '/(patient)/appointments')}
          style={[styles.card, styles.cardClinic]}
        >
          {/* Top Image Container */}
          <View style={[styles.imageContainer, styles.imageContainerClinic]}>
            <Image
              source={{
                uri: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=600',
              }}
              style={styles.cardImage}
              resizeMode="cover"
            />
            <View style={styles.imageOverlay} />
            <View style={[styles.badgePill, styles.badgePillClinic]}>
              <View style={[styles.dotPulse, { backgroundColor: '#059669' }]} />
              <Text style={[styles.badgeText, { color: '#065F46' }]} numberOfLines={1}>
                {isBengali() ? 'চেম্বার ও ক্লিনিক' : 'Clinics & Hubs'}
              </Text>
            </View>
          </View>

          {/* Text Content */}
          <View style={styles.cardContent}>
            <View>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {t('explore_clinics_title', 'Explore Clinics')}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={2}>
                {t(
                  'explore_clinics_subtitle',
                  'Locate partner polyclinics, diagnostic chambers & live digital queue tokens.'
                )}
              </Text>
            </View>

            {/* Action Row */}
            <View style={styles.actionRow}>
              <Text style={styles.actionText} numberOfLines={1}>
                {isSmallScreen ? t('view_all', 'View All') : t('browse_all_clinics', 'Explore Clinics')}
              </Text>
              <View style={[styles.arrowCircle, { backgroundColor: '#065F46' }]}>
                <ArrowRight size={12} color="#FFFFFF" />
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginVertical: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D4EFE1',
    overflow: 'hidden',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardClinic: {
    borderColor: '#C6EAD7',
  },
  imageContainer: {
    width: '100%',
    height: 100,
    backgroundColor: '#E7F4EB',
    position: 'relative',
    overflow: 'hidden',
  },
  imageContainerClinic: {
    backgroundColor: '#D1FAE5',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  badgePill: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1E7DD',
  },
  badgePillClinic: {
    borderColor: '#A7F3D0',
  },
  dotPulse: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.forestPrimary,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.forestPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  cardContent: {
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 110,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 10.5,
    color: colors.textSecondary,
    lineHeight: 15,
    marginTop: 3,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
  },
  actionText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
    flex: 1,
  },
  arrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DoctorsAndClinicsDirectory;
