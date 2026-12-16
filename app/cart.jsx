import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Tag,
  ArrowRight,
  ShieldCheck,
  LogIn,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import Header from '../src/components/common/Header';
import useCartStore from '../src/store/useCartStore';
import useAuthStore from '../src/store/useAuthStore';

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuthStore();
  const {
    items,
    updateQuantity,
    removeItem,
    getSubtotal,
    getTotal,
    deliveryFee,
    discountAmount,
    couponCode,
    applyCoupon,
    removeCoupon,
    fetchCart,
  } = useCartStore();

  const [inputCoupon, setInputCoupon] = useState('');

  useEffect(() => {
    if (isAuthenticated && typeof fetchCart === 'function') {
      fetchCart();
    }
  }, [isAuthenticated, fetchCart]);

  const subtotal = getSubtotal();
  const total = getTotal();

  const handleApplyCoupon = async () => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to apply promo codes and place your order.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }
    if (!inputCoupon.trim()) return;
    const res = await applyCoupon(inputCoupon);
    if (res.success) {
      Alert.alert('Coupon Applied', res.message);
      setInputCoupon('');
    } else {
      Alert.alert('Invalid Coupon', res.message);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Back Link */}
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Continue Shopping</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Shopping Cart ({items.length})</Text>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <ShoppingBag size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptySub}>Add medicines from the shop or upload your prescription.</Text>
            <TouchableOpacity
              onPress={() => router.push('/(patient)/shop')}
              style={styles.browseBtn}
            >
              <Text style={styles.browseBtnText}>Explore Medicines</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Items List */}
            <View style={styles.itemsCard}>
              {items.map((item) => (
                <View key={item.id} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemUnit}>{item.unit}</Text>
                    <Text style={styles.itemPrice}>
                      ₹{item.discountPrice || item.price} each
                    </Text>
                  </View>

                  <View style={styles.stepperContainer}>
                    <TouchableOpacity
                      onPress={() => updateQuantity(item.id, -1)}
                      style={styles.stepperBtn}
                    >
                      {item.quantity === 1 ? (
                        <Trash2 size={13} color="#EF4444" />
                      ) : (
                        <Minus size={13} color={colors.forestPrimary} />
                      )}
                    </TouchableOpacity>
                    <Text style={styles.stepperCount}>{item.quantity}</Text>
                    <TouchableOpacity
                      onPress={() => updateQuantity(item.id, 1)}
                      style={styles.stepperBtn}
                    >
                      <Plus size={13} color={colors.forestPrimary} />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.itemRowTotal}>
                    ₹{(item.discountPrice || item.price) * item.quantity}
                  </Text>
                </View>
              ))}
            </View>

            {/* Coupon Code Section */}
            <View style={styles.couponCard}>
              <View style={styles.couponRow}>
                <Tag size={16} color={colors.forestPrimary} />
                <TextInput
                  style={styles.couponInput}
                  placeholder="Enter Promo Code"
                  placeholderTextColor={colors.textMuted}
                  value={inputCoupon}
                  onChangeText={setInputCoupon}
                  autoCapitalize="characters"
                />
                <TouchableOpacity onPress={handleApplyCoupon} style={styles.applyBtn}>
                  <Text style={styles.applyBtnText}>Apply</Text>
                </TouchableOpacity>
              </View>

              {couponCode ? (
                <View style={styles.appliedRow}>
                  <Text style={styles.appliedText}>Promo code '{couponCode}' applied (-₹{discountAmount})</Text>
                  <TouchableOpacity onPress={removeCoupon}>
                    <Text style={styles.removeCouponText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {/* Price Breakdown */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Bill Summary</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryVal}>₹{subtotal}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery Fee</Text>
                <Text style={styles.summaryVal}>₹{deliveryFee}</Text>
              </View>
              {discountAmount > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.forestPrimary }]}>
                    Promo Discount
                  </Text>
                  <Text style={[styles.summaryVal, { color: colors.forestPrimary }]}>
                    -₹{discountAmount}
                  </Text>
                </View>
              )}
              <View style={[styles.summaryRow, styles.grandTotalRow]}>
                <Text style={styles.grandTotalLabel}>To Pay (COD)</Text>
                <Text style={styles.grandTotalVal}>₹{total}</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Fixed Bottom Action Button (Guests see Sign In instead of Checkout) */}
      {items.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View>
            <Text style={styles.bottomTotalLabel}>
              {isAuthenticated ? 'Total Payable' : 'Sign in required to order'}
            </Text>
            <Text style={styles.bottomTotalVal}>₹{total}</Text>
          </View>

          {isAuthenticated ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/checkout')}
              style={styles.checkoutBtn}
            >
              <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(auth)/login')}
              style={styles.checkoutBtn}
            >
              <LogIn size={16} color="#FFFFFF" />
              <Text style={styles.checkoutBtnText}>Sign In to Checkout</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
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
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 14,
    letterSpacing: -0.4,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
  browseBtn: {
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  browseBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  itemsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  itemUnit: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  itemPrice: {
    fontSize: 11,
    color: colors.forestPrimary,
    fontWeight: '600',
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintSoft,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 3,
    marginRight: 12,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    paddingHorizontal: 8,
  },
  itemRowTotal: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    minWidth: 50,
    textAlign: 'right',
  },
  couponCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  couponInput: {
    flex: 1,
    fontSize: 12,
    color: colors.textMain,
  },
  applyBtn: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  applyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  appliedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F5F2',
  },
  appliedText: {
    fontSize: 11,
    color: colors.forestPrimary,
    fontWeight: '600',
  },
  removeCouponText: {
    fontSize: 11,
    color: colors.statusDanger,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMain,
  },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingTop: 10,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  grandTotalVal: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.forestPrimary,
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
  },
  bottomTotalVal: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.forestDeep,
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

