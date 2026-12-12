import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Stethoscope,
  Search,
  X,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import DoctorCard from '../src/components/patient/DoctorCard';
import {
  doctorService,
  extractSpecializationNames,
} from '../src/services/api/doctorService';
import useLanguageStore from '../src/store/useLanguageStore';

export default function FeaturedDoctorsPageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();

  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');

  const isTwoCol = width >= 540;
  const padX = isTwoCol ? 20 : 14;
  const gridCardWidth = isTwoCol
    ? (width - padX * 2 - 12) / 2
    : width - padX * 2;

  const bn = typeof isBengali === 'function' ? isBengali() : Boolean(isBengali);

  const loadDoctors = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setIsLoading(true);
    try {
      const list = await doctorService.getFeaturedDoctors();
      setDoctors(Array.isArray(list) ? list : []);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors(false);
  }, [loadDoctors]);

  const specializations = useMemo(() => {
    const unique = new Set();
    doctors.forEach((doc) => {
      extractSpecializationNames(doc).forEach((s) => unique.add(s));
    });
    return ['All', ...Array.from(unique)];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const specs = extractSpecializationNames(doc);
      if (
        selectedSpecialty !== 'All' &&
        !specs.some((s) => s.toLowerCase() === selectedSpecialty.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return [doc.fullName, doc.name, specs.join(', '), doc.degree, doc.clinicName]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [doctors, searchQuery, selectedSpecialty]);

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedSpecialty !== 'All');

  const topPad = Math.max(insets.top, Platform.OS === 'android' ? 26 : 12) + 8;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 36, 48) }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDoctors(true)}
            colors={[colors.forestPrimary]}
          />
        }
      >
        {/* Editorial Header Band matching Web FeaturedDirectoryLayout */}
        <View style={[styles.headerBand, { paddingTop: topPad, paddingHorizontal: padX }]}>
          <View style={styles.navRow}>
            <TouchableOpacity
              onPress={() => router.replace('/(patient)/home')}
              style={styles.backPill}
            >
              <ArrowLeft size={14} color={colors.forestPrimary} />
              <Text style={styles.backPillTxt}>
                {t('back_to_home', 'Back to Home')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/doctors')}
              style={styles.secondaryPill}
            >
              <Text style={styles.secondaryPillTxt}>
                {t('browse_all_doctors', 'Browse All Doctors')}
              </Text>
              <ArrowRight size={14} color={colors.forestDark} />
            </TouchableOpacity>
          </View>

          <View style={styles.eyebrowPill}>
            <Stethoscope size={13} color={colors.forestPrimary} />
            <Text style={styles.eyebrowTxt}>Verified Clinical Specialists</Text>
          </View>

          <Text style={[styles.pageTitle, isTwoCol && { fontSize: 28 }]}>
            {t('featured_doctors', 'Featured Doctors')}
          </Text>
          <Text style={styles.pageSub}>
            {t('featured_doctors_sub', 'Consult experienced doctors for better care')}
          </Text>

          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Stethoscope size={20} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.statLabel}>Featured Directory</Text>
              <Text style={styles.statVal}>
                {isLoading
                  ? '...'
                  : `${doctors.length} ${doctors.length === 1 ? 'Doctor' : 'Doctors'}`}
              </Text>
            </View>
          </View>
        </View>

        {/* Search & Filter Toolbar */}
        <View style={[styles.body, { paddingHorizontal: padX }]}>
          <View style={styles.toolbarCard}>
            <View style={styles.searchBar}>
              <Search size={16} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={
                  bn
                    ? 'à¦¡à¦¾à¦•à§à¦¤à¦¾à¦°à§‡à¦° à¦¨à¦¾à¦®, à¦¬à¦¿à¦¶à§‡à¦·à¦œà§à¦žà¦¤à¦¾ à¦¬à¦¾ à¦•à§à¦²à¦¿à¦¨à¦¿à¦• à¦–à§à¦à¦œà§à¦¨...'
                    : 'Search featured doctors by name, specialization, clinic...'
                }
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              )}
            </View>

            {!isLoading && (
              <View style={styles.countRow}>
                <Text style={styles.countTxt}>
                  Showing <Text style={styles.countBold}>{filteredDoctors.length}</Text> of{' '}
                  <Text style={styles.countBold}>{doctors.length}</Text>
                </Text>
                {hasActiveFilters && (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchQuery('');
                      setSelectedSpecialty('All');
                    }}
                  >
                    <Text style={styles.resetTxt}>Reset</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {specializations.length > 2 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {specializations.map((spec) => {
                  const active = selectedSpecialty === spec;
                  return (
                    <TouchableOpacity
                      key={spec}
                      onPress={() => setSelectedSpecialty(spec)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
                        {spec}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {isLoading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.forestPrimary} />
              <Text style={styles.loadingTxt}>Loading featured doctors...</Text>
            </View>
          ) : filteredDoctors.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Stethoscope size={28} color={colors.forestPrimary} />
              </View>
              <Text style={styles.emptyTitle}>
                {hasActiveFilters
                  ? 'No matching featured doctors found'
                  : 'No featured doctors available right now'}
              </Text>
              <Text style={styles.emptySub}>
                {hasActiveFilters
                  ? 'Try clearing your search or specialization filter, or browse our full directory.'
                  : 'Explore all verified specialists in our doctors directory.'}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/doctors')}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnTxt}>Browse All Doctors</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.cardsGrid}>
              {filteredDoctors.map((doc) => (
                <DoctorCard
                  key={doc.id}
                  doctor={doc}
                  cardWidth={gridCardWidth}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surfaceBg,
  },
  headerBand: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2ECE5',
    gap: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  backPillTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  secondaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EAF6ED',
    borderWidth: 1,
    borderColor: '#C5E3CF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  secondaryPillTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#F0F9F3',
    borderWidth: 1,
    borderColor: '#C5E3CF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  eyebrowTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.forestDeep,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#C5E3CF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 4,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.forestPrimary,
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  body: {
    paddingTop: 14,
    gap: 14,
  },
  toolbarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EAD9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: colors.forestDeep,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countTxt: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  countBold: {
    fontWeight: '800',
    color: colors.forestDark,
  },
  resetTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestPrimary,
    textDecorationLine: 'underline',
  },
  chipsRow: {
    gap: 8,
    paddingTop: 4,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#DCEBE1',
  },
  chipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  chipTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  chipTxtActive: {
    color: '#FFFFFF',
  },
  loadingWrap: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 10,
  },
  loadingTxt: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCEBE1',
    gap: 8,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#F0F9F3',
    borderWidth: 1,
    borderColor: '#C5E3CF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBtnTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});

