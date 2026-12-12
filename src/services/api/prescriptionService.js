import apiClient from './client';

export const prescriptionService = {
  /**
   * Upload prescription for licensed pharmacist verification
   * POST /api/v1/prescriptions
   */
  async uploadPrescription(formData) {
    const res = await apiClient.post('/prescriptions', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data || res.data;
  },

  /**
   * Fetch authenticated patient's own prescriptions
   * GET /api/v1/prescriptions/my
   */
  async getPrescriptions() {
    const res = await apiClient.get('/prescriptions/my');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Pharmacy / Super Admin: fetch pharmacy prescriptions queue
   * GET /api/v1/prescriptions or /prescriptions/pharmacy/:pharmacyId
   */
  async getPharmacyPrescriptions(pharmacyId) {
    const url = pharmacyId ? `/prescriptions/pharmacy/${pharmacyId}` : '/prescriptions';
    const res = await apiClient.get(url);
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Pharmacy / Super Admin: review prescription (VERIFIED | REJECTED)
   * PATCH /api/v1/prescriptions/:id/review
   */
  async reviewPrescription(id, { status, rejectionReason }) {
    const res = await apiClient.patch(`/prescriptions/${id}/review`, {
      status,
      ...(rejectionReason ? { rejectionReason: rejectionReason.trim() } : {}),
    });
    return res.data?.data || res.data;
  },
};

export default prescriptionService;
