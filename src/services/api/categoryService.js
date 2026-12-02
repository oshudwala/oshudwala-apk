import apiClient from './client';
import { MOCK_CATEGORIES } from '../mock/mockData';

export const categoryService = {
  /**
   * Fetch product categories
   * GET /api/v1/categories
   */
  async getCategories() {
    try {
      const response = await apiClient.get('/categories');
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug || c.id,
          image: c.image || c.imageUrl || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&q=80',
          itemCount: c.productCount || c._count?.products || c.itemCount || 0,
        }));
      }
      return [];
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('CategoryService /categories error:', err.message);
      }
      return [];
    }
  },
};

export default categoryService;
