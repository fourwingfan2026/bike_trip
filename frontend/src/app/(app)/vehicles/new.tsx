import { router } from 'expo-router';

import { VehicleForm } from '@/components/vehicle-form';
import { useSession } from '@/session';
import { addVehicle, type NewVehicle } from '@/vehicles';

export default function NewVehicleScreen() {
  const { withToken } = useSession();

  async function save(details: NewVehicle) {
    await withToken((token) => addVehicle(token, details));
    router.back();
  }

  return <VehicleForm onSave={save} />;
}
