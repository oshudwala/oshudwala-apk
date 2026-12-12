import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Switch,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  User,
  Edit3,
  LogOut,
  Globe,
  Check,
  Bell,
  HelpCircle,
  ChevronRight,
  LayoutDashboard,
  ArrowRight,
  ShieldCheck,
  Camera,
} from 'lucide-react-native';
import colors from '../../theme/colors';
import useLanguageStore from '../../store/useLanguageStore';
import notificationApi from '../../services/api/notification.api';
import APP_CONFIG from '../../constants/config';

export function ProfileHeaderCard({
  name,
  roleLabel,
  email,
  phone,
  metaLine,
  avatarUrl,
  verifiedLabel,
  onEditPress,
  onLogout,
  onAvatarPress,
  avatarUploading = false,
}) {
  const AvatarWrap = onAvatarPress ? TouchableOpacity : View;
  return (
    <View style={profileStyles.headerCard}>
      <View style={profileStyles.headerTopRow}>
        <AvatarWrap
          activeOpacity={0.8}
          onPress={onAvatarPress}
          disabled={avatarUploading}
          style={{ position: 'relative' }}
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={profileStyles.avatar} />
          ) : (
            <View style={profileStyles.avatarFallback}>
              <User size={28} color={colors.forestPrimary} />
            </View>
          )}
          {onAvatarPress && (
            <View style={profileStyles.avatarCameraBadge}>
              {avatarUploading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Camera size={12} color="#FFFFFF" />
              )}
            </View>
          )}
        </AvatarWrap>

        <View style={{ flex: 1, gap: 3 }}>
          <View style={profileStyles.nameRoleRow}>
            <Text style={profileStyles.userName} numberOfLines={1}>
              {name || 'User'}
            </Text>
            <View style={profileStyles.roleBadge}>
              <Text style={profileStyles.roleBadgeText}>{roleLabel}</Text>
            </View>
            {!!verifiedLabel && (
              <View style={profileStyles.verifiedBadge}>
                <ShieldCheck size={10} color="#047857" />
                <Text style={profileStyles.verifiedBadgeText}>{verifiedLabel}</Text>
              </View>
            )}
          </View>
          {!!email && (
            <Text style={profileStyles.userEmail} numberOfLines={1}>
              {email}
            </Text>
          )}
          <Text style={profileStyles.userMeta} numberOfLines={2}>
            {phone ? `Phone: ${phone}` : ''}
            {phone && metaLine ? ' • ' : ''}
            {metaLine || ''}
          </Text>
        </View>
      </View>

      <View style={profileStyles.headerActionRow}>
        {onEditPress && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onEditPress}
            style={profileStyles.headerEditBtn}
          >
            <Edit3 size={14} color={colors.forestPrimary} />
            <Text style={profileStyles.headerEditText}>Edit Profile</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onLogout}
          style={profileStyles.headerLogoutBtn}
        >
          <LogOut size={14} color="#E11D48" />
          <Text style={profileStyles.headerLogoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function OperationsConsoleBanner({ roleLabel, subtitle, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={profileStyles.workspaceBanner}
    >
      <View style={profileStyles.workspaceIconWrap}>
        <LayoutDashboard size={20} color="#34D399" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={profileStyles.workspaceBannerTitle}>{roleLabel} Operations Console</Text>
        <Text style={profileStyles.workspaceBannerSub}>
          {subtitle || 'Return to your dedicated workspace dashboard'}
        </Text>
      </View>
      <ArrowRight size={18} color="#34D399" />
    </TouchableOpacity>
  );
}

export function SettingsTabCard({ isAuthenticated }) {
  const { language, setLanguage } = useLanguageStore();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [loading, setLoading] = useState(false);

  const loadPrefs = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const data = await notificationApi.getPreferences();
      if (data?.globalSettings?.pushEnabled !== undefined) {
        setPushEnabled(Boolean(data.globalSettings.pushEnabled));
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  const handleTogglePush = async (val) => {
    setPushEnabled(val);
    try {
      await notificationApi.updatePreferences({
        globalSettings: { pushEnabled: val },
      });
    } catch (err) {
      setPushEnabled(!val);
      Alert.alert('Error', err?.message || 'Failed to update notification preferences.');
    }
  };

  return (
    <View style={profileStyles.tabCard}>
      <View>
        <Text style={profileStyles.tabCardTitle}>Account Preferences</Text>
        <Text style={profileStyles.tabCardSub}>
          Manage platform language and live push notifications
        </Text>
      </View>

      <View style={profileStyles.languageBox}>
        <View style={profileStyles.languageHeader}>
          <Globe size={17} color={colors.forestPrimary} />
          <Text style={profileStyles.languageTitle}>Platform Language / ভাষা</Text>
        </View>
        <View style={profileStyles.langChoicesRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setLanguage('en')}
            style={[
              profileStyles.langOptionBtn,
              language === 'en' && profileStyles.langOptionBtnActive,
            ]}
          >
            <Text
              style={[
                profileStyles.langOptionText,
                language === 'en' && profileStyles.langOptionTextActive,
              ]}
            >
              English (EN)
            </Text>
            {language === 'en' && <Check size={14} color="#FFFFFF" />}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setLanguage('bn')}
            style={[
              profileStyles.langOptionBtn,
              language === 'bn' && profileStyles.langOptionBtnActive,
            ]}
          >
            <Text
              style={[
                profileStyles.langOptionText,
                language === 'bn' && profileStyles.langOptionTextActive,
              ]}
            >
              বাংলা (BN)
            </Text>
            {language === 'bn' && <Check size={14} color="#FFFFFF" />}
          </TouchableOpacity>
        </View>
      </View>

      <View style={profileStyles.prefSwitchRow}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={profileStyles.prefSwitchTitle}>Push Notifications</Text>
          <Text style={profileStyles.prefSwitchSub}>
            Receive live updates on orders, schedules, deposits & payouts
          </Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={colors.forestPrimary} />
        ) : (
          <Switch
            value={pushEnabled}
            onValueChange={handleTogglePush}
            trackColor={{ false: '#CBD5E1', true: colors.forestPrimary }}
            thumbColor="#FFFFFF"
          />
        )}
      </View>
    </View>
  );
}

export function ProfileFooterCard({ extraLinks = [], onLogout }) {
  const router = useRouter();
  return (
    <View style={profileStyles.menuGroup}>
      {extraLinks.map((lnk) => {
        const Icon = lnk.icon;
        return (
          <TouchableOpacity
            key={lnk.label}
            style={profileStyles.menuItem}
            onPress={lnk.onPress}
          >
            <View style={profileStyles.menuLeft}>
              {Icon && <Icon size={18} color={colors.forestPrimary} />}
              <Text style={profileStyles.menuText}>{lnk.label}</Text>
            </View>
            <ChevronRight size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity
        style={profileStyles.menuItem}
        onPress={() => router.push('/inbox-notifications')}
      >
        <View style={profileStyles.menuLeft}>
          <Bell size={18} color={colors.forestPrimary} />
          <Text style={profileStyles.menuText}>Notifications & Alerts</Text>
        </View>
        <ChevronRight size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={profileStyles.menuItem}
        onPress={() =>
          Alert.alert(
            'Support Desk',
            `Call our 24/7 helpline at ${APP_CONFIG.SUPPORT_PHONE}`
          )
        }
      >
        <View style={profileStyles.menuLeft}>
          <HelpCircle size={18} color={colors.forestPrimary} />
          <Text style={profileStyles.menuText}>Help & Support</Text>
        </View>
        <ChevronRight size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[profileStyles.menuItem, { borderBottomWidth: 0 }]}
        onPress={onLogout}
      >
        <View style={profileStyles.menuLeft}>
          <LogOut size={18} color="#EF4444" />
          <Text style={[profileStyles.menuText, { color: '#EF4444', fontWeight: '700' }]}>
            Sign Out
          </Text>
        </View>
        <ChevronRight size={16} color="#EF4444" />
      </TouchableOpacity>
    </View>
  );
}

export const profileStyles = StyleSheet.create({
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 3,
    borderColor: colors.forestPrimary,
  },
  avatarFallback: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.mintLight,
    borderWidth: 3,
    borderColor: colors.forestPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.forestDark,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRoleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  userName: { fontSize: 17.5, fontWeight: '900', color: colors.forestDark },
  roleBadge: {
    backgroundColor: colors.mintLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  roleBadgeText: { fontSize: 9.5, fontWeight: '800', color: colors.forestPrimary },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  verifiedBadgeText: { fontSize: 9, fontWeight: '800', color: '#047857' },
  userEmail: { fontSize: 12, color: colors.textSecondary },
  userMeta: { fontSize: 12, color: colors.forestPrimary, fontWeight: '600' },
  headerActionRow: { flexDirection: 'row', gap: 10 },
  headerEditBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mintLighter,
    borderWidth: 1,
    borderColor: '#C6E7D2',
    paddingVertical: 9,
    borderRadius: 12,
  },
  headerEditText: { fontSize: 12.5, fontWeight: '800', color: colors.forestPrimary },
  headerLogoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 9,
    borderRadius: 12,
  },
  headerLogoutText: { fontSize: 12.5, fontWeight: '800', color: '#E11D48' },

  workspaceBanner: {
    backgroundColor: colors.forestDark,
    borderRadius: 18,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  workspaceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workspaceBannerTitle: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  workspaceBannerSub: { fontSize: 11.5, color: '#A7F3D0', marginTop: 2 },

  tabsRow: { gap: 8, paddingVertical: 2 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 13,
  },
  tabPillActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  tabPillText: { fontSize: 12.5, fontWeight: '700', color: colors.forestDark },
  tabPillTextActive: { color: '#FFFFFF' },

  tabCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  tabCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  tabCardTitle: { fontSize: 16, fontWeight: '800', color: colors.forestDark },
  tabCardSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mintLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editPillText: { fontSize: 12, fontWeight: '800', color: colors.forestPrimary },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  infoBox: {
    width: '48.2%',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  infoBoxFull: {
    width: '100%',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  infoLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  infoVal: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark, marginTop: 3 },

  fieldLabel: { fontSize: 12, fontWeight: '700', color: colors.textMain, marginBottom: 4 },
  input: {
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textMain,
    marginBottom: 8,
  },
  disabledInput: {
    backgroundColor: '#F1F5F9',
    color: '#64748B',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  chipActive: { backgroundColor: colors.forestPrimary, borderColor: colors.forestPrimary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },

  editBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelEditBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
  },
  cancelEditText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  saveEditBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: colors.forestPrimary,
    alignItems: 'center',
  },
  saveEditText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },

  languageBox: {
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 10,
  },
  languageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  languageTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  langChoicesRow: { flexDirection: 'row', gap: 8 },
  langOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 10,
    borderRadius: 11,
  },
  langOptionBtnActive: {
    backgroundColor: colors.forestPrimary,
    borderColor: colors.forestPrimary,
  },
  langOptionText: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  langOptionTextActive: { color: '#FFFFFF' },

  prefSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceWarm,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  prefSwitchTitle: { fontSize: 13.5, fontWeight: '800', color: colors.forestDark },
  prefSwitchSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2 },

  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuText: { fontSize: 13.5, fontWeight: '600', color: colors.textMain },
});
