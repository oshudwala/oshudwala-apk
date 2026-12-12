import apiClient from './client';

export const couponApi = {
  /**
   * Get coupons list
   * GET /api/v1/coupons
   */
  async getCoupons() {
    try {
      const response = await apiClient.get('/coupons');
      const data = response.data?.data || response.data || [];
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  /**
   * Patient: Validate coupon code against current subtotal (in paise)
   * POST /api/v1/coupons/validate
   */
  async validateCoupon(code, subtotalPaise) {
    const payload = {
      code: String(code || '').trim().toUpperCase(),
      subtotalPaise: Math.round(Number(subtotalPaise) || 0),
    };
    const response = await apiClient.post('/coupons/validate', payload);
    return response.data?.data || response.data;
  },
};

export default couponApi;
