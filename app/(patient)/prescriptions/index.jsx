import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, FileText, CheckCircle2, Clock, Plus, Store } from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import { prescriptionService } from '../../../src/services/api/prescriptionService';

export default function PrescriptionsListScreen() {
  const router = useRouter();
  const [prescriptions, setPrescriptions] = useState([]);

  useEffect(() => {
    prescriptionService.getPrescriptions().then(setPrescriptions);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color={colors.forestPrimary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.headerRow}>
          <Text style={styles.heading}>My Prescriptions</Text>
          <TouchableOpacity
            onPress={() => router.push('/(patient)/prescriptions/upload')}
            style={styles.uploadBtn}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.uploadBtnText}>Upload New</Text>
          </TouchableOpacity>
        </View>

        {prescriptions.map((rx) => {
          const isVerified = rx.status === 'VERIFIED';
          return (
            <View key={rx.id} style={styles.card}>
              <View style={styles.topRow}>
                <View style={styles.iconCircle}>
                  <FileText size={18} color={colors.forestPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rxId}>Prescription #{rx.id}</Text>
                  <View style={styles.pharmacyRow}>
                    <Store size={12} color={colors.textSecondary} />
                    <Text style={styles.pharmacyName}>{rx.pharmacyName}</Text>
                  </View>
                </View>
                <View style={[styles.statusTag, isVerified ? styles.verifiedTag : styles.pendingTag]}>
                  <Text style={[styles.statusText, isVerified ? styles.verifiedText : styles.pendingText]}>
                    {rx.status}
                  </Text>
                </View>
              </View>

              {rx.items && rx.items.length > 0 && (
                <View style={styles.itemsBox}>
                  <Text style={styles.itemsLabel}>Pharmacist Verified Items:</Text>
                  {rx.items.map((it, idx) => (
                    <Text key={idx} style={styles.itemLine}>
                      • {it.name} ({it.qty})
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    backgroundColor: colors.surfaceBg,
    flex: 1,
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.forestDeep,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.forestPrimary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  uploadBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rxId: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDark,
  },
  pharmacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  pharmacyName: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  verifiedTag: {
    backgroundColor: colors.mintLight,
  },
  pendingTag: {
    backgroundColor: '#FEF3C7',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  verifiedText: {
    color: colors.forestPrimary,
  },
  pendingText: {
    color: '#B45309',
  },
  itemsBox: {
    backgroundColor: '#FAFCFA',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#EEF4F0',
  },
  itemsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDark,
    marginBottom: 4,
  },
  itemLine: {
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 2,
  },
});
