import apiClient from './client';

export const riderService = {
  /**
   * Get active and assigned rider deliveries
   * GET /api/v1/rider/deliveries
   */
  async getDeliveries() {
    try {
      const res = await apiClient.get('/rider/deliveries');
      return res.data?.data || res.data || [];
    } catch (err) {
      return [];
    }
  },

  /**
   * Get rider performance and earnings statistics
   * GET /api/v1/rider/stats
   */
  async getStats() {
    try {
      const res = await apiClient.get('/rider/stats');
      return res.data?.data || res.data || { totalDeliveries: 0, earningsToday: 0, rating: 5.0 };
    } catch (err) {
      return { totalDeliveries: 0, earningsToday: 0, rating: 5.0 };
    }
  },

  /**
   * Verify pickup QR code at pharmacy counter
   * POST /api/v1/rider/deliveries/:id/pickup-qr
   */
  async verifyPickupQr(qrCode, deliveryId) {
    const res = await apiClient.post(`/rider/deliveries/${deliveryId}/pickup-qr`, { qrCode });
    return res.data?.data || res.data;
  },

  /**
   * Verify delivery OTP with customer
   * POST /api/v1/rider/deliveries/:id/verify-otp
   */
  async verifyDeliveryOtp(otp, deliveryId) {
    const res = await apiClient.post(`/rider/deliveries/${deliveryId}/verify-otp`, { otp });
    return res.data?.data || res.data;
  },

  /**
   * Request earnings withdrawal to bank or mobile wallet
   * POST /api/v1/wallet/withdraw
   */
  async requestWithdrawal(amount, accountDetails) {
    const res = await apiClient.post('/wallet/withdraw', { amount, ...accountDetails });
    return res.data?.data || res.data;
  },
};

export default riderService;
