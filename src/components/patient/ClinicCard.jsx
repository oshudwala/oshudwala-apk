import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Star, MapPin, Phone, Building2, ArrowRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';
import TopCropImage from '../common/TopCropImage';
import { openClinicCall, openClinicMap } from '../../utils/clinicActions';

export const ClinicCard = ({ clinic, cardWidth, onSelect }) => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handlePress = () => {
    if (typeof onSelect === 'function') {
      onSelect(clinic);
      return;
    }
    router.push({
      pathname: '/pharmacies/[id]',
      params: { id: clinic.id },
    });
  };

  return (
    <View
      style={[
        styles.card,
        cardWidth ? { width: cardWidth, marginRight: 0 } : null,
      ]}
    >
      <TouchableOpacity activeOpacity={0.9} onPress={handlePress}>
        {/* Clinic Image + Overlay Badges matching Web ClinicCard */}
        <View style={styles.imageBox}>
          {clinic.image ? (
            <TopCropImage
              source={{ uri: clinic.image }}
              style={styles.image}
            />
          ) : (
            <View style={styles.fallbackBox}>
              <Building2 size={34} color={colors.forestPrimary} />
              <Text style={styles.fallbackTxt} numberOfLines={1}>
                {clinic.name}
              </Text>
            </View>
          )}

          <View style={styles.topLeftBadge}>
            <Building2 size={10} color={colors.forestPrimary} />
            <Text style={styles.badgeDarkTxt}>
              {clinic.chamberCount || `${clinic.doctorsCount || 2} Chambers`}
            </Text>
          </View>

          {clinic.isPrimary && (
            <View style={styles.bottomLeftBadge}>
              <Text style={styles.primaryTxt}>Primary Hub</Text>
            </View>
          )}

          <View style={styles.topRightBadge}>
            <Text style={styles.badgeDarkTxt}>
              {clinic.distance || 'Express Hub'}
            </Text>
          </View>
        </View>

        <Text style={styles.name} numberOfLines={1}>
          {clinic.name}
        </Text>

        <View style={styles.ratingRow}>
          <View style={styles.starRow}>
            <Star size={12} color="#F59E0B" fill="#F59E0B" />
            <Text style={styles.ratingNum}>{clinic.rating || '4.8'}</Text>
            <Text style={styles.reviewNum}>({clinic.reviewCount || 85})</Text>
          </View>

          <View style={styles.openTodayRow}>
            <View style={styles.greenDot} />
            <Text style={styles.openTodayTxt}>
              {t('open_today', 'Open Today')}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Direct Call & Map Buttons (replaces plain address/phone text) */}
      <View style={styles.quickActionsRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openClinicCall(clinic)}
          style={[styles.quickBtn, styles.callBtn]}
        >
          <Phone size={12} color={colors.forestPrimary} />
          <Text style={styles.callBtnTxt}>{t('call', 'Call')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openClinicMap(clinic)}
          style={[styles.quickBtn, styles.mapBtn]}
        >
          <MapPin size={12} color="#0369A1" />
          <Text style={styles.mapBtnTxt}>{t('map', 'Map')}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.88}
        onPress={handlePress}
        style={styles.ctaBtn}
      >
        <Text style={styles.ctaBtnTxt}>
          {t('view_doctors_book', 'View Doctors & Book')}
        </Text>
        <ArrowRight size={13} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 265,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 13,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    marginRight: 12,
    justifyContent: 'space-between',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  imageBox: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#D4EAD9',
    marginBottom: 10,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    gap: 4,
  },
  fallbackTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  topLeftBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  bottomLeftBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: colors.forestDeep,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  primaryTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  topRightBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  badgeDarkTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestDark,
  },
  name: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  addressTxt: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECF4EE',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingNum: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  reviewNum: {
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  openTodayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  openTodayTxt: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
  },
  quickActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 9,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  callBtn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  callBtnTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDark,
  },
  mapBtn: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  mapBtnTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
  },
  ctaBtn: {
    marginTop: 8,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  ctaBtnTxt: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
});

export default ClinicCard;
