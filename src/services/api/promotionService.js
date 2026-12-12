import apiClient from './client';

const normalizePromotion = (p) => {
  if (!p) return null;
  let primaryText = p.buttonText || '';
  let primaryLink = p.buttonLink || '';
  let secondaryText = p.secondaryButtonText || '';
  let secondaryLink = p.secondaryButtonLink || '';

  if (!secondaryText && primaryLink && primaryLink.includes('||')) {
    const parts = primaryLink.split('||');
    primaryLink = parts[0] || '';
    secondaryText = parts[1] || '';
    secondaryLink = parts[2] || '';
  }

  return {
    id: p.id,
    heading: (p.heading || p.headline || '').trim(),
    headline: (p.heading || p.headline || '').trim(),
    paragraph: (p.paragraph || p.subtext || '').trim(),
    subtext: (p.paragraph || p.subtext || '').trim(),
    imageUrl: p.imageUrl || p.image || '',
    image: p.imageUrl || p.image || '',
    buttonText: primaryText,
    ctaText: primaryText,
    buttonLink: primaryLink || '/(patient)/shop',
    ctaLink: primaryLink || '/(patient)/shop',
    secondaryButtonText: secondaryText,
    secondaryCtaText: secondaryText,
    secondaryButtonLink: secondaryLink,
    secondaryCtaLink: secondaryLink,
    couponCode: (p.couponCode || '').trim(),
    badge: p.couponCode ? `USE CODE: ${String(p.couponCode).trim()}` : p.badge || '',
    placement: p.placement || 'HOME_TOP',
    sortOrder: p.sortOrder ?? 0,
  };
};

export const promotionService = {
  /**
   * Fetch active promotions for patient home page (no demo fallback)
   * GET /api/v1/promotions?placement=HOME_TOP
   */
  async getPublicPromotions(placement = 'HOME_TOP') {
    try {
      const response = await apiClient.get('/promotions', {
        params: placement ? { placement } : undefined,
      });
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data
          .map(normalizePromotion)
          .filter((b) => b && (b.heading || b.imageUrl))
          .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
      }
      return [];
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('PromotionService getPublicPromotions error:', err.message);
      }
      return [];
    }
  },
};

export default promotionService;
