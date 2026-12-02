import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import useAuthStore from '../src/store/useAuthStore';
import LocationModal from '../src/components/patient/LocationModal';

// Configure foreground notification presentation behavior safely for Expo Go and native builds
try {
  if (Platform.OS !== 'web' && Notifications && typeof Notifications.setNotificationHandler === 'function') {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
} catch (e) {
  console.warn('Notifications handler init notice:', e?.message || e);
}

export default function RootLayout() {
  const router = useRouter();
  const initAuth = useAuthStore((state) => state.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Push Notification Response Handler (Foreground / Background Taps)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    let responseSubscription = null;
    try {
      if (typeof Notifications.addNotificationResponseReceivedListener === 'function') {
        responseSubscription = Notifications.addNotificationResponseReceivedListener(
          (response) => {
            try {
              const data = response?.notification?.request?.content?.data;
              if (data?.screen) {
                router.push(data.screen);
              } else if (data?.type === 'ORDER') {
                router.push('/(patient)/orders');
              } else if (data?.type === 'APPOINTMENT') {
                router.push('/(patient)/appointments');
              }
            } catch (err) {
              console.warn('Notification tap navigation error:', err);
            }
          }
        );
      }
    } catch (err) {
      console.warn('Notification listener registration notice:', err?.message || err);
    }

    return () => {
      try {
        responseSubscription?.remove?.();
      } catch {}
    };
  }, [router]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(patient)" options={{ headerShown: false }} />
          <Stack.Screen name="(rider)" options={{ headerShown: false }} />
        </Stack>
        <LocationModal />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
