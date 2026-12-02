import { create } from 'zustand';
import { riderService } from '../services/api/riderService';

export const useRiderStore = create((set, get) => ({
  isOnline: true,
  deliveries: [],
  activeDelivery: null,
  stats: {
    todayDeliveries: 7,
    todayEarnings: 455,
    walletBalance: 1820,
    pendingCodCash: 1240,
    rating: 4.9,
    weeklyEarnings: 4120,
  },
  isLoading: false,

  toggleOnlineStatus: () => {
    set((state) => ({ isOnline: !state.isOnline }));
  },

  loadDeliveries: async () => {
    set({ isLoading: true });
    try {
      const list = await riderService.getDeliveries();
      const stats = await riderService.getStats();
      set({
        deliveries: list,
        activeDelivery: list.find((d) => d.deliveryStatus === 'IN_TRANSIT') || list[0] || null,
        stats,
        isLoading: false,
      });
    } catch (e) {
      set({ isLoading: false });
    }
  },

  setActiveDelivery: (delivery) => {
    set({ activeDelivery: delivery });
  },

  updateDeliveryStatus: (deliveryId, newStatus) => {
    set((state) => {
      const updatedList = state.deliveries.map((d) =>
        d.id === deliveryId ? { ...d, deliveryStatus: newStatus } : d
      );
      const active = state.activeDelivery?.id === deliveryId
        ? { ...state.activeDelivery, deliveryStatus: newStatus }
        : state.activeDelivery;
      return { deliveries: updatedList, activeDelivery: active };
    });
  },
}));

export default useRiderStore;
