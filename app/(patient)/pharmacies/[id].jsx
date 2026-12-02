import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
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
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { pharmacyService } from '../../../src/services/api/pharmacyService';
import { productService } from '../../../src/services/api/productService';
import useCartStore from '../../../src/store/useCartStore';

export default function PharmacyDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems } = useCartStore();

  const [pharmacy, setPharmacy] = useState(null);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    pharmacyService.getPharmacyById(id).then(setPharmacy);
    productService.getProducts().then((res) => setProducts(res.products || []));
  }, [id]);

  if (!pharmacy) return null;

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

        {/* Pharmacy Banner Card */}
        <View style={styles.bannerCard}>
          <Image source={{ uri: pharmacy.image }} style={styles.pharmacyImage} />
          <View style={styles.pharmacyDetails}>
            <Text style={styles.pharmacyName}>{pharmacy.name}</Text>
            <View style={styles.ratingRow}>
              <Star size={13} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.ratingText}>
                {pharmacy.rating} ({pharmacy.reviewCount}+ ratings)
              </Text>
              <View style={styles.deliveryBadge}>
                <Zap size={11} color={colors.forestPrimary} />
                <Text style={styles.deliveryText}>Delivery Available</Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <MapPin size={13} color={colors.textSecondary} />
              <Text style={styles.metaText}>{pharmacy.address} ({pharmacy.distanceKm} km)</Text>
            </View>

            <View style={styles.metaRow}>
              <Clock size={13} color={colors.textSecondary} />
              <Text style={styles.metaText}>{pharmacy.operatingHours}</Text>
            </View>

            <View style={styles.licenseBadge}>
              <ShieldCheck size={12} color={colors.forestPrimary} />
              <Text style={styles.licenseText}>DGDA License: {pharmacy.licenseNumber}</Text>
            </View>
          </View>
        </View>

        {/* Direct Action: Upload Prescription for this Pharmacy */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/(patient)/prescriptions/upload')}
          style={styles.rxActionCard}
        >
          <View style={styles.rxIconCircle}>
            <FileText size={20} color={colors.forestPrimary} />
          </View>
          <View style={styles.rxTextGroup}>
            <Text style={styles.rxTitle}>Send Prescription to {pharmacy.name}</Text>
            <Text style={styles.rxSub}>Our registered pharmacists will dispense and deliver your medicines.</Text>
          </View>
        </TouchableOpacity>

        {/* Available Inventory Section */}
        <View style={styles.inventorySection}>
          <Text style={styles.inventoryHeading}>In-Stock Medications</Text>
          {products.map((item) => {
            const inCart = cartItems.some((ci) => ci.id === item.id);
            return (
              <View key={item.id} style={styles.productRow}>
                <View style={styles.productInfo}>
                  <Text style={styles.prodName}>{item.name}</Text>
                  <Text style={styles.genericName}>{item.genericName}</Text>
                  <Text style={styles.prodPrice}>₹{item.discountPrice || item.price}</Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => addItem(item, 1)}
                  style={[styles.addBtn, inCart && styles.addBtnInCart]}
                >
                  {inCart ? <Check size={16} color="#FFFFFF" /> : <Plus size={16} color="#FFFFFF" />}
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
  pharmacyImage: {
    width: '100%',
    height: 140,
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
    marginLeft: 6,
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
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 2,
  },
  rxSub: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 14,
  },
  inventorySection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
  },
  inventoryHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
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
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  genericName: {
    fontSize: 11,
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
