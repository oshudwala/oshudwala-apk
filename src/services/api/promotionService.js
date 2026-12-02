import apiClient from './client';

const normalizePromotion = (p) => {
  if (!p) return p;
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
    id: p.id || `promo_${Math.random().toString(36).substr(2, 9)}`,
    heading: p.heading || p.headline || 'Your Health, Made Simpler.',
    headline: p.heading || p.headline || 'Your Health, Made Simpler.',
    paragraph: p.paragraph || p.subtext || 'Order medicines, book appointments, and access trusted healthcare services — all in one place.',
    subtext: p.paragraph || p.subtext || 'Order medicines, book appointments, and access trusted healthcare services — all in one place.',
    imageUrl: p.imageUrl || p.image || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80',
    image: p.imageUrl || p.image || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80',
    buttonText: primaryText || 'Explore Services',
    ctaText: primaryText || 'Explore Services',
    buttonLink: primaryLink || '/shop',
    ctaLink: primaryLink || '/shop',
    secondaryButtonText: secondaryText,
    secondaryButtonLink: secondaryLink,
    couponCode: p.couponCode || '',
    placement: p.placement || 'HOME_TOP',
  };
};

export const promotionService = {
  /**
   * Fetch active promotions for patient home page
   * GET /api/v1/promotions?placement=HOME_TOP
   */
  async getPublicPromotions(placement = 'HOME_TOP') {
    try {
      const response = await apiClient.get('/promotions', {
        params: placement ? { placement } : undefined,
      });
      const data = response.data?.data || response.data || [];
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizePromotion);
      }
    } catch (err) {
      if (__DEV__ && err?.response?.status !== 401) {
        console.log('PromotionService getPublicPromotions fallback:', err.message);
      }
    }

    // Default professional banner fallback matching web app
    return [
      normalizePromotion({
        id: 'promo-1',
        heading: 'Your Health, Made Simpler.',
        paragraph: 'Order medicines, book appointments, and access trusted healthcare services — all in one place.',
        imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80',
        buttonText: 'Explore Services',
        buttonLink: '/(patient)/shop',
      }),
      normalizePromotion({
        id: 'promo-2',
        heading: '45-Minute Medicine Delivery',
        paragraph: 'Upload prescription or order directly from verified local pharmacies near you.',
        imageUrl: 'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?w=800&q=80',
        buttonText: 'Order Medicines',
        buttonLink: '/(patient)/shop',
      }),
      normalizePromotion({
        id: 'promo-3',
        heading: 'Book Specialist Doctor Chamber',
        paragraph: 'Consult verified doctors in nearby clinics with live serial token tracking.',
        imageUrl: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=800&q=80',
        buttonText: 'Book Appointment',
        buttonLink: '/(patient)/appointments',
      }),
    ];
  },
};

export default promotionService;
