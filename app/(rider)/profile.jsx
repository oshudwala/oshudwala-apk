import React, { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import colors from '../../src/theme/colors';
import RiderHeader from '../../src/components/rider/RiderHeader';
import RiderProfileSection from '../../src/components/profile/RiderProfileSection';
import useAuthStore from '../../src/store/useAuthStore';
import { resetStackAndNavigate } from '../../src/utils/roleSecurity';

export default function RiderProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, updateProfile, refreshUserProfile, logout } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshUserProfile().catch(() => {});
    setRefreshSignal((s) => s + 1);
    setRefreshing(false);
  }, [refreshUserProfile]);

  useFocusEffect(
    useCallback(() => {
      refreshUserProfile().catch(() => {});
      setRefreshSignal((s) => s + 1);
    }, [refreshUserProfile])
  );

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out from the Rider App?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          resetStackAndNavigate(router, '/(auth)/login');
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#FFFFFF" />
      <RiderHeader />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.forestPrimary]}
            tintColor={colors.forestPrimary}
          />
        }
      >
        <RiderProfileSection
          user={user}
          isAuthenticated={isAuthenticated}
          updateProfile={updateProfile}
          onLogout={handleLogout}
          refreshSignal={refreshSignal}
        />
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surfaceBg },
  content: { padding: 14 },
});
