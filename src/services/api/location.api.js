import apiClient from './client';

export const locationApi = {
  /**
   * Get active public locations for delivery & discovery
   * GET /api/v1/locations
   * Query params: city, state, q, page, limit
   */
  async getLocations(params = {}) {
    const response = await apiClient.get('/locations', { params });
    return response.data?.data || response.data;
  },

  /**
   * Get location details by ID
   * GET /api/v1/locations/:id
   */
  async getLocationById(id) {
    const response = await apiClient.get(`/locations/${id}`);
    return response.data?.data || response.data;
  },
};

export default locationApi;
