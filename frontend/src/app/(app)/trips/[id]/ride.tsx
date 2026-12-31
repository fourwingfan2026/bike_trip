import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { LoadState } from '@/components/load-state';
import { RideFields } from '@/components/ride-fields';
import { useSession } from '@/session';
import { changeMyRide, getTrip, type Ride, type Trip } from '@/trips';
import { useLoad } from '@/use-load';
import { listVehicles, type Vehicle } from '@/vehicles';

export default function MyRideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useLoad(
    useCallback((token: string) => Promise.all([getTrip(token, id), listVehicles(token)]), [id]),
  );

  if (!data) return <LoadState error={error} onRetry={reload} />;
  return <RideForm trip={data[0]} vehicles={data[1]} />;
}

function RideForm({ trip, vehicles }: { trip: Trip; vehicles: Vehicle[] }) {
  const { session, withToken } = useSession();
  const [ride, setRide] = useState<Ride>(() => {
    const myId = session.status === 'loggedIn' ? session.user.id : null;
    const me = trip.members.find((member) => member.user_id === myId);
    return { vehicle_id: trip.my_vehicle_id, seats_offered: me?.seats_offered ?? 0 };
  });
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    setError(undefined);
    setSaving(true);
    try {
      await withToken((token) => changeMyRide(token, String(trip.id), ride));
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormScroll>
      <RideFields vehicles={vehicles} value={ride} onChange={setRide} />
      <ErrorText>{error}</ErrorText>
      <Button title="Save" onPress={submit} loading={saving} />
    </FormScroll>
  );
}
