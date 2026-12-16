import apiClient from './client';

const formatMinTo12h = (mins) => {
  const n = Number(mins);
  if (!Number.isFinite(n)) return '';
  const h24 = Math.floor(n / 60) % 24;
  const m = n % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
};

const deriveLiveClinicTiming = (p) => {
  if (p?.openingTime && p?.closingTime) return `${p.openingTime} - ${p.closingTime}`;
  const allSchedules = (p?.doctors || []).flatMap((d) =>
    Array.isArray(d?.schedules) ? d.schedules.filter((s) => s?.isActive !== false) : []
  );
  if (allSchedules.length > 0) {
    const minStart = Math.min(
      ...allSchedules.map((s) => Number(s.startMinute)).filter(Number.isFinite)
    );
    const maxEnd = Math.max(
      ...allSchedules.map((s) => Number(s.endMinute)).filter(Number.isFinite)
    );
    if (Number.isFinite(minStart) && Number.isFinite(maxEnd)) {
      return `${formatMinTo12h(minStart)} - ${formatMinTo12h(maxEnd)}`;
    }
  }
  return p?.operatingHours || p?.timing || 'Open Today';
};

const normalizePharmacy = (p) => {
  if (!p) return null;
  const doctorsArray = Array.isArray(p.doctors) ? p.doctors : [];
  const doctorsCount = p.doctorsCount ?? doctorsArray.length;
  const doctorNames = doctorsArray
    .map((d) => d?.doctor?.fullName || d?.fullName || d?.name)
    .filter(Boolean);

  return {
    id: p.id,
    name: p.name || 'Verified Partner',
    address:
      p.address ||
      [p.line1, p.landmark, p.city || p.location?.city, p.state]
        .filter(Boolean)
        .join(', ') ||
      (p.location ? `${p.location.area || ''}, ${p.location.city || ''}` : ''),
    city: p.city || p.location?.city || '',
    area: p.area || p.location?.area || '',
    pincode: p.pincode || p.location?.pincode || '',
    latitude:
      p.latitude != null
        ? Number(p.latitude)
        : p.location?.latitude != null
        ? Number(p.location.latitude)
        : null,
    longitude:
      p.longitude != null
        ? Number(p.longitude)
        : p.location?.longitude != null
        ? Number(p.location.longitude)
        : null,
    phone: p.phone || p.contactNumber || '',
    licenseNumber: p.licenseNumber || '',
    operatingHours: deriveLiveClinicTiming(p),
    timing: deriveLiveClinicTiming(p),
    distance: p.distance || (p.isPrimary ? 'Main Hub' : 'Partner Hub'),
    distanceKm: p.distanceKm || '',
    rating: p.rating ? Number(p.rating).toFixed(1) : null,
    reviewCount: p.reviewCount || p.reviewsCount || 0,
    reviewsCount: p.reviewsCount || (p.reviewCount ? `${p.reviewCount}` : ''),
    deliveryAvailable: p.deliveryAvailable !== false,
    deliveryTime: p.deliveryTime || '',
    hasClinicService: Boolean(p.hasClinicService || doctorsCount > 0),
    hasMedicineService: p.hasMedicineService !== false,
    doctorsCount,
    chamberCount: p.chamberCount || (doctorsCount > 0 ? `${doctorsCount} Chambers` : ''),
    doctorNames,
    receptionistName: p.receptionistName || '',
    doctors: doctorsArray,
    image: p.image || p.logoUrl || p.imageUrl || '',
    isFeatured: Boolean(p.isFeatured),
    isPrimary: Boolean(p.isPrimary),
    featuredOrder: Number(p.featuredOrder ?? 9999),
    liveStatus: p.status === 'SUSPENDED' ? 'CLOSED' : 'OPEN',
  };
};

export const pharmacyService = {
  /**
   * Fetch featured clinics for Home carousel & Featured Clinics directory
   * GET /api/v1/featured/clinics (Public)
   */
  async getFeaturedClinics() {
    try {
      const response = await apiClient.get('/featured/clinics');
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data
          .map(normalizePharmacy)
          .filter((p) => p && (p.hasClinicService || p.doctorsCount > 0 || p.isFeatured))
          .sort((a, b) => a.featuredOrder - b.featuredOrder);
      }
    } catch {}

    try {
      const response = await apiClient.get('/pharmacies');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      return list
        .filter((p) => (p.hasClinicService || p.doctorsCount > 0) && Boolean(p.isFeatured))
        .map(normalizePharmacy)
        .sort((a, b) => a.featuredOrder - b.featuredOrder);
    } catch {
      return [];
    }
  },

  /**
   * Fetch featured pharmacies with medicine service for Home carousel
   */
  async getFeaturedPharmacies() {
    try {
      const response = await apiClient.get('/pharmacies');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      return list
        .filter((p) => p.hasMedicineService !== false && Boolean(p.isFeatured))
        .map(normalizePharmacy)
        .sort((a, b) => a.featuredOrder - b.featuredOrder);
    } catch {
      return [];
    }
  },

  /**
   * General pharmacies / clinics listing
   * GET /api/v1/pharmacies
   */
  async getPharmacies(params = {}) {
    try {
      const response = await apiClient.get('/pharmacies', { params });
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.pharmacies) ? data.pharmacies : Array.isArray(data) ? data : [];
      return list.map(normalizePharmacy);
    } catch {
      return [];
    }
  },

  /**
   * Get primary pharmacy
   * GET /api/v1/pharmacies/primary
   */
  async getPrimaryPharmacy() {
    try {
      const response = await apiClient.get('/pharmacies/primary');
      const data = response.data?.data || response.data;
      return data ? normalizePharmacy(data) : null;
    } catch {
      return null;
    }
  },

  /**
   * Get pharmacy / clinic details by ID
   * GET /api/v1/pharmacies/:id
   */
  async getPharmacyById(id) {
    try {
      const response = await apiClient.get(`/pharmacies/${id}`);
      const data = response.data?.data || response.data;
      return data ? normalizePharmacy(data) : null;
    } catch {
      return null;
    }
  },
};

export default pharmacyService;
