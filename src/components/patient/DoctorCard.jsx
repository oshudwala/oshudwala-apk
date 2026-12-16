import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Calendar, Building2, Stethoscope } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';
import {
  extractSpecializationNames,
  isDoctorAvailableToday,
} from '../../services/api/doctorService';
import TopCropImage from '../common/TopCropImage';

const getAvailabilityStyle = (doctor, isAvailToday, t) => {
  if (!isAvailToday) return null;
  const norm = String(doctor?.availability || '').trim().toUpperCase();
  if (norm === 'ON_BREAK' || norm === 'ON BREAK') {
    return {
      text: t('on_break', 'On Break'),
      bg: '#FFFBEB',
      border: '#FDE68A',
      txt: '#B45309',
      dot: '#F59E0B',
    };
  }
  if (norm === 'OFFLINE') {
    return null;
  }
  if (norm === 'IN_CONSULTATION' || norm === 'IN CHAMBER') {
    return {
      text: t('in_chamber', 'In Chamber'),
      bg: '#ECFDF5',
      border: '#A7F3D0',
      txt: '#047857',
      dot: '#059669',
    };
  }
  return {
    text: 'Available Today',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    txt: '#047857',
    dot: '#10B981',
  };
};

export const DoctorCard = ({ doctor, cardWidth, onSelect }) => {
  const router = useRouter();
  const { t } = useLanguageStore();

  const handleOpen = () => {
    if (typeof onSelect === 'function') {
      onSelect(doctor);
      return;
    }
    router.push({
      pathname: '/doctors/[id]',
      params: { id: doctor.id },
    });
  };

  const photo = doctor?.image || doctor?.imageUrl || doctor?.avatar || '';
  const specializations = extractSpecializationNames(doctor);
  const hasClinic = Boolean(
    doctor?.hasClinic ?? (Array.isArray(doctor?.pharmacies) && doctor.pharmacies.length > 0)
  );
  const clinicName = hasClinic ? (doctor?.clinicName || '') : '';
  const isAvailToday = Boolean(
    hasClinic &&
      (doctor?.isAvailableToday !== undefined
        ? doctor.isAvailableToday
        : isDoctorAvailableToday(doctor?.pharmacies))
  );
  const avail = getAvailabilityStyle(doctor, isAvailToday, t);
  const rawFee = doctor?.consultationFee ?? doctor?.fee;
  const feeVal =
    hasClinic && rawFee !== undefined && rawFee !== null && rawFee !== '' && Number(rawFee) > 0
      ? Number(rawFee)
      : null;
  const initials = (doctor?.name || 'DR')
    .replace(/^(dr\.?\s*)/i, '')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View
      style={[
        styles.card,
        cardWidth ? { width: cardWidth, marginRight: 0 } : null,
      ]}
    >
      <TouchableOpacity activeOpacity={0.9} onPress={handleOpen}>
        {/* Top 16:10 Doctor Photo */}
      <View style={styles.photoBox}>
        {photo ? (
          <TopCropImage
            source={{ uri: photo }}
            style={styles.photo}
          />
        ) : (
          <View style={styles.photoFallback}>
            <Stethoscope size={26} color={colors.forestPrimary} />
            <Text style={styles.initialsTxt}>{initials}</Text>
          </View>
        )}
      </View>

      {/* Row 1: Doctor Name (left) & Clinic Name (right) */}
      <View style={styles.row1}>
        <Text style={styles.name} numberOfLines={1}>
          {doctor.name}
        </Text>
        {!!clinicName && (
          <View style={styles.clinicBadgeWrap}>
            <Building2 size={11} color={colors.forestPrimary} />
            <Text style={styles.clinicName} numberOfLines={1}>
              {clinicName}
            </Text>
          </View>
        )}
      </View>

      {/* Row 2: Specializations (left) & Availability (right) */}
      <View style={styles.row2}>
        <View style={styles.specsWrap}>
          {specializations.length > 1 ? (
            <>
              {specializations.slice(0, 2).map((spec) => (
                <View key={spec} style={styles.specChip}>
                  <Text style={styles.specChipTxt} numberOfLines={1}>
                    {spec}
                  </Text>
                </View>
              ))}
              {specializations.length > 2 && (
                <View style={styles.moreSpecChip}>
                  <Text style={styles.moreSpecTxt}>
                    +{specializations.length - 2}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <Text style={styles.singleSpec} numberOfLines={1}>
              {specializations[0]}
            </Text>
          )}
        </View>

        {avail && (
          <View
            style={[
              styles.availBadge,
              { backgroundColor: avail.bg, borderColor: avail.border },
            ]}
          >
            <View style={[styles.availDot, { backgroundColor: avail.dot }]} />
            <Text style={[styles.availTxt, { color: avail.txt }]}>
              {avail.text}
            </Text>
          </View>
        )}
      </View>

      </TouchableOpacity>

      {/* Bottom Footer: Fee (left — blank if no clinics assigned) & Appointment Button (right) */}
      <View style={styles.footer}>
        <View>
          {feeVal !== null ? (
            <>
              <Text style={styles.feeLabel}>{t('consultation_fee', 'FEE')}</Text>
              <Text style={styles.feeVal}>₹{feeVal}</Text>
            </>
          ) : null}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleOpen}
          style={styles.bookBtn}
        >
          <Calendar size={12} color="#FFFFFF" />
          <Text style={styles.bookBtnTxt}>{t('appointment', 'Appointment')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 224,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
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
  photoBox: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#D4EAD9',
    marginBottom: 10,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  initialsTxt: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestDark,
  },
  row1: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  name: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDeep,
    flex: 1,
  },
  clinicBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: '45%',
  },
  clinicName: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 6,
  },
  specsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    alignItems: 'center',
  },
  specChip: {
    backgroundColor: '#F0F9F3',
    borderWidth: 1,
    borderColor: '#D4EAD9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    maxWidth: 96,
  },
  specChipTxt: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.forestDark,
  },
  moreSpecChip: {
    backgroundColor: '#D4EAD9',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  moreSpecTxt: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  singleSpec: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  availBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 99,
    borderWidth: 1,
    flexShrink: 0,
  },
  availDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  availTxt: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ECF4EE',
  },
  feeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  feeVal: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestDark,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.14,
    shadowRadius: 3,
    elevation: 1,
  },
  bookBtnTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});

export default DoctorCard;
