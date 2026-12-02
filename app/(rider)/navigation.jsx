import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  Navigation,
  Phone,
  MapPin,
  Store,
  CheckCircle2,
  Clock,
  Compass,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useRiderStore from '../../src/store/useRiderStore';

export default function DeliveryNavigationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeDelivery } = useRiderStore();

  const handleCallCustomer = () => {
    if (activeDelivery?.customerPhone) {
      Linking.openURL(`tel:${activeDelivery.customerPhone}`);
    }
  };

  const handleOpenGoogleMaps = () => {
    const query = encodeURIComponent(activeDelivery?.dropoffAddress || 'City Centre, Durgapur');
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 10) }]}>
      <StatusBar style="light" backgroundColor={colors.forestDark} />
      {/* Top Navigation Bar */}
      <View style={styles.navHeader}>
        <View style={styles.turnGuidance}>
          <Compass size={24} color="#FFFFFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.turnTitle}>In 300m, turn right onto Road 7</Text>
            <Text style={styles.turnSub}>Approaching delivery address</Text>
          </View>
        </View>

        <View style={styles.metricRow}>
          <View style={styles.metricItem}>
            <Text style={styles.metricVal}>1.8 km</Text>
            <Text style={styles.metricLbl}>Distance</Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricVal}>8 mins</Text>
            <Text style={styles.metricLbl}>ETA</Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={[styles.metricVal, { color: '#FCD34D' }]}>₹{activeDelivery?.orderAmount || 435}</Text>
            <Text style={styles.metricLbl}>Collect Cash</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Map Route Canvas Simulation */}
        <View style={styles.mapCanvas}>
          {/* Simulated Route Visualization */}
          <View style={styles.mapRoadVertical} />
          <View style={styles.mapRoadHorizontal} />

          {/* Pickup Marker */}
          <View style={[styles.mapMarker, styles.pickupMarker]}>
            <Store size={14} color="#FFFFFF" />
          </View>

          {/* Rider Icon */}
          <View style={styles.riderMarker}>
            <Navigation size={18} color="#FFFFFF" />
          </View>

          {/* Dropoff Marker */}
          <View style={[styles.mapMarker, styles.dropoffMarker]}>
            <MapPin size={16} color="#FFFFFF" />
          </View>

          <TouchableOpacity onPress={handleOpenGoogleMaps} style={styles.externalMapBtn}>
            <Text style={styles.externalMapText}>Open External GPS</Text>
          </TouchableOpacity>
        </View>

        {/* Customer & Address Details */}
        <View style={styles.card}>
          <View style={styles.customerHeader}>
            <View>
              <Text style={styles.customerLabel}>RECIPIENT</Text>
              <Text style={styles.customerName}>{activeDelivery?.customerName || 'Customer'}</Text>
            </View>

            <TouchableOpacity onPress={handleCallCustomer} style={styles.callBtn}>
              <Phone size={16} color="#FFFFFF" />
              <Text style={styles.callBtnText}>Call</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.addressBox}>
            <MapPin size={16} color={colors.forestPrimary} style={{ marginTop: 2 }} />
            <Text style={styles.addressText}>{activeDelivery?.dropoffAddress || 'City Centre, Durgapur, West Bengal 713216'}</Text>
          </View>

          <View style={styles.instructionsBox}>
            <Text style={styles.instructionsLabel}>CUSTOMER INSTRUCTIONS:</Text>
            <Text style={styles.instructionsText}>
              "{activeDelivery?.deliveryInstructions || 'Ring doorbell twice. Cash amount ready.'}"
            </Text>
          </View>
        </View>

        {/* Cash Collection Alert */}
        <View style={styles.cashNotice}>
          <ShieldAlert size={18} color="#B45309" />
          <View style={{ flex: 1 }}>
            <Text style={styles.cashNoticeTitle}>Cash Collection Required</Text>
            <Text style={styles.cashNoticeText}>
              Collect exactly ₹{activeDelivery?.orderAmount || 435} in cash from the customer before handing over the medicine package.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Arrived CTA Button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push('/(rider)/otp-verification')}
          style={styles.arrivedBtn}
        >
          <CheckCircle2 size={18} color="#FFFFFF" />
          <Text style={styles.arrivedBtnText}>Arrived at Customer — Verify Delivery OTP</Text>
          <ArrowRight size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDark,
  },
  navHeader: {
    backgroundColor: colors.forestDark,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },
  turnGuidance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  turnTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  turnSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 10,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  metricLbl: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  scrollContent: {
    backgroundColor: '#F8FAFC',
    padding: 16,
    paddingBottom: 90,
  },
  mapCanvas: {
    height: 190,
    backgroundColor: '#E2E8F0',
    borderRadius: 18,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 14,
  },
  mapRoadVertical: {
    position: 'absolute',
    left: '48%',
    top: 0,
    bottom: 0,
    width: 24,
    backgroundColor: '#FFFFFF',
  },
  mapRoadHorizontal: {
    position: 'absolute',
    top: '46%',
    left: 0,
    right: 0,
    height: 24,
    backgroundColor: '#FFFFFF',
  },
  mapMarker: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupMarker: {
    top: 20,
    left: 40,
    backgroundColor: colors.forestPrimary,
  },
  riderMarker: {
    position: 'absolute',
    top: '42%',
    left: '46%',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  dropoffMarker: {
    bottom: 24,
    right: 40,
    backgroundColor: '#DC2626',
  },
  externalMapBtn: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  externalMapText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  customerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  customerLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
    marginTop: 1,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  callBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  addressBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.mintSoft,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  addressText: {
    fontSize: 12,
    color: colors.forestDark,
    fontWeight: '600',
    flex: 1,
    lineHeight: 16,
  },
  instructionsBox: {
    backgroundColor: '#FAFCFA',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EEF4F0',
  },
  instructionsLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  instructionsText: {
    fontSize: 12,
    color: colors.textMain,
    fontStyle: 'italic',
  },
  cashNotice: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 10,
  },
  cashNoticeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  cashNoticeText: {
    fontSize: 11,
    color: '#92400E',
    lineHeight: 15,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    padding: 16,
    paddingBottom: 24,
  },
  arrivedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forestPrimary,
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
  },
  arrivedBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
