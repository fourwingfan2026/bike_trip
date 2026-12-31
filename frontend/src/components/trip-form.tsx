import { useState } from 'react';

import { Button } from '@/components/button';
import { DateTimeField } from '@/components/date-time-field';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { RideFields } from '@/components/ride-fields';
import { TextField } from '@/components/text-field';
import { parseWholeNumber } from '@/format';
import type { Ride, Trip, TripDetails } from '@/trips';
import type { Vehicle } from '@/vehicles';

type Props =
  | { trip: Trip; onSave: (details: TripDetails) => Promise<void> }
  | {
      trip?: undefined;
      vehicles: Vehicle[];
      onSave: (details: TripDetails & { my_ride: Ride }) => Promise<void>;
    };

function tomorrowAt(hour: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return date;
}

/** Edits a trip, or creates one when there is no `trip`. */
export function TripForm(props: Props) {
  const { trip } = props;
  const [name, setName] = useState(trip?.name ?? '');
  const [startPlace, setStartPlace] = useState(trip?.start_place ?? '');
  const [destination, setDestination] = useState(trip?.destination ?? '');
  const [meetingPoint, setMeetingPoint] = useState(trip?.meeting_point ?? '');
  const [startsAt, setStartsAt] = useState(() => (trip ? new Date(trip.starts_at) : tomorrowAt(6)));
  const [endsAt, setEndsAt] = useState(() => (trip ? new Date(trip.ends_at) : tomorrowAt(20)));
  const [notes, setNotes] = useState(trip?.notes ?? '');
  const [maxMembers, setMaxMembers] = useState(trip?.max_members?.toString() ?? '');
  const [ride, setRide] = useState<Ride | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    const limit = maxMembers.trim() ? parseWholeNumber(maxMembers) : null;

    const found: Record<string, string> = {};
    if (!name.trim()) found.name = 'Enter a name for the trip.';
    if (!startPlace.trim()) found.startPlace = 'Enter where the trip starts.';
    if (!destination.trim()) found.destination = 'Enter where you are going.';
    if (!meetingPoint.trim()) found.meetingPoint = 'Enter where everyone meets.';
    if (endsAt <= startsAt) found.endsAt = 'The trip must end after it starts.';
    if (maxMembers.trim() && (limit === null || limit < 2 || limit > 500)) {
      found.maxMembers = 'Enter 2 to 500 people.';
    }
    if (!trip && !ride) found.ride = 'Choose how you are travelling.';
    setErrors(found);
    setError(Object.keys(found).length > 0 ? 'Check the details marked in red.' : undefined);
    if (Object.keys(found).length > 0) return;

    const details: TripDetails = {
      name: name.trim(),
      start_place: startPlace.trim(),
      destination: destination.trim(),
      meeting_point: meetingPoint.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      notes: notes.trim() || null,
      max_members: limit,
    };
    setSaving(true);
    try {
      if (props.trip) await props.onSave(details);
      else await props.onSave({ ...details, my_ride: ride! });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormScroll>
      <TextField
        label="Trip name"
        value={name}
        onChangeText={setName}
        placeholder="Goa Ride"
        maxLength={100}
        error={errors.name}
      />
      <TextField
        label="From"
        value={startPlace}
        onChangeText={setStartPlace}
        placeholder="Hyderabad"
        maxLength={200}
        error={errors.startPlace}
      />
      <TextField
        label="To"
        value={destination}
        onChangeText={setDestination}
        placeholder="Goa"
        maxLength={200}
        error={errors.destination}
      />
      <TextField
        label="Meeting point"
        value={meetingPoint}
        onChangeText={setMeetingPoint}
        placeholder="Shell petrol pump, Gachibowli"
        maxLength={200}
        error={errors.meetingPoint}
      />
      <DateTimeField label="Starts" value={startsAt} onChange={setStartsAt} />
      <DateTimeField label="Ends" value={endsAt} error={errors.endsAt} onChange={setEndsAt} />
      {!props.trip && (
        <RideFields
          vehicles={props.vehicles}
          value={ride}
          error={errors.ride}
          onChange={setRide}
        />
      )}
      <TextField
        label="Most people allowed (optional)"
        value={maxMembers}
        onChangeText={setMaxMembers}
        keyboardType="number-pad"
        hint="Counts everyone, including you and passengers."
        error={errors.maxMembers}
      />
      <TextField
        label="Notes (optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="Carry rain gear"
        multiline
        maxLength={2000}
      />
      <ErrorText>{error}</ErrorText>
      <Button title={trip ? 'Save' : 'Create trip'} onPress={submit} loading={saving} />
    </FormScroll>
  );
}
