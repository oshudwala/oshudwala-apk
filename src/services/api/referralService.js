import apiClient from './client';

export const referralService = {
  /**
   * Fetch authenticated patient's referral code, coin balance, and ledger
   * GET /api/v1/referrals/my
   */
  async getMyReferral() {
    const res = await apiClient.get('/referrals/my');
    return res.data?.data || res.data;
  },

  /**
   * Apply someone else's referral code to current account
   * POST /api/v1/referrals/apply
   */
  async applyReferral(referralCode) {
    const clean = String(referralCode || '').trim();
    const res = await apiClient.post('/referrals/apply', {
      referralCode: clean,
      code: clean,
      referrerId: clean,
    });
    return res.data?.data || res.data;
  },
};

export default referralService;
