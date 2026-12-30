import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { LoadState } from '@/components/load-state';
import { VehicleForm } from '@/components/vehicle-form';
import { confirmDelete } from '@/confirm-delete';
import { useSession } from '@/session';
import { useLoad } from '@/use-load';
import { deleteVehicle, getVehicle, updateVehicle, type VehicleDetails } from '@/vehicles';

export default function EditVehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { withToken } = useSession();
  const {
    data: vehicle,
    error,
    reload,
  } = useLoad(useCallback((token: string) => getVehicle(token, id), [id]));

  if (!vehicle) return <LoadState error={error} onRetry={reload} />;

  async function save(details: VehicleDetails) {
    await withToken((token) => updateVehicle(token, id, details));
    router.back();
  }

  function remove() {
    confirmDelete(
      `Delete ${vehicle!.brand} ${vehicle!.model}?`,
      'Its whole service history will be deleted too.',
      async () => {
        await withToken((token) => deleteVehicle(token, id));
        router.dismissTo('/');
      },
    );
  }

  return <VehicleForm vehicle={vehicle} onSave={save} onDelete={remove} />;
}
