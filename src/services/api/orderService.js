import apiClient, { storage } from './client';
import { MOCK_ORDERS } from '../mock/mockData';

const ORDERS_STORAGE_KEY = 'oshud_user_orders';

export const orderService = {
  /**
   * Fetch authenticated user's orders
   * GET /api/v1/orders/my
   */
  async getOrders() {
    try {
      const res = await apiClient.get('/orders/my');
      const data = res.data?.data || res.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('OrderService /orders/my fallback:', err.message);
      }
    }

    // Check cached locally placed orders
    try {
      const cached = await storage.getItem(ORDERS_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}

    return MOCK_ORDERS;
  },

  /**
   * Fetch single order by ID
   * GET /api/v1/orders/:id
   */
  async getOrderById(id) {
    try {
      const res = await apiClient.get(`/orders/${id}`);
      const data = res.data?.data || res.data;
      if (data) return data;
    } catch (err) {
      console.warn(`Backend /orders/${id} notice:`, err.message);
    }

    const all = await this.getOrders();
    return all.find((o) => o.id === id || o.orderNumber === id) || null;
  },

  /**
   * Create new order
   * POST /api/v1/orders
   */
  async createOrder(orderData) {
    const orderNumber = `OSH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder = {
      id: `ord_${Date.now()}`,
      orderNumber,
      date: 'Today, Just Now',
      status: 'PACKING',
      pharmacyName: orderData.pharmacyName || 'MedPlus Pharmacy • City Centre',
      pharmacyAddress: orderData.pharmacyAddress || 'City Centre, Durgapur',
      deliveryAddress: orderData.deliveryAddress || 'House 42, City Centre, Durgapur',
      items: orderData.items || [],
      totalAmount: orderData.totalAmount || 350,
      paymentMethod: orderData.paymentMethod || 'COD',
      timeline: [
        { title: 'Order Placed', time: 'Just now', completed: true },
        { title: 'Pharmacy Packing', time: 'In Progress', completed: true },
        { title: 'Rider Assigned', time: 'Pending', completed: false },
        { title: 'Out for Delivery', time: 'Pending', completed: false },
        { title: 'Delivered', time: 'Pending', completed: false },
      ],
      estimatedDelivery: '30-45 mins',
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await apiClient.post('/orders', orderData);
      const resData = res.data?.data || res.data;
      if (resData) {
        return {
          ...newOrder,
          ...resData,
        };
      }
    } catch (err) {
      console.warn('Backend /orders post notice:', err.message);
    }

    // Persist locally for immediate reactive tracking
    try {
      const currentList = await this.getOrders();
      const updated = [newOrder, ...currentList.filter((o) => o.id !== newOrder.id)];
      await storage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    return newOrder;
  },
};

export default orderService;
