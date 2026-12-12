import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { ArrowLeft, Filter } from 'lucide-react-native';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import AssignedOrderCard from '../../src/components/rider/AssignedOrderCard';
import useRiderStore from '../../src/store/useRiderStore';

export default function AssignedOrdersScreen() {
  const router = useRouter();
  const { deliveries, loadDeliveries, isLoading } = useRiderStore();
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'PICKUP' | 'IN_TRANSIT' | 'DELIVERED'

  useEffect(() => {
    loadDeliveries();
  }, []);

  const filtered = deliveries.filter((d) => {
    if (filter === 'PICKUP') return d.pickupStatus === 'PENDING_PICKUP';
    if (filter === 'IN_TRANSIT') return d.deliveryStatus === 'IN_TRANSIT';
    if (filter === 'DELIVERED') return d.deliveryStatus === 'DELIVERED';
    return true;
  });

  return (
    <View style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={loadDeliveries}
            colors={[colors.forestPrimary]}
          />
        }
      >
        <View style={styles.topRow}>
          <Text style={styles.title}>Delivery Assignments</Text>
        </View>

        {/* Filter Pills */}
        <View style={styles.pillsRow}>
          {['ALL', 'PICKUP', 'IN_TRANSIT', 'DELIVERED'].map((pill) => {
            const active = filter === pill;
            return (
              <TouchableOpacity
                key={pill}
                onPress={() => setFilter(pill)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {pill.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Deliveries */}
        <View style={styles.list}>
          {filtered.map((item) => (
            <AssignedOrderCard key={item.id} delivery={item} />
          ))}
        </View>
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
  topRow: {
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  list: {
    gap: 2,
  },
});
