import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  MapPin,
  Banknote,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Truck,
  Tag,
  Coins,
  Plus,
} from 'lucide-react-native';
import colors from '../src/theme/colors';
import Header from '../src/components/common/Header';
import useCartStore from '../src/store/useCartStore';
import useLocationStore from '../src/store/useLocationStore';
import useAuthStore from '../src/store/useAuthStore';
import { orderService } from '../src/services/api/orderService';
import userApi from '../src/services/api/user.api';
import referralService from '../src/services/api/referralService';
import couponApi from '../src/services/api/coupon.api';
import prescriptionService from '../src/services/api/prescriptionService';

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuthStore();
  const {
    items,
    getTotal,
    getSubtotal,
    deliveryFee,
    discountAmount,
    couponCode,
    applyCoupon,
    removeCoupon,
    clearCart,
  } = useCartStore();
  const { currentLocation, openSelector } = useLocationStore();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [deliveryAddress, setDeliveryAddress] = useState(
    currentLocation?.address || 'City Centre, Durgapur, West Bengal 713216'
  );
  const [instructions, setInstructions] = useState('Ring doorbell twice. Cash is ready.');

  // Coupons & Coins
  const [couponInput, setCouponInput] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [coinBalance, setCoinBalance] = useState(0);
  const [useCoins, setUseCoins] = useState(false);

  // Prescriptions
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedRxId, setSelectedRxId] = useState(null);

  const [isPlacing, setIsPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const hasRxRequired = items.some((i) => i.prescriptionRequired);

  useEffect(() => {
    if (!isAuthenticated) return;
    userApi
      .getAddresses()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setSavedAddresses(list);
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(def.id);
          setDeliveryAddress(
            `${def.line1}${def.line2 ? `, ${def.line2}` : ''}, ${def.city}, ${def.state} - ${def.pincode}`
          );
        }
      })
      .catch(() => {});

    referralService
      .getMyReferral()
      .then((res) => {
        if (res && res.balance !== undefined) {
          setCoinBalance(Number(res.balance || 0));
        }
      })
      .catch(() => {});

    couponApi
      .getCoupons()
      .then((list) => setAvailableCoupons((list || []).filter((c) => c.isActive !== false)))
      .catch(() => {});

    prescriptionService
      .getPrescriptions()
      .then((list) => {
        const verified = (list || []).filter((r) => r.status === 'VERIFIED' || r.status === 'PENDING_VERIFICATION');
        setPrescriptions(verified);
        if (verified.length > 0) setSelectedRxId(verified[0].id);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const subtotal = getSubtotal();
  const baseTotal = getTotal();
  const walletRupees = Number((coinBalance / 100).toFixed(2));
  const maxCoinDiscount = Math.min(Math.max(0, subtotal - discountAmount), walletRupees);
  const coinsUsedCount = useCoins ? Math.min(coinBalance, Math.round(maxCoinDiscount * 100)) : 0;
  const coinDiscountRs = Number((coinsUsedCount / 100).toFixed(2));
  const finalPayable = Math.max(0, Number((baseTotal - coinDiscountRs).toFixed(2)));

  const handleApplyCoupon = async (codeOverride) => {
    const codeToTry = (codeOverride || couponInput || '').trim();
    if (!codeToTry) return;
    setApplyingCoupon(true);
    const res = await applyCoupon(codeToTry);
    setApplyingCoupon(false);
    if (res.success) {
      setCouponInput('');
      Alert.alert('Coupon Applied', res.message);
    } else {
      Alert.alert('Coupon Notice', res.message);
    }
  };

  const handlePlaceOrder = async () => {
    if (!isAuthenticated) {
      Alert.alert('Sign In Required', 'Please sign in to place your medicine order.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }

    if (items.length === 0) {
      Alert.alert('Empty Cart', 'Please add medicines to your cart first.');
      return;
    }

    setIsPlacing(true);
    try {
      const payload = {
        ...(selectedAddressId ? { addressId: selectedAddressId } : {}),
        address: {
          fullName: user?.fullName || user?.name || 'Patient',
          phone: user?.phone || '',
          line1: deliveryAddress,
          city: currentLocation?.city || 'Durgapur',
          state: 'West Bengal',
          pincode: '713216',
          instructions,
        },
        ...(selectedRxId ? { prescriptionId: selectedRxId } : {}),
        ...(couponCode ? { couponCode } : {}),
        useCoins,
        coinsUsed: coinsUsedCount,
        deliveryFee: subtotal > 500 || subtotal === 0 ? 0 : deliveryFee,
        total: finalPayable,
        items: items.map((i) => ({
          productId: i.id,
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          price: i.discountPrice || i.price,
          prescriptionRequired: Boolean(i.prescriptionRequired),
        })),
      };

      const order = await orderService.createOrder(payload);
      await clearCart();
      setIsPlacing(false);
      setPlacedOrder({
        ...order,
        totalAmount:
          order.totalAmount ||
          order.total ||
          (order.totalPaise ? order.totalPaise / 100 : finalPayable),
        deliveryAddress,
      });
    } catch (e) {
      setIsPlacing(false);
      Alert.alert('Order Placement Error', e?.message || 'Could not complete your order.');
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={[styles.successWrapper, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
          <View style={styles.successIconCircle}>
            <ShieldCheck size={48} color={colors.forestPrimary} />
          </View>
          <Text style={styles.successTitle}>Sign In Required</Text>
          <Text style={styles.successSub}>
            You can browse medicines and add items to your cart as a guest. Sign in to confirm delivery address and place an order.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/(auth)/login')}
            style={styles.trackBtn}
          >
            <Text style={styles.trackBtnText}>Sign In to Continue</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/cart')}
            style={{ marginTop: 14, padding: 8 }}
          >
            <Text style={styles.backBtnText}>Back to Cart</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (placedOrder) {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="dark" />
        <Header />
        <View style={[styles.successWrapper, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
          <View style={styles.successIconCircle}>
            <CheckCircle2 size={54} color={colors.forestPrimary} />
          </View>
          <Text style={styles.successTitle}>Order Placed Successfully!</Text>
          <Text style={styles.orderIdBadge}>
            Order #{placedOrder.orderNumber || placedOrder.id}
          </Text>
          <Text style={styles.successSub}>
            Your medicine order has been sent to the pharmacy for packing. A rider will be assigned shortly.
          </Text>

          <View style={styles.summaryBox}>
            <View style={styles.summaryLine}>
              <Text style={styles.sumLabel}>Payment Method</Text>
              <Text style={styles.sumVal}>Cash on Delivery (COD)</Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.sumLabel}>Amount to Pay</Text>
              <Text style={[styles.sumVal, { color: colors.forestPrimary, fontWeight: '800' }]}>
                â‚¹{Number(placedOrder.totalAmount || 0).toFixed(2)}
              </Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.sumLabel}>Delivery Address</Text>
              <Text style={styles.sumVal} numberOfLines={1}>
                {placedOrder.deliveryAddress}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.replace('/(patient)/orders')}
            style={styles.trackBtn}
          >
            <Truck size={18} color="#FFFFFF" />
            <Text style={styles.trackBtnText}>Track Order in Real-Time</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" />
      <Header />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back to Cart</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Checkout</Text>

        {/* 1. Saved Delivery Addresses + Override */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <MapPin size={18} color={colors.forestPrimary} />
              <Text style={styles.cardTitle}>Delivery Address</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/addresses')}>
              <Text style={styles.changeLink}>+ Add New</Text>
            </TouchableOpacity>
          </View>

          {savedAddresses.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, marginBottom: 10 }}
            >
              {savedAddresses.map((addr) => {
                const isSel = selectedAddressId === addr.id;
                return (
                  <TouchableOpacity
                    key={addr.id}
                    onPress={() => {
                      setSelectedAddressId(addr.id);
                      setDeliveryAddress(
                        `${addr.line1}${addr.line2 ? `, ${addr.line2}` : ''}, ${addr.city}, ${addr.state} - ${addr.pincode}`
                      );
                    }}
                    style={[styles.addrChip, isSel && styles.addrChipActive]}
                  >
                    <Text style={[styles.addrChipLabel, isSel && { color: '#FFFFFF' }]}>
                      {addr.label || 'Address'}
                    </Text>
                    <Text
                      style={[styles.addrChipText, isSel && { color: '#D1FAE5' }]}
                      numberOfLines={1}
                    >
                      {addr.line1}, {addr.city}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <TextInput
            style={styles.addressInput}
            value={deliveryAddress}
            onChangeText={(txt) => {
              setDeliveryAddress(txt);
              setSelectedAddressId(null);
            }}
            multiline
            numberOfLines={2}
          />
        </View>

        {/* 2. Prescription Attachment if Rx items or uploaded Rx exist */}
        {(hasRxRequired || prescriptions.length > 0) && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <FileText size={18} color={colors.forestPrimary} />
                <Text style={styles.cardTitle}>Attach Prescription</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/upload-prescription')}>
                <Text style={styles.changeLink}>+ Upload Rx</Text>
              </TouchableOpacity>
            </View>
            {prescriptions.length === 0 ? (
              <Text style={{ fontSize: 11.5, color: '#D97706' }}>
                One or more items require a prescription. Please upload your Rx before checkout.
              </Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {prescriptions.map((rx) => {
                  const sel = selectedRxId === rx.id;
                  return (
                    <TouchableOpacity
                      key={rx.id}
                      onPress={() => setSelectedRxId(sel ? null : rx.id)}
                      style={[styles.addrChip, sel && styles.addrChipActive]}
                    >
                      <Text style={[styles.addrChipLabel, sel && { color: '#FFFFFF' }]}>
                        Rx #{String(rx.id).slice(-6)}
                      </Text>
                      <Text style={[styles.addrChipText, sel && { color: '#D1FAE5' }]}>
                        {rx.status}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        {/* 3. Coupon & Oshud Coins */}
        <View style={styles.card}>
          <View style={styles.cardHeaderLeft}>
            <Tag size={16} color={colors.forestPrimary} />
            <Text style={styles.cardTitle}>Offers & Oshud Coins</Text>
          </View>

          <View style={styles.couponRow}>
            <TextInput
              style={styles.couponInput}
              placeholder="Enter coupon code"
              placeholderTextColor={colors.textMuted}
              value={couponInput}
              onChangeText={setCouponInput}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              onPress={() => handleApplyCoupon()}
              disabled={applyingCoupon}
              style={styles.applyCouponBtn}
            >
              <Text style={styles.applyCouponText}>
                {applyingCoupon ? '...' : 'Apply'}
              </Text>
            </TouchableOpacity>
          </View>

          {couponCode ? (
            <View style={styles.appliedPill}>
              <Text style={styles.appliedPillText}>
                Applied '{couponCode}' (-â‚¹{discountAmount})
              </Text>
              <TouchableOpacity onPress={removeCoupon}>
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {availableCoupons.length > 0 && !couponCode && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, marginTop: 8 }}
            >
              {availableCoupons.slice(0, 4).map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => handleApplyCoupon(c.code)}
                  style={styles.offerPill}
                >
                  <Text style={styles.offerCode}>{c.code}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {coinBalance > 0 && (
            <View style={styles.coinToggleRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Coins size={18} color="#D97706" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.coinTitle}>
                    Use {coinBalance.toLocaleString('en-IN')} Oshud Coins
                  </Text>
                  <Text style={styles.coinSub}>
                    Save up to â‚¹{maxCoinDiscount.toFixed(2)} on this order
                  </Text>
                </View>
              </View>
              <Switch
                value={useCoins}
                onValueChange={setUseCoins}
                trackColor={{ false: '#CBD5E1', true: colors.forestPrimary }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}
        </View>

        {/* 4. Delivery Instructions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Delivery Instructions</Text>
          <TextInput
            style={styles.instructionInput}
            placeholder="e.g. Ring bell, leave with security guard, call before arriving"
            placeholderTextColor={colors.textMuted}
            value={instructions}
            onChangeText={setInstructions}
          />
        </View>

        {/* 5. Payment Method */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Method</Text>
          <View style={styles.paymentOption}>
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIcon}>
                <Banknote size={20} color={colors.forestPrimary} />
              </View>
              <View>
                <Text style={styles.paymentTitle}>Cash on Delivery (COD)</Text>
                <Text style={styles.paymentSub}>
                  Pay with cash directly to your rider upon delivery
                </Text>
              </View>
            </View>
            <View style={styles.radioActive} />
          </View>
        </View>

        {/* 6. Order Items Review */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Items ({items.length})</Text>
          {items.map((item) => (
            <View key={item.id} style={styles.itemReviewRow}>
              <Text style={styles.itemReviewName}>
                {item.quantity}x {item.name}
              </Text>
              <Text style={styles.itemReviewPrice}>
                â‚¹{((item.discountPrice || item.price) * item.quantity).toFixed(2)}
              </Text>
            </View>
          ))}
          {discountAmount > 0 && (
            <View style={styles.itemReviewRow}>
              <Text style={[styles.itemReviewName, { color: colors.forestPrimary }]}>
                Coupon Discount ({couponCode})
              </Text>
              <Text style={[styles.itemReviewPrice, { color: colors.forestPrimary }]}>
                -â‚¹{discountAmount.toFixed(2)}
              </Text>
            </View>
          )}
          {coinDiscountRs > 0 && (
            <View style={styles.itemReviewRow}>
              <Text style={[styles.itemReviewName, { color: '#B45309' }]}>
                Oshud Coins ({coinsUsedCount} coins)
              </Text>
              <Text style={[styles.itemReviewPrice, { color: '#B45309' }]}>
                -â‚¹{coinDiscountRs.toFixed(2)}
              </Text>
            </View>
          )}
          <View style={styles.totalReviewRow}>
            <Text style={styles.totalReviewLabel}>Total Amount (COD)</Text>
            <Text style={styles.totalReviewVal}>â‚¹{finalPayable.toFixed(2)}</Text>
          </View>
        </View>

        {/* Place Order CTA */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handlePlaceOrder}
          disabled={isPlacing}
          style={styles.placeOrderBtn}
        >
          {isPlacing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <ShieldCheck size={18} color="#FFFFFF" />
              <Text style={styles.placeOrderBtnText}>
                Confirm Order (â‚¹{finalPayable.toFixed(2)})
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    backgroundColor: colors.surfaceBg,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  backBtnText: { fontSize: 13, fontWeight: '700', color: colors.forestPrimary },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 14,
    letterSpacing: -0.4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.forestDeep },
  changeLink: { fontSize: 12, fontWeight: '700', color: colors.forestPrimary },
  addrChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    maxWidth: 170,
  },
  addrChipActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  addrChipLabel: { fontSize: 11.5, fontWeight: '800', color: colors.forestDeep },
  addrChipText: { fontSize: 10.5, color: colors.textSecondary, marginTop: 1 },
  addressInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#D8EBDD',
  },
  couponRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  couponInput: {
    flex: 1,
    backgroundColor: '#FAFCFA',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.textMain,
  },
  applyCouponBtn: {
    backgroundColor: colors.forestPrimary,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  applyCouponText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  appliedPill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 8,
  },
  appliedPillText: { fontSize: 12, fontWeight: '700', color: '#047857' },
  removeText: { fontSize: 11.5, fontWeight: '800', color: '#EF4444' },
  offerPill: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.forestPrimary,
    backgroundColor: '#F0F8F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  offerCode: { fontSize: 11, fontWeight: '800', color: colors.forestPrimary },
  coinToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  coinTitle: { fontSize: 12.5, fontWeight: '800', color: colors.forestDeep },
  coinSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  instructionInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#D8EBDD',
    marginTop: 6,
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.mintSoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
    borderColor: colors.forestPrimary,
    marginTop: 6,
  },
  paymentLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentTitle: { fontSize: 13, fontWeight: '700', color: colors.forestDark },
  paymentSub: { fontSize: 10, color: colors.textSecondary, marginTop: 1, maxWidth: 220 },
  radioActive: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.forestPrimary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  itemReviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  itemReviewName: { fontSize: 12, color: colors.textMain, flex: 1, paddingRight: 8 },
  itemReviewPrice: { fontSize: 12, fontWeight: '700', color: colors.forestDark },
  totalReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingTop: 10,
    marginTop: 6,
  },
  totalReviewLabel: { fontSize: 13, fontWeight: '800', color: colors.forestDeep },
  totalReviewVal: { fontSize: 16, fontWeight: '900', color: colors.forestPrimary },
  placeOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    height: 50,
    gap: 8,
    marginTop: 6,
  },
  placeOrderBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  successWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#FFFFFF',
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 6,
    textAlign: 'center',
  },
  orderIdBadge: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestPrimary,
    backgroundColor: colors.mintSoft,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 12,
  },
  successSub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 20,
  },
  summaryBox: {
    width: '100%',
    backgroundColor: '#FAFCFA',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 24,
  },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  sumLabel: { fontSize: 12, color: colors.textSecondary },
  sumVal: { fontSize: 12, fontWeight: '600', color: colors.textMain, maxWidth: 180 },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 8,
    width: '100%',
  },
  trackBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

