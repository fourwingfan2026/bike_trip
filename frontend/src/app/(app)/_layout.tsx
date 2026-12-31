import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="vehicles/new" options={{ title: 'Add vehicle' }} />
      <Stack.Screen name="vehicles/[id]/index" options={{ title: 'Vehicle' }} />
      <Stack.Screen name="vehicles/[id]/edit" options={{ title: 'Edit vehicle' }} />
      <Stack.Screen name="vehicles/[id]/services/new" options={{ title: 'Add service' }} />
      <Stack.Screen name="vehicles/[id]/services/[serviceId]" options={{ title: 'Edit service' }} />
      <Stack.Screen name="trips/new" options={{ title: 'Create trip' }} />
      <Stack.Screen name="trips/join" options={{ title: 'Join trip' }} />
      <Stack.Screen name="trips/[id]/index" options={{ title: 'Trip' }} />
      <Stack.Screen name="trips/[id]/edit" options={{ title: 'Edit trip' }} />
      <Stack.Screen name="trips/[id]/ride" options={{ title: 'My ride' }} />
    </Stack>
  );
}
