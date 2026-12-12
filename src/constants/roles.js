export const ROLES = {
  PATIENT: 'PATIENT',
  RIDER: 'RIDER',
  DOCTOR: 'DOCTOR',
  PHARMACY: 'PHARMACY',
  PHARMACIST: 'PHARMACIST',
  CLINIC: 'CLINIC',
  RECEPTIONIST: 'RECEPTIONIST',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

export const normalizeRole = (role) => {
  if (!role) return ROLES.PATIENT;
  if (typeof role === 'object' && role !== null) {
    if (role.name) return normalizeRole(role.name);
    if (role.role) return normalizeRole(role.role);
  }
  const str = String(role).trim().toUpperCase();
  if (str === 'ADMIN' || str === 'SUPERADMIN' || str === 'SUPER_ADMIN') return ROLES.SUPER_ADMIN;
  if (str === 'DOCTOR') return ROLES.DOCTOR;
  if (str === 'PHARMACY' || str === 'PHARMACIST') return ROLES.PHARMACY;
  if (str === 'RIDER' || str === 'DRIVER') return ROLES.RIDER;
  if (str === 'RECEPTIONIST' || str === 'CLINIC') return ROLES.CLINIC;
  if (str === 'PATIENT') return ROLES.PATIENT;
  if (str.includes('ADMIN')) return ROLES.SUPER_ADMIN;
  return ROLES.PATIENT;
};

export const getRoleDefaultRoute = (role) => {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case ROLES.SUPER_ADMIN:
      return '/(admin)/home';
    case ROLES.DOCTOR:
      return '/(doctor)/home';
    case ROLES.PHARMACY:
      return '/(pharmacy)/home';
    case ROLES.RIDER:
      return '/(rider)/home';
    case ROLES.CLINIC:
      return '/(clinic)/home';
    case ROLES.PATIENT:
    default:
      return '/(patient)/home';
  }
};

export const getRoleTitle = (role) => {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case ROLES.SUPER_ADMIN:
      return 'Super Admin Console';
    case ROLES.DOCTOR:
      return 'Doctor Clinical Workspace';
    case ROLES.PHARMACY:
      return 'Pharmacy Operations';
    case ROLES.RIDER:
      return 'Rider Delivery Desk';
    case ROLES.CLINIC:
      return 'Clinic Operations Desk';
    case ROLES.PATIENT:
    default:
      return 'Patient Portal';
  }
};

export const USER_ROLES_MOBILE = [
  { id: ROLES.PATIENT, label: 'Patient / Customer', description: 'Order medicines, book appointments & doctors' },
  { id: ROLES.RIDER, label: 'Delivery Rider', description: 'Fulfill deliveries, scan pickup QRs, track earnings' },
];

export default ROLES;
