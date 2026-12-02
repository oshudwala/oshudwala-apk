import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import {
  Bike,
  ShieldCheck,
  MapPin,
  Phone,
  LogOut,
  ChevronRight,
  HelpCircle,
  Star,
  UserCheck,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';
import useAuthStore from '../../src/store/useAuthStore';
import ROLES from '../../src/constants/roles';

export default function RiderProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout, setRole } = useAuthStore();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out from the Rider App?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handleSwitchToPatient = () => {
    setRole(ROLES.PATIENT);
    router.replace('/(patient)/home');
  };

  return (
    <View style={[styles.safeArea, { paddingTop: Math.max(insets.top, 24) }]}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Rider Profile Card */}
        <View style={styles.profileCard}>
          <Image
            source={{
              uri:
                user?.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
            }}
            style={styles.avatar}
          />
          <View style={styles.infoCol}>
            <View style={styles.badgeRow}>
              <Text style={styles.riderName}>{user?.name || 'Tanvir Hossain'}</Text>
              <View style={styles.verifiedTag}>
                <ShieldCheck size={11} color="#FFFFFF" />
                <Text style={styles.verifiedText}>VERIFIED</Text>
              </View>
            </View>
            <Text style={styles.riderPhone}>{user?.phone || '+91 98000 00000'}</Text>

            <View style={styles.ratingRow}>
              <Star size={13} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.ratingText}>4.9 (342 Trips Completed)</Text>
            </View>
          </View>
        </View>

        {/* Operational Zone & Vehicle Card */}
        <View style={styles.operationalCard}>
          <Text style={styles.cardHeader}>Operations & Fleet Data</Text>

          <View style={styles.opItem}>
            <MapPin size={16} color={colors.forestPrimary} />
            <View>
              <Text style={styles.opLabel}>Assigned Hub & Sector</Text>
              <Text style={styles.opValue}>Durgapur City Centre Central Hub</Text>
            </View>
          </View>

          <View style={styles.opItem}>
            <Bike size={16} color={colors.forestPrimary} />
            <View>
              <Text style={styles.opLabel}>Vehicle Registration</Text>
              <Text style={styles.opValue}>WB 68 AA 1234 (Motorbike)</Text>
            </View>
          </View>

          <View style={styles.opItem}>
            <UserCheck size={16} color={colors.forestPrimary} />
            <View>
              <Text style={styles.opLabel}>KYC Verification</Text>
              <Text style={[styles.opValue, { color: '#16875B' }]}>
                Approved & Active (Oshud Wala Partner ID #R-1092)
              </Text>
            </View>
          </View>
        </View>

        {/* Switch Role Card to Patient */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSwitchToPatient}
          style={styles.switchRoleCard}
        >
          <View style={styles.switchIcon}>
            <Text style={{ fontSize: 20 }}>🩺</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Switch to Patient App</Text>
            <Text style={styles.switchSub}>
              Browse medicines, featured doctors, and pharmacy catalog
            </Text>
          </View>
          <ChevronRight size={18} color={colors.forestPrimary} />
        </TouchableOpacity>

        {/* Menu Options */}
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(rider)/earnings')}
          >
            <Text style={styles.menuText}>Earnings & Bank Payouts</Text>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(rider)/delivery-history')}
          >
            <Text style={styles.menuText}>Completed Delivery Logs</Text>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => Alert.alert('Rider Dispatch Support', 'Call Rider Hotline at 09612000000')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <HelpCircle size={16} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Dispatch Desk Hotline</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, { borderBottomWidth: 0 }]}
            onPress={handleLogout}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LogOut size={16} color="#EF4444" />
              <Text style={[styles.menuText, { color: '#EF4444' }]}>Sign Out</Text>
            </View>
            <ChevronRight size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>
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
    backgroundColor: '#F8FAFC',
    minHeight: '100%',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
    gap: 14,
  },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
  },
  infoCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  riderName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#16875B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  verifiedText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  riderPhone: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.forestDeep,
  },
  operationalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  cardHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestDeep,
    marginBottom: 12,
  },
  opItem: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  opLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  opValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    marginTop: 1,
  },
  switchRoleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.mintLight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#C2E5D1',
    marginBottom: 14,
    gap: 12,
  },
  switchIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  switchSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMain,
  },
});
