import apiClient, { storage, STORAGE_KEYS } from './client';

export const authService = {
  /**
   * Request OTP for patient mobile login or registration
   * Directly integrates with real backend APITXT SMS gateway:
   *  - Existing user: POST /auth/login-otp/send
   *  - First-time user (404): POST /auth/send-otp
   */
  async sendOtp(phone) {
    const cleanPhone = String(phone || '').trim().replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length !== 10) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }

    try {
      // 1. Try sending login OTP to existing user
      const response = await apiClient.post('/auth/login-otp/send', { phone: cleanPhone });
      const data = response.data?.data || response.data;
      return {
        isNewUser: false,
        phone: cleanPhone,
        message: response.data?.message || `Login OTP sent to +91 ${cleanPhone}`,
        ...data,
      };
    } catch (err) {
      const isNotFound =
        err.status === 404 ||
        err.response?.status === 404 ||
        err.message?.includes('No account found') ||
        err.response?.data?.message?.includes('No account found');

      if (isNotFound) {
        // 2. Unregistered phone: send registration OTP
        try {
          const regRes = await apiClient.post('/auth/send-otp', { phone: cleanPhone });
          const regData = regRes.data?.data || regRes.data;
          return {
            isNewUser: true,
            phone: cleanPhone,
            message: 'Verification code sent to your mobile. Please enter your name to register.',
            ...regData,
          };
        } catch (regErr) {
          const regMsg =
            regErr.response?.data?.message ||
            regErr.message ||
            'Failed to send registration verification code.';
          throw new Error(regMsg);
        }
      }

      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Failed to send verification code. Please check your number and try again.';
      throw new Error(errMsg);
    }
  },

  /**
   * Verify Login OTP for existing patient
   * POST /auth/login-otp/verify
   * Body: { phone, otp }
   */
  async verifyLoginOtp({ phone, otp }) {
    const cleanPhone = String(phone || '').trim().replace(/[^0-9]/g, '');
    const cleanOtp = String(otp || '').trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit OTP received on your mobile.');
    }

    const response = await apiClient.post('/auth/login-otp/verify', {
      phone: cleanPhone,
      otp: cleanOtp,
    });

    const data = response.data?.data || response.data;
    if (data?.accessToken) {
      const patientUser = {
        ...data.user,
        id: data.user?.id || `usr_${cleanPhone}`,
        fullName: data.user?.fullName || data.user?.name || `Patient (+91 ${cleanPhone.slice(-4)})`,
        name: data.user?.fullName || data.user?.name || `Patient (+91 ${cleanPhone.slice(-4)})`,
        phone: data.user?.phone || cleanPhone,
        email: data.user?.email || null,
        role: 'PATIENT',
        status: data.user?.status || 'ACTIVE',
      };

      await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
      await storage.setItem('oshud_wala_auth_token', data.accessToken);
      if (data.refreshToken) {
        await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
      }
      if (data.sessionId) {
        await storage.setItem(STORAGE_KEYS.SESSION_ID, data.sessionId);
      }
      await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(patientUser));

      return {
        user: patientUser,
        token: data.accessToken,
        refreshToken: data.refreshToken,
        sessionId: data.sessionId,
      };
    }

    return data;
  },

  /**
   * Register a first-time user with OTP and profile info (Full Name, Email, Password)
   * POST /auth/register-otp
   * Body: { fullName, phone, email?, password, otp }
   */
  async registerWithOtp({ fullName, phone, email, otp, password }) {
    const cleanPhone = String(phone || '').trim().replace(/[^0-9]/g, '');
    const cleanOtp = String(otp || '').trim();
    const cleanName = String(fullName || '').trim();
    const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;

    if (!cleanName || cleanName.length < 2) {
      throw new Error('Please enter your full name (at least 2 characters).');
    }
    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit OTP received on your mobile.');
    }

    const securePassword =
      password && password.length >= 6
        ? password
        : `Oshud@${Math.random().toString(36).slice(-8)}A1`;

    const payload = {
      fullName: cleanName,
      phone: cleanPhone,
      password: securePassword,
      otp: cleanOtp,
    };
    if (cleanEmail) {
      payload.email = cleanEmail;
    }

    const response = await apiClient.post('/auth/register-otp', payload);
    const data = response.data?.data || response.data;

    if (data?.accessToken) {
      const registeredUser = {
        ...data.user,
        id: data.user?.id || `usr_${cleanPhone}`,
        fullName: cleanName,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        role: 'PATIENT',
        status: 'ACTIVE',
      };

      await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
      await storage.setItem('oshud_wala_auth_token', data.accessToken);
      if (data.refreshToken) {
        await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
      }
      if (data.sessionId) {
        await storage.setItem(STORAGE_KEYS.SESSION_ID, data.sessionId);
      }
      await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(registeredUser));

      return {
        user: registeredUser,
        token: data.accessToken,
        refreshToken: data.refreshToken,
        sessionId: data.sessionId,
      };
    }

    return data;
  },

  /**
   * Unified OTP verification method matching WebApp's verifyOtp
   */
  async verifyOtp({ phone, otp, fullName, email, isNewUser, password }) {
    if (isNewUser) {
      return await this.registerWithOtp({ fullName, phone, email, otp, password });
    }
    return await this.verifyLoginOtp({ phone, otp });
  },

  /**
   * Log into backend account (Staff Email/Password or Phone/Password)
   * POST /auth/login
   * Body: { identifier, password }
   */
  async login({ email, identifier, password }) {
    const loginIdentifier = String(identifier || email || '').trim();

    const response = await apiClient.post('/auth/login', {
      identifier: loginIdentifier,
      password,
    });

    const data = response.data?.data || response.data;

    if (data?.accessToken) {
      const rawRole =
        typeof data.user?.role === 'object'
          ? data.user?.role?.name
          : data.user?.role || 'STAFF';
      let resolvedRole = String(rawRole || '').trim().toUpperCase();
      if (resolvedRole === 'ADMIN' || resolvedRole === 'SUPERADMIN') resolvedRole = 'SUPER_ADMIN';

      const resolvedUser = {
        ...data.user,
        role: resolvedRole,
      };

      await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
      await storage.setItem('oshud_wala_auth_token', data.accessToken);
      if (data.refreshToken) {
        await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
      }
      if (data.sessionId) {
        await storage.setItem(STORAGE_KEYS.SESSION_ID, data.sessionId);
      }
      await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(resolvedUser));

      return {
        user: resolvedUser,
        token: data.accessToken,
        refreshToken: data.refreshToken,
        sessionId: data.sessionId,
      };
    }

    return data;
  },

  /**
   * Register a new patient account (Standard)
   * POST /auth/register
   * Body: { fullName, phone, password, email? }
   */
  async register(data) {
    const payload = {
      fullName: String(data.fullName || data.name || '').trim(),
      phone: String(data.phone || '').trim().replace(/[^0-9]/g, ''),
      password: data.password,
    };
    if (data.email && String(data.email).trim()) {
      payload.email = String(data.email).trim().toLowerCase();
    }

    const response = await apiClient.post('/auth/register', payload);
    const resData = response.data?.data || response.data;

    if (resData?.accessToken) {
      const userObj = resData.user || {
        fullName: payload.fullName,
        name: payload.fullName,
        phone: payload.phone,
        email: payload.email,
        role: 'PATIENT',
      };

      await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, resData.accessToken);
      await storage.setItem('oshud_wala_auth_token', resData.accessToken);
      if (resData.refreshToken) {
        await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, resData.refreshToken);
      }
      if (resData.sessionId) {
        await storage.setItem(STORAGE_KEYS.SESSION_ID, resData.sessionId);
      }
      await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(userObj));

      return {
        user: userObj,
        token: resData.accessToken,
        refreshToken: resData.refreshToken,
        sessionId: resData.sessionId,
      };
    }

    return resData;
  },

  /**
   * Logout and revoke session
   * POST /auth/logout
   */
  async logout() {
    try {
      const sessionId = await storage.getItem(STORAGE_KEYS.SESSION_ID);
      if (sessionId) {
        await apiClient.post('/auth/logout', { sessionId });
      }
    } catch (err) {
      console.warn('Logout API warning:', err.message);
    } finally {
      await storage.clearSession();
    }
  },

  /**
   * Get active stored access token
   */
  async getCurrentSession() {
    const token =
      (await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) ||
      (await storage.getItem('oshud_wala_auth_token'));
    return token;
  },

  /**
   * Get cached user object
   */
  async getCurrentUser() {
    const userStr = await storage.getItem(STORAGE_KEYS.USER);
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },
};

export default authService;
