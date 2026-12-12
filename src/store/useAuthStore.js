import { create } from 'zustand';
import { authService } from '../services/api/authService';
import { userApi } from '../services/api/user.api';
import { notificationApi } from '../services/api/notification.api';
import apiClient, { storage, STORAGE_KEYS, subscribeToSessionExpiry } from '../services/api/client';
import ROLES, { normalizeRole } from '../constants/roles';
import { clearAllSessionCaches } from './sessionCleanup';

/**
 * Dynamically distinguish between Pharmacy and Clinic accounts by inspecting /pharmacies/my
 * Matches WebApp AuthContext.resolveClinicOrPharmacyRole
 */
const resolveClinicOrPharmacyRole = async (baseRole) => {
  const effectiveRole = normalizeRole(baseRole);
  if (effectiveRole === ROLES.PHARMACY || effectiveRole === ROLES.CLINIC) {
    try {
      const response = await Promise.race([
        apiClient.get('/pharmacies/my'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('facility-check-timeout')), 2500)),
      ]);
      const myPharmacies = response.data?.data || response.data;
      const primaryFacility = Array.isArray(myPharmacies) ? myPharmacies[0] : myPharmacies;
      if (
        primaryFacility &&
        primaryFacility.hasClinicService &&
        (!primaryFacility.hasMedicineService ||
          primaryFacility.name?.toLowerCase().includes('clinic'))
      ) {
        return ROLES.CLINIC;
      }
    } catch {
      // Keep effectiveRole on timeout or check failure
    }
  }
  return effectiveRole;
};

/**
 * Sync full backend user profile in the background without blocking login navigation.
 */
const hydrateProfileInBackground = async (set, get, baseRole) => {
  const startToken = get().token;
  const startUserId = get().user?.id;
  if (!startToken) return;
  try {
    const profile = await userApi.getProfile();
    if (!profile) return;
    if (!get().isAuthenticated || get().token !== startToken) return;
    if (startUserId && profile.id && startUserId !== profile.id) return;

    const effectiveRole = await resolveClinicOrPharmacyRole(
      profile.role?.name || profile.role || baseRole || get().role
    );
    if (!get().isAuthenticated || get().token !== startToken) return;

    const current = get().user || {};
    const updatedUser = {
      ...current,
      id: profile.id,
      name: profile.fullName,
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      referralCode: profile.referralCode ?? current.referralCode ?? null,
      coinAccount: profile.coinAccount ?? current.coinAccount ?? null,
      role: effectiveRole,
      patientProfile: profile.patientProfile,
    };
    set({ user: updatedUser, role: effectiveRole });
    await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
  } catch {}
};

export const useAuthStore = create((set, get) => ({
  user: null,
  role: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  // Initialize and restore session from secure storage
  initAuth: async () => {
    try {
      const [token, legacyToken, savedUserStr] = await Promise.all([
        storage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
        storage.getItem('oshud_wala_auth_token'),
        storage.getItem(STORAGE_KEYS.USER),
      ]);
      const resolvedToken = token || legacyToken;

      if (resolvedToken) {
        let userObj = null;
        if (savedUserStr) {
          try {
            userObj = JSON.parse(savedUserStr);
          } catch {}
        }

        const cachedNormalizedRole = normalizeRole(userObj?.role);
        set({
          token: resolvedToken,
          user: userObj ? { ...userObj, role: cachedNormalizedRole } : null,
          role: cachedNormalizedRole,
          isAuthenticated: true,
          isLoading: false,
        });

        // Background profile hydration from backend
        hydrateProfileInBackground(set, get, userObj?.role);
        return;
      }
    } catch (e) {
      console.warn('Session hydration error', e);
    }

    // Default unauthenticated state
    set({
      isLoading: false,
      user: null,
      token: null,
      role: null,
      isAuthenticated: false,
    });
  },

  setRole: (newRole) => {
    const normalized = normalizeRole(newRole);
    set((state) => ({
      role: normalized,
      user: state.user ? { ...state.user, role: normalized } : null,
    }));
  },

  // Request OTP for patient phone login / registration
  sendOtp: async (phone) => {
    set({ isLoading: true });
    try {
      const res = await authService.sendOtp(phone);
      set({ isLoading: false });
      return res;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  // Verify Login OTP
  verifyLoginOtp: async ({ phone, otp }) => {
    set({ isLoading: true });
    try {
      await clearAllSessionCaches();
      const res = await authService.verifyLoginOtp({ phone, otp });
      const userRole = normalizeRole(res.user?.role || ROLES.PATIENT);

      set({
        user: { ...res.user, role: userRole },
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});
      hydrateProfileInBackground(set, get, userRole);
      return { success: true, user: { ...res.user, role: userRole } };
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  // Unified OTP verification matching WebApp's verifyOtp
  verifyOtp: async ({ phone, otp, fullName, email, isNewUser, password }) => {
    if (isNewUser) {
      return await get().registerWithOtp({ fullName, phone, email, otp, password });
    }
    return await get().verifyLoginOtp({ phone, otp });
  },

  // Register with OTP
  registerWithOtp: async ({ fullName, phone, email, otp, password }) => {
    set({ isLoading: true });
    try {
      await clearAllSessionCaches();
      const res = await authService.registerWithOtp({ fullName, phone, email, otp, password });
      const userRole = normalizeRole(res.user?.role || ROLES.PATIENT);

      set({
        user: { ...res.user, role: userRole },
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});
      hydrateProfileInBackground(set, get, userRole);
      return { success: true, user: { ...res.user, role: userRole } };
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  login: async ({ email, identifier, password }) => {
    set({ isLoading: true });
    try {
      await clearAllSessionCaches();
      const res = await authService.login({ email, identifier, password });
      const effectiveRole = await resolveClinicOrPharmacyRole(res.user?.role || ROLES.PATIENT);
      const resolvedUser = {
        ...res.user,
        name: res.user?.fullName || res.user?.name,
        role: effectiveRole,
      };

      set({
        user: resolvedUser,
        role: effectiveRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      // Hydrate full profile & push token in background so route transition happens immediately
      hydrateProfileInBackground(set, get, effectiveRole);
      notificationApi.registerForPushNotificationsAsync().catch(() => {});

      return { success: true, user: resolvedUser };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        status: err.status,
        error: err.message || 'Login failed. Please verify your credentials.',
      };
    }
  },

  register: async (registerData) => {
    set({ isLoading: true });
    try {
      await clearAllSessionCaches();
      const res = await authService.register(registerData);
      const userRole = normalizeRole(res.user?.role || ROLES.PATIENT);

      set({
        user: { ...res.user, role: userRole },
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});

      return { success: true, user: { ...res.user, role: userRole } };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        error: err.message || 'Registration failed. Please try again.',
      };
    }
  },

  refreshUserProfile: async () => {
    try {
      const profile = await userApi.getProfile();
      if (profile) {
        const effectiveRole = await resolveClinicOrPharmacyRole(
          profile.role?.name || profile.role || get().role
        );
        const current = get().user || {};
        const updatedUser = {
          ...current,
          id: profile.id,
          name: profile.fullName,
          fullName: profile.fullName,
          email: profile.email,
          phone: profile.phone,
          avatar: profile.avatar || profile.avatarUrl || current.avatar || null,
          avatarUrl: profile.avatarUrl || profile.avatar || current.avatarUrl || null,
          referralCode: profile.referralCode ?? current.referralCode ?? null,
          coinAccount: profile.coinAccount ?? current.coinAccount ?? null,
          role: effectiveRole,
          patientProfile: profile.patientProfile,
          riderProfile: profile.riderProfile ?? current.riderProfile ?? null,
          zone: profile.zone ?? current.zone ?? null,
          address: profile.address ?? current.address ?? null,
          upiId: profile.upiId ?? current.upiId ?? null,
        };
        set({ user: updatedUser, role: effectiveRole });
        await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
        return updatedUser;
      }
    } catch {}
    return get().user;
  },

  patchUser: async (fields) => {
    const current = get().user || {};
    const nextUser = { ...current, ...fields };
    set({ user: nextUser });
    await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));
    return nextUser;
  },

  updateProfile: async (fields) => {
    set({ isLoading: true });
    try {
      const updated = await userApi.updateProfile(fields);
      const current = get().user || {};
      const nextUser = {
        ...current,
        name: updated.fullName || current.name,
        fullName: updated.fullName || current.fullName,
        email: updated.email ?? current.email,
        avatar: updated.avatar || updated.avatarUrl || current.avatar || null,
        avatarUrl: updated.avatarUrl || updated.avatar || current.avatarUrl || null,
        patientProfile: updated.patientProfile || current.patientProfile,
        riderProfile: updated.riderProfile || current.riderProfile,
        zone: updated.zone ?? current.zone ?? null,
        address: updated.address ?? current.address ?? null,
        upiId: updated.upiId ?? current.upiId ?? null,
      };
      set({
        user: nextUser,
        isLoading: false,
      });
      await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));
      return { success: true, profile: updated };
    } catch (err) {
      set({ isLoading: false });
      return { success: false, error: err.message };
    }
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn('Logout warning:', err.message);
    } finally {
      await storage.clearSession();
      await clearAllSessionCaches();
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        role: null,
      });
    }
  },
}));

// Auto logout on session expiry event
subscribeToSessionExpiry(() => {
  clearAllSessionCaches().catch(() => {});
  useAuthStore.setState({
    user: null,
    token: null,
    isAuthenticated: false,
    role: null,
    isLoading: false,
  });
});

export default useAuthStore;
