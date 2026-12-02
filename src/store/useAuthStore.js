import { create } from 'zustand';
import { authService } from '../services/api/authService';
import { userApi } from '../services/api/user.api';
import { notificationApi } from '../services/api/notification.api';
import { storage, STORAGE_KEYS, subscribeToSessionExpiry } from '../services/api/client';
import ROLES from '../constants/roles';

export const useAuthStore = create((set, get) => ({
  user: null,
  role: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  // Initialize and restore session from secure storage
  initAuth: async () => {
    try {
      const token =
        (await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) ||
        (await storage.getItem('oshud_wala_auth_token'));
      const savedUserStr = await storage.getItem(STORAGE_KEYS.USER);

      if (token) {
        let userObj = null;
        if (savedUserStr) {
          try {
            userObj = JSON.parse(savedUserStr);
          } catch {}
        }

        set({
          token,
          user: userObj,
          role: userObj?.role || ROLES.PATIENT,
          isAuthenticated: true,
          isLoading: false,
        });

        // Background profile hydration from backend
        try {
          const profile = await userApi.getProfile();
          if (profile) {
            const roleName = profile.role?.name || profile.role || userObj?.role || ROLES.PATIENT;
            const updatedUser = {
              ...userObj,
              id: profile.id,
              name: profile.fullName,
              fullName: profile.fullName,
              email: profile.email,
              phone: profile.phone,
              role: roleName,
              patientProfile: profile.patientProfile,
            };
            set({
              user: updatedUser,
              role: roleName,
            });
            await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
          }
        } catch (profileErr) {
          console.warn('Profile hydration warning:', profileErr.message);
        }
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
    set((state) => ({
      role: newRole,
      user: state.user ? { ...state.user, role: newRole } : null,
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
      const res = await authService.verifyLoginOtp({ phone, otp });
      const userRole = res.user?.role || ROLES.PATIENT;

      set({
        user: res.user,
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});
      return { success: true, user: res.user };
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
      const res = await authService.registerWithOtp({ fullName, phone, email, otp, password });
      const userRole = res.user?.role || ROLES.PATIENT;

      set({
        user: res.user,
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});
      return { success: true, user: res.user };
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  login: async ({ email, identifier, password }) => {
    set({ isLoading: true });
    try {
      const res = await authService.login({ email, identifier, password });
      const userRole = res.user?.role || ROLES.PATIENT;

      set({
        user: res.user,
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      // Try background profile hydration & push token registration
      try {
        const profile = await userApi.getProfile();
        if (profile) {
          const updatedUser = {
            ...res.user,
            name: profile.fullName,
            fullName: profile.fullName,
            email: profile.email,
            phone: profile.phone,
            role: profile.role?.name || profile.role || userRole,
            patientProfile: profile.patientProfile,
          };
          set({ user: updatedUser, role: updatedUser.role });
          await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
        }
      } catch {}

      // Register device token in background
      notificationApi.registerForPushNotificationsAsync().catch(() => {});

      return { success: true, user: res.user };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        error: err.message || 'Login failed. Please verify your credentials.',
      };
    }
  },

  register: async (registerData) => {
    set({ isLoading: true });
    try {
      const res = await authService.register(registerData);
      const userRole = res.user?.role || ROLES.PATIENT;

      set({
        user: res.user,
        role: userRole,
        token: res.token,
        isAuthenticated: true,
        isLoading: false,
      });

      notificationApi.registerForPushNotificationsAsync().catch(() => {});

      return { success: true, user: res.user };
    } catch (err) {
      set({ isLoading: false });
      return {
        success: false,
        error: err.message || 'Registration failed. Please try again.',
      };
    }
  },

  updateProfile: async (fields) => {
    set({ isLoading: true });
    try {
      const updated = await userApi.updateProfile(fields);
      set((state) => ({
        user: {
          ...state.user,
          name: updated.fullName || state.user?.name,
          fullName: updated.fullName || state.user?.fullName,
          email: updated.email || state.user?.email,
          patientProfile: updated.patientProfile || state.user?.patientProfile,
        },
        isLoading: false,
      }));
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
  useAuthStore.setState({
    user: null,
    token: null,
    isAuthenticated: false,
    role: null,
  });
});

export default useAuthStore;
