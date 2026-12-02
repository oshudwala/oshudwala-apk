import apiClient from './client';
import { MOCK_DOCTORS } from '../mock/mockData';

const normalizeDoctor = (d) => {
  if (!d) return null;
  const spec =
    d.specialization ||
    (Array.isArray(d.specializations) && d.specializations[0]?.specialization?.name) ||
    'General Physician';

  const clinic =
    d.clinicName ||
    (Array.isArray(d.pharmacies) && d.pharmacies[0]?.pharmacy?.name) ||
    'Oshud Wala Partner Clinic';

  const clinicAddr =
    d.clinicAddress ||
    (Array.isArray(d.pharmacies) && d.pharmacies[0]?.pharmacy
      ? `${d.pharmacies[0].pharmacy.line1 || d.pharmacies[0].pharmacy.landmark || d.pharmacies[0].pharmacy.area || ''}, ${d.pharmacies[0].pharmacy.city || ''}`
      : '') ||
    'City Centre, Durgapur';

  return {
    id: d.id,
    name: d.name || d.fullName || 'Specialist Doctor',
    specialization: spec,
    experience: d.experience ? (typeof d.experience === 'number' ? `${d.experience} Years Exp` : d.experience) : '10+ Years Exp',
    rating: d.rating ? Number(d.rating).toFixed(1) : '4.8',
    reviewsCount: d.reviewsCount || '350+',
    fee: d.fee || d.consultationFee || 500,
    avatar:
      d.avatar ||
      d.imageUrl ||
      'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=400&q=80',
    clinicName: clinic,
    clinicAddress: clinicAddr,
    nextAvailableSlot: d.nextAvailableSlot || 'Today, 5:30 PM',
    isFeatured: Boolean(d.isFeatured),
    featuredOrder: d.featuredOrder ?? 0,
    about: d.about || `${spec} with comprehensive clinical experience in modern medical care and patient wellness.`,
  };
};

export const doctorService = {
  /**
   * Fetch featured doctors for Home page
   * GET /api/v1/featured/doctors (Public)
   */
  async getFeaturedDoctors() {
    try {
      const response = await apiClient.get('/featured/doctors');
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizeDoctor);
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('DoctorService /featured/doctors error:', err.message);
      }
    }

    // Try finding any doctors with isFeatured = true from general doctors endpoint
    try {
      const response = await apiClient.get('/doctors');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.doctors) ? data.doctors : Array.isArray(data) ? data : [];
      const featured = list.filter((d) => Boolean(d.isFeatured));
      if (featured.length > 0) {
        return featured.map(normalizeDoctor);
      }
    } catch {}

    // No demo data: return empty array if no real featured doctors exist in database
    return [];
  },

  /**
   * General doctors listing with query / specialization filtering
   * GET /api/v1/doctors
   */
  async getDoctors(params = {}) {
    try {
      const response = await apiClient.get('/doctors', { params });
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.doctors) ? data.doctors : Array.isArray(data) ? data : [];
      if (list.length > 0) {
        return list.map(normalizeDoctor);
      }
      return [];
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('DoctorService /doctors error:', err.message);
      }
      return [];
    }
  },

  /**
   * Get single doctor by ID
   * GET /api/v1/doctors/:id
   */
  async getDoctorById(id) {
    try {
      const response = await apiClient.get(`/doctors/${id}`);
      const data = response.data?.data || response.data;
      if (data) return normalizeDoctor(data);
    } catch (err) {
      console.warn(`Backend /doctors/${id} notice:`, err.message);
    }

    const mock = MOCK_DOCTORS.find((d) => d.id === id);
    return mock ? normalizeDoctor(mock) : null;
  },
};

export default doctorService;
