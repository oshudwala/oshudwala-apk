import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Star, ArrowRight, MapPin, Building2, FileUp, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';
import TopCropImage from '../common/TopCropImage';

export const PharmacyCard = ({ pharmacy, cardWidth, onSelect, onUploadPrescription }) => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handlePress = () => {
    if (typeof onSelect === 'function') {
      onSelect(pharmacy);
      return;
    }
    router.push({
      pathname: '/pharmacies/[id]',
      params: { id: pharmacy.id },
    });
  };

  const status = pharmacy?.liveStatus || 'OPEN';

  return (
    <View
      style={[
        styles.card,
        cardWidth ? { width: cardWidth, marginRight: 0 } : null,
      ]}
    >
      <TouchableOpacity activeOpacity={0.9} onPress={handlePress}>
        {/* Storefront 16:10 Top-Aligned Image matching Web PharmacyCard */}
        <View style={styles.imageBox}>
          {pharmacy.image ? (
            <TopCropImage
              source={{ uri: pharmacy.image }}
              style={styles.image}
            />
          ) : (
            <View style={styles.fallbackBox}>
              <Building2 size={28} color={colors.forestPrimary} />
              <Text style={styles.fallbackTxt} numberOfLines={1}>
                {pharmacy.name}
              </Text>
            </View>
          )}
          {pharmacy.isPrimary && (
            <View style={styles.primaryBadge}>
              <ShieldCheck size={10} color="#FFFFFF" />
              <Text style={styles.primaryBadgeTxt}>PharmacyHub</Text>
            </View>
          )}
          <View style={styles.distanceBadge}>
            <Text style={styles.distanceTxt}>
              {pharmacy.distance || 'Express Hub'}
            </Text>
          </View>
        </View>

        <Text style={styles.name} numberOfLines={1}>
          {pharmacy.name}
        </Text>

        {pharmacy.address ? (
          <View style={styles.addressRow}>
            <MapPin size={11} color={colors.forestPrimary} />
            <Text style={styles.addressTxt} numberOfLines={1}>
              {pharmacy.address}
            </Text>
          </View>
        ) : null}

        {pharmacy.receptionistName ? (
          <View style={styles.staffBadge}>
            <Text style={styles.staffLabel} numberOfLines={1}>
              Staff: <Text style={{ fontWeight: '800' }}>{pharmacy.receptionistName}</Text>
            </Text>
          </View>
        ) : null}

        {pharmacy.rating ? (
          <View style={styles.ratingRow}>
            <Star size={12} color="#F59E0B" fill="#F59E0B" />
            <Text style={styles.ratingText}>
              {pharmacy.rating}{' '}
              {pharmacy.reviewCount ? (
                <Text style={styles.reviewCount}>({pharmacy.reviewCount})</Text>
              ) : null}
            </Text>
          </View>
        ) : null}

        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  status === 'CLOSED'
                    ? '#E11D48'
                    : status === 'BUSY'
                    ? '#D97706'
                    : '#10B981',
              },
            ]}
          />
          <Text
            style={[
              styles.statusTxt,
              status === 'CLOSED' && { color: '#BE123C' },
              status === 'BUSY' && { color: '#B45309' },
            ]}
            numberOfLines={1}
          >
            {status === 'CLOSED'
              ? t('closed_for_delivery', 'Closed for Delivery')
              : status === 'BUSY'
              ? t('high_volume_delays', 'High Volume (Delays)')
              : t('open_for_delivery', 'Open for Delivery')}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.actionsWrap}>
        {typeof onUploadPrescription === 'function' && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onUploadPrescription(pharmacy)}
            style={styles.uploadRxBtn}
          >
            <FileUp size={12} color="#FFFFFF" />
            <Text style={styles.uploadRxBtnTxt} numberOfLines={1}>
              {t('upload_prescription', 'Upload Prescription')}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handlePress}
          style={styles.actionButton}
        >
          <Text style={styles.actionButtonText}>
            {t('view_pharmacy', 'View Pharmacy')}
          </Text>
          <ArrowRight size={12} color={colors.forestPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 215,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    marginRight: 12,
    justifyContent: 'space-between',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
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
    padding: 8,
    gap: 4,
  },
  fallbackTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
  },
  primaryBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.forestDeep,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 99,
  },
  primaryBadgeTxt: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  distanceBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 99,
  },
  distanceTxt: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  name: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  addressTxt: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
  },
  staffBadge: {
    marginTop: 5,
    backgroundColor: '#F0F9F3',
    borderWidth: 1,
    borderColor: '#D4EAD9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
  },
  staffLabel: {
    fontSize: 10,
    color: colors.forestDark,
    fontWeight: '600',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  reviewCount: {
    fontSize: 10,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },
  actionsWrap: {
    marginTop: 10,
    gap: 6,
  },
  uploadRxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 99,
  },
  uploadRxBtnTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#EDF7F0',
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#D4EAD9',
  },
  actionButtonText: {
    color: colors.forestPrimary,
    fontSize: 11.5,
    fontWeight: '800',
  },
});

export default PharmacyCard;
