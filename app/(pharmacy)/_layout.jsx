import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard,
  FileText,
  ShoppingBag,
  Wallet,
  Package,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';

export default function PharmacyLayout() {
  const insets = useSafeAreaInsets();
  // Ensure generous clearance above Android 3-button / gesture navigation bars and iOS home indicator
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 18);
  const tabHeight = 62 + bottomPadding;

  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: colors.forestPrimary,
        tabBarInactiveTintColor: '#68756F',
        tabBarStyle: {
          height: tabHeight,
          paddingBottom: bottomPadding,
          paddingTop: 8,
          backgroundColor: '#FFFFFF',
          borderTopColor: '#DCEBE1',
          borderTopWidth: 1,
          elevation: 14,
          shadowColor: colors.forestDeep,
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '800',
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <LayoutDashboard size={21} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="prescriptions"
        options={{
          title: 'Rx Review',
          tabBarIcon: ({ color, focused }) => (
            <FileText size={21} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <ShoppingBag size={21} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color, focused }) => (
            <Wallet size={21} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Inventory',
          tabBarIcon: ({ color, focused }) => (
            <Package size={21} color={color} strokeWidth={focused ? 2.5 : 2} />
          ),
        }}
      />

      {/* Hidden legacy route — QR verification now lives inside Orders tab */}
      <Tabs.Screen name="pickup" options={{ href: null }} />
    </Tabs>
  );
}
