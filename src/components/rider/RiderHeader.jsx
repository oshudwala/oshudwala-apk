import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Power, ShieldAlert } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import colors from '../../theme/colors';
import useAuthStore from '../../store/useAuthStore';
import useRiderStore from '../../store/useRiderStore';

export const RiderHeader = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuthStore();
  const { isOnline, toggleOnlineStatus } = useRiderStore();

  const isSmallScreen = width < 375;
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 28 : 14);

  return (
    <View style={[styles.container, { paddingTop: topPadding }]}>
      {/* Top Bar */}
      <View style={styles.row}>
        {/* Rider Info */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push('/(rider)/profile')}
          style={styles.profileGroup}
        >
          <View style={styles.avatarBorder}>
            <Image
              source={{
                uri:
                  user?.avatar ||
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80',
              }}
              style={styles.avatar}
            />
          </View>
          <View style={{ flexShrink: 1 }}>
            <View style={styles.badgeRow}>
              <Text style={styles.riderName} numberOfLines={1}>
                {user?.name || 'Rider'}
              </Text>
              {!isSmallScreen && (
                <View style={styles.roleTag}>
                  <Text style={styles.roleText}>RIDER</Text>
                </View>
              )}
            </View>
            <Text style={styles.zoneText} numberOfLines={1}>
              Zone: Durgapur Central Hub
            </Text>
          </View>
        </TouchableOpacity>

        {/* Online / Offline Status Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={toggleOnlineStatus}
          style={[styles.statusToggle, isOnline ? styles.onlineBg : styles.offlineBg]}
        >
          <Power size={13} color="#FFFFFF" />
          <Text style={styles.statusToggleText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.forestDark,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  profileGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  avatarBorder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: colors.mintLight,
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  riderName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  roleTag: {
    backgroundColor: '#16875B',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  roleText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  zoneText: {
    fontSize: 11,
    color: '#A7C4B8',
    marginTop: 1,
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    gap: 5,
    flexShrink: 0,
  },
  onlineBg: {
    backgroundColor: '#16875B',
  },
  offlineBg: {
    backgroundColor: '#64748B',
  },
  statusToggleText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default RiderHeader;
