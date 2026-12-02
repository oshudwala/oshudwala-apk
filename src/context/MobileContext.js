import React, { createContext, useContext } from 'react';
import useAuthStore from '../store/useAuthStore';
import useCartStore from '../store/useCartStore';
import useLocationStore from '../store/useLocationStore';
import useRiderStore from '../store/useRiderStore';
import ROLES from '../constants/roles';

const MobileContext = createContext(null);

export const MobileProvider = ({ children }) => {
  const auth = useAuthStore();
  const cart = useCartStore();
  const location = useLocationStore();
  const rider = useRiderStore();

  const value = {
    ...auth,
    currentUser: auth.user,
    setRole: auth.setRole || (() => {}),
    cart,
    location,
    rider,
    ROLES,
  };

  return <MobileContext.Provider value={value}>{children}</MobileContext.Provider>;
};

export const useMobile = () => {
  const auth = useAuthStore();
  const cart = useCartStore();
  const location = useLocationStore();
  const rider = useRiderStore();

  return {
    ...auth,
    currentUser: auth.user,
    setRole: auth.setRole || (() => {}),
    cart,
    location,
    rider,
    ROLES,
  };
};

export default MobileContext;
