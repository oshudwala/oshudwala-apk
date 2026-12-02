export const ROLES = {
  PATIENT: 'PATIENT',
  RIDER: 'RIDER',
  DOCTOR: 'DOCTOR',
  PHARMACIST: 'PHARMACIST',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

export const USER_ROLES_MOBILE = [
  { id: ROLES.PATIENT, label: 'Patient / Customer', description: 'Order medicines, book appointments & doctors' },
  { id: ROLES.RIDER, label: 'Delivery Rider', description: 'Fulfill deliveries, scan pickup QRs, track earnings' },
];

export default ROLES;
