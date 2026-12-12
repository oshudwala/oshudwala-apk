import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  ShoppingBag,
  FileText,
  CalendarCheck,
  Building2,
  Link2,
} from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import AdminOrdersPanel from '../../src/components/admin/AdminOrdersPanel';
import AdminPrescriptionsPanel from '../../src/components/admin/AdminPrescriptionsPanel';
import AdminAppointmentsPanel from '../../src/components/admin/AdminAppointmentsPanel';
import AdminEntitiesPanel from '../../src/components/admin/AdminEntitiesPanel';
import AdminAssignDoctorsPanel from '../../src/components/admin/AdminAssignDoctorsPanel';

const SECTIONS = [
  { key: 'orders', label: 'Orders', icon: ShoppingBag },
  { key: 'prescriptions', label: 'Prescriptions', icon: FileText },
  { key: 'appointments', label: 'Appointments', icon: CalendarCheck },
  { key: 'entities', label: 'Staff & Entities', icon: Building2 },
  { key: 'assign-doctors', label: 'Assign Doctors', icon: Link2 },
];

export default function AdminManagementScreen() {
  const params = useLocalSearchParams();
  const [section, setSection] = useState(
    SECTIONS.some((s) => s.key === params?.section) ? params.section : 'orders'
  );
  const [entityTab, setEntityTab] = useState(params?.entityTab || 'clinics');

  useEffect(() => {
    if (params?.section && SECTIONS.some((s) => s.key === params.section)) {
      setSection(params.section);
    }
    if (params?.entityTab) {
      setEntityTab(String(params.entityTab));
    }
  }, [params?.section, params?.entityTab]);

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Operations & Management"
        subtitle="Orders, Rx audit, appointments, entities & doctor scheduling"
      />

      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {SECTIONS.map((s) => {
            const active = section === s.key;
            const Icon = s.icon;
            return (
              <TouchableOpacity
                key={s.key}
                activeOpacity={0.8}
                onPress={() => setSection(s.key)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Icon size={13} color={active ? '#ffffff' : '#475569'} />
                <Text style={[styles.tabTxt, active && { color: '#ffffff' }]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ flex: 1 }}>
        {section === 'orders' && <AdminOrdersPanel />}
        {section === 'prescriptions' && <AdminPrescriptionsPanel />}
        {section === 'appointments' && <AdminAppointmentsPanel />}
        {section === 'entities' && <AdminEntitiesPanel initialTab={entityTab} />}
        {section === 'assign-doctors' && <AdminAssignDoctorsPanel />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  tabBarWrap: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingVertical: 9,
  },
  tabBar: { paddingHorizontal: 14, gap: 8 },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: { backgroundColor: '#064e3b' },
  tabTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
});
