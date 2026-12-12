import APP_CONFIG from '../constants/config';
import categoriesData from '../data/stockCatalog/categories.json';
import catalogIndexData from '../data/stockCatalog/catalog-items.json';

class StockCatalogService {
  constructor() {
    this.categories = Array.isArray(categoriesData) ? categoriesData : [];
    this.localCatalog = Array.isArray(catalogIndexData) ? catalogIndexData : [];
    this.remoteShardCache = new Map();
    this.inFlightShards = new Map();
  }

  getCategories() {
    return this.categories;
  }

  getLocalCategoryItems(slug) {
    if (!slug || slug === 'ALL') return this.localCatalog;
    const cat = this.categories.find((c) => c.slug === slug);
    if (!cat) return this.localCatalog;
    return this.localCatalog.filter((it) => it.category === cat.name);
  }

  async getCategoryItems(slug) {
    if (!slug || slug === 'ALL') {
      return this.localCatalog;
    }
    if (this.remoteShardCache.has(slug)) {
      return this.remoteShardCache.get(slug);
    }
    if (this.inFlightShards.has(slug)) {
      return this.inFlightShards.get(slug);
    }

    const promise = (async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(
          `${APP_CONFIG.WEB_BASE_URL}/stock-data/category-${slug}.json`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (res.ok) {
          const items = await res.json();
          if (Array.isArray(items) && items.length > 0) {
            this.remoteShardCache.set(slug, items);
            return items;
          }
        }
      } catch {
        // Fallback smoothly to bundled Excel catalog index
      } finally {
        this.inFlightShards.delete(slug);
      }
      return this.getLocalCategoryItems(slug);
    })();

    this.inFlightShards.set(slug, promise);
    return promise;
  }

  async searchCatalog({ query = '', categorySlug = 'ALL', page = 1, limit = 25 } = {}) {
    const dataset =
      categorySlug && categorySlug !== 'ALL'
        ? await this.getCategoryItems(categorySlug)
        : this.localCatalog;

    const cleanQuery = String(query || '').trim().toLowerCase();
    let filtered = dataset;
    if (cleanQuery) {
      const tokens = cleanQuery.split(/\s+/).filter(Boolean);
      filtered = dataset.filter((item) => {
        const n = String(item.name || '').toLowerCase();
        const g = String(item.generic || '').toLowerCase();
        const m = String(item.mfg || '').toLowerCase();
        return tokens.every(
          (tok) => n.includes(tok) || g.includes(tok) || m.includes(tok)
        );
      });
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.max(1, Math.min(page, totalPages));
    const startIdx = (safePage - 1) * limit;

    return {
      items: filtered.slice(startIdx, startIdx + limit),
      total,
      totalPages,
      page: safePage,
      limit,
    };
  }
}

export const stockCatalogService = new StockCatalogService();
export default stockCatalogService;
