import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import SearchBar from '../../src/components/common/SearchBar';
import PromotionalCarousel from '../../src/components/patient/PromotionalCarousel';
import OrderingOptions from '../../src/components/patient/OrderingOptions';
import FloatingOrderBar from '../../src/components/common/FloatingOrderBar';
import DoctorsAndClinicsDirectory from '../../src/components/home/DoctorsAndClinicsDirectory';
import DoctorCard from '../../src/components/patient/DoctorCard';
import PharmacyCard from '../../src/components/patient/PharmacyCard';
import CategoryGrid from '../../src/components/patient/CategoryGrid';
import HowItWorks from '../../src/components/patient/HowItWorks';
import WhyChooseUs from '../../src/components/patient/WhyChooseUs';
import FaqAccordion from '../../src/components/patient/FaqAccordion';
import { doctorService } from '../../src/services/api/doctorService';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import { promotionService } from '../../src/services/api/promotionService';
import { categoryService } from '../../src/services/api/categoryService';
import useLanguageStore from '../../src/store/useLanguageStore';

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useLanguageStore();

  const [banners, setBanners] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);

  const handleScroll = (event) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    if (offsetY > 150 && !isScrolled) {
      setIsScrolled(true);
    } else if (offsetY <= 150 && isScrolled) {
      setIsScrolled(false);
    }
  };

  const loadData = async () => {
    try {
      const [promos, docList, clinicList, pharmList, catList] = await Promise.all([
        promotionService.getPublicPromotions('HOME_TOP'),
        doctorService.getFeaturedDoctors(),
        pharmacyService.getFeaturedClinics(),
        pharmacyService.getFeaturedPharmacies(),
        categoryService.getCategories(),
      ]);

      setBanners(promos || []);
      setDoctors(docList || []);
      setClinics(clinicList || []);
      setPharmacies(pharmList || []);
      setCategories(catList || []);
    } catch (e) {
      console.warn('Error loading home data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      {/* Sticky Top Header */}
      <Header />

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
        {/* SECTION 1 — SEARCH BAR */}
        <SearchBar
          autoNavigate
          placeholder={t('search_placeholder', 'Search medicines, doctors, pharmacies...')}
        />

        {/* SECTION 2 — PROMOTIONAL CAROUSEL (NO DEMO DATA, SKELETON ON LOAD) */}
        <PromotionalCarousel banners={banners} isLoading={isLoading} />

        {/* SECTION 3 — GET YOUR MEDICINES VIA (PRESCRIPTION, WHATSAPP, CALL) */}
        <OrderingOptions />

        {/* SECTION 3.5 — REGISTERED DIRECTORY CARDS (FIND DOCTORS & EXPLORE CLINICS) */}
        <DoctorsAndClinicsDirectory />

        {/* SECTION 4 — FEATURED DOCTORS (REAL BACKEND DATA ONLY - NO DEMO PLACEHOLDERS) */}
        {doctors.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionHeading}>
                  {t('featured_doctors', 'Featured Doctors')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t('featured_doctors_sub', 'Consult experienced doctors for better care')}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => router.push('/(patient)/doctors/index')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>{t('view_all', 'View All')}</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCardList}
            >
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 4.5 — FEATURED CLINICS (REAL BACKEND DATA ONLY - NO DEMO PLACEHOLDERS) */}
        {clinics.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionHeading}>
                  {t('featured_clinics', 'Featured Clinics')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t(
                    'featured_clinics_sub',
                    'Visit trusted polyclinics and diagnostic chambers near you'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => router.push('/(patient)/pharmacies/index')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>{t('view_all', 'View All')}</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCardList}
            >
              {clinics.map((clinic) => (
                <PharmacyCard key={clinic.id} pharmacy={clinic} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 5 — FEATURED PHARMACIES (REAL BACKEND DATA ONLY) */}
        {pharmacies.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionHeading}>
                  {t('featured_pharmacies', 'Featured Pharmacies')}
                </Text>
                <Text style={styles.sectionSub}>
                  {t(
                    'featured_pharmacies_sub',
                    'Order medicines directly from licensed partner pharmacies'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => router.push('/(patient)/pharmacies/index')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>{t('view_all', 'View All')}</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalCardList}
            >
              {pharmacies.map((pharmacy) => (
                <PharmacyCard key={pharmacy.id} pharmacy={pharmacy} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* SECTION 6 — MEDICINE CATEGORIES (REAL BACKEND DATA ONLY) */}
        {categories.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionHeading}>
                  {t('categories', 'Categories')}
                </Text>
                <Text style={styles.sectionSub}>Explore medicines & wellness essentials</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => router.push('/(patient)/shop')}
                style={styles.viewAllBtn}
              >
                <Text style={styles.viewAllText}>{t('view_all', 'View All')}</Text>
                <ArrowRight size={13} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
            <CategoryGrid categories={categories} />
          </View>
        )}


        {/* SECTION 8 — WHY CHOOSE OSHUD WALA */}
        <WhyChooseUs />

        {/* SECTION 9 — FREQUENTLY ASKED QUESTIONS */}
        <FaqAccordion />

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Persistent Quick Ordering Bar on Scroll */}
      <FloatingOrderBar visible={isScrolled} />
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
    paddingBottom: 110,
  },
  sectionContainer: {
    marginVertical: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDeep,
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  horizontalCardList: {
    paddingHorizontal: 16,
  },
  bottomSpacer: {
    height: 20,
  },
});
