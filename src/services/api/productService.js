import apiClient from './client';
import { MOCK_PRODUCTS } from '../mock/mockData';

const normalizeProduct = (p) => {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name || 'Medicine',
    genericName: p.genericName || p.composition || 'Generic Formulation',
    brand: p.brand || p.manufacturer || 'Oshud Pharma',
    price: Number(p.price || p.mrp || 120),
    discountPrice: p.discountPrice ? Number(p.discountPrice) : Number(p.price || 120),
    discountPercent: p.discountPercent || (p.discountPrice && p.price ? Math.round(((p.price - p.discountPrice) / p.price) * 100) : 10),
    prescriptionRequired: Boolean(p.prescriptionRequired || p.isRx || p.requiresPrescription),
    category: p.category?.name || p.category || 'Medicines',
    categorySlug: p.category?.slug || (typeof p.category === 'string' ? p.category.toLowerCase().replace(/\s+/g, '-') : 'medicines'),
    rating: p.rating ? Number(p.rating).toFixed(1) : '4.8',
    reviewsCount: p.reviewsCount || '150+',
    stock: p.stock !== undefined ? p.stock : 50,
    inStock: p.inStock !== false && (p.stock === undefined || p.stock > 0),
    image:
      p.image ||
      p.imageUrl ||
      'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
    dosageInstructions: p.dosageInstructions || 'As directed by your physician or pharmacist.',
    packSize: p.packSize || '10 Tablets Strip',
  };
};

export const productService = {
  /**
   * Get medicines and health products catalog with filtering
   * GET /api/v1/products
   */
  async getProducts(params = {}) {
    try {
      const response = await apiClient.get('/products', { params });
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.products)
        ? data.products
        : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];
      if (list.length > 0) {
        return {
          products: list.map(normalizeProduct),
          total: data.total || list.length,
        };
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('ProductService /products fallback:', err.message);
      }
    }

    // Fallback: MOCK_PRODUCTS with filtering
    let items = MOCK_PRODUCTS.map(normalizeProduct);

    if (params.category && params.category !== 'all') {
      const cat = params.category.toLowerCase();
      items = items.filter(
        (p) =>
          p.category.toLowerCase().includes(cat) ||
          p.categorySlug.toLowerCase().includes(cat)
      );
    }

    if (params.prescriptionRequired !== undefined && params.prescriptionRequired !== null) {
      items = items.filter((p) => p.prescriptionRequired === Boolean(params.prescriptionRequired));
    }

    if (params.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.genericName.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
      );
    }

    if (params.sort === 'price-low') {
      items.sort((a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price));
    } else if (params.sort === 'price-high') {
      items.sort((a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price));
    } else if (params.sort === 'rating') {
      items.sort((a, b) => Number(b.rating) - Number(a.rating));
    }

    return {
      products: items,
      total: items.length,
    };
  },

  /**
   * Get single product by ID
   * GET /api/v1/products/:id
   */
  async getProductById(id) {
    try {
      const response = await apiClient.get(`/products/${id}`);
      const data = response.data?.data || response.data;
      if (data) return normalizeProduct(data);
    } catch (err) {
      console.warn(`Backend /products/${id} notice:`, err.message);
    }

    const mock = MOCK_PRODUCTS.find((p) => p.id === id);
    return mock ? normalizeProduct(mock) : null;
  },
};

export default productService;
