import apiClient from './client';

export const prescriptionService = {
  /**
   * Upload prescription for licensed pharmacist verification
   * POST /api/v1/prescriptions/upload
   */
  async uploadPrescription(formData) {
    const res = await apiClient.post('/prescriptions/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data || res.data;
  },

  /**
   * Fetch authenticated user's prescriptions
   * GET /api/v1/prescriptions
   */
  async getPrescriptions() {
    try {
      const res = await apiClient.get('/prescriptions');
      return res.data?.data || res.data || [];
    } catch (err) {
      return [];
    }
  },
};

export default prescriptionService;
