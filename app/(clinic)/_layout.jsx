import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutDashboard,
  ListOrdered,
  UserPlus,
  CalendarDays,
  Stethoscope,
} from 'lucide-react-native';
import colors from '../../src/theme/colors';

export default function ClinicTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 18);

  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.forestPrimary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surfacePure,
          borderTopColor: colors.borderSubtle,
          borderTopWidth: 1,
          height: 62 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 6,
          elevation: 8,
          shadowColor: colors.forestDark,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={20} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="queue"
        options={{
          title: 'Live Queue',
          tabBarIcon: ({ color }) => <ListOrdered color={color} size={20} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="registration"
        options={{
          title: 'Walk-In',
          tabBarIcon: ({ color }) => <UserPlus color={color} size={20} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: 'Appointments',
          tabBarIcon: ({ color }) => <CalendarDays color={color} size={20} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="doctors"
        options={{
          title: 'Management',
          tabBarIcon: ({ color }) => <Stethoscope color={color} size={20} strokeWidth={2.2} />,
        }}
      />
    </Tabs>
  );
}
