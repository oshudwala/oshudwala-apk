import React from 'react';
import { Redirect } from 'expo-router';

export default function PharmacyPickupRedirect() {
  return <Redirect href="/(pharmacy)/orders?tab=qr" />;
}
