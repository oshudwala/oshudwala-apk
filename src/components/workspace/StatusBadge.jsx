import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const STATUS_MAP = {
  // Orders
  PENDING: { label: 'Pending', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  ACCEPTED: { label: 'Accepted', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
  PREPARING: { label: 'Approved & Preparing', bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', dot: '#6366F1' },
  APPROVED_PREPARING: { label: 'Approved & Preparing', bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', dot: '#6366F1' },
  READY_FOR_PICKUP: { label: 'Ready for Pickup', bg: '#FAF5FF', text: '#7E22CE', border: '#E9D5FF', dot: '#A855F7' },
  APPROVED_PREPARED: { label: 'Approved & Prepared', bg: '#FAF5FF', text: '#7E22CE', border: '#E9D5FF', dot: '#A855F7' },
  RIDER_ASSIGNED: { label: 'Rider Assigned', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
  ASSIGNED: { label: 'Rider Assigned', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
  SHIPPED: { label: 'Out for Delivery', bg: '#FFFBEB', text: '#92400E', border: '#FCD34D', dot: '#D97706' },
  PICKED_UP: { label: 'Picked Up', bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', dot: '#6366F1' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', bg: '#FFFBEB', text: '#92400E', border: '#FCD34D', dot: '#D97706' },
  DELIVERED: { label: 'Delivered', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  CANCELLED: { label: 'Cancelled', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },

  // Token Queue & Appointments
  SERVING: { label: 'In Consultation', bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7', dot: '#059669' },
  IN_PROGRESS: { label: 'In Consultation', bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7', dot: '#059669' },
  NEXT: { label: 'Next in Line', bg: '#FFFBEB', text: '#92400E', border: '#FCD34D', dot: '#F59E0B' },
  WAITING: { label: 'Waiting', bg: '#F8FAFC', text: '#334155', border: '#E2E8F0', dot: '#94A3B8' },
  BOOKED: { label: 'Booked', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
  CONFIRMED: { label: 'Confirmed', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  CHECKED_IN: { label: 'Checked In', bg: '#EEF2FF', text: '#4338CA', border: '#C7D2FE', dot: '#6366F1' },
  COMPLETED: { label: 'Completed', bg: '#F0FDFA', text: '#0F766E', border: '#99F6E4', dot: '#14B8A6' },
  SKIPPED: { label: 'Skipped / Held', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#FB7185' },
  NO_SHOW: { label: 'No Show', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#FB7185' },

  // Prescriptions
  PENDING_VERIFICATION: { label: 'Needs Verification', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  UNDER_REVIEW: { label: 'Under Review', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
  VERIFIED: { label: 'Verified Rx', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  APPROVED: { label: 'Approved', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  REJECTED: { label: 'Rejected', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },

  // Inventory
  IN_STOCK: { label: 'In Stock', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  LOW_STOCK: { label: 'Low Stock', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  EXPIRING_SOON: { label: 'Expiring Soon', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },
  OUT_OF_STOCK: { label: 'Out of Stock', bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5', dot: '#DC2626' },

  // Payments / Status
  PAID: { label: 'Paid Online', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  PENDING_COLLECTION: { label: 'COD Due', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  COLLECTED: { label: 'Cash Collected', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  SETTLED: { label: 'Settled', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  ACTIVE: { label: 'Active', bg: '#ECFDF5', text: '#047857', border: '#A7F3D0', dot: '#10B981' },
  INACTIVE: { label: 'Deactive', bg: '#F3F4F6', text: '#4B5563', border: '#D1D5DB', dot: '#9CA3AF' },
  SUSPENDED: { label: 'Deactive', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },
  DEACTIVATED: { label: 'Deactive', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },
  DEACTIVE: { label: 'Deactive', bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#F43F5E' },
  PAUSED: { label: 'Paused', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  EXPIRED: { label: 'Expired', bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#F59E0B' },
  SCHEDULED: { label: 'Scheduled', bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#3B82F6' },
};

export const StatusBadge = ({ status, style }) => {
  const normStatus = String(status || 'UNKNOWN').toUpperCase().replace(/[\s-]/g, '_');
  const config = STATUS_MAP[normStatus] || {
    label: normStatus.replace(/_/g, ' '),
    bg: '#F8FAFC',
    text: '#334155',
    border: '#E2E8F0',
    dot: '#94A3B8',
  };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg, borderColor: config.border },
        style,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: config.dot }]} />
      <Text style={[styles.label, { color: config.text }]} numberOfLines={1}>
        {config.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});

export default StatusBadge;
