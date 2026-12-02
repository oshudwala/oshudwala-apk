import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Minus,
  ShoppingBag,
  Check,
  Info,
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { productService } from '../../../src/services/api/productService';
import useCartStore from '../../../src/store/useCartStore';

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems } = useCartStore();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [addedAnimation, setAddedAnimation] = useState(false);

  useEffect(() => {
    productService.getProductById(id).then(setProduct);
  }, [id]);

  if (!product) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.forestPrimary} />
        </View>
      </View>
    );
  }

  const handleAddToCart = () => {
    addItem(product, quantity);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1500);
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Back Link */}
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backButtonText}>Back to Medicines</Text>
        </TouchableOpacity>

        {/* Hero Card */}
        <View style={styles.heroCard}>
          {/* Prescription Requirement Badge */}
          <View style={styles.badgeRow}>
            {product.prescriptionRequired ? (
              <View style={styles.rxBadge}>
                <ShieldAlert size={14} color="#D97706" />
                <Text style={styles.rxBadgeText}>Prescription Required</Text>
              </View>
            ) : (
              <View style={styles.otcBadge}>
                <ShieldCheck size={14} color={colors.forestPrimary} />
                <Text style={styles.otcBadgeText}>Over The Counter (OTC)</Text>
              </View>
            )}

            <View style={styles.stockBadge}>
              <Text style={styles.stockBadgeText}>In Stock</Text>
            </View>
          </View>

          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.genericName}>{product.genericName}</Text>
          <Text style={styles.manufacturer}>{product.manufacturer}</Text>
          <Text style={styles.packaging}>{product.unit}</Text>

          {/* Price Box */}
          <View style={styles.priceContainer}>
            <View>
              <Text style={styles.currentPrice}>₹{product.discountPrice || product.price}</Text>
              {product.discountPrice && (
                <Text style={styles.regularPrice}>Regular: ₹{product.price}</Text>
              )}
            </View>

            {/* Quantity Stepper */}
            <View style={styles.stepper}>
              <TouchableOpacity
                onPress={() => setQuantity(Math.max(1, quantity - 1))}
                style={styles.stepBtn}
              >
                <Minus size={16} color={colors.forestPrimary} />
              </TouchableOpacity>
              <Text style={styles.stepCount}>{quantity}</Text>
              <TouchableOpacity
                onPress={() => setQuantity(quantity + 1)}
                style={styles.stepBtn}
              >
                <Plus size={16} color={colors.forestPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Clinical Info Cards */}
        <View style={styles.detailCard}>
          <View style={styles.detailTitleRow}>
            <Info size={16} color={colors.forestPrimary} />
            <Text style={styles.detailTitle}>Description & Indication</Text>
          </View>
          <Text style={styles.detailBody}>{product.description}</Text>
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>Composition</Text>
          <Text style={styles.detailBody}>{product.composition}</Text>
        </View>

        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>Dosage & Usage Instructions</Text>
          <Text style={styles.detailBody}>{product.dosageInstructions}</Text>
        </View>
      </ScrollView>

      {/* Fixed Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View>
          <Text style={styles.bottomTotalLabel}>Total Price</Text>
          <Text style={styles.bottomTotalVal}>
            ₹{(product.discountPrice || product.price) * quantity}
          </Text>
        </View>

        <View style={styles.bottomButtonsGroup}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleAddToCart}
            style={[styles.addToCartBtn, addedAnimation && styles.addToCartBtnSuccess]}
          >
            {addedAnimation ? (
              <>
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.addToCartText}>Added to Cart</Text>
              </>
            ) : (
              <>
                <ShoppingBag size={18} color="#FFFFFF" />
                <Text style={styles.addToCartText}>Add to Cart</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              handleAddToCart();
              router.push('/(patient)/cart');
            }}
            style={styles.checkoutBtn}
          >
            <Text style={styles.checkoutBtnText}>View Cart</Text>
          </TouchableOpacity>
        </View>
      </View>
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
    paddingBottom: 100,
    backgroundColor: colors.surfaceBg,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6EFE8',
    shadowColor: '#06432F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  rxBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rxBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  otcBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  otcBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  stockBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#166534',
  },
  productName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDark,
    marginBottom: 4,
  },
  genericName: {
    fontSize: 13,
    color: colors.forestPrimary,
    fontWeight: '700',
    marginBottom: 4,
  },
  manufacturer: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  packaging: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 16,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
    paddingTop: 14,
  },
  currentPrice: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  regularPrice: {
    fontSize: 11,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintSoft,
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.mintLight,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.forestDark,
    paddingHorizontal: 14,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E6EFE8',
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  detailTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 6,
  },
  detailBody: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 8,
  },
  bottomTotalLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  bottomTotalVal: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  bottomButtonsGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  addToCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  addToCartBtnSuccess: {
    backgroundColor: '#16875B',
  },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  checkoutBtn: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D4EAD9',
    justifyContent: 'center',
  },
  checkoutBtnText: {
    color: colors.forestPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
