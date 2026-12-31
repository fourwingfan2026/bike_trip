import { router } from 'expo-router';

import { LoadState } from '@/components/load-state';
import { TripForm } from '@/components/trip-form';
import { useSession } from '@/session';
import { createTrip, type Ride, type TripDetails } from '@/trips';
import { useLoad } from '@/use-load';
import { listVehicles } from '@/vehicles';

export default function NewTripScreen() {
  const { withToken } = useSession();
  const { data: vehicles, error, reload } = useLoad(listVehicles);

  if (!vehicles) return <LoadState error={error} onRetry={reload} />;

  async function save(details: TripDetails & { my_ride: Ride }) {
    const trip = await withToken((token) => createTrip(token, details));
    router.replace({ pathname: '/trips/[id]', params: { id: trip.id } });
  }

  return <TripForm vehicles={vehicles} onSave={save} />;
}
