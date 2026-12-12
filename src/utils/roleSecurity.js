import { ROLES, normalizeRole, getRoleDefaultRoute } from '../constants/roles';

/**
 * Shared legal/support routes accessible to both guests and all authenticated roles.
 */
const PUBLIC_LEGAL_ROUTES = new Set([
  'help-center',
  'privacy-policy',
  'terms-conditions',
  'account-deletion',
]);

/**
 * Shared authenticated account & inbox routes accessible across every profile.
 * (`account-profile` also supports guest Sign-In view when unauthenticated.)
 */
const SHARED_ACCOUNT_ROUTES = new Set([
  'account-profile',
  'inbox-notifications',
]);

/**
 * Routes reserved exclusively for Patients (and unauthenticated guest browsing).
 * Staff profiles (Doctor, Pharmacy, Clinic, Rider, Super Admin) must NEVER access these.
 */
const PATIENT_ONLY_TOP_ROUTES = new Set([
  '(patient)',
  'cart',
  'checkout',
  'upload-prescription',
  'prescriptions',
  'wallet',
  'addresses',
  'featured-doctors',
  'featured-clinics',
  'doctors',
  'pharmacies',
  'products',
]);

const ROLE_EXCLUSIVE_TOP_SEGMENTS = {
  [ROLES.DOCTOR]: new Set(['(doctor)']),
  [ROLES.PHARMACY]: new Set(['(pharmacy)']),
  [ROLES.CLINIC]: new Set(['(clinic)']),
  [ROLES.RIDER]: new Set(['(rider)', 'rider-pickup-qr']),
  [ROLES.SUPER_ADMIN]: new Set(['(admin)']),
  [ROLES.PATIENT]: PATIENT_ONLY_TOP_ROUTES,
};

/**
 * Session-scoped in-memory history stack of visited routes for the active user+role.
 * Wiped immediately whenever session changes, user logs out, or switches account.
 */
let _historySessionKey = 'guest';
let _visitedHistory = [];
const MAX_HISTORY_ENTRIES = 30;

export const getRoleSessionKey = (user, isAuthenticated) => {
  if (!isAuthenticated || !user) return 'guest';
  const role = normalizeRole(user.role);
  const uid = user.id || user.userId || user.phone || user.email || 'auth';
  return `${uid}:${role}`;
};

export const clearRoleNavigationHistory = () => {
  _visitedHistory = [];
  _historySessionKey = 'reset';
};

export const syncHistorySession = (sessionKey) => {
  if (_historySessionKey !== sessionKey) {
    _historySessionKey = sessionKey;
    _visitedHistory = [];
  }
};

/**
 * Build a concrete Expo Router href from active segments + pathname + search params.
 */
export const buildConcreteHref = (segments = [], pathname = '/') => {
  if (!Array.isArray(segments) || segments.length === 0) {
    return pathname || '/';
  }
  const cleanSegments = segments.filter(Boolean);
  if (cleanSegments.length === 1 && cleanSegments[0] === 'index') {
    return '/';
  }
  // If dynamic segment `[id]` is present, prefer actual resolved pathname (e.g. /doctors/123)
  if (cleanSegments.some((s) => String(s).startsWith('[')) && pathname && pathname !== '/') {
    return pathname;
  }
  return `/${cleanSegments.join('/')}`;
};

export const isRootDashboardSegments = (segments = [], isAuthenticated = false, role = null) => {
  const clean = Array.isArray(segments) ? segments.filter(Boolean) : [];
  if (clean.length < 2) return false;
  const effectiveRole = isAuthenticated ? normalizeRole(role) : ROLES.PATIENT;
  const top = clean[0];
  const leaf = clean[1];

  if (leaf !== 'home') return false;
  switch (effectiveRole) {
    case ROLES.SUPER_ADMIN:
      return top === '(admin)';
    case ROLES.DOCTOR:
      return top === '(doctor)';
    case ROLES.PHARMACY:
      return top === '(pharmacy)';
    case ROLES.CLINIC:
      return top === '(clinic)';
    case ROLES.RIDER:
      return top === '(rider)';
    case ROLES.PATIENT:
    default:
      return top === '(patient)';
  }
};

/**
 * Strict route authorization check based on active Expo Router `segments`.
 */
export const isSegmentsAllowedForUser = (segments = [], isAuthenticated = false, role = null) => {
  const clean = Array.isArray(segments) ? segments.filter(Boolean) : [];
  if (clean.length === 0 || clean[0] === 'index') {
    return true;
  }

  const top = clean[0];

  if (top === '(auth)' || PUBLIC_LEGAL_ROUTES.has(top) || SHARED_ACCOUNT_ROUTES.has(top)) {
    return true;
  }

  if (!isAuthenticated) {
    // Unauthenticated users can only browse public/patient storefront & guest screens
    return PATIENT_ONLY_TOP_ROUTES.has(top);
  }

  const normalized = normalizeRole(role);
  const allowedTopSet = ROLE_EXCLUSIVE_TOP_SEGMENTS[normalized];
  if (!allowedTopSet) {
    return false;
  }
  return allowedTopSet.has(top);
};

/**
 * Checks whether a target href string (from notification payload, link, etc.) is permitted.
 */
export const isRouteAllowedForUser = (routeHref, isAuthenticated = false, role = null) => {
  if (!routeHref || typeof routeHref !== 'string') return false;
  const cleanPath = routeHref.split('?')[0].split('#')[0].replace(/^\/+/, '');
  if (!cleanPath) return true;
  const top = cleanPath.split('/')[0];

  if (top === '(auth)' || PUBLIC_LEGAL_ROUTES.has(top) || SHARED_ACCOUNT_ROUTES.has(top)) {
    return true;
  }

  if (!isAuthenticated) {
    return PATIENT_ONLY_TOP_ROUTES.has(top);
  }

  const normalized = normalizeRole(role);
  const allowedTopSet = ROLE_EXCLUSIVE_TOP_SEGMENTS[normalized];
  return Boolean(allowedTopSet && allowedTopSet.has(top));
};

/**
 * Push an allowed visited route onto the same-session history stack.
 */
export const recordVisitedRoute = (sessionKey, href, segments, isAuthenticated, role) => {
  syncHistorySession(sessionKey);
  if (!href || !Array.isArray(segments) || segments.length === 0) return;

  const top = segments[0];
  if (top === 'index' || top === '(auth)') return;
  if (!isSegmentsAllowedForUser(segments, isAuthenticated, role)) return;

  const last = _visitedHistory[_visitedHistory.length - 1];
  if (last === href) return;

  _visitedHistory.push(href);
  if (_visitedHistory.length > MAX_HISTORY_ENTRIES) {
    _visitedHistory = _visitedHistory.slice(-MAX_HISTORY_ENTRIES);
  }
};

/**
 * Pop the current screen and return the last valid same-role visited route, or null.
 */
export const popPreviousAllowedRoute = (currentHref, isAuthenticated, role) => {
  while (_visitedHistory.length > 0 && _visitedHistory[_visitedHistory.length - 1] === currentHref) {
    _visitedHistory.pop();
  }
  while (_visitedHistory.length > 0) {
    const candidate = _visitedHistory.pop();
    if (
      candidate &&
      candidate !== currentHref &&
      isRouteAllowedForUser(candidate, isAuthenticated, role)
    ) {
      return candidate;
    }
  }
  return null;
};

export const getFallbackHomeRoute = (isAuthenticated, role) => {
  if (!isAuthenticated) return '/(patient)/home';
  return getRoleDefaultRoute(role);
};

/**
 * Clears any previous navigation stack so hardware/swipe Back cannot revisit prior sessions/roles.
 */
export const resetStackAndNavigate = (router, targetHref) => {
  clearRoleNavigationHistory();
  try {
    if (typeof router?.dismissAll === 'function') {
      router.dismissAll();
    }
  } catch {}
  try {
    router?.replace?.(targetHref);
  } catch (err) {
    console.warn('Reset navigation warning:', err?.message || err);
  }
};
