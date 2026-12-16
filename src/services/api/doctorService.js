import apiClient from './client';
import APP_CONFIG from '../../constants/config';

const getApiOrigin = () =>
  String(APP_CONFIG.API_BASE_URL || 'https://api.oshudwala.in/api/v1')
    .replace(/\/api\/v\d+\/?$/i, '')
    .replace(/\/+$/, '');

const resolveDoctorImageUrl = (rawUrl) => {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^(https?:\/\/|data:|blob:|file:)/i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${getApiOrigin()}${clean}`;
  return clean;
};

export const isScheduleActiveOnDate = (s, dateIso, dow, wom) => {
  if (!s || s.isActive === false) return false;
  if (s.validFrom && String(s.validFrom).slice(0, 10) > dateIso) return false;
  if (s.validTo && String(s.validTo).slice(0, 10) < dateIso) return false;

  const rec = String(s.recurrenceType || 'WEEKLY').toUpperCase();
  if (rec === 'DAILY') return true;
  if (rec === 'SPECIFIC_DATE') {
    return String(s.specificDate || '').slice(0, 10) === dateIso;
  }
  if (rec === 'MONTHLY_WEEK_DAY') {
    return Number(s.dayOfWeek) === dow && Number(s.weekOfMonth) === wom;
  }
  return Number(s.dayOfWeek) === dow;
};

export const isDoctorAvailableToday = (pharmacies = [], dateOverride = null) => {
  const list = Array.isArray(pharmacies) ? pharmacies.filter((p) => p && p.isActive !== false) : [];
  if (list.length === 0) return false;

  const todayIso =
    dateOverride || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [yy, mm, dd] = todayIso.split('-').map(Number);
  const utcObj = new Date(Date.UTC(yy, mm - 1, dd));
  const dow = utcObj.getUTCDay();
  const wom = Math.ceil(dd / 7);

  return list.some(
    (pd) =>
      Array.isArray(pd?.schedules) &&
      pd.schedules.some((s) => isScheduleActiveOnDate(s, todayIso, dow, wom))
  );
};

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

  const activePharmacies = Array.isArray(d.pharmacies)
    ? d.pharmacies.filter((p) => p && p.isActive !== false)
    : [];
  const hasClinic = activePharmacies.length > 0;
  const firstPharmacyLink = activePharmacies[0] || null;
  const clinic = hasClinic
    ? d.clinicName || firstPharmacyLink?.pharmacy?.name || 'Partner Chamber'
    : '';

  const clinicAddr = hasClinic
    ? d.clinicAddress ||
      (firstPharmacyLink?.pharmacy
        ? [
            firstPharmacyLink.pharmacy.line1 || firstPharmacyLink.pharmacy.landmark || '',
            firstPharmacyLink.pharmacy.city || '',
          ]
            .filter(Boolean)
            .join(', ')
        : '') ||
      ''
    : '';

  const feePaise = firstPharmacyLink?.consultationFeePaise;
  const rawNumericFee =
    d.fee !== undefined && d.fee !== null && d.fee !== ''
      ? Number(d.fee)
      : d.consultationFee !== undefined && d.consultationFee !== null && d.consultationFee !== ''
      ? Number(d.consultationFee)
      : feePaise !== undefined && feePaise !== null
      ? Math.round(Number(feePaise) / 100)
      : null;
  const resolvedFee = hasClinic && Number.isFinite(rawNumericFee) && rawNumericFee > 0 ? rawNumericFee : null;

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

  const resolvedPhoto = resolveDoctorImageUrl(
    d.imageUrl || d.photoUrl || d.avatarUrl || d.avatar || d.image || d.user?.imageUrl || d.user?.avatarUrl || ''
  );
  const availableToday = hasClinic && isDoctorAvailableToday(activePharmacies);

  return {
    id: d.id,
    pharmacyDoctorId: d.pharmacyDoctorId || firstPharmacyLink?.id || null,
    pharmacies: activePharmacies,
    hasClinic,
    isAvailableToday: availableToday,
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
    avatar: resolvedPhoto,
    image: resolvedPhoto,
    imageUrl: resolvedPhoto,
    clinicName: clinic,
    clinicAddress: clinicAddr,
    availability: availableToday ? 'Available Today' : '',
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
   * Fetch featured doctors matching WebApp (`GET /doctors` includes hydrated images & fees,
   * merged cleanly with `/featured/doctors` ordering).
   */
  async getFeaturedDoctors() {
    try {
      const [allRes, featuredRes] = await Promise.all([
        apiClient.get('/doctors').catch(() => null),
        apiClient.get('/featured/doctors').catch(() => null),
      ]);

      const rawAll = allRes?.data?.data || allRes?.data || [];
      const allDocsList = Array.isArray(rawAll?.doctors)
        ? rawAll.doctors
        : Array.isArray(rawAll)
        ? rawAll
        : [];
      const allMap = new Map(allDocsList.map((d) => [d.id, d]));

      const rawFeatured = featuredRes?.data?.data || featuredRes?.data || [];
      const featDocsList = Array.isArray(rawFeatured) ? rawFeatured : [];

      const mergedById = new Map();

      // Add featured doctors from full /doctors payload (contains imageUrl & fees)
      allDocsList
        .filter((d) => Boolean(d?.isFeatured))
        .forEach((d) => {
          mergedById.set(d.id, d);
        });

      // Union/enrich with /featured/doctors in case any extra featured records exist
      featDocsList.forEach((fd) => {
        if (!fd?.id) return;
        const hydrated = allMap.get(fd.id);
        mergedById.set(
          fd.id,
          hydrated
            ? {
                ...fd,
                ...hydrated,
                isFeatured: Boolean(fd.isFeatured ?? hydrated.isFeatured),
                featuredOrder: fd.featuredOrder ?? hydrated.featuredOrder,
              }
            : fd
        );
      });

      const merged = Array.from(mergedById.values())
        .map(normalizeDoctor)
        .filter(Boolean)
        .sort((a, b) => a.featuredOrder - b.featuredOrder);

      return merged;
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

  /**
   * Fetch recurring schedules & leave/modified exceptions for a doctor's chamber
   * GET /api/v1/schedules/pharmacy-doctor/:pharmacyDoctorId
   */
  async getDoctorSchedules(pharmacyDoctorId) {
    if (!pharmacyDoctorId) return { schedules: [], exceptions: [] };
    try {
      const response = await apiClient.get(`/schedules/pharmacy-doctor/${pharmacyDoctorId}`);
      const raw = response.data?.data ?? response.data ?? {};
      if (Array.isArray(raw)) {
        return { schedules: raw, exceptions: [] };
      }
      return {
        schedules: Array.isArray(raw.schedules)
          ? raw.schedules
          : Array.isArray(raw.items)
          ? raw.items
          : [],
        exceptions: Array.isArray(raw.exceptions) ? raw.exceptions : [],
      };
    } catch {
      return { schedules: [], exceptions: [] };
    }
  },

  /**
   * Fetch generated / open backend booking slots for a chamber on a date
   * GET /api/v1/schedules/slots/:pharmacyDoctorId?date=YYYY-MM-DD
   */
  async getDoctorSlots(pharmacyDoctorId, params = {}) {
    if (!pharmacyDoctorId) return [];
    try {
      const response = await apiClient.get(`/schedules/slots/${pharmacyDoctorId}`, { params });
      const raw = response.data?.data ?? response.data ?? [];
      if (Array.isArray(raw)) return raw;
      return Array.isArray(raw?.slots) ? raw.slots : [];
    } catch {
      return [];
    }
  },
};

export default doctorService;
