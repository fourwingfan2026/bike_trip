import { request } from '@/api';

export type VehicleType = 'bike' | 'car';

export type ServiceStatus = {
  state: 'ok' | 'due_soon' | 'overdue';
  due_km: number;
  due_date: string;
  /** Negative once the service is overdue. */
  km_left: number;
  days_left: number;
};

export type VehicleDetails = {
  vehicle_type: VehicleType;
  brand: string;
  model: string;
  year: number | null;
  registration_number: string | null;
  current_km: number;
  service_every_km: number;
  service_every_days: number;
};

export type Vehicle = VehicleDetails & {
  id: number;
  created_at: string;
  service_status: ServiceStatus;
};

export type NewVehicle = VehicleDetails & {
  last_service?: { service_date: string; km: number };
};

export type ServiceDetails = {
  service_date: string;
  km: number;
  work_done: string;
  workshop: string | null;
  cost: number | null;
};

export type ServiceRecord = ServiceDetails & { id: number };

export const listVehicles = (token: string) => request<Vehicle[]>('GET', '/vehicles', { token });

export const getVehicle = (token: string, id: string) =>
  request<Vehicle>('GET', `/vehicles/${id}`, { token });

export const addVehicle = (token: string, body: NewVehicle) =>
  request<Vehicle>('POST', '/vehicles', { token, body });

export const updateVehicle = (token: string, id: string, body: Partial<VehicleDetails>) =>
  request<Vehicle>('PATCH', `/vehicles/${id}`, { token, body });

export const deleteVehicle = (token: string, id: string) =>
  request<null>('DELETE', `/vehicles/${id}`, { token });

export const listServices = (token: string, vehicleId: string) =>
  request<ServiceRecord[]>('GET', `/vehicles/${vehicleId}/services`, { token });

export const addService = (token: string, vehicleId: string, body: ServiceDetails) =>
  request<ServiceRecord>('POST', `/vehicles/${vehicleId}/services`, { token, body });

export const updateService = (
  token: string,
  vehicleId: string,
  id: string,
  body: ServiceDetails,
) => request<ServiceRecord>('PATCH', `/vehicles/${vehicleId}/services/${id}`, { token, body });

export const deleteService = (token: string, vehicleId: string, id: string) =>
  request<null>('DELETE', `/vehicles/${vehicleId}/services/${id}`, { token });
