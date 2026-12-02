import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  User,
  MapPin,
  FileText,
  Calendar,
  Package,
  Wallet,
  Bell,
  HelpCircle,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Bike,
  Globe,
  Check,
  Stethoscope,
  Building2,
} from 'lucide-react-native';
import colors from '../../../src/theme/colors';
import Header from '../../../src/components/common/Header';
import useAuthStore from '../../../src/store/useAuthStore';
import useLanguageStore from '../../../src/store/useLanguageStore';
import ROLES from '../../../src/constants/roles';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { language, setLanguage, t } = useLanguageStore();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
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

  const handleSwitchToRider = () => {
    if (user?.role === ROLES.RIDER) {
      router.replace('/(rider)/home');
    } else {
      Alert.alert(
        'Rider Access Required',
        'Your account is currently registered as a Patient. Rider access requires official administrator onboarding.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <Image
            source={{
              uri:
                user?.avatar ||
                'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80',
            }}
            style={styles.avatar}
          />
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.fullName || user?.name || 'Oshud Wala Patient'}</Text>
            <Text style={styles.userPhone}>{user?.phone || 'No phone registered'}</Text>
            <Text style={styles.userEmail}>{user?.email || 'No email registered'}</Text>
          </View>
        </View>

        {/* Language Translator Card */}
        <View style={styles.languageCard}>
          <View style={styles.languageHeader}>
            <Globe size={18} color={colors.forestPrimary} />
            <Text style={styles.languageTitle}>
              {t('language', 'Language Translator')} / ভাষা
            </Text>
          </View>

          <View style={styles.langChoicesRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setLanguage('en')}
              style={[
                styles.langOptionBtn,
                language === 'en' && styles.langOptionBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.langOptionText,
                  language === 'en' && styles.langOptionTextActive,
                ]}
              >
                🇬🇧 English
              </Text>
              {language === 'en' && <Check size={14} color="#FFFFFF" />}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setLanguage('bn')}
              style={[
                styles.langOptionBtn,
                language === 'bn' && styles.langOptionBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.langOptionText,
                  language === 'bn' && styles.langOptionTextActive,
                ]}
              >
                🇧🇩 বাংলা (Bengali)
              </Text>
              {language === 'bn' && <Check size={14} color="#FFFFFF" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Switch Role Quick Banner (For Reviewer / Dev convenience) */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSwitchToRider}
          style={styles.switchRoleCard}
        >
          <View style={styles.switchRoleIcon}>
            <Bike size={20} color={colors.forestPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchRoleTitle}>Switch to Rider App</Text>
            <Text style={styles.switchRoleSub}>View rider deliveries, QR scanning, and earnings</Text>
          </View>
          <ChevronRight size={18} color={colors.forestPrimary} />
        </TouchableOpacity>

        {/* Menu Groups */}
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/doctors/index')}
          >
            <View style={styles.menuLeft}>
              <Stethoscope size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Find Doctors Directory</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/pharmacies/index')}
          >
            <View style={styles.menuLeft}>
              <Building2 size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Explore Partner Clinics</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/profile/addresses')}
          >
            <View style={styles.menuLeft}>
              <MapPin size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Saved Delivery Addresses</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/orders')}
          >
            <View style={styles.menuLeft}>
              <Package size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>My Orders</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/appointments')}
          >
            <View style={styles.menuLeft}>
              <Calendar size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>My Appointments & Tokens</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/prescriptions/upload')}
          >
            <View style={styles.menuLeft}>
              <FileText size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Upload Prescriptions</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/wallet')}
          >
            <View style={styles.menuLeft}>
              <Wallet size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Oshud Wala Wallet</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/(patient)/profile/notifications')}
          >
            <View style={styles.menuLeft}>
              <Bell size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Notifications</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => Alert.alert('Customer Care', 'Call our 24/7 patient helpline at 09612000000')}
          >
            <View style={styles.menuLeft}>
              <HelpCircle size={18} color={colors.forestPrimary} />
              <Text style={styles.menuText}>Help & Support</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, { borderBottomWidth: 0 }]}
            onPress={handleLogout}
          >
            <View style={styles.menuLeft}>
              <LogOut size={18} color="#EF4444" />
              <Text style={[styles.menuText, { color: '#EF4444' }]}>Sign Out</Text>
            </View>
            <ChevronRight size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>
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
    paddingBottom: 110,
    backgroundColor: colors.surfaceBg,
  },
  languageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D4EFE1',
    marginBottom: 14,
  },
  languageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  languageTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forestDark,
  },
  langChoicesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  langOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FCF9',
    borderWidth: 1,
    borderColor: '#D4EFE1',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  langOptionBtnActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  langOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forestDark,
  },
  langOptionTextActive: {
    color: '#FFFFFF',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forestDark,
  },
  userPhone: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  userEmail: {
    fontSize: 11,
    color: colors.textMuted,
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
    marginBottom: 16,
    gap: 12,
  },
  switchRoleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRoleTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forestPrimary,
  },
  switchRoleSub: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E6ECE8',
    marginBottom: 14,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F5F2',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMain,
  },
});
