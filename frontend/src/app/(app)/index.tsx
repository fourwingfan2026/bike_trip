import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { LoadState } from '@/components/load-state';
import { StatusBadge } from '@/components/status-badge';
import { describeService, formatKm } from '@/format';
import { updateReminders } from '@/reminders';
import { useSession } from '@/session';
import { colors } from '@/theme';
import { useLoad } from '@/use-load';
import { listVehicles, type Vehicle } from '@/vehicles';

export default function VehiclesScreen() {
  const { logOut } = useSession();
  const { data: vehicles, error, reload } = useLoad(listVehicles);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (vehicles) updateReminders(vehicles);
  }, [vehicles]);

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={logOut} hitSlop={12}>
              <Text style={styles.logOut}>Log out</Text>
            </Pressable>
          ),
        }}
      />
      {vehicles ? (
        <>
          {error && <Text style={styles.error}>{error}</Text>}
          <FlatList
            data={vehicles}
            keyExtractor={(vehicle) => String(vehicle.id)}
            renderItem={({ item }) => <VehicleCard vehicle={item} />}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
            ListEmptyComponent={
              <Text style={styles.empty}>
                No vehicles yet. Add your bike or car to keep track of its services.
              </Text>
            }
          />
          <View style={styles.footer}>
            <Button title="Add vehicle" onPress={() => router.push('/vehicles/new')} />
          </View>
        </>
      ) : (
        <LoadState error={error} onRetry={reload} />
      )}
    </SafeAreaView>
  );
}

function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/vehicles/[id]', params: { id: vehicle.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.cardTop}>
        <Text style={styles.name}>
          {vehicle.brand} {vehicle.model}
        </Text>
        <StatusBadge state={vehicle.service_status.state} />
      </View>
      <Text style={styles.detail}>{formatKm(vehicle.current_km)}</Text>
      <Text style={styles.detail}>{describeService(vehicle.service_status)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  logOut: { fontSize: 16, fontWeight: '500', color: colors.primary },
  error: { paddingHorizontal: 20, paddingTop: 12, fontSize: 15, color: colors.error },
  list: { flexGrow: 1, padding: 20, gap: 12 },
  empty: { marginTop: 60, fontSize: 17, textAlign: 'center', color: colors.mutedText },
  card: { padding: 16, gap: 6, borderRadius: 14, backgroundColor: colors.card },
  cardPressed: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1, fontSize: 18, fontWeight: '600', color: colors.text },
  detail: { fontSize: 15, color: colors.mutedText },
  footer: { paddingHorizontal: 20, paddingVertical: 12 },
});
