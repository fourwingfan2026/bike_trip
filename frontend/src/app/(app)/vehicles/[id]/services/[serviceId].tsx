import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { LoadState } from '@/components/load-state';
import { ServiceForm } from '@/components/service-form';
import { confirmDelete } from '@/confirm-delete';
import { useSession } from '@/session';
import { useLoad } from '@/use-load';
import { deleteService, listServices, updateService, type ServiceDetails } from '@/vehicles';

export default function EditServiceScreen() {
  const { id, serviceId } = useLocalSearchParams<{ id: string; serviceId: string }>();
  const { withToken } = useSession();
  const {
    data: services,
    error,
    reload,
  } = useLoad(useCallback((token: string) => listServices(token, id), [id]));

  const service = services?.find((s) => String(s.id) === serviceId);
  if (!service) {
    return <LoadState error={services ? 'Service not found' : error} onRetry={reload} />;
  }

  async function save(details: ServiceDetails) {
    await withToken((token) => updateService(token, id, serviceId, details));
    router.back();
  }

  function remove() {
    confirmDelete('Delete this service?', "This can't be undone.", async () => {
      await withToken((token) => deleteService(token, id, serviceId));
      router.back();
    });
  }

  return <ServiceForm service={service} onSave={save} onDelete={remove} />;
}
