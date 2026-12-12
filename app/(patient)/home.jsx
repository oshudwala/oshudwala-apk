import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ArrowRight, Building2, ShieldCheck, Stethoscope, PackageCheck, X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import TopSearchBar from '../../src/components/home/TopSearchBar';
import PromotionalCarousel from '../../src/components/patient/PromotionalCarousel';
import OrderingOptions from '../../src/components/patient/OrderingOptions';
import DoctorsAndClinicsDirectory from '../../src/components/home/DoctorsAndClinicsDirectory';
import DoctorCard from '../../src/components/patient/DoctorCard';
import ClinicCard from '../../src/components/patient/ClinicCard';
import PharmacyCard from '../../src/components/patient/PharmacyCard';
import CategoryGrid from '../../src/components/patient/CategoryGrid';
import { doctorService } from '../../src/services/api/doctorService';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import { promotionService } from '../../src/services/api/promotionService';
import { categoryService } from '../../src/services/api/categoryService';
import useLanguageStore from '../../src/store/useLanguageStore';

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useLanguageStore();

  const [banners, setBanners] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [allPharmacies, setAllPharmacies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryItemsMap, setCategoryItemsMap] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [orderChannelsBottomY, setOrderChannelsBottomY] = useState(380);
  const [showStickyQuickActions, setShowStickyQuickActions] = useState(false);
  const [legalModal, setLegalModal] = useState(null); // 'privacy' | 'terms' | null

  const isTablet = width >= 640;
  const padX = isTablet ? 20 : 12;

  const loadData = useCallback(async () => {
    try {
      const [promos, docList, clinicList, pharmList, allPharmList, catList, catItems] =
        await Promise.all([
          promotionService.getPublicPromotions('HOME_TOP'),
          doctorService.getFeaturedDoctors(),
          pharmacyService.getFeaturedClinics(),
          pharmacyService.getFeaturedPharmacies(),
          pharmacyService.getPharmacies(),
          categoryService.getCategories(),
          categoryService.getCategoryItems(),
        ]);

      setBanners(promos || []);
      setDoctors(docList || []);
      setClinics(clinicList || []);
      setPharmacies(pharmList || []);
      const activeAllPharmacies = (Array.isArray(allPharmList) ? allPharmList : [])
        .filter((p) => Boolean(p && p.id && (p.hasMedicineService !== false || p.isPrimary)))
        .sort((a, b) => {
          if (a.isPrimary && !b.isPrimary) return -1;
          if (!a.isPrimary && b.isPrimary) return 1;
          return (a.name || '').localeCompare(b.name || '');
        });
      setAllPharmacies(activeAllPharmacies);
      setCategories(catList || []);
      setCategoryItemsMap(catItems || {});
    } catch (e) {
      console.warn('Error loading home data:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleScroll = (event) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const shouldShow = offsetY > Math.max(180, orderChannelsBottomY - 40);
    if (shouldShow !== showStickyQuickActions) {
      setShowStickyQuickActions(shouldShow);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />

      {/* Sticky Top Header */}
      <Header />

      {/* SECTION 1 — Sticky Sleek Search Bar, Cart Pill & Sticky Quick Actions */}
      <TopSearchBar
        showStickyQuickActions={showStickyQuickActions}
        onOpenPrescription={() => router.push('/upload-prescription')}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        {/* SECTION 2 — PROMOTIONAL BANNER (REAL BACKEND BANNERS + SKELETON) */}
        <PromotionalCarousel
          banners={banners}
          isLoading={isLoading}
          onOpenPrescription={() => router.push('/upload-prescription')}
        />

        {/* SECTION 3 — GET YOUR MEDICINES VIA (Add Prescription + Call + WhatsApp) */}
        <View
          onLayout={(e) => {
            const { y, height } = e.nativeEvent.layout;
            setOrderChannelsBottomY(y + height);
          }}
        >
          <OrderingOptions
            onOpenPrescription={() =>
              router.push('/upload-prescription')
            }
          />
        </View>

        {/* SECTION 3.5 — REGISTERED DIRECTORY CARDS (Find Doctors & Find Clinics) */}
        <DoctorsAndClinicsDirectory />

        {/* SECTION 4 — FEATURED DOCTORS (View All -> FeaturedDoctorsPage) */}
        {doctors.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={[styles.sectionHeader, { paddingHorizontal: padX }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.eyebrowRow}>
                  <Stethoscope size={11} color={colors.forestPrimary} />
                  <Text style={styles.eyebrowTxt}>Verified Specialists</Text>
                </View>
                <Text style={[styles.sectionHeading, isTablet && { fontSize: 20 }]}>
                  {t('featured_doctors', 'Featured Doctors')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t(
                    'featured_doctors_subtitle',
                    'Consult experienced doctors for better care'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/featured-doctors')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>
                  {t('view_all', 'View All')}
                </Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: padX, paddingVertical: 4 }}
            >
              {doctors.map((doctor) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  cardWidth={isTablet ? 260 : Math.min(228, width * 0.62)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 4.5 — FEATURED CLINICS (View All -> FeaturedClinicsPage) */}
        {clinics.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={[styles.sectionHeader, { paddingHorizontal: padX }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.eyebrowRow}>
                  <Building2 size={12} color={colors.forestPrimary} />
                  <Text style={styles.eyebrowTxt}>Chambers & Healthcare Desks</Text>
                </View>
                <Text style={[styles.sectionHeading, isTablet && { fontSize: 20 }]}>
                  {t('featured_clinics', 'Featured Clinics')}
                </Text>
                {isTablet && (
                  <Text style={styles.sectionSub}>
                    {t(
                      'featured_clinics_subtitle',
                      'Certified partner clinics offering in-person consultations with live token tracking'
                    )}
                  </Text>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/featured-clinics')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>
                  {t('view_all', 'View All')}
                </Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: padX, paddingVertical: 4 }}
            >
              {clinics.map((clinic) => (
                <ClinicCard
                  key={clinic.id}
                  clinic={clinic}
                  cardWidth={isTablet ? 300 : Math.min(272, width * 0.75)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 5 — FEATURED PHARMACIES */}
        {pharmacies.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={[styles.sectionHeader, { paddingHorizontal: padX }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.eyebrowRow}>
                  <ShieldCheck size={11} color={colors.forestPrimary} />
                  <Text style={styles.eyebrowTxt}>Partner Dispensaries</Text>
                </View>
                <Text style={[styles.sectionHeading, isTablet && { fontSize: 20 }]}>
                  {t('featured_pharmacies', 'Featured Pharmacies')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t(
                    'featured_pharmacies_subtitle',
                    'Trusted, certified partner pharmacies delivering near you'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/pharmacies')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>
                  {t('view_all', 'View All')}
                </Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: padX, paddingVertical: 4 }}
            >
              {pharmacies.map((pharmacy) => (
                <PharmacyCard
                  key={pharmacy.id}
                  pharmacy={pharmacy}
                  cardWidth={isTablet ? 250 : Math.min(218, width * 0.6)}
                  onUploadPrescription={(pharm) =>
                    router.push({
                      pathname: '/upload-prescription',
                      params: { pharmacyId: pharm.id, pharmacyName: pharm.name },
                    })
                  }
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 5.5 — ALL PHARMACIES (PharmacyHub + Verified Network with per-pharmacy Upload Rx) */}
        {allPharmacies.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={[styles.sectionHeader, { paddingHorizontal: padX }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.eyebrowRow}>
                  <PackageCheck size={11} color={colors.forestPrimary} />
                  <Text style={styles.eyebrowTxt}>Verified Pharmacy Network</Text>
                </View>
                <Text style={[styles.sectionHeading, isTablet && { fontSize: 20 }]}>
                  {t('all_pharmacies', 'All Pharmacies')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t(
                    'all_pharmacies_subtitle',
                    'Upload your prescription directly to your preferred pharmacy'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/pharmacies')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>
                  {t('view_all', 'View All')}
                </Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: padX, paddingVertical: 4 }}
            >
              {allPharmacies.map((pharmacy) => (
                <PharmacyCard
                  key={pharmacy.id}
                  pharmacy={pharmacy}
                  cardWidth={isTablet ? 255 : Math.min(226, width * 0.62)}
                  onUploadPrescription={(pharm) =>
                    router.push({
                      pathname: '/upload-prescription',
                      params: { pharmacyId: pharm.id, pharmacyName: pharm.name },
                    })
                  }
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 6 — CATEGORIES (Tabs + Curated Item Grid) */}
        <CategoryGrid
          categories={categories}
          categoryItemsMap={categoryItemsMap}
        />

        {/* SECTION 10 — HEALTHCARE SAFETY & LEGAL COMPLIANCE BAR */}
        <View style={{ paddingHorizontal: padX, marginTop: 10 }}>
          <View style={styles.safetyCard}>
            <View style={styles.safetyGlowCircle} />
            <View style={styles.safetyTopRow}>
              <View style={styles.safetyIconBox}>
                <ShieldCheck size={22} color="#FDE68A" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.safetyOverline}>OSHUD WALA TRUST GUARANTEE</Text>
                <Text style={styles.safetyTitle}>
                  {t(
                    'safety_title',
                    'Certified Patient Safety & Data Confidentiality'
                  )}
                </Text>
                <Text style={styles.safetyDesc}>
                  {t(
                    'safety_desc',
                    'Every prescription is verified by registered pharmacists. Medical consultations and deliveries follow official privacy safeguards.'
                  )}
                </Text>
              </View>
            </View>

            <View style={styles.safetyActions}>
              <TouchableOpacity
                onPress={() => router.push('/privacy-policy')}
                style={styles.policyBtnLight}
              >
                <Text style={styles.policyBtnLightTxt}>
                  {t('privacy_policy', 'Privacy Policy')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/terms-conditions')}
                style={styles.policyBtnDark}
              >
                <Text style={styles.policyBtnDarkTxt}>
                  {t('terms_conditions', 'Terms & Conditions')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Legal Policy Info Modal */}
      <Modal
        visible={Boolean(legalModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setLegalModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : 'Terms & Conditions'}
              </Text>
              <TouchableOpacity onPress={() => setLegalModal(null)}>
                <X size={20} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              <Text style={styles.modalText}>
                {legalModal === 'privacy'
                  ? 'Oshud Wala encrypts patient prescriptions, phone numbers, delivery addresses, and consultation records. Access to uploaded prescriptions is strictly limited to licensed verifying pharmacists and assigned delivery personnel fulfilling your order.'
                  : 'Medicine orders containing Schedule H or Rx drugs require a valid practitioner prescription verified by a licensed pharmacist before dispatch. Consultation tokens follow chamber queue sequencing managed by the host clinic.'}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    backgroundColor: colors.surfaceBg,
    paddingBottom: 24,
  },
  sectionContainer: {
    marginVertical: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  eyebrowTxt: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.forestPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDark,
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 2,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E7F4EB',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#C5E4D0',
  },
  viewAllText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  safetyCard: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.forestDark,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    shadowColor: colors.forestDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  safetyGlowCircle: {
    position: 'absolute',
    right: -35,
    top: -35,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(110, 231, 183, 0.1)',
  },
  safetyTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  safetyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  safetyOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  safetyTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  safetyDesc: {
    fontSize: 11.5,
    color: '#D1FAE5',
    lineHeight: 16.5,
    marginTop: 3,
  },
  safetyActions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
  },
  policyBtnLight: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 11,
  },
  policyBtnLightTxt: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  policyBtnDark: {
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 11,
  },
  policyBtnDarkTxt: {
    fontSize: 11.5,
    fontWeight: '900',
    color: colors.forestDark,
  },
  bottomSpacer: {
    height: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  modalText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
});
