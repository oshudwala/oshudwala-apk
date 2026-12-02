import apiClient from './client';

export const walletService = {
  /**
   * Get referral rewards
   * GET /api/v1/wallet/referrals
   */
  async getReferrals() {
    try {
      const res = await apiClient.get('/wallet/referrals');
      return res.data?.data || res.data || [];
    } catch (err) {
      return [];
    }
  },

  /**
   * Get real authenticated wallet balance
   * GET /api/v1/wallet/balance
   */
  async getBalance() {
    try {
      const res = await apiClient.get('/wallet/balance');
      return res.data?.data || res.data || { balance: 0, currency: 'INR', coins: 0 };
    } catch (err) {
      return { balance: 0, currency: 'INR', coins: 0 };
    }
  },
};

export default walletService;
