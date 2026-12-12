import apiClient from './client';

export const extractSpecializationNames = (d) => {
  if (!d) return ['General Physician'];
  if (Array.isArray(d.specializations) && d.specializations.length > 0) {
    const names = d.specializations
      .map((s) => (typeof s === 'string' ? s : s?.specialization?.name || s?.name))
      .filter(Boolean);
    if (names.length > 0) return Array.from(new Set(names));
  }
  if (d.specialization) return [d.specialization];
  if (d.specialty) return [d.specialty];
  return ['General Physician'];
};

const normalizeDoctor = (d) => {
  if (!d) return null;
  const specs = extractSpecializationNames(d);
  const spec = specs[0] || 'General Physician';

  const firstPharmacyLink = Array.isArray(d.pharmacies) ? d.pharmacies[0] : null;
  const clinic =
    d.clinicName ||
    firstPharmacyLink?.pharmacy?.name ||
    'Partner Chamber';

  const clinicAddr =
    d.clinicAddress ||
    (firstPharmacyLink?.pharmacy
      ? [
          firstPharmacyLink.pharmacy.line1 || firstPharmacyLink.pharmacy.landmark || '',
          firstPharmacyLink.pharmacy.city || '',
        ]
          .filter(Boolean)
          .join(', ')
      : '') ||
    '';

  const feePaise = firstPharmacyLink?.consultationFeePaise;
  const resolvedFee =
    d.fee ??
    d.consultationFee ??
    (feePaise !== undefined && feePaise !== null ? Math.round(Number(feePaise) / 100) : 0);

  const schedules = Array.isArray(firstPharmacyLink?.schedules)
    ? firstPharmacyLink.schedules.filter((s) => s?.isActive !== false)
    : [];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const derivedDays = schedules.length
    ? Array.from(new Set(schedules.map((s) => DAY_NAMES[Number(s.dayOfWeek)]).filter(Boolean)))
    : [];
  const fmtMin = (m) => {
    const n = Number(m);
    if (!Number.isFinite(n)) return '';
    const h24 = Math.floor(n / 60) % 24;
    const min = n % 60;
    const p = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${p}`;
  };
  const derivedTime = schedules.length
    ? `${fmtMin(Math.min(...schedules.map((s) => Number(s.startMinute)).filter(Number.isFinite)))} - ${fmtMin(Math.max(...schedules.map((s) => Number(s.endMinute)).filter(Number.isFinite)))}`
    : '';

  return {
    id: d.id,
    pharmacyDoctorId: d.pharmacyDoctorId || firstPharmacyLink?.id || null,
    pharmacies: Array.isArray(d.pharmacies) ? d.pharmacies : [],
    name: d.name || d.fullName || 'Specialist Doctor',
    fullName: d.fullName || d.name || 'Specialist Doctor',
    degree: d.qualifications || d.degree || 'MBBS',
    specializations: specs,
    specialization: specs.join(', ') || spec,
    experienceYears: d.experienceYears || d.experience || 0,
    experience: d.experience
      ? typeof d.experience === 'number'
        ? `${d.experience} Years Exp`
        : d.experience
      : d.experienceYears
      ? `${d.experienceYears} Years Exp`
      : 'Verified Specialist',
    rating: d.rating ? Number(d.rating).toFixed(1) : null,
    reviewCount: d.reviewCount || d.reviewsCount || 0,
    reviewsCount: d.reviewsCount || (d.reviewCount ? `${d.reviewCount}` : ''),
    fee: resolvedFee,
    consultationFee: resolvedFee,
    avatar: d.avatar || d.imageUrl || d.photoUrl || '',
    image: d.image || d.imageUrl || d.photoUrl || '',
    clinicName: clinic,
    clinicAddress: clinicAddr,
    availability: d.availability || d.nextAvailable || (schedules.length > 0 ? 'Available' : ''),
    availableDays: Array.isArray(d.availableDays)
      ? d.availableDays
      : derivedDays,
    availableTime: d.availableTime || derivedTime,
    nextAvailableSlot: d.nextAvailableSlot || derivedTime,
    isFeatured: Boolean(d.isFeatured),
    featuredOrder: Number(d.featuredOrder ?? 9999),
    about: d.about || d.bio || `${specs.join(', ')} providing comprehensive medical consultation.`,
  };
};

export const doctorService = {
  /**
   * Fetch featured doctors for Home carousel and Featured Doctors directory
   * GET /api/v1/featured/doctors (Public)
   */
  async getFeaturedDoctors() {
    try {
      const response = await apiClient.get('/featured/doctors');
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data
          .map(normalizeDoctor)
          .sort((a, b) => a.featuredOrder - b.featuredOrder);
      }
    } catch {}

    try {
      const response = await apiClient.get('/doctors');
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.doctors) ? data.doctors : Array.isArray(data) ? data : [];
      return list
        .filter((d) => Boolean(d.isFeatured))
        .map(normalizeDoctor)
        .sort((a, b) => a.featuredOrder - b.featuredOrder);
    } catch {
      return [];
    }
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
      return list.map(normalizeDoctor);
    } catch {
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
      return data ? normalizeDoctor(data) : null;
    } catch {
      return null;
    }
  },
};

export default doctorService;
