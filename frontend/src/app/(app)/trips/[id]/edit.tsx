import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { LoadState } from '@/components/load-state';
import { TripForm } from '@/components/trip-form';
import { useSession } from '@/session';
import { getTrip, updateTrip, type TripDetails } from '@/trips';
import { useLoad } from '@/use-load';

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { withToken } = useSession();
  const {
    data: trip,
    error,
    reload,
  } = useLoad(useCallback((token: string) => getTrip(token, id), [id]));

  if (!trip) return <LoadState error={error} onRetry={reload} />;

  async function save(details: TripDetails) {
    await withToken((token) => updateTrip(token, id, details));
    router.back();
  }

  return <TripForm trip={trip} onSave={save} />;
}
