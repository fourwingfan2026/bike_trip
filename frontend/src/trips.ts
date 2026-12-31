import { request } from '@/api';
import type { ServiceStatus, VehicleType } from '@/vehicles';

export type Ride = {
  /** Null for a passenger. */
  vehicle_id: number | null;
  /** 0 means riding solo. */
  seats_offered: number;
};

export type TripMember = {
  user_id: number;
  full_name: string;
  is_organiser: boolean;
  phone: string | null;
  ride_status: 'solo' | 'seats_free' | 'seats_full' | 'passenger' | 'needs_seat';
  vehicle: { vehicle_type: VehicleType; brand: string; model: string } | null;
  seats_offered: number;
  seats_free: number;
  riding_with_user_id: number | null;
};

export type TripSummary = {
  id: number;
  name: string;
  start_place: string;
  destination: string;
  starts_at: string;
  ends_at: string;
  status: 'upcoming' | 'ongoing' | 'finished' | 'cancelled';
  is_organiser: boolean;
  member_count: number;
};

export type Trip = TripSummary & {
  meeting_point: string;
  notes: string | null;
  max_members: number | null;
  /** Only sent to the organiser. */
  invite_code: string | null;
  members: TripMember[];
  my_vehicle_id: number | null;
  my_service_warning: ServiceStatus | null;
};

export type TripDetails = Pick<
  Trip,
  | 'name'
  | 'start_place'
  | 'destination'
  | 'meeting_point'
  | 'starts_at'
  | 'ends_at'
  | 'notes'
  | 'max_members'
>;

/** Seats for passengers: 2 people on a bike and 5 in a car, including the driver. */
export const MAX_SEATS: Record<VehicleType, number> = { bike: 1, car: 4 };

export const TRIP_STATUS_LABELS: Record<TripSummary['status'], string> = {
  upcoming: 'Upcoming',
  ongoing: 'Ongoing',
  finished: 'Finished',
  cancelled: 'Cancelled',
};

export const listTrips = (token: string) => request<TripSummary[]>('GET', '/trips', { token });

export const getTrip = (token: string, id: string) =>
  request<Trip>('GET', `/trips/${id}`, { token });

export const createTrip = (token: string, body: TripDetails & { my_ride: Ride }) =>
  request<Trip>('POST', '/trips', { token, body });

export const joinTrip = (token: string, body: { invite_code: string; my_ride: Ride }) =>
  request<Trip>('POST', '/trips/join', { token, body });

export const updateTrip = (token: string, id: string, body: TripDetails) =>
  request<Trip>('PATCH', `/trips/${id}`, { token, body });

export const cancelTrip = (token: string, id: string) =>
  request<Trip>('POST', `/trips/${id}/cancel`, { token });

export const leaveTrip = (token: string, id: string) =>
  request<null>('POST', `/trips/${id}/leave`, { token });

export const removeMember = (token: string, id: string, userId: number) =>
  request<Trip>('DELETE', `/trips/${id}/members/${userId}`, { token });

export const changeMyRide = (token: string, id: string, body: Ride) =>
  request<Trip>('PUT', `/trips/${id}/my-ride`, { token, body });

export const takeSeat = (token: string, id: string, driverUserId: number) =>
  request<Trip>('PUT', `/trips/${id}/my-seat`, { token, body: { driver_user_id: driverUserId } });

export const giveUpSeat = (token: string, id: string) =>
  request<Trip>('DELETE', `/trips/${id}/my-seat`, { token });

export const freeMySeat = (token: string, id: string, userId: number) =>
  request<Trip>('DELETE', `/trips/${id}/my-passengers/${userId}`, { token });
