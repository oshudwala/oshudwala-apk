import apiClient from './client';

export const walletService = {
  /**
   * Get authenticated user's wallet (RIDER, PATIENT, PHARMACY)
   * GET /api/v1/wallet/my
   */
  async getMyWallet() {
    const res = await apiClient.get('/wallet/my');
    return res.data?.data || res.data || { balancePaise: 0, balance: 0, currency: 'INR' };
  },

  /**
   * Get Oshud Coins balance & transaction ledger from referrals/my (PATIENT)
   * GET /api/v1/referrals/my
   */
  async getCoinsSummary() {
    const res = await apiClient.get('/referrals/my');
    return res.data?.data || res.data || { balance: 0, rupeeValue: 0, entries: [] };
  },

  /**
   * Get combined wallet + coins balance for Patient UI
   */
  async getBalance() {
    const [wallet, coinsData] = await Promise.all([
      this.getMyWallet().catch(() => ({ balancePaise: 0 })),
      this.getCoinsSummary().catch(() => ({ balance: 0, rupeeValue: 0, entries: [] })),
    ]);

    const walletRupees =
      wallet?.balance !== undefined
        ? Number(wallet.balance)
        : Number(wallet?.balancePaise || 0) / 100;

    return {
      balance: walletRupees,
      balancePaise: Number(wallet?.balancePaise || 0),
      coins: Number(coinsData?.balance || 0),
      rupeeValue: Number(coinsData?.rupeeValue || Number(coinsData?.balance || 0) / 100),
      entries: Array.isArray(coinsData?.entries) ? coinsData.entries : [],
      walletTransactions: Array.isArray(wallet?.transactions) ? wallet.transactions : [],
    };
  },

  /**
   * List withdrawal requests
   * GET /api/v1/wallet/withdrawals
   */
  async getWithdrawals() {
    const res = await apiClient.get('/wallet/withdrawals');
    return res.data?.data || res.data || [];
  },

  /**
   * Request payout / withdrawal
   * POST /api/v1/wallet/withdrawals
   */
  async requestWithdrawal({ amount, amountPaise, payoutDetails, idempotencyKey }) {
    const res = await apiClient.post('/wallet/withdrawals', {
      ...(amount !== undefined ? { amount: Number(amount) } : {}),
      ...(amountPaise !== undefined ? { amountPaise: Number(amountPaise) } : {}),
      payoutDetails,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    return res.data?.data || res.data;
  },
};

export default walletService;
