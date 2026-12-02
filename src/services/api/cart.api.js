import apiClient from './client';

export const cartApi = {
  /**
   * Get current cart items (PATIENT role)
   * GET /api/v1/cart
   */
  async getCart() {
    try {
      const response = await apiClient.get('/cart');
      return response.data?.data || response.data;
    } catch (error) {
      console.warn('Backend cart fetch warning:', error?.response?.data || error.message);
      return null;
    }
  },

  /**
   * Add item to cart (PATIENT role)
   * POST /api/v1/cart/items
   * Body: { productId: "uuid", quantity: number }
   */
  async addItem(productId, quantity = 1) {
    try {
      const response = await apiClient.post('/cart/items', { productId, quantity });
      return response.data?.data || response.data;
    } catch (error) {
      console.warn('Backend cart addItem error:', error?.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Update item quantity in cart (PATIENT role)
   * PUT /api/v1/cart/items/:productId
   * Body: { quantity: number }
   */
  async updateItemQuantity(productId, quantity) {
    try {
      const response = await apiClient.put(`/cart/items/${productId}`, { quantity });
      return response.data?.data || response.data;
    } catch (error) {
      console.warn('Backend cart update error:', error?.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Remove item from cart (PATIENT role)
   * DELETE /api/v1/cart/items/:productId
   */
  async removeItem(productId) {
    try {
      const response = await apiClient.delete(`/cart/items/${productId}`);
      return response.data?.data || response.data;
    } catch (error) {
      console.warn('Backend cart remove error:', error?.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Clear all items from cart (PATIENT role)
   * DELETE /api/v1/cart
   */
  async clearCart() {
    try {
      const response = await apiClient.delete('/cart');
      return response.data?.data || response.data;
    } catch (error) {
      console.warn('Backend cart clear error:', error?.response?.data || error.message);
      throw error;
    }
  },
};

export default cartApi;
