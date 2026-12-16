import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Star,
  MapPin,
  Clock,
  ShieldCheck,
  Zap,
  FileText,
  Plus,
  Check,
  Building2,
  Stethoscope,
  Calendar,
  Phone,
  AlertCircle,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import Header from '../../src/components/common/Header';
import TopCropImage from '../../src/components/common/TopCropImage';
import { pharmacyService } from '../../src/services/api/pharmacyService';
import { productService } from '../../src/services/api/productService';
import { extractSpecializationNames } from '../../src/services/api/doctorService';
import useCartStore from '../../src/store/useCartStore';
import { openClinicCall, openClinicMap } from '../../src/utils/clinicActions';

export default function PharmacyDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems } = useCartStore();

  const [pharmacy, setPharmacy] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      pharmacyService.getPharmacyById(id).catch(() => null),
      productService.getProducts({ limit: 40 }).catch(() => ({ products: [] })),
    ])
      .then(([pharm, prodRes]) => {
        setPharmacy(pharm || null);
        setProducts(Array.isArray(prodRes?.products) ? prodRes.products : []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={styles.stateCenter}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
          <Text style={styles.stateText}>Loading facility details...</Text>
        </View>
      </View>
    );
  }

  if (!pharmacy) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={styles.stateCenter}>
          <AlertCircle size={38} color="#DC2626" />
          <Text style={styles.stateHeading}>Facility Not Found</Text>
          <Text style={styles.stateText}>This clinic or pharmacy could not be loaded.</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.fallbackBackBtn}>
            <Text style={styles.fallbackBackText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const clinicDoctors = Array.isArray(pharmacy.doctors) ? pharmacy.doctors : [];

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 30 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        {/* Pharmacy / Clinic Banner Card */}
        <View style={styles.bannerCard}>
          <View style={styles.pharmacyImageBox}>
            {pharmacy.image ? (
              <TopCropImage
                source={{ uri: pharmacy.image }}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <View style={styles.pharmacyImageFallback}>
                <Building2 size={42} color={colors.forestPrimary} />
              </View>
            )}
          </View>

          <View style={styles.pharmacyDetails}>
            <Text style={styles.pharmacyName}>{pharmacy.name}</Text>

            <View style={styles.ratingRow}>
              {pharmacy.rating ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Star size={13} color="#F59E0B" fill="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {pharmacy.rating}
                    {pharmacy.reviewCount ? ` (${pharmacy.reviewCount})` : ''}
                  </Text>
                </View>
              ) : null}

              {pharmacy.isPrimary && (
                <View style={styles.deliveryBadge}>
                  <ShieldCheck size={11} color={colors.forestPrimary} />
                  <Text style={styles.deliveryText}>Primary Hub</Text>
                </View>
              )}

              {pharmacy.hasMedicineService !== false && (
                <View style={styles.deliveryBadge}>
                  <Zap size={11} color={colors.forestPrimary} />
                  <Text style={styles.deliveryText}>Delivery Available</Text>
                </View>
              )}
            </View>

            {!!pharmacy.operatingHours && (
              <View style={styles.metaRow}>
                <Clock size={13} color={colors.textSecondary} />
                <Text style={styles.metaText}>{pharmacy.operatingHours}</Text>
              </View>
            )}

            <View style={styles.contactBtnRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => openClinicCall(pharmacy)}
                style={[styles.contactBtn, styles.callChipBtn]}
              >
                <Phone size={13} color={colors.forestPrimary} />
                <Text style={styles.callChipTxt}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => openClinicMap(pharmacy)}
                style={[styles.contactBtn, styles.mapChipBtn]}
              >
                <MapPin size={13} color="#0369A1" />
                <Text style={styles.mapChipTxt}>Map</Text>
              </TouchableOpacity>
            </View>

            {!!pharmacy.licenseNumber && (
              <View style={styles.licenseBadge}>
                <ShieldCheck size={12} color={colors.forestPrimary} />
                <Text style={styles.licenseText}>License: {pharmacy.licenseNumber}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Direct Action: Upload Prescription for this Pharmacy */}
        {pharmacy.hasMedicineService !== false && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              router.push({
                pathname: '/upload-prescription',
                params: { pharmacyId: pharmacy.id, pharmacyName: pharmacy.name },
              })
            }
            style={styles.rxActionCard}
          >
            <View style={styles.rxIconCircle}>
              <FileText size={20} color={colors.forestPrimary} />
            </View>
            <View style={styles.rxTextGroup}>
              <Text style={styles.rxTitle}>Send Prescription to {pharmacy.name}</Text>
              <Text style={styles.rxSub}>
                Our registered pharmacists will verify, dispense, and deliver your medicines.
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Consultation Chambers & Doctors Section */}
        {clinicDoctors.length > 0 && (
          <View style={styles.inventorySection}>
            <Text style={styles.inventoryHeading}>
              Specialist Doctors & Chambers ({clinicDoctors.length})
            </Text>
            {clinicDoctors.map((pd, idx) => {
              const docObj = pd.doctor || pd;
              const docId = docObj?.id || pd.doctorId;
              const specs = extractSpecializationNames(docObj).join(', ');
              const fee =
                pd.consultationFeePaise != null
                  ? Math.round(Number(pd.consultationFeePaise) / 100)
                  : null;
              return (
                <View key={pd.id || docId || idx} style={styles.doctorRow}>
                  <View style={styles.docThumbBox}>
                    <Stethoscope size={20} color={colors.forestPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prodName} numberOfLines={1}>
                      {docObj?.fullName || docObj?.name || 'Specialist Doctor'}
                    </Text>
                    <Text style={styles.genericName} numberOfLines={1}>
                      {specs}
                    </Text>
                    {fee != null && (
                      <Text style={styles.prodPrice}>Fee: ₹{fee}</Text>
                    )}
                  </View>
                  {docId && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push({
                          pathname: '/doctors/[id]',
                          params: { id: docId },
                        })
                      }
                      style={styles.bookDocBtn}
                    >
                      <Calendar size={13} color="#FFFFFF" />
                      <Text style={styles.bookDocText}>Book</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Available Inventory Section */}
        {pharmacy.hasMedicineService !== false && products.length > 0 && (
          <View style={styles.inventorySection}>
            <Text style={styles.inventoryHeading}>Available Medicines</Text>
            {products.map((item) => {
              const inCart = cartItems.some((ci) => ci.id === item.id);
              const price = item.discountPrice || item.price || 0;
              return (
                <View key={item.id} style={styles.productRow}>
                  <View style={styles.productInfo}>
                    <Text style={styles.prodName}>{item.name}</Text>
                    {!!item.genericName && (
                      <Text style={styles.genericName}>{item.genericName}</Text>
                    )}
                    <Text style={styles.prodPrice}>
                      {price > 0 ? `₹${price}` : 'MRP'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => addItem(item, 1)}
                    style={[styles.addBtn, inCart && styles.addBtnInCart]}
                  >
                    {inCart ? (
                      <Check size={16} color="#FFFFFF" />
                    ) : (
                      <Plus size={16} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  stateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: colors.surfaceBg,
  },
  stateHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
  },
  stateText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fallbackBackBtn: {
    marginTop: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  fallbackBackText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: colors.surfaceBg,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  bannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  pharmacyImageBox: {
    width: '100%',
    height: 165,
    backgroundColor: '#EAF6ED',
  },
  pharmacyImageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pharmacyDetails: {
    padding: 16,
  },
  pharmacyName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMain,
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  deliveryText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  phoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 8,
  },
  phoneChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  contactBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  callChipBtn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  callChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  mapChipBtn: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  mapChipTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369A1',
  },
  licenseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  licenseText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  rxActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintLight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C6E5D4',
    marginBottom: 16,
    gap: 12,
  },
  rxIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rxTextGroup: {
    flex: 1,
  },
  rxTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 2,
  },
  rxSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 15,
  },
  inventorySection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  inventoryHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 10,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  docThumbBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EAF6ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bookDocText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  productRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  productInfo: {
    flex: 1,
  },
  prodName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forestDark,
  },
  genericName: {
    fontSize: 11.5,
    color: colors.forestPrimary,
    marginTop: 1,
  },
  prodPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    marginTop: 3,
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnInCart: {
    backgroundColor: '#16875B',
  },
});
