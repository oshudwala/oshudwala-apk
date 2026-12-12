import apiClient from './client';

const toIsoDate = (val) => {
  if (!val) return new Date().toISOString().split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(val).trim())) return String(val).trim();
  const parsed = new Date(val);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
};

export const appointmentService = {
  /**
   * Get appointments for the authenticated patient
   * GET /api/v1/appointments/my
   */
  async getAppointments() {
    const res = await apiClient.get('/appointments/my');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Book an appointment with a doctor at a clinic/chamber
   * POST /api/v1/appointments
   */
  async bookAppointment(data) {
    const payload = {
      ...(data.slotId ? { slotId: data.slotId } : {}),
      ...(data.pharmacyDoctorId ? { pharmacyDoctorId: data.pharmacyDoctorId } : {}),
      date: toIsoDate(data.date || data.slotDate),
      ...(data.slotTime || data.timeSlot ? { slotTime: data.slotTime || data.timeSlot } : {}),
      ...(data.startMinute !== undefined ? { startMinute: Number(data.startMinute) } : {}),
      ...(data.endMinute !== undefined ? { endMinute: Number(data.endMinute) } : {}),
      ...(data.reason ? { reason: data.reason } : {}),
      ...(data.patientName ? { patientName: data.patientName } : {}),
      ...(data.patientPhone ? { patientPhone: data.patientPhone } : {}),
    };

    const res = await apiClient.post('/appointments', payload);
    return res.data?.data || res.data;
  },

  /**
   * Cancel an appointment
   * PATCH /api/v1/appointments/:id/cancel
   */
  async cancelAppointment(id, cancelReason) {
    const res = await apiClient.patch(`/appointments/${id}/cancel`, {
      ...(cancelReason ? { cancelReason } : {}),
    });
    return res.data?.data || res.data;
  },

  /**
   * Get real-time queue position
   * GET /api/v1/appointments/queue/:pharmacyDoctorId
   */
  async getLiveQueue(pharmacyDoctorId, date) {
    const res = await apiClient.get(`/appointments/queue/${pharmacyDoctorId}`, {
      params: date ? { date: toIsoDate(date) } : undefined,
    });
    return res.data?.data || res.data;
  },
};

export default appointmentService;
