import apiClient from './client';

export const formatMinutes = (minutes) => {
  if (minutes === undefined || minutes === null) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  const displayM = m < 10 ? `0${m}` : m;
  return `${displayH}:${displayM} ${period}`;
};

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const parseDoctorNotes = (rawNotes) => {
  if (!rawNotes) return null;
  if (typeof rawNotes === 'object') return rawNotes;
  try {
    return JSON.parse(rawNotes);
  } catch {
    return { advice: String(rawNotes) };
  }
};

export const doctorWorkspaceApi = {
  /**
   * Resolve authenticated Doctor's profile & affiliated clinic assignments
   * Uses GET /api/v1/doctors and GET /api/v1/doctors/:id
   */
  async resolveMyDoctorProfile(user) {
    if (!user) return null;
    const res = await apiClient.get('/doctors', {
      params: user.fullName ? { q: user.fullName } : undefined,
    });
    const list = res.data?.data || res.data || [];
    const doctors = Array.isArray(list?.doctors) ? list.doctors : Array.isArray(list) ? list : [];

    let matched = doctors.find(
      (d) =>
        (d.user?.id && user.id && d.user.id === user.id) ||
        (d.userId && user.id && d.userId === user.id) ||
        (d.email && user.email && d.email.toLowerCase() === user.email.toLowerCase()) ||
        (d.phone && user.phone && d.phone === user.phone)
    );

    // Fallback search without query filter if filtered query didn't match
    if (!matched && user.fullName) {
      const allRes = await apiClient.get('/doctors');
      const allData = allRes.data?.data || allRes.data || [];
      const allDocs = Array.isArray(allData?.doctors)
        ? allData.doctors
        : Array.isArray(allData)
        ? allData
        : [];
      matched = allDocs.find(
        (d) =>
          (d.user?.id && user.id && d.user.id === user.id) ||
          (d.userId && user.id && d.userId === user.id) ||
          (d.email && user.email && d.email.toLowerCase() === user.email.toLowerCase()) ||
          (d.phone && user.phone && d.phone === user.phone)
      );
    }

    if (!matched?.id) return null;

    const detailRes = await apiClient.get(`/doctors/${matched.id}`);
    return detailRes.data?.data || detailRes.data || matched;
  },

  /**
   * Get appointments for a specific pharmacyDoctor chamber
   * GET /api/v1/appointments/pharmacy-doctor/:pharmacyDoctorId
   */
  async getChamberAppointments(pharmacyDoctorId, dateIso) {
    if (!pharmacyDoctorId) return [];
    const res = await apiClient.get(`/appointments/pharmacy-doctor/${pharmacyDoctorId}`, {
      params: dateIso ? { date: dateIso } : undefined,
    });
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Get live queue state & appointments for today (or date)
   * GET /api/v1/appointments/queue/:pharmacyDoctorId
   */
  async getLiveQueue(pharmacyDoctorId, dateIso) {
    if (!pharmacyDoctorId) return null;
    const res = await apiClient.get(`/appointments/queue/${pharmacyDoctorId}`, {
      params: dateIso ? { date: dateIso } : undefined,
    });
    return res.data?.data || res.data;
  },

  /**
   * Transition queue state: OPEN | PAUSED | CLOSED
   * PATCH /api/v1/appointments/queue/:pharmacyDoctorId/status
   */
  async updateQueueStatus(pharmacyDoctorId, queueDate, status) {
    const res = await apiClient.patch(`/appointments/queue/${pharmacyDoctorId}/status`, {
      queueDate,
      status,
    });
    return res.data?.data || res.data;
  },

  /**
   * Transition appointment status: CHECKED_IN | IN_CONSULTATION | COMPLETED | NO_SHOW
   * PATCH /api/v1/appointments/:id/status
   */
  async updateAppointmentStatus(appointmentId, status, doctorNotes) {
    const payload = { status };
    if (doctorNotes !== undefined) {
      payload.doctorNotes =
        typeof doctorNotes === 'string' ? doctorNotes : JSON.stringify(doctorNotes);
    }
    const res = await apiClient.patch(`/appointments/${appointmentId}/status`, payload);
    return res.data?.data || res.data;
  },

  /**
   * Live backend patient search
   * GET /api/v1/patients/search?q=...
   */
  async searchPatients(query) {
    if (!query || !String(query).trim()) return [];
    const res = await apiClient.get('/patients/search', {
      params: { q: String(query).trim() },
    });
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Fetch recurring OPD schedules for a chamber assignment
   * GET /api/v1/schedules/pharmacy-doctor/:pharmacyDoctorId
   */
  async getSchedules(pharmacyDoctorId) {
    if (!pharmacyDoctorId) return [];
    const res = await apiClient.get(`/schedules/pharmacy-doctor/${pharmacyDoctorId}`);
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Create weekly schedule
   * POST /api/v1/schedules
   */
  async createSchedule(payload) {
    const res = await apiClient.post('/schedules', payload);
    return res.data?.data || res.data;
  },

  /**
   * Generate booking slots for schedule window
   * POST /api/v1/schedules/generate-slots
   */
  async generateSlots(pharmacyDoctorId, fromDate, toDate) {
    const res = await apiClient.post('/schedules/generate-slots', {
      pharmacyDoctorId,
      fromDate,
      toDate,
    });
    return res.data?.data || res.data;
  },
};

export default doctorWorkspaceApi;
