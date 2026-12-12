import { create } from 'zustand';
import APP_CONFIG from '../constants/config';
import { locationApi } from '../services/api/location.api';

export const useLocationStore = create((set, get) => ({
  currentLocation: APP_CONFIG.DEFAULT_LOCATION,
  availableLocations: APP_CONFIG.LOCATIONS,
  isLoading: false,
  isSelectorVisible: false,

  fetchLocations: async (query = '') => {
    set({ isLoading: true });
    try {
      const params = { page: 1, limit: 50 };
      if (query.trim()) params.q = query.trim();
      const res = await locationApi.getLocations(params);
      const items = res?.items || (Array.isArray(res) ? res : []);

      if (items.length > 0) {
        const formatted = items.map((loc) => ({
          id: loc.id,
          city: loc.city,
          area: loc.area || loc.city,
          state: loc.state,
          pincode: loc.pincode,
          label: loc.area ? `${loc.area}, ${loc.city}` : `${loc.city}, ${loc.state}`,
          coordinates:
            loc.latitude && loc.longitude
              ? { latitude: Number(loc.latitude), longitude: Number(loc.longitude) }
              : APP_CONFIG.DEFAULT_LOCATION.coordinates,
        }));
        set({ availableLocations: formatted, isLoading: false });
        return formatted;
      }
    } catch (err) {
      console.warn('Backend /locations fetch warning:', err.message);
    }
    set({ isLoading: false });
    return get().availableLocations;
  },

  setLocation: (loc) => {
    set({
      currentLocation: {
        city: loc.city || 'Durgapur',
        area: loc.area,
        address: loc.label || `${loc.area}, ${loc.city}`,
        coordinates: loc.coordinates || APP_CONFIG.DEFAULT_LOCATION.coordinates,
      },
      isSelectorVisible: false,
    });
  },

  openSelector: () => {
    set({ isSelectorVisible: true });
    get().fetchLocations();
  },
  closeSelector: () => set({ isSelectorVisible: false }),
}));

export default useLocationStore;
