import apiClient from './client';
import { MOCK_PHARMACIES } from '../mock/mockData';

const normalizePharmacy = (p) => {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name || 'Verified Partner Pharmacy',
    address: p.address || (p.location ? `${p.location.area || ''}, ${p.location.city || ''}` : '') || 'City Centre, Durgapur',
    city: p.city || p.location?.city || 'Durgapur',
    area: p.area || p.location?.area || 'City Centre',
    phone: p.phone || p.contactNumber || '09612000000',
    rating: p.rating ? Number(p.rating).toFixed(1) : '4.8',
    reviewsCount: p.reviewsCount || '420+',
    deliveryAvailable: p.deliveryAvailable !== false,
    deliveryTime: p.deliveryTime || '30-45 mins',
    hasClinicService: Boolean(p.hasClinicService || p.doctorsCount > 0),
    doctorsCount: p.doctorsCount || 4,
    image:
      p.image ||
      p.logoUrl ||
      'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=500&q=80',
    isFeatured: Boolean(p.isFeatured),
    featuredOrder: p.featuredOrder ?? 0,
  };
};

export const pharmacyService = {
  /**
   * Fetch featured clinics/pharmacies for Home page
   * GET /api/v1/featured/clinics (Public)
   */
  async getFeaturedClinics() {
    try {
      const response = await apiClient.get('/featured/clinics');
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizePharmacy);
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('PharmacyService /featured/clinics error:', err.message);
      }
    }

    try {
      const response = await apiClient.get('/pharmacies');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      const clinics = list.filter((p) => (p.hasClinicService || p.doctorsCount > 0) && Boolean(p.isFeatured));
      if (clinics.length > 0) {
        return clinics.map(normalizePharmacy);
      }
    } catch {}

    // No demo data
    return [];
  },

  /**
   * Fetch featured pharmacies with medicine service for Home page
   */
  async getFeaturedPharmacies() {
    try {
      const response = await apiClient.get('/pharmacies');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      const pharmacies = list.filter((p) => p.hasMedicineService !== false && Boolean(p.isFeatured));
      if (pharmacies.length > 0) {
        return pharmacies.map(normalizePharmacy);
      }
    } catch {}

    return [];
  },

  /**
   * General pharmacies listing
   * GET /api/v1/pharmacies
   */
  async getPharmacies(params = {}) {
    try {
      const response = await apiClient.get('/pharmacies', { params });
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      if (list.length > 0) {
        return list.map(normalizePharmacy);
      }
      return [];
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('PharmacyService /pharmacies error:', err.message);
      }
      return [];
    }
  },

  /**
   * Get pharmacy details by ID
   * GET /api/v1/pharmacies/:id
   */
  async getPharmacyById(id) {
    try {
      const response = await apiClient.get(`/pharmacies/${id}`);
      const data = response.data?.data || response.data;
      if (data) return normalizePharmacy(data);
    } catch (err) {
      console.warn(`Backend /pharmacies/${id} notice:`, err.message);
    }

    const mock = MOCK_PHARMACIES.find((p) => p.id === id);
    return mock ? normalizePharmacy(mock) : null;
  },
};

export default pharmacyService;
