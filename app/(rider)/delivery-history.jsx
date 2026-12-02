import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, MapPin, Store, Calendar } from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import useRiderStore from '../../src/store/useRiderStore';

export default function DeliveryHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deliveries } = useRiderStore();

  return (
    <View style={styles.safeArea}>
      <StatusBar style="light" />
      <RiderHeader />

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Completed Deliveries</Text>

        {deliveries.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.orderNumber}>{item.orderNumber}</Text>
              <View style={styles.completedTag}>
                <CheckCircle2 size={12} color="#16875B" />
                <Text style={styles.completedTagText}>Delivered</Text>
              </View>
            </View>

            <View style={styles.infoLine}>
              <Store size={14} color={colors.forestPrimary} />
              <Text style={styles.infoText}>{item.pickupPharmacy} • Durgapur</Text>
            </View>

            <View style={styles.infoLine}>
              <MapPin size={14} color="#D97706" />
              <Text style={styles.infoText}>{item.dropoffAddress}</Text>
            </View>

            <View style={styles.bottomRow}>
              <Text style={styles.codText}>Collected: ₹{item.orderAmount} COD</Text>
              <Text style={styles.earnedText}>Rider Fee: +₹{item.riderEarnings}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDark,
  },
  scrollContent: {
    padding: 16,
    backgroundColor: '#F8FAFC',
    minHeight: '100%',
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
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  completedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  completedTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.forestPrimary,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  infoText: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    marginTop: 10,
  },
  codText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  earnedText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
});
