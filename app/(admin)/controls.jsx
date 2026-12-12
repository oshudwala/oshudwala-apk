import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Sliders, ShieldCheck, Megaphone } from 'lucide-react-native';
import WorkspaceHeader from '../../src/components/workspace/WorkspaceHeader';
import AdminHomeControlsPanel from '../../src/components/admin/AdminHomeControlsPanel';
import AdminBookingRulesPanel from '../../src/components/admin/AdminBookingRulesPanel';
import AdminAnnouncementsPanel from '../../src/components/admin/AdminAnnouncementsPanel';

const SECTIONS = [
  { key: 'home', label: 'Patient Home', icon: Sliders },
  { key: 'rules', label: 'Booking Rules', icon: ShieldCheck },
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
];

export default function AdminControlsScreen() {
  const params = useLocalSearchParams();
  const [section, setSection] = useState(
    SECTIONS.some((s) => s.key === params?.section) ? params.section : 'home'
  );

  useEffect(() => {
    if (params?.section && SECTIONS.some((s) => s.key === params.section)) {
      setSection(params.section);
    }
  }, [params?.section]);

  return (
    <View style={styles.screen}>
      <WorkspaceHeader
        roleTitle="Platform Controls"
        subtitle="Patient homepage, booking rules & broadcasts"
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
        {section === 'home' && <AdminHomeControlsPanel />}
        {section === 'rules' && <AdminBookingRulesPanel />}
        {section === 'announcements' && <AdminAnnouncementsPanel />}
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: { backgroundColor: '#064e3b' },
  tabTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
});
