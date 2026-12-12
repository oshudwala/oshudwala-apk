import { useEffect, useRef } from 'react';
import { Alert, BackHandler, Platform, ToastAndroid } from 'react-native';
import { usePathname, useRouter, useSegments } from 'expo-router';
import useAuthStore from '../store/useAuthStore';
import { ROLES, normalizeRole } from '../constants/roles';
import {
  buildConcreteHref,
  getFallbackHomeRoute,
  getRoleSessionKey,
  isRootDashboardSegments,
  isRouteAllowedForUser,
  isSegmentsAllowedForUser,
  popPreviousAllowedRoute,
  recordVisitedRoute,
  resetStackAndNavigate,
} from '../utils/roleSecurity';

const EXIT_DOUBLE_TAP_WINDOW_MS = 2500;

/**
 * Safe UI back navigation helper for shared subpages (e.g. Profile, Legal, Notifications).
 * Replays same-role history and falls back cleanly to the current role's home/dashboard.
 */
export const navigateSafeBack = (router, isAuthenticated, role, currentHref = null) => {
  const prevHref = popPreviousAllowedRoute(currentHref, isAuthenticated, role);
  if (prevHref && isRouteAllowedForUser(prevHref, isAuthenticated, role)) {
    try {
      if (typeof router?.navigate === 'function') {
        router.navigate(prevHref);
        return;
      }
      router?.replace?.(prevHref);
      return;
    } catch {}
  }

  const fallback = getFallbackHomeRoute(isAuthenticated, role);
  resetStackAndNavigate(router, fallback);
};

const showExitConfirmationAlert = () => {
  Alert.alert(
    'Exit OshudWala',
    'Do you want to exit the application?',
    [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Exit',
        style: 'destructive',
        onPress: () => BackHandler.exitApp(),
      },
    ],
    { cancelable: true }
  );
};

/**
 * Global Root-level Security Guard & Hardware Back Handler:
 * 1. Prevents non-patient staff roles from accessing any patient storefront/tabs or another role's pages.
 * 2. Prevents unauthenticated users from entering any staff workspace route.
 * 3. Records visited routes scoped strictly to the active (userId, role) session.
 * 4. Intercepts Android hardware Back so it replays same-role history, falls back to the current role's
 *    dashboard/home if nothing was visited, and asks for exit permission on double-back at the root.
 */
export function useRoleSecurityGuard() {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const { user, role, isAuthenticated, isLoading } = useAuthStore();

  const lastBackPressRef = useRef(0);
  const lastRedirectKeyRef = useRef('');

  const effectiveRole = isAuthenticated ? normalizeRole(user?.role || role) : ROLES.PATIENT;
  const sessionKey = getRoleSessionKey(user, isAuthenticated);
  const currentHref = buildConcreteHref(segments, pathname);

  // 1. Enforce strict route isolation & record valid same-role history
  useEffect(() => {
    if (isLoading) return;

    const cleanSegments = Array.isArray(segments) ? segments.filter(Boolean) : [];
    const allowed = isSegmentsAllowedForUser(cleanSegments, isAuthenticated, effectiveRole);

    if (!allowed) {
      const target = !isAuthenticated ? '/(auth)/login' : getFallbackHomeRoute(true, effectiveRole);
      const redirectKey = `${sessionKey}->${currentHref}->${target}`;
      if (lastRedirectKeyRef.current !== redirectKey) {
        lastRedirectKeyRef.current = redirectKey;
        resetStackAndNavigate(router, target);
      }
      return;
    }

    lastRedirectKeyRef.current = '';
    recordVisitedRoute(sessionKey, currentHref, cleanSegments, isAuthenticated, effectiveRole);
  }, [isLoading, segments, currentHref, isAuthenticated, effectiveRole, sessionKey, router]);

  // 2. Intercept Android hardware back press globally
  useEffect(() => {
    lastBackPressRef.current = 0;

    if (Platform.OS !== 'android') return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const cleanSegments = Array.isArray(segments) ? segments.filter(Boolean) : [];
      const topSegment = cleanSegments[0] || '';
      const secondSegment = cleanSegments[1] || '';

      // Auth & launch screens: never allow popping backward into a previously logged-out session
      if (!topSegment || topSegment === 'index' || topSegment === '(auth)') {
        if (topSegment === '(auth)' && secondSegment && secondSegment !== 'login') {
          try {
            router.replace('/(auth)/login');
          } catch {}
          return true;
        }
        const now = Date.now();
        if (lastBackPressRef.current && now - lastBackPressRef.current < EXIT_DOUBLE_TAP_WINDOW_MS) {
          lastBackPressRef.current = 0;
          showExitConfirmationAlert();
        } else {
          lastBackPressRef.current = now;
          ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        }
        return true;
      }

      // Guard fallback if somehow rendered on an unauthorized route
      if (!isSegmentsAllowedForUser(cleanSegments, isAuthenticated, effectiveRole)) {
        const target = !isAuthenticated ? '/(auth)/login' : getFallbackHomeRoute(true, effectiveRole);
        resetStackAndNavigate(router, target);
        return true;
      }

      // Root dashboard / Patient home: double-back asks for exit confirmation
      if (isRootDashboardSegments(cleanSegments, isAuthenticated, effectiveRole)) {
        const now = Date.now();
        if (lastBackPressRef.current && now - lastBackPressRef.current < EXIT_DOUBLE_TAP_WINDOW_MS) {
          lastBackPressRef.current = 0;
          showExitConfirmationAlert();
        } else {
          lastBackPressRef.current = now;
          ToastAndroid.show('Press back again to exit OshudWala', ToastAndroid.SHORT);
        }
        return true;
      }

      // Subpage or non-root tab: replay last same-role visited route, else return to role home/dashboard
      const prevHref = popPreviousAllowedRoute(currentHref, isAuthenticated, effectiveRole);
      if (prevHref && prevHref !== currentHref) {
        const isGroupTabRoute = topSegment.startsWith('(');
        try {
          if (!isGroupTabRoute && router.canGoBack?.()) {
            router.back();
            return true;
          }
          if (typeof router.navigate === 'function') {
            router.navigate(prevHref);
            return true;
          }
          router.replace(prevHref);
          return true;
        } catch {}
      }

      // Nothing visited earlier in this session -> go to current profile's root dashboard / home
      const fallbackHome = getFallbackHomeRoute(isAuthenticated, effectiveRole);
      if (currentHref !== fallbackHome) {
        resetStackAndNavigate(router, fallbackHome);
        return true;
      }

      return true;
    });

    return () => subscription.remove();
  }, [segments, currentHref, isAuthenticated, effectiveRole, sessionKey, router]);
}

export default useRoleSecurityGuard;
