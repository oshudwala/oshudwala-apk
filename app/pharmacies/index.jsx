import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Search,
  X,
  Building2,
  MapPin,
  Phone,
  Star,
  Clock,
  ShieldCheck,
  Stethoscope,
  ChevronRight,
  FileUp,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import useLanguageStore from '../../src/store/useLanguageStore';
import TopCropImage from '../../src/components/common/TopCropImage';
import { openClinicCall, openClinicMap } from '../../src/utils/clinicActions';

const FACILITY_TYPES = ['All', 'PharmacyHub', 'With Clinic', 'Pharmacies'];

export default function AllPharmaciesScreen() {
  const router = useRouter();
  const { initialFilter } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, isBengali } = useLanguageStore();

  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState(
    FACILITY_TYPES.includes(initialFilter)
      ? initialFilter
      : initialFilter === 'Clinics with Chambers'
      ? 'With Clinic'
      : 'All'
  );

  useEffect(() => {
    if (FACILITY_TYPES.includes(initialFilter)) {
      setSelectedType(initialFilter);
    } else if (initialFilter === 'Clinics with Chambers') {
      setSelectedType('With Clinic');
    }
  }, [initialFilter]);

  const fetchFacilities = useCallback(async () => {
    try {
      const list = await pharmacyService.getPharmacies({ search: search.trim() });
      const sorted = (Array.isArray(list) ? list : []).sort((a, b) => {
        if (a.isPrimary && !b.isPrimary) return -1;
        if (!a.isPrimary && b.isPrimary) return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
      setFacilities(sorted);
    } catch (e) {
      console.warn('Error fetching facilities:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    fetchFacilities();
  }, [fetchFacilities]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFacilities();
  };

  const filtered = facilities.filter((fac) => {
    if (selectedType === 'PharmacyHub') {
      return Boolean(fac.isPrimary);
    }
    if (selectedType === 'With Clinic') {
      return fac.hasClinicService || (fac.doctorsCount && fac.doctorsCount > 0);
    }
    if (selectedType === 'Pharmacies') {
      return fac.hasMedicineService !== false;
    }
    return true;
  });

  const handleCall = (phone) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`);
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />

      {/* Top Header with Back Navigation */}
      <View
        style={[
          styles.headerBar,
          { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 28 : 12) + 6 },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeft size={20} color={colors.forestDark} />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>
            {t('all_clinics_title', 'Partner Clinics & Pharmacies')}
          </Text>
          <Text style={styles.headerSubtitle}>
            {t(
              'all_clinics_sub',
              'Explore verified healthcare centres, diagnostic hubs & pharmacies'
            )}
          </Text>
        </View>
      </View>

      {/* Search Input Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.forestPrimary} />
          <TextInput
            style={styles.searchInput}
            placeholder={t(
              'search_clinics_placeholder',
              'Search clinic or pharmacy by name, location...'
            )}
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Facility Type Filter Pills */}
      <View style={styles.typeFilterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeFilterScroll}
        >
          {FACILITY_TYPES.map((type) => {
            const isActive = selectedType === type;
            return (
              <TouchableOpacity
                key={type}
                activeOpacity={0.8}
                onPress={() => setSelectedType(type)}
                style={[
                  styles.filterPill,
                  isActive && styles.filterPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isActive && styles.filterPillTextActive,
                  ]}
                >
                  {type === 'All' ? t('filter_all', 'All') : type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Facilities List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom + 40, 60) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.forestPrimary} />
            <Text style={styles.loadingText}>Loading partner clinics & pharmacies...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Building2 size={36} color={colors.forestPrimary} />
            </View>
            <Text style={styles.emptyTitle}>
              {t('no_clinics_found', 'No clinics or pharmacies found')}
            </Text>
            <Text style={styles.emptySubtitle}>
              Try searching with another neighborhood or selecting &quot;All&quot; filter.
            </Text>
          </View>
        ) : (
          filtered.map((item) => {
            const hasChambers = item.hasClinicService || (item.doctorsCount && item.doctorsCount > 0);
            return (
              <View key={item.id} style={styles.facilityCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.facilityImage}>
                    {item.image || item.logoUrl ? (
                      <TopCropImage
                        source={{ uri: item.image || item.logoUrl }}
                        style={{ width: '100%', height: '100%' }}
                      />
                    ) : (
                      <View
                        style={{
                          flex: 1,
                          backgroundColor: '#EAF6ED',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Building2 size={24} color={colors.forestPrimary} />
                      </View>
                    )}
                  </View>

                  <View style={styles.facilityInfoCol}>
                    <View style={styles.titleBadgeRow}>
                      <Text style={styles.facilityName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {item.isPrimary && (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 3,
                            backgroundColor: '#ECFDF5',
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 6,
                            borderWidth: 1,
                            borderColor: '#A7F3D0',
                          }}
                        >
                          <ShieldCheck size={10} color={colors.forestPrimary} />
                          <Text style={{ fontSize: 9.5, fontWeight: '800', color: colors.forestDark }}>
                            Hub
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.metaRow}>
                      {item.rating ? (
                        <View style={styles.ratingBadge}>
                          <Star size={11} color="#D97706" fill="#D97706" />
                          <Text style={styles.ratingText}>{item.rating}</Text>
                        </View>
                      ) : null}

                      {hasChambers && item.doctorsCount > 0 && (
                        <View style={styles.chambersBadge}>
                          <Stethoscope size={11} color={colors.forestPrimary} />
                          <Text style={styles.chambersText}>
                            {item.chamberCount || `${item.doctorsCount} Chambers`}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {/* Direct Call & Map Buttons */}
                <View style={styles.contactButtonsRow}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openClinicCall(item)}
                    style={[styles.contactActionBtn, styles.contactCallBtn]}
                  >
                    <Phone size={12} color={colors.forestPrimary} />
                    <Text style={styles.contactCallTxt}>{t('call', 'Call')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => openClinicMap(item)}
                    style={[styles.contactActionBtn, styles.contactMapBtn]}
                  >
                    <MapPin size={12} color="#0369A1" />
                    <Text style={styles.contactMapTxt}>{t('map', 'Map')}</Text>
                  </TouchableOpacity>
                </View>

                {/* Footer Actions */}
                <View style={styles.cardFooter}>
                  <View style={styles.timingCol}>
                    {!!item.timing && (
                      <View style={styles.timingRow}>
                        <Clock size={11} color={colors.textSecondary} />
                        <Text style={styles.timingText}>{item.timing}</Text>
                      </View>
                    )}
                    <Text style={styles.deliveryBadgeText}>✓ {t('delivery_available', 'Delivery Available')}</Text>
                  </View>

                  <View style={styles.footerBtnsGroup}>

                    {item.hasMedicineService !== false && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() =>
                          router.push({
                            pathname: '/upload-prescription',
                            params: { pharmacyId: item.id, pharmacyName: item.name },
                          })
                        }
                        style={[
                          styles.viewChamberBtn,
                          { backgroundColor: colors.forestPrimary },
                        ]}
                      >
                        <FileUp size={12} color="#FFFFFF" />
                        <Text style={styles.viewChamberBtnText}>Upload Rx</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push({
                          pathname: '/pharmacies/[id]',
                          params: { id: item.id },
                        })
                      }
                      style={[
                        styles.viewChamberBtn,
                        { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' },
                      ]}
                    >
                      <Text style={[styles.viewChamberBtnText, { color: colors.forestDark }]}>
                        {t('view_pharmacy', 'Details')}
                      </Text>
                      <ChevronRight size={13} color={colors.forestDark} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFCFA',
  },
  headerBar: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
    gap: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  searchSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.textMain,
    padding: 0,
  },
  typeFilterSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
  },
  typeFilterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 10,
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  facilityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    gap: 12,
  },
  facilityImage: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#E7F4EB',
  },
  facilityInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  facilityName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
    flex: 1,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  addressText: {
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  reviewCount: {
    fontSize: 10,
    color: colors.textMuted,
  },
  chambersBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  chambersText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  contactButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  contactActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  contactCallBtn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  contactCallTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestDark,
  },
  contactMapBtn: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  contactMapTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0369A1',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
  },
  timingCol: {
    flex: 1,
  },
  timingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timingText: {
    fontSize: 10,
    color: colors.textSecondary,
  },
  deliveryBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.forestPrimary,
    marginTop: 2,
  },
  footerBtnsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E7F4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewChamberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  viewChamberBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

