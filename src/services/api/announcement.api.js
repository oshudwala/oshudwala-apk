import apiClient from './client';

const extractList = (res) => {
  const payload = res?.data?.data ?? res?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.announcements)) return payload.announcements;
  return [];
};

const PRIORITY_WEIGHT = { URGENT: 3, WARNING: 2, INFO: 1 };

const filterAndSort = (list = []) => {
  const now = Date.now();
  return list
    .filter((item) => {
      if (!item || item.isActive === false) return false;
      if (item.expiresAt && new Date(item.expiresAt).getTime() <= now) return false;
      return true;
    })
    .sort((a, b) => {
      const diff = (PRIORITY_WEIGHT[b.priority] || 1) - (PRIORITY_WEIGHT[a.priority] || 1);
      if (diff !== 0) return diff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
};

export const announcementApi = {
  /**
   * Fetch active, non-expired announcements for the current role
   * GET /api/v1/announcements?role=PATIENT|DOCTOR|PHARMACY|RECEPTIONIST|RIDER
   */
  async getActiveAnnouncements(role = '') {
    const cleanRole = String(role || '').trim().toUpperCase();
    if (!cleanRole || cleanRole === 'ALL') {
      const res = await apiClient.get('/announcements');
      return filterAndSort(extractList(res));
    }

    // Clinic users may have RECEPTIONIST or CLINIC target tags on backend
    if (cleanRole === 'CLINIC' || cleanRole === 'RECEPTIONIST') {
      const [recRes, clinicRes] = await Promise.allSettled([
        apiClient.get('/announcements', { params: { role: 'RECEPTIONIST' } }),
        apiClient.get('/announcements', { params: { role: 'CLINIC' } }),
      ]);
      const combined = [];
      const seen = new Set();
      [recRes, clinicRes].forEach((r) => {
        if (r.status === 'fulfilled') {
          extractList(r.value).forEach((item) => {
            if (item?.id && !seen.has(item.id)) {
              seen.add(item.id);
              combined.push(item);
            }
          });
        }
      });
      return filterAndSort(combined);
    }

    const res = await apiClient.get('/announcements', { params: { role: cleanRole } });
    return filterAndSort(extractList(res));
  },
};

export default announcementApi;
