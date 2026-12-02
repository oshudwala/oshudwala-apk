import { create } from 'zustand';
import cartApi from '../services/api/cart.api';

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
    // Optimistic local update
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
            discountPrice: product.discountPrice || product.price || (product.mrpPaise ? product.mrpPaise / 100 : 0),
          },
        ],
      };
    });

    // Backend sync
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

    // Optimistic local update
    set((state) => ({
      items: state.items.map((item) =>
        item.id === productId ? { ...item, quantity: newQty } : item
      ),
    }));

    // Backend sync
    try {
      const res = await cartApi.updateItemQuantity(productId, newQty);
      if (res && Array.isArray(res.items)) {
        set({ items: res.items.map(mapCartItem) });
      }
    } catch (err) {
      console.warn('Backend cart updateQuantity warning:', err?.message || err);
    }
  },

  applyCoupon: (code) => {
    if (code.trim().toUpperCase() === 'OSHUDWALA10') {
      const subtotal = get().getSubtotal();
      const discount = Math.round(subtotal * 0.1);
      set({ couponCode: 'OSHUDWALA10', discountAmount: discount });
      return { success: true, message: '10% discount applied!' };
    }
    return { success: false, message: 'Invalid or expired promo code.' };
  },

  removeCoupon: () => {
    set({ couponCode: '', discountAmount: 0 });
  },

  clearCart: async () => {
    set({ items: [], couponCode: '', discountAmount: 0 });
    try {
      await cartApi.clearCart();
    } catch (err) {
      console.warn('Backend cart clear warning:', err?.message || err);
    }
  },

  getItemCount: () => {
    return get().items.reduce((acc, item) => acc + (item.quantity || 0), 0);
  },

  getTotalCount: () => {
    return get().items.reduce((acc, item) => acc + (item.quantity || 0), 0);
  },

  getSubtotal: () => {
    return get().items.reduce((acc, item) => {
      const price = item.discountPrice != null ? item.discountPrice : item.price;
      return acc + (Number(price) || 0) * (item.quantity || 1);
    }, 0);
  },

  getTotal: () => {
    const subtotal = get().getSubtotal();
    const fee = get().items.length > 0 ? get().deliveryFee : 0;
    const discount = get().discountAmount;
    return Math.max(0, subtotal + fee - discount);
  },
}));

export default useCartStore;
