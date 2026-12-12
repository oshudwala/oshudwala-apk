import apiClient from './client';

const normalizeProduct = (p) => {
  if (!p) return null;
  let mrpPrice = p.mrpPaise !== undefined && p.mrpPaise !== null ? Number(p.mrpPaise) / 100 : Number(p.price || p.mrp || 0);
  let discPrice =
    p.sellingPricePaise !== undefined && p.sellingPricePaise !== null
      ? Number(p.sellingPricePaise) / 100
      : p.salePricePaise !== undefined && p.salePricePaise !== null
      ? Number(p.salePricePaise) / 100
      : p.sellingPrice !== undefined && p.sellingPrice !== null
      ? Number(p.sellingPrice)
      : p.discountPrice !== undefined && p.discountPrice !== null
      ? Number(p.discountPrice)
      : mrpPrice;
  let brand = p.brand || p.manufacturer || '';
  let genericName = p.genericName || p.composition || '';
  let discountPercent = Number(p.discountPercent || 0);

  if (p.description && typeof p.description === 'string') {
    try {
      const meta = JSON.parse(p.description);
      if (meta && typeof meta === 'object') {
        if (meta.sellingPrice !== undefined) discPrice = Number(meta.sellingPrice);
        else if (meta.sellingPricePaise !== undefined) discPrice = Number(meta.sellingPricePaise) / 100;
        if (meta.mrp !== undefined) mrpPrice = Number(meta.mrp);
        else if (meta.mrpPaise !== undefined) mrpPrice = Number(meta.mrpPaise) / 100;
        if (meta.brand) brand = meta.brand;
        if (meta.genericName) genericName = meta.genericName;
        if (meta.discount) discountPercent = parseInt(meta.discount, 10) || discountPercent;
      }
    } catch {}
  }

  const computedDiscount =
    discountPercent > 0
      ? discountPercent
      : discPrice && mrpPrice && mrpPrice > discPrice
      ? Math.round(((mrpPrice - discPrice) / mrpPrice) * 100)
      : 0;

  return {
    id: p.id,
    name: p.name || 'Medicine',
    genericName,
    brand,
    manufacturer: p.manufacturer || brand,
    price: mrpPrice,
    discountPrice: discPrice,
    discountPercent: computedDiscount,
    prescriptionRequired: Boolean(p.prescriptionRequired || p.isRx || p.requiresPrescription),
    category: p.category?.name || p.categoryName || p.category || 'Medicines',
    categorySlug:
      p.category?.slug ||
      (typeof p.category === 'string' ? p.category.toLowerCase().replace(/\s+/g, '-') : 'medicines'),
    rating: p.rating ? Number(p.rating).toFixed(1) : null,
    reviewsCount: p.reviewsCount || '0',
    stock: p.stock !== undefined ? p.stock : null,
    inStock: p.isActive !== false && p.inStock !== false && (p.stock === undefined || p.stock > 0),
    image: (Array.isArray(p.imageUrls) && p.imageUrls[0]) || p.image || p.imageUrl || '',
    dosageInstructions: p.dosageInstructions || '',
    packSize: p.packSize || p.packaging || '',
    unit: p.unit || p.packaging || p.packSize || '',
  };
};

export const productService = {
  /**
   * Get medicines and health products catalog with filtering
   * GET /api/v1/products
   */
  async getProducts(params = {}) {
    const safeParams = { ...params };
    if (safeParams.limit !== undefined) {
      safeParams.limit = Math.min(100, Math.max(1, Number(safeParams.limit) || 20));
    }
    try {
      const response = await apiClient.get('/products', { params: safeParams });
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.products)
        ? data.products
        : Array.isArray(data)
        ? data
        : [];
      return {
        products: list.map(normalizeProduct).filter(Boolean),
        total: Number(data?.total || list.length),
      };
    } catch (err) {
      console.warn('productService.getProducts error:', err?.message || err);
      return { products: [], total: 0, error: err?.message || 'Failed to load products' };
    }
  },

  /**
   * Get single product by ID
   * GET /api/v1/products/:id
   */
  async getProductById(id) {
    try {
      const response = await apiClient.get(`/products/${id}`);
      const data = response.data?.data || response.data;
      return data ? normalizeProduct(data) : null;
    } catch {
      return null;
    }
  },
};

export default productService;
