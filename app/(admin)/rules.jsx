import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import AdminBookingRulesPanel from '../../src/components/admin/AdminBookingRulesPanel';

export default function AdminBookingRulesScreen() {
  const router = useRouter();
  return (
    <View style={styles.screen}>
      <WorkspaceHeader roleTitle="Appointment Booking Rules" subtitle="Timeline, cancellation, queue & fee rules" />
      <TouchableOpacity onPress={() => router.back()} style={styles.backRow}>
        <ArrowLeft size={16} color="#064e3b" />
        <Text style={styles.backTxt}>Back to Admin Console</Text>
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <AdminBookingRulesPanel />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backTxt: { fontSize: 12, fontWeight: '800', color: '#064e3b' },
});
