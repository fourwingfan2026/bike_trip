import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { LoadState } from '@/components/load-state';
import { RideFields } from '@/components/ride-fields';
import { TextField } from '@/components/text-field';
import { useSession } from '@/session';
import { colors } from '@/theme';
import { joinTrip, type Ride } from '@/trips';
import { useLoad } from '@/use-load';
import { listVehicles } from '@/vehicles';

export default function JoinTripScreen() {
  const { withToken } = useSession();
  const { data: vehicles, error: loadError, reload } = useLoad(listVehicles);
  const [code, setCode] = useState('');
  const [ride, setRide] = useState<Ride | null>(null);
  const [errors, setErrors] = useState<{ code?: string; ride?: string }>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (!vehicles) return <LoadState error={loadError} onRetry={reload} />;

  async function submit() {
    if (saving) return;
    setErrors({
      code: code.trim() ? undefined : 'Enter the code from the organiser.',
      ride: ride ? undefined : 'Choose how you are travelling.',
    });
    setError(undefined);
    if (!code.trim() || !ride) return;

    setSaving(true);
    try {
      const trip = await withToken((token) =>
        joinTrip(token, { invite_code: code.trim(), my_ride: ride }),
      );
      router.replace({ pathname: '/trips/[id]', params: { id: trip.id } });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormScroll>
      <TextField
        label="Invite code"
        value={code}
        onChangeText={setCode}
        placeholder="GQX7K2"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={20}
        error={errors.code}
      />
      <RideFields vehicles={vehicles} value={ride} error={errors.ride} onChange={setRide} />
      <Text style={styles.notice}>
        When you join, the organiser can see your phone number. Other members can’t. Everyone can
        see your name and the vehicle you bring.
      </Text>
      <ErrorText>{error}</ErrorText>
      <Button title="Join trip" onPress={submit} loading={saving} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  notice: { fontSize: 15, color: colors.mutedText },
});
