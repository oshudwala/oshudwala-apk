import apiClient, { storage, STORAGE_KEYS } from './client';

export const userApi = {
  /**
   * Get current user's profile
   * GET /api/v1/users/profile
   */
  async getProfile() {
    const response = await apiClient.get('/users/profile');
    const profile = response.data?.data || response.data;
    if (profile) {
      const existingUserStr = await storage.getItem(STORAGE_KEYS.USER);
      let existingUser = {};
      try {
        existingUser = existingUserStr ? JSON.parse(existingUserStr) : {};
      } catch {}
      await storage.setItem(
        STORAGE_KEYS.USER,
        JSON.stringify({
          ...existingUser,
          id: profile.id,
          fullName: profile.fullName,
          phone: profile.phone,
          email: profile.email,
          avatar: profile.avatar || profile.avatarUrl || existingUser.avatar || null,
          avatarUrl: profile.avatarUrl || profile.avatar || existingUser.avatarUrl || null,
          role: profile.role?.name || profile.role || existingUser.role,
          referralCode: profile.referralCode ?? existingUser.referralCode ?? null,
          coinAccount: profile.coinAccount ?? existingUser.coinAccount ?? null,
          patientProfile: profile.patientProfile,
          riderProfile: profile.riderProfile ?? existingUser.riderProfile ?? null,
          zone: profile.zone ?? existingUser.zone ?? null,
          address: profile.address ?? existingUser.address ?? null,
          upiId: profile.upiId ?? existingUser.upiId ?? null,
        })
      );
    }
    return profile;
  },

  /**
   * Update current user's profile
   * PUT /api/v1/users/profile
   */
  async updateProfile(profileData) {
    const response = await apiClient.put('/users/profile', profileData);
    const updated = response.data?.data || response.data;
    if (updated) {
      const existingUserStr = await storage.getItem(STORAGE_KEYS.USER);
      let existingUser = {};
      try {
        existingUser = existingUserStr ? JSON.parse(existingUserStr) : {};
      } catch {}
      await storage.setItem(
        STORAGE_KEYS.USER,
        JSON.stringify({
          ...existingUser,
          fullName: updated.fullName ?? existingUser.fullName,
          email: updated.email ?? existingUser.email,
          avatar: updated.avatar || updated.avatarUrl || existingUser.avatar || null,
          avatarUrl: updated.avatarUrl || updated.avatar || existingUser.avatarUrl || null,
          patientProfile: updated.patientProfile ?? existingUser.patientProfile,
          riderProfile: updated.riderProfile ?? existingUser.riderProfile ?? null,
          zone: updated.zone ?? existingUser.zone ?? null,
          address: updated.address ?? existingUser.address ?? null,
          upiId: updated.upiId ?? existingUser.upiId ?? null,
        })
      );
    }
    return updated;
  },

  /**
   * Get all active addresses of the user
   * GET /api/v1/users/addresses
   */
  async getAddresses() {
    const response = await apiClient.get('/users/addresses');
    return response.data?.data || response.data || [];
  },

  /**
   * Add a new address
   * POST /api/v1/users/addresses
   */
  async addAddress(addressData) {
    const response = await apiClient.post('/users/addresses', addressData);
    return response.data?.data || response.data;
  },

  /**
   * Edit Address
   * PUT /api/v1/users/addresses/:id
   */
  async updateAddress(id, addressData) {
    const response = await apiClient.put(`/users/addresses/${id}`, addressData);
    return response.data?.data || response.data;
  },

  /**
   * Delete Address (soft delete)
   * DELETE /api/v1/users/addresses/:id
   */
  async deleteAddress(id) {
    const response = await apiClient.delete(`/users/addresses/${id}`);
    return response.data?.data || response.data;
  },
};

export default userApi;
