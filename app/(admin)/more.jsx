import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import {
  FileText,
  CalendarCheck,
  Link2,
  Sliders,
  Megaphone,
  Package,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';

const ADMIN_SECTIONS = [
  { title: 'Prescriptions Queue', desc: 'Verify & audit uploaded patient prescriptions', route: '/(admin)/prescriptions', icon: FileText, color: '#7e22ce' },
  { title: 'Clinic Appointments', desc: 'Monitor appointments across all linked chambers', route: '/(admin)/appointments', icon: CalendarCheck, color: '#1d4ed8' },
  { title: 'Assign Doctors to Clinics', desc: 'Link doctors to pharmacies & clinics with fees', route: '/(admin)/assign-doctors', icon: Link2, color: '#047857' },
  { title: 'Homepage Controls & Coupons', desc: 'Manage promotional banners, featured items & coupons', route: '/(admin)/controls', icon: Sliders, color: '#064e3b' },
  { title: 'System Announcements', desc: 'Broadcast role-targeted banners & maintenance alerts', route: '/(admin)/announcements', icon: Megaphone, color: '#b45309' },
  { title: 'Catalog & Categories', desc: 'Create medicines, categories & pricing rules', route: '/(admin)/inventory', icon: Package, color: '#0f766e' },
  { title: 'Platform Rules & Settings', desc: 'Booking limits, SLA defaults & verification toggles', route: '/(admin)/rules', icon: ShieldCheck, color: '#334155' },
];

export default function AdminMoreHubScreen() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <WorkspaceHeader roleTitle="Platform Controls Hub" subtitle="Access all Super Admin configuration modules" />
      <ScrollView contentContainerStyle={styles.content}>
        {ADMIN_SECTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <TouchableOpacity key={item.route} onPress={() => router.push(item.route)} style={styles.card}>
              <View style={styles.iconBox}>
                <Icon size={20} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.desc}>{item.desc}</Text>
              </View>
              <ChevronRight size={18} color="#94a3b8" />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, gap: 10, paddingBottom: 30 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#ffffff', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  iconBox: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  desc: { fontSize: 11, color: '#64748b', marginTop: 2 },
});
