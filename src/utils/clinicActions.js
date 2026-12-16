import { Alert, Linking } from 'react-native';

/**
 * Dial a clinic or pharmacy phone number cleanly.
 */
export const openClinicCall = async (phoneOrClinic) => {
  const rawPhone =
    typeof phoneOrClinic === 'string'
      ? phoneOrClinic
      : phoneOrClinic?.phone || phoneOrClinic?.contactNumber || '';
  const cleaned = String(rawPhone).replace(/[^\d+]/g, '').trim();

  if (!cleaned) {
    Alert.alert(
      'Phone Unavailable',
      'No contact phone number is listed for this clinic right now.'
    );
    return;
  }

  try {
    await Linking.openURL(`tel:${cleaned}`);
  } catch {
    Alert.alert('Unable to Call', `Could not launch dialer for ${rawPhone}.`);
  }
};

/**
 * Open clinic or pharmacy location in Google Maps / device Maps app.
 */
export const openClinicMap = async (clinic) => {
  if (!clinic) return;

  const lat = Number(clinic.latitude ?? clinic.location?.latitude);
  const lng = Number(clinic.longitude ?? clinic.location?.longitude);
  const queryParts = [
    clinic.name,
    clinic.address,
    clinic.line1,
    clinic.area,
    clinic.city,
    clinic.state,
    clinic.pincode,
  ].filter(Boolean);

  let mapUrl = '';
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    const label = clinic.name ? ` (${encodeURIComponent(clinic.name)})` : '';
    mapUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}${label ? '' : ''}`;
  } else if (queryParts.length > 0) {
    mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      queryParts.join(', ')
    )}`;
  }

  if (!mapUrl) {
    Alert.alert(
      'Location Unavailable',
      'Map coordinates or address are not listed for this clinic yet.'
    );
    return;
  }

  try {
    await Linking.openURL(mapUrl);
  } catch {
    Alert.alert('Map Unavailable', 'Could not open Maps application on this device.');
  }
};
