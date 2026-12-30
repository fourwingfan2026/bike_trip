import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { LoadState } from '@/components/load-state';
import { StatusBadge } from '@/components/status-badge';
import { TextField } from '@/components/text-field';
import { describeService, formatDate, formatKm, formatNumber, parseWholeNumber } from '@/format';
import { useSession } from '@/session';
import { colors } from '@/theme';
import { useLoad } from '@/use-load';
import {
  getVehicle,
  listServices,
  updateVehicle,
  type ServiceRecord,
  type Vehicle,
} from '@/vehicles';

export default function VehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useLoad(
    useCallback(
      (token: string) => Promise.all([getVehicle(token, id), listServices(token, id)]),
      [id],
    ),
  );

  if (!data) return <LoadState error={error} onRetry={reload} />;
  const [vehicle, services] = data;
  const { service_status: status } = vehicle;

  return (
    <FormScroll>
      <Stack.Screen
        options={{
          title: `${vehicle.brand} ${vehicle.model}`,
          headerRight: () => (
            <Link href={{ pathname: '/vehicles/[id]/edit', params: { id } }} style={styles.edit}>
              Edit
            </Link>
          ),
        }}
      />

      <ErrorText>{error}</ErrorText>
      <View style={styles.card}>
        <StatusBadge state={status.state} />
        <Text style={styles.status}>{describeService(status)}</Text>
        <Text style={styles.detail}>
          Next service at {formatKm(status.due_km)} or on {formatDate(status.due_date)}, whichever
          comes first.
        </Text>
      </View>

      <UpdateKm key={vehicle.current_km} vehicle={vehicle} onUpdated={reload} />

      {(vehicle.year || vehicle.registration_number) && (
        <Text style={styles.detail}>
          {[vehicle.registration_number, vehicle.year].filter(Boolean).join(' · ')}
        </Text>
      )}

      <Text style={styles.heading} accessibilityRole="header">
        Service history
      </Text>
      <Button
        title="Add service"
        onPress={() => router.push({ pathname: '/vehicles/[id]/services/new', params: { id } })}
      />
      {services.length === 0 && <Text style={styles.detail}>No services recorded yet.</Text>}
      {services.map((service) => (
        <ServiceCard key={service.id} vehicleId={id} service={service} />
      ))}
    </FormScroll>
  );
}

function UpdateKm({ vehicle, onUpdated }: { vehicle: Vehicle; onUpdated: () => Promise<void> }) {
  const { withToken } = useSession();
  const [km, setKm] = useState(String(vehicle.current_km));
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save() {
    const value = parseWholeNumber(km);
    if (value === null || value > 2_000_000) {
      setError('Enter the km on the odometer.');
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      await withToken((token) => updateVehicle(token, String(vehicle.id), { current_km: value }));
      await onUpdated();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <View style={styles.updateKm}>
      <TextField
        label="Current km"
        value={km}
        onChangeText={setKm}
        keyboardType="number-pad"
        error={error}
      />
      <Button title="Update km" variant="outline" onPress={save} loading={saving} />
    </View>
  );
}

function ServiceCard({ vehicleId, service }: { vehicleId: string; service: ServiceRecord }) {
  const extras = [service.workshop, service.cost !== null && `₹${formatNumber(service.cost)}`];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens this service to edit it"
      onPress={() =>
        router.push({
          pathname: '/vehicles/[id]/services/[serviceId]',
          params: { id: vehicleId, serviceId: service.id },
        })
      }
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <Text style={styles.serviceTitle}>
        {formatDate(service.service_date)} · {formatKm(service.km)}
      </Text>
      <Text style={styles.work}>{service.work_done}</Text>
      {extras.some(Boolean) && (
        <Text style={styles.detail}>{extras.filter(Boolean).join(' · ')}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edit: { fontSize: 16, fontWeight: '600', color: colors.primary },
  card: { padding: 16, gap: 8, borderRadius: 14, backgroundColor: colors.card },
  cardPressed: { opacity: 0.7 },
  status: { fontSize: 18, fontWeight: '600', color: colors.text },
  detail: { fontSize: 15, color: colors.mutedText },
  updateKm: { gap: 10 },
  heading: { marginTop: 8, fontSize: 20, fontWeight: '700', color: colors.text },
  serviceTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  work: { fontSize: 15, color: colors.text },
});
