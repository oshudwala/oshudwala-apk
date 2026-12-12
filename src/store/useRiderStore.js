import { create } from 'zustand';
import { riderService } from '../services/api/riderService';

export const useRiderStore = create((set, get) => ({
  isOnline: true,
  deliveries: [],
  activeDelivery: null,
  cashSummary: {
    cashInHand: 0,
    collections: [],
    deposits: [],
  },
  wallet: {
    balancePaise: 0,
    heldBalancePaise: 0,
    transactions: [],
  },
  withdrawals: [],
  stats: {
    todayDeliveries: 0,
    todayEarnings: 0,
    monthlyDeliveries: 0,
    monthlyEarnings: 0,
    walletBalance: 0,
    heldBalance: 0,
    pendingCodCash: 0,
    rating: 5.0,
  },
  isLoading: false,

  toggleOnlineStatus: () => {
    set((state) => ({ isOnline: !state.isOnline }));
  },

  loadDeliveries: async () => {
    set({ isLoading: true });
    try {
      const [deliveriesList, cashRes, walletRes, withdrawalsRes] = await Promise.all([
        riderService.getDeliveries().catch(() => []),
        riderService.getCashSummary().catch(() => ({ cashInHand: 0, collections: [], deposits: [] })),
        riderService.getWallet().catch(() => ({ balancePaise: 0, heldBalancePaise: 0, transactions: [] })),
        riderService.getWithdrawals().catch(() => []),
      ]);

      const todayStr = new Date().toISOString().slice(0, 10);
      const currentMonthStr = todayStr.slice(0, 7);

      const completed = deliveriesList.filter((d) => d.deliveryStatus === 'DELIVERED');
      const todayCompleted = completed.filter(
        (d) => (d.deliveredAt || '').slice(0, 10) === todayStr
      );
      const monthCompleted = completed.filter(
        (d) => (d.deliveredAt || '').slice(0, 7) === currentMonthStr
      );
      const totalAmountDeliveredToday = todayCompleted.reduce(
        (sum, d) => sum + Number(d.orderAmount || 0),
        0
      );

      const walletBalance = Number(((walletRes?.balancePaise || 0) / 100).toFixed(2));
      const heldBalance = Number(((walletRes?.heldBalancePaise || 0) / 100).toFixed(2));
      const pendingCodCash = Number(cashRes?.cashInHand || 0);

      set({
        deliveries: deliveriesList,
        activeDelivery:
          deliveriesList.find((d) => d.deliveryStatus === 'IN_TRANSIT') ||
          deliveriesList.find((d) => d.deliveryStatus !== 'DELIVERED' && d.status !== 'CANCELLED') ||
          deliveriesList[0] ||
          null,
        cashSummary: cashRes,
        wallet: walletRes,
        withdrawals: withdrawalsRes,
        stats: {
          todayDeliveries: todayCompleted.length,
          todayEarnings: todayCompleted.length * 30,
          totalAmountDeliveredToday,
          monthlyDeliveries: monthCompleted.length,
          monthlyEarnings: monthCompleted.length * 30,
          walletBalance,
          heldBalance,
          pendingCodCash,
          rating: 5.0,
        },
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  setActiveDelivery: (delivery) => {
    set({ activeDelivery: delivery });
  },

  updateDeliveryStatus: (deliveryId, newStatus) => {
    set((state) => {
      const updatedList = state.deliveries.map((d) =>
        d.id === deliveryId || d.deliveryId === deliveryId
          ? { ...d, deliveryStatus: newStatus }
          : d
      );
      const active =
        state.activeDelivery?.id === deliveryId
          ? { ...state.activeDelivery, deliveryStatus: newStatus }
          : state.activeDelivery;
      return { deliveries: updatedList, activeDelivery: active };
    });
  },

  reset: () => {
    set({
      isOnline: true,
      deliveries: [],
      activeDelivery: null,
      cashSummary: {
        cashInHand: 0,
        collections: [],
        deposits: [],
      },
      wallet: {
        balancePaise: 0,
        heldBalancePaise: 0,
        transactions: [],
      },
      withdrawals: [],
      stats: {
        todayDeliveries: 0,
        todayEarnings: 0,
        monthlyDeliveries: 0,
        monthlyEarnings: 0,
        walletBalance: 0,
        heldBalance: 0,
        pendingCodCash: 0,
        rating: 5.0,
      },
      isLoading: false,
    });
  },
}));

export default useRiderStore;
