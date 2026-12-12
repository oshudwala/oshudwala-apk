import apiClient from './client';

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
        return data
          .filter((c) => c.isActive !== false)
          .map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug || c.id,
            image: c.image || c.imageUrl || '',
            sortOrder: c.sortOrder ?? 0,
            itemCount: c.productCount || c._count?.products || c.itemCount || 0,
          }))
          .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
      }
      return [];
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('CategoryService /categories error:', err.message);
      }
      return [];
    }
  },

  /**
   * Fetch category sub-items map curated by Super Admin
   * GET /api/v1/categories/items
   */
  async getCategoryItems() {
    try {
      const response = await apiClient.get('/categories/items');
      const data = response.data?.data || response.data || {};
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  },
};

export default categoryService;
