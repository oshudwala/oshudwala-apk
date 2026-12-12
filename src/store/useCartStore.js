import { create } from 'zustand';
import cartApi from '../services/api/cart.api';
import couponApi from '../services/api/coupon.api';

const mapCartItem = (backendItem) => {
  const prod = backendItem.product || {};
  const price = prod.mrpPaise != null ? prod.mrpPaise / 100 : (prod.price || backendItem.price || 0);
  return {
    id: prod.id || backendItem.productId,
    cartItemId: backendItem.id,
    name: prod.name || backendItem.name || 'Medicine',
    genericName: prod.genericName || '',
    price: price,
    discountPrice: price,
    unit: prod.packaging || prod.unit || 'Standard Pack',
    prescriptionRequired: Boolean(prod.requiresPrescription ?? backendItem.requiresPrescription),
    quantity: backendItem.quantity || 1,
    product: prod,
  };
};

export const useCartStore = create((set, get) => ({
  // Zero demo items - strictly live backend cart
  items: [],
  isLoading: false,
  couponCode: '',
  discountAmount: 0,
  appliedCoupon: null,
  deliveryFee: 40,

  /**
   * Fetch current authenticated patient cart from backend
   */
  fetchCart: async () => {
    try {
      set({ isLoading: true });
      const cart = await cartApi.getCart();
      if (cart && Array.isArray(cart.items)) {
        const mappedItems = cart.items.map(mapCartItem);
        set({ items: mappedItems, isLoading: false });
        return mappedItems;
      }
      set({ isLoading: false });
      return get().items;
    } catch (error) {
      console.warn('Failed to fetch backend cart:', error?.message || error);
      set({ isLoading: false });
      return get().items;
    }
  },

  /**
   * Add item to cart and sync with backend
   */
  addItem: async (product, qty = 1) => {
    const targetId = product.id || product.productId;
    set((state) => {
      const existing = state.items.find((item) => item.id === targetId);
      if (existing) {
        return {
          items: state.items.map((item) =>
            item.id === targetId ? { ...item, quantity: item.quantity + qty } : item
          ),
        };
      }
      return {
        items: [
          ...state.items,
          {
            ...product,
            id: targetId,
            quantity: qty,
            price: product.price || (product.mrpPaise ? product.mrpPaise / 100 : 0),
            discountPrice:
              product.discountPrice ||
              product.price ||
              (product.mrpPaise ? product.mrpPaise / 100 : 0),
          },
        ],
      };
    });

    try {
      if (targetId) {
        const res = await cartApi.addItem(targetId, qty);
        if (res && Array.isArray(res.items)) {
          set({ items: res.items.map(mapCartItem) });
        }
      }
    } catch (err) {
      console.warn('Backend cart addItem warning:', err?.message || err);
    }
  },

  /**
   * Remove item from cart and sync with backend
   */
  removeItem: async (productId) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== productId),
    }));

    try {
      if (productId) {
        const res = await cartApi.removeItem(productId);
        if (res && Array.isArray(res.items)) {
          set({ items: res.items.map(mapCartItem) });
        }
      }
    } catch (err) {
      console.warn('Backend cart removeItem warning:', err?.message || err);
    }
  },

  /**
   * Update item quantity and sync with backend
   */
  updateQuantity: async (productId, delta) => {
    const currentItem = get().items.find((item) => item.id === productId);
    if (!currentItem) return;

    const newQty = currentItem.quantity + delta;

    if (newQty <= 0) {
      await get().removeItem(productId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.id === productId ? { ...item, quantity: newQty } : item
      ),
    }));

    try {
      const res = await cartApi.updateItemQuantity(productId, newQty);
      if (res && Array.isArray(res.items)) {
        set({ items: res.items.map(mapCartItem) });
      }
    } catch (err) {
      console.warn('Backend cart updateQuantity warning:', err?.message || err);
    }
  },

  /**
   * Validate and apply coupon using backend /coupons/validate
   */
  applyCoupon: async (code) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: 'Please enter a coupon code.' };
    }
    try {
      const subtotalPaise = Math.round(get().getSubtotal() * 100);
      const res = await couponApi.validateCoupon(cleanCode, subtotalPaise);
      const discountRs =
        res?.discountPaise !== undefined
          ? Number((Number(res.discountPaise) / 100).toFixed(2))
          : Number(res?.discount || 0);
      set({
        couponCode: res?.code || cleanCode,
        discountAmount: discountRs,
        appliedCoupon: res,
      });
      return {
        success: true,
        message: `Coupon '${cleanCode}' applied (-₹${discountRs})`,
        discountAmount: discountRs,
      };
    } catch (err) {
      return {
        success: false,
        message: err?.message || 'Invalid or expired promo code.',
      };
    }
  },

  removeCoupon: () => {
    set({ couponCode: '', discountAmount: 0, appliedCoupon: null });
  },

  clearCart: async () => {
    set({ items: [], couponCode: '', discountAmount: 0, appliedCoupon: null });
    try {
      await cartApi.clearCart();
    } catch (err) {
      console.warn('Backend cart clearCart warning:', err?.message || err);
    }
  },

  resetLocal: () => {
    set({
      items: [],
      isLoading: false,
      couponCode: '',
      discountAmount: 0,
      appliedCoupon: null,
    });
  },

  getTotalCount: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0);
  },

  getSubtotal: () => {
    return get().items.reduce(
      (sum, item) => sum + (item.discountPrice || item.price) * item.quantity,
      0
    );
  },

  getTotal: () => {
    const subtotal = get().getSubtotal();
    const delivery = subtotal > 500 || subtotal === 0 ? 0 : get().deliveryFee;
    const discount = get().discountAmount;
    return Math.max(0, subtotal + delivery - discount);
  },
}));

export default useCartStore;
