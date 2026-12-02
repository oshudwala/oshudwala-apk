import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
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
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import useCartStore from '../../../src/store/useCartStore';
import useLocationStore from '../../../src/store/useLocationStore';
import { orderService } from '../../../src/services/api/orderService';

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, getTotal, getSubtotal, deliveryFee, discountAmount, clearCart } = useCartStore();
  const { currentLocation, openSelector } = useLocationStore();

  const [deliveryAddress, setDeliveryAddress] = useState(
    currentLocation.address || 'City Centre, Durgapur, West Bengal 713216'
  );
  const [instructions, setInstructions] = useState('Ring doorbell twice. Cash is ready.');
  const [isPlacing, setIsPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const total = getTotal();

  const handlePlaceOrder = async () => {
    if (items.length === 0) {
      Alert.alert('Empty Cart', 'Please add medicines to your cart first.');
      return;
    }

    setIsPlacing(true);
    try {
      const order = await orderService.createOrder({
        items: items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.discountPrice || i.price })),
        deliveryAddress,
        deliveryInstructions: instructions,
        totalAmount: total,
        paymentMethod: 'COD',
      });

      clearCart();
      setIsPlacing(false);
      setPlacedOrder(order);
    } catch (e) {
      setIsPlacing(false);
      Alert.alert('Order Placement Error', 'Could not complete your order.');
    }
  };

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
          <Text style={styles.orderIdBadge}>Order #{placedOrder.orderNumber}</Text>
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
                ₹{placedOrder.totalAmount}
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

        {/* 1. Delivery Address Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <MapPin size={18} color={colors.forestPrimary} />
              <Text style={styles.cardTitle}>Delivery Address</Text>
            </View>
            <TouchableOpacity onPress={openSelector}>
              <Text style={styles.changeLink}>Change Area</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.addressInput}
            value={deliveryAddress}
            onChangeText={setDeliveryAddress}
            multiline
            numberOfLines={2}
          />
        </View>

        {/* 2. Delivery Instructions */}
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

        {/* 3. Payment Method */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Method</Text>
          <View style={styles.paymentOption}>
            <View style={styles.paymentLeft}>
              <View style={styles.paymentIcon}>
                <Banknote size={20} color={colors.forestPrimary} />
              </View>
              <View>
                <Text style={styles.paymentTitle}>Cash on Delivery (COD)</Text>
                <Text style={styles.paymentSub}>Pay with cash directly to your rider upon delivery</Text>
              </View>
            </View>
            <View style={styles.radioActive} />
          </View>
        </View>

        {/* 4. Order Items Review */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Items ({items.length})</Text>
          {items.map((item) => (
            <View key={item.id} style={styles.itemReviewRow}>
              <Text style={styles.itemReviewName}>
                {item.quantity}x {item.name}
              </Text>
              <Text style={styles.itemReviewPrice}>
                ₹{(item.discountPrice || item.price) * item.quantity}
              </Text>
            </View>
          ))}
          <View style={styles.totalReviewRow}>
            <Text style={styles.totalReviewLabel}>Total Amount (COD)</Text>
            <Text style={styles.totalReviewVal}>₹{total}</Text>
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
              <Text style={styles.placeOrderBtnText}>Confirm Order (₹{total})</Text>
            </>
          )}
        </TouchableOpacity>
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
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 8,
  },
  changeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  addressInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#D8EBDD',
  },
  instructionInput: {
    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: colors.textMain,
    borderWidth: 1,
    borderColor: '#D8EBDD',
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
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
  },
  paymentSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
    maxWidth: 220,
  },
  radioActive: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.forestPrimary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  itemReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  itemReviewName: {
    fontSize: 12,
    color: colors.textMain,
  },
  itemReviewPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  totalReviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E6EFE8',
    paddingTop: 10,
    marginTop: 6,
  },
  totalReviewLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  totalReviewVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.forestPrimary,
  },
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
  placeOrderBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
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
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sumLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  sumVal: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
    maxWidth: 180,
  },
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
  trackBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
