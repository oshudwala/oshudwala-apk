import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRiderStore } from '../store/useRiderStore';
import { useCartStore } from '../store/useCartStore';
import { clearAllClinicCache } from '../services/api/clinicWorkspace.api';
import { clearRoleNavigationHistory } from '../utils/roleSecurity';

/**
 * Wipe all in-memory Zustand workspace/cart caches and ephemeral navigation history
 * on logout, session expiry, or account switch so no previous profile's data can leak.
 */
export const clearAllSessionCaches = async () => {
  clearRoleNavigationHistory();

  try {
    useRiderStore.getState()?.reset?.();
  } catch {}

  try {
    useCartStore.getState()?.resetLocal?.();
  } catch {}

  try {
    clearAllClinicCache();
  } catch {}

  try {
    await AsyncStorage.removeItem('oshud_mobile_notifs_current_user');
  } catch {}
};

export default clearAllSessionCaches;
