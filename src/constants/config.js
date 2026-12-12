const rawBaseUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  process.env.EXPO_PUBLIC_API_URL ||
  'https://oshudwalla-backend-1.onrender.com';

const formattedApiBaseUrl = rawBaseUrl.endsWith('/api/v1')
  ? rawBaseUrl
  : `${rawBaseUrl.replace(/\/+$/, '')}/api/v1`;

export const APP_CONFIG = {
  APP_NAME: 'Oshud Wala',
  TAGLINE: 'Medicines. Care. Closer to You.',
  VERSION: '1.0.0',

  // Backend API URL (prefers EXPO_PUBLIC_API_BASE_URL)
  API_BASE_URL: formattedApiBaseUrl,

  // Web static catalog host for full 2.5L medicine shards
  WEB_BASE_URL: process.env.EXPO_PUBLIC_WEB_URL || 'https://www.oshudwala.in',

  // Mock Adapter is strictly disabled for real backend integration
  USE_MOCK_ADAPTER: false,

  // Official Oshud Wala Communication Channels
  WHATSAPP_NUMBER: process.env.EXPO_PUBLIC_WHATSAPP_NUMBER || '919800000000',
  WHATSAPP_MESSAGE:
    process.env.EXPO_PUBLIC_WHATSAPP_PREFILLED_MESSAGE ||
    'Hello Oshud Wala team, I would like to place an order for medicines.',
  SUPPORT_PHONE: process.env.EXPO_PUBLIC_SUPPORT_PHONE_NUMBER || '+91 98000 00000',

  // WebSocket Server URL
  WS_URL: process.env.EXPO_PUBLIC_WS_URL || 'ws://localhost:5000',

  // Operational Locations (Default Fallback)
  DEFAULT_LOCATION: {
    city: 'Durgapur',
    area: 'City Centre',
    address: 'City Centre, Durgapur, West Bengal 713216',
    coordinates: { latitude: 23.5204, longitude: 87.3119 },
  },

  LOCATIONS: [
    { id: 'loc-1', city: 'Durgapur', area: 'City Centre', label: 'City Centre, Durgapur 713216' },
    { id: 'loc-2', city: 'Durgapur', area: 'Bidhannagar', label: 'Bidhannagar, Durgapur 713212' },
    { id: 'loc-3', city: 'Durgapur', area: 'Benachity', label: 'Benachity, Durgapur 713213' },
    { id: 'loc-4', city: 'Kolkata', area: 'Salt Lake', label: 'Salt Lake, Kolkata 700091' },
    { id: 'loc-5', city: 'Kolkata', area: 'Park Street', label: 'Park Street, Kolkata 700016' },
  ],
};

export default APP_CONFIG;
