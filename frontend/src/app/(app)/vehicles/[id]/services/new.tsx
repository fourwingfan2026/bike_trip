import { router, useLocalSearchParams } from 'expo-router';

import { ServiceForm } from '@/components/service-form';
import { useSession } from '@/session';
import { addService, type ServiceDetails } from '@/vehicles';

export default function NewServiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { withToken } = useSession();

  async function save(details: ServiceDetails) {
    await withToken((token) => addService(token, id, details));
    router.back();
  }

  return <ServiceForm onSave={save} />;
}
