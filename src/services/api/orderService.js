import apiClient from './client';

export const orderService = {
  /**
   * Fetch authenticated patient's orders
   * GET /api/v1/orders/my
   */
  async getOrders() {
    const res = await apiClient.get('/orders/my');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Fetch single order by ID from patient's orders
   */
  async getOrderById(id) {
    const list = await this.getOrders();
    return list.find((o) => o.id === id || o.orderNumber === id) || null;
  },

  /**
   * Place COD / medicine order
   * POST /api/v1/orders
   */
  async createOrder(orderData) {
    const res = await apiClient.post('/orders', orderData);
    return res.data?.data || res.data;
  },

  /**
   * Cancel order (PATIENT / SUPER_ADMIN)
   * PATCH /api/v1/orders/:id/cancel
   */
  async cancelOrder(orderId, cancelReason) {
    const res = await apiClient.patch(`/orders/${orderId}/cancel`, {
      ...(cancelReason ? { cancelReason } : {}),
    });
    return res.data?.data || res.data;
  },
};

export default orderService;
