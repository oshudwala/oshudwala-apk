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
import { ArrowRight } from 'lucide-react-native';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';
import TopCropImage from '../common/TopCropImage';

export const DoctorsAndClinicsDirectory = () => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();

  const isWide = width >= 580;
  const padX = isWide ? 20 : 12;
  const bn = typeof isBengali === 'function' ? isBengali() : Boolean(isBengali);

  return (
    <View style={[styles.container, { paddingHorizontal: padX }]}>
      <View style={[styles.gridRow, isWide && { gap: 16 }]}>
        {/* CARD 1: FIND DOCTORS */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            router.push({
              pathname: '/(patient)/appointments',
              params: { tab: 'Find Doctors' },
            })
          }
          style={[styles.card, isWide && styles.cardWide]}
        >
          <View style={[styles.imgWrap, isWide && styles.imgWrapWide]}>
            <TopCropImage
              source={{
                uri: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=600',
              }}
              style={styles.cardImage}
            />
          </View>

          <View style={[styles.content, isWide && styles.contentWide]}>
            {!isWide ? (
              <View style={styles.mobileContentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mobileEyebrow}>SPECIALISTS</Text>
                  <Text style={styles.mobileTitle} numberOfLines={1}>
                    {t('find_doctors_title', 'Find Doctors')}
                  </Text>
                </View>
                <View style={styles.mobileArrowCircle}>
                  <ArrowRight size={13} color={colors.forestDark} />
                </View>
              </View>
            ) : (
              <>
                <View>
                  <View style={styles.eyebrowRow}>
                    <View style={styles.dot} />
                    <Text style={styles.eyebrowTxt}>
                      {bn ? 'বিশেষজ্ঞ ডাক্তার' : 'Specialist Directory'}
                    </Text>
                  </View>
                  <Text style={styles.wideTitle}>
                    {t('find_doctors_title', 'Find Doctors')}
                  </Text>
                  <Text style={styles.wideSub} numberOfLines={3}>
                    {t(
                      'find_doctors_subtitle',
                      'Browse certified specialists across General Medicine, Cardiology, Dermatology & more.'
                    )}
                  </Text>
                </View>

                <View style={styles.wideCtaRow}>
                  <Text style={styles.wideCtaTxt}>
                    {t('browse_all_doctors', 'Browse All Doctors')}
                  </Text>
                  <View style={styles.arrowCircle}>
                    <ArrowRight size={13} color={colors.forestDark} />
                  </View>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>

        {/* CARD 2: EXPLORE CLINICS */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            router.push({
              pathname: '/(patient)/appointments',
              params: { tab: 'Explore Clinics' },
            })
          }
          style={[styles.card, styles.clinicCardBorder, isWide && styles.cardWide]}
        >
          <View
            style={[
              styles.imgWrap,
              { backgroundColor: '#ECFDF5' },
              isWide && styles.imgWrapWide,
            ]}
          >
            <TopCropImage
              source={{
                uri: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=600',
              }}
              style={styles.cardImage}
            />
          </View>

          <View style={[styles.content, isWide && styles.contentWide]}>
            {!isWide ? (
              <View style={styles.mobileContentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mobileEyebrow, { color: '#059669' }]}>CHAMBERS</Text>
                  <Text style={[styles.mobileTitle, { color: '#065F46' }]} numberOfLines={1}>
                    {t('explore_clinics_title', 'Explore Clinics')}
                  </Text>
                </View>
                <View style={[styles.mobileArrowCircle, { backgroundColor: '#D1FAE5' }]}>
                  <ArrowRight size={13} color="#065F46" />
                </View>
              </View>
            ) : (
              <>
                <View>
                  <View style={styles.eyebrowRow}>
                    <View style={[styles.dot, { backgroundColor: '#059669' }]} />
                    <Text style={[styles.eyebrowTxt, { color: '#065F46' }]}>
                      {bn ? 'চেম্বার ও ক্লিনিক' : 'Chambers & Clinics'}
                    </Text>
                  </View>
                  <Text style={styles.wideTitle}>
                    {t('explore_clinics_title', 'Explore Clinics')}
                  </Text>
                  <Text style={styles.wideSub} numberOfLines={3}>
                    {t(
                      'explore_clinics_subtitle',
                      'Locate partner polyclinics, diagnostic chambers & live digital queue tokens.'
                    )}
                  </Text>
                </View>

                <View style={styles.wideCtaRow}>
                  <Text style={[styles.wideCtaTxt, { color: '#065F46' }]}>
                    {t('browse_all_clinics', 'Explore All Clinics')}
                  </Text>
                  <View style={[styles.arrowCircle, { backgroundColor: '#D1FAE5' }]}>
                    <ArrowRight size={13} color="#065F46" />
                  </View>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C5E3CF',
    overflow: 'hidden',
    shadowColor: '#184E3F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  clinicCardBorder: {
    borderColor: '#B8EAD1',
  },
  cardWide: {
    flexDirection: 'row-reverse',
    borderRadius: 24,
    minHeight: 170,
  },
  imgWrap: {
    width: '100%',
    height: 120,
    backgroundColor: '#EAF6ED',
  },
  imgWrapWide: {
    width: '42%',
    height: 'auto',
    minHeight: 170,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  content: {
    paddingVertical: 10,
    paddingHorizontal: 11,
    justifyContent: 'center',
  },
  mobileContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  mobileEyebrow: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.forestPrimary,
    letterSpacing: 0.6,
  },
  mobileArrowCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentWide: {
    flex: 1,
    padding: 20,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  mobileTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDeep,
    marginTop: 1,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.forestPrimary,
  },
  eyebrowTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  wideTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  wideSub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: 5,
  },
  wideCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  wideCtaTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  arrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DoctorsAndClinicsDirectory;
