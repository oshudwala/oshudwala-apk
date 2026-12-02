import apiClient, { storage } from './client';
import { MOCK_APPOINTMENTS } from '../mock/mockData';

const APPOINTMENTS_STORAGE_KEY = 'oshud_user_appointments';

export const appointmentService = {
  /**
   * Get appointments for the authenticated patient
   * GET /api/v1/appointments/my
   */
  async getAppointments() {
    try {
      const res = await apiClient.get('/appointments/my');
      const data = res.data?.data || res.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('AppointmentService /appointments/my fallback:', err.message);
      }
    }

    // Check cached locally booked appointments
    try {
      const cached = await storage.getItem(APPOINTMENTS_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}

    return MOCK_APPOINTMENTS;
  },

  /**
   * Book an appointment with a doctor
   * POST /api/v1/appointments
   */
  async bookAppointment(data) {
    const tokenNum = Math.floor(10 + Math.random() * 40);
    const newAppointment = {
      id: `apt_${Date.now()}`,
      tokenNumber: tokenNum,
      serialNumber: tokenNum,
      currentServingToken: Math.max(1, tokenNum - 8),
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      doctorSpecialty: data.doctorSpecialty || data.specialization || 'Specialist',
      doctorAvatar:
        data.doctorAvatar ||
        'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=400&q=80',
      clinicName: data.clinicName || 'Oshud Wala Partner Chamber',
      clinicAddress: data.clinicAddress || 'City Centre, Durgapur',
      date: data.date || 'Today, 26 Nov 2026',
      timeSlot: data.timeSlot || '5:30 PM - 6:00 PM',
      fee: data.fee || 500,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await apiClient.post('/appointments', {
        doctorId: data.doctorId,
        pharmacyDoctorId: data.pharmacyDoctorId,
        date: data.date,
        timeSlot: data.timeSlot,
        patientName: data.patientName,
        phone: data.phone,
      });
      const resData = res.data?.data || res.data;
      if (resData) {
        return {
          ...newAppointment,
          ...resData,
        };
      }
    } catch (err) {
      console.warn('Backend /appointments post notice:', err.message);
    }

    // Persist locally for immediate reactive feedback
    try {
      const currentList = await this.getAppointments();
      const updated = [newAppointment, ...currentList.filter((a) => a.id !== newAppointment.id)];
      await storage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    return newAppointment;
  },

  /**
   * Get real-time queue position
   * GET /api/v1/appointments/queue/:pharmacyDoctorId
   */
  async getLiveQueue(pharmacyDoctorId) {
    try {
      const res = await apiClient.get(`/appointments/queue/${pharmacyDoctorId}`);
      return res.data?.data || res.data;
    } catch (err) {
      return {
        currentServingToken: 14,
        totalQueue: 28,
        estimatedWaitMins: 20,
      };
    }
  },
};

export default appointmentService;
