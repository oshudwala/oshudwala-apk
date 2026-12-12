import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import useAuthStore from '../src/store/useAuthStore';
import LocationModal from '../src/components/patient/LocationModal';
import useRoleSecurityGuard from '../src/hooks/useRoleSecurityGuard';
import { ROLES, normalizeRole, getRoleDefaultRoute } from '../src/constants/roles';
import { isRouteAllowedForUser } from '../src/utils/roleSecurity';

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

  useRoleSecurityGuard();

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
              const authState = useAuthStore.getState();
              const activeRole = authState.isAuthenticated
                ? normalizeRole(authState.user?.role)
                : ROLES.PATIENT;

              if (
                data?.screen &&
                isRouteAllowedForUser(data.screen, authState.isAuthenticated, activeRole)
              ) {
                router.push(data.screen);
              } else if (data?.type === 'ORDER') {
                if (!authState.isAuthenticated || activeRole === ROLES.PATIENT) {
                  router.push('/(patient)/orders');
                } else if (activeRole === ROLES.PHARMACY) {
                  router.push('/(pharmacy)/orders');
                } else if (activeRole === ROLES.RIDER) {
                  router.push('/(rider)/assigned-orders');
                } else if (activeRole === ROLES.SUPER_ADMIN) {
                  router.push('/(admin)/management?section=orders');
                } else {
                  router.push(getRoleDefaultRoute(activeRole));
                }
              } else if (data?.type === 'APPOINTMENT') {
                if (!authState.isAuthenticated || activeRole === ROLES.PATIENT) {
                  router.push('/(patient)/appointments');
                } else if (activeRole === ROLES.DOCTOR) {
                  router.push('/(doctor)/appointments');
                } else if (activeRole === ROLES.CLINIC) {
                  router.push('/(clinic)/appointments');
                } else if (activeRole === ROLES.SUPER_ADMIN) {
                  router.push('/(admin)/management');
                } else {
                  router.push(getRoleDefaultRoute(activeRole));
                }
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
          <Stack.Screen name="(doctor)" options={{ headerShown: false }} />
          <Stack.Screen name="(pharmacy)" options={{ headerShown: false }} />
          <Stack.Screen name="(clinic)" options={{ headerShown: false }} />
          <Stack.Screen name="(rider)" options={{ headerShown: false }} />
          <Stack.Screen name="rider-pickup-qr" options={{ headerShown: false }} />
          <Stack.Screen name="(admin)" options={{ headerShown: false }} />
          <Stack.Screen name="account-profile" options={{ headerShown: false }} />
          <Stack.Screen name="inbox-notifications" options={{ headerShown: false }} />
          <Stack.Screen name="upload-prescription" options={{ headerShown: false }} />
          <Stack.Screen name="help-center" options={{ headerShown: false }} />
          <Stack.Screen name="privacy-policy" options={{ headerShown: false }} />
          <Stack.Screen name="terms-conditions" options={{ headerShown: false }} />
          <Stack.Screen name="account-deletion" options={{ headerShown: false }} />
          <Stack.Screen name="cart" options={{ headerShown: false }} />
          <Stack.Screen name="checkout" options={{ headerShown: false }} />
          <Stack.Screen name="doctors/index" options={{ headerShown: false }} />
          <Stack.Screen name="doctors/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="featured-doctors" options={{ headerShown: false }} />
          <Stack.Screen name="featured-clinics" options={{ headerShown: false }} />
          <Stack.Screen name="pharmacies/index" options={{ headerShown: false }} />
          <Stack.Screen name="pharmacies/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="products/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="prescriptions" options={{ headerShown: false }} />
          <Stack.Screen name="wallet" options={{ headerShown: false }} />
          <Stack.Screen name="addresses" options={{ headerShown: false }} />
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
