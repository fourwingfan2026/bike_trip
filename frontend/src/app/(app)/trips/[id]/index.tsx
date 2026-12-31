import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { LoadState } from '@/components/load-state';
import { TextButton } from '@/components/text-button';
import { confirm } from '@/confirm';
import { describeService, formatDateTime } from '@/format';
import { useSession } from '@/session';
import { colors } from '@/theme';
import {
  cancelTrip,
  freeMySeat,
  getTrip,
  giveUpSeat,
  leaveTrip,
  removeMember,
  takeSeat,
  TRIP_STATUS_LABELS,
  type Trip,
  type TripMember,
} from '@/trips';
import { useLoad } from '@/use-load';

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, withToken } = useSession();
  const {
    data: trip,
    error,
    reload,
  } = useLoad(useCallback((token: string) => getTrip(token, id), [id]));
  const [actionError, setActionError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const myId = session.status === 'loggedIn' ? session.user.id : null;
  const me = trip?.members.find((member) => member.user_id === myId);
  if (!trip || !me) return <LoadState error={error} onRetry={reload} />;

  const isOpen = trip.status === 'upcoming' || trip.status === 'ongoing';
  const needSeat = trip.members.filter((member) => member.ride_status === 'needs_seat').length;

  /** Make a change, then show the trip as it is now. */
  async function change(send: (token: string) => Promise<unknown>) {
    if (busy) return;
    setActionError(undefined);
    setBusy(true);
    try {
      await withToken(send);
    } catch (e) {
      setActionError((e as Error).message);
    }
    await reload();
    setBusy(false);
  }

  function shareCode() {
    Share.share({
      message:
        `Join my trip "${trip!.name}" (${trip!.start_place} to ${trip!.destination}) ` +
        `in the Bike Trip app. Tap "Join with code" and enter: ${trip!.invite_code}`,
    }).catch((e: Error) => setActionError(e.message));
  }

  function askToCancel() {
    confirm(
      'Cancel this trip?',
      "Members will see it as cancelled. This can't be undone.",
      'Cancel trip',
      async () => {
        await withToken((token) => cancelTrip(token, id));
        await reload();
      },
    );
  }

  function askToLeave() {
    confirm(
      'Leave this trip?',
      'Anyone in your vehicle will need another seat.',
      'Leave trip',
      async () => {
        await withToken((token) => leaveTrip(token, id));
        router.dismissTo('/trips');
      },
    );
  }

  function askToRemove(member: TripMember) {
    confirm(
      `Remove ${member.full_name}?`,
      "They can't join this trip again.",
      'Remove',
      async () => {
        await withToken((token) => removeMember(token, id, member.user_id));
        await reload();
      },
    );
  }

  return (
    <FormScroll>
      <Stack.Screen
        options={{
          title: trip.name,
          headerRight: () =>
            trip.is_organiser && trip.status !== 'cancelled' ? (
              <Link href={{ pathname: '/trips/[id]/edit', params: { id } }} style={styles.edit}>
                Edit
              </Link>
            ) : null,
        }}
      />
      <ErrorText>{actionError ?? error}</ErrorText>

      <View style={styles.card}>
        <Text style={styles.status}>{TRIP_STATUS_LABELS[trip.status]}</Text>
        <Text style={styles.route}>
          {trip.start_place} → {trip.destination}
        </Text>
        <Detail label="Meet at" value={trip.meeting_point} />
        <Detail label="Starts" value={formatDateTime(new Date(trip.starts_at))} />
        <Detail label="Ends" value={formatDateTime(new Date(trip.ends_at))} />
        {trip.notes && <Detail label="Notes" value={trip.notes} />}
      </View>

      {trip.my_service_warning && (
        <View style={styles.warning}>
          <Text style={styles.warningTitle}>Your vehicle needs a service before this trip ends</Text>
          <Text style={styles.warningText}>{describeService(trip.my_service_warning)}</Text>
          <TextButton
            title="Open vehicle"
            onPress={() =>
              router.push({ pathname: '/vehicles/[id]', params: { id: trip.my_vehicle_id! } })
            }
          />
        </View>
      )}

      {trip.invite_code && isOpen && (
        <View style={styles.card}>
          <Text style={styles.detail}>Invite code</Text>
          <Text style={styles.code} selectable>
            {trip.invite_code}
          </Text>
          <Button title="Share code" onPress={shareCode} />
        </View>
      )}

      <Text style={styles.heading} accessibilityRole="header">
        People ({trip.members.length}
        {trip.max_members ? ` of ${trip.max_members}` : ''})
      </Text>
      {needSeat > 0 && isOpen && (
        <Text style={styles.detail}>
          {needSeat === 1 ? '1 person needs a seat' : `${needSeat} people need a seat`}
        </Text>
      )}
      {trip.members.map((member) => (
        <View key={member.user_id} style={styles.card}>
          <Text style={styles.name}>
            {member === me ? 'You' : member.full_name}
            {member.is_organiser && ' · Organiser'}
          </Text>
          <Text style={styles.detail}>{describeRide(member, trip, me)}</Text>
          {isOpen && (
            <View style={styles.actions}>
              {member === me && (
                <TextButton
                  title="Change my ride"
                  onPress={() => router.push({ pathname: '/trips/[id]/ride', params: { id } })}
                />
              )}
              {member === me && me.ride_status === 'passenger' && (
                <TextButton
                  title="Give up seat"
                  disabled={busy}
                  onPress={() => change((token) => giveUpSeat(token, id))}
                />
              )}
              {me.ride_status === 'needs_seat' && member.seats_free > 0 && (
                <TextButton
                  title="Take seat"
                  label={`Take a seat with ${member.full_name}`}
                  disabled={busy}
                  onPress={() => change((token) => takeSeat(token, id, member.user_id))}
                />
              )}
              {member.riding_with_user_id === me.user_id && (
                <TextButton
                  title="Free this seat"
                  label={`Take ${member.full_name} out of your vehicle`}
                  disabled={busy}
                  onPress={() => change((token) => freeMySeat(token, id, member.user_id))}
                />
              )}
              {member !== me && member.phone && (
                <TextButton
                  title="Call"
                  label={`Call ${member.full_name}`}
                  onPress={() => {
                    Linking.openURL(`tel:${member.phone}`).catch(() =>
                      setActionError(`Could not start a call. The number is ${member.phone}.`),
                    );
                  }}
                />
              )}
              {trip.is_organiser && member !== me && (
                <TextButton
                  title="Remove"
                  label={`Remove ${member.full_name}`}
                  onPress={() => askToRemove(member)}
                />
              )}
            </View>
          )}
        </View>
      ))}

      {trip.is_organiser && isOpen && (
        <Button title="Cancel trip" variant="danger" onPress={askToCancel} />
      )}
      {!trip.is_organiser && <Button title="Leave trip" variant="danger" onPress={askToLeave} />}
    </FormScroll>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.detail}>
      <Text style={styles.detailLabel}>{label}: </Text>
      {value}
    </Text>
  );
}

function describeRide(member: TripMember, trip: Trip, me: TripMember): string {
  if (member.ride_status === 'needs_seat') return 'Needs a seat';
  if (member.ride_status === 'passenger') {
    if (member.riding_with_user_id === me.user_id) return 'Riding with you';
    const driver = trip.members.find((m) => m.user_id === member.riding_with_user_id);
    return `Riding with ${driver?.full_name ?? 'someone'}`;
  }
  const seats = {
    solo: 'Solo',
    seats_free: `${member.seats_free} ${member.seats_free === 1 ? 'seat' : 'seats'} free`,
    seats_full: 'Seats full',
  }[member.ride_status];
  return `${member.vehicle?.brand} ${member.vehicle?.model} · ${seats}`;
}

const styles = StyleSheet.create({
  edit: { fontSize: 16, fontWeight: '600', color: colors.primary },
  card: { padding: 16, gap: 8, borderRadius: 14, backgroundColor: colors.card },
  status: { fontSize: 14, fontWeight: '600', color: colors.primary },
  route: { fontSize: 20, fontWeight: '700', color: colors.text },
  detail: { fontSize: 15, color: colors.mutedText },
  detailLabel: { fontWeight: '600', color: colors.text },
  warning: { padding: 16, gap: 6, borderRadius: 14, backgroundColor: '#FEF9C3' },
  warningTitle: { fontSize: 16, fontWeight: '600', color: '#713F12' },
  warningText: { fontSize: 15, color: '#713F12' },
  code: { fontSize: 30, fontWeight: '700', letterSpacing: 4, color: colors.text },
  heading: { marginTop: 8, fontSize: 20, fontWeight: '700', color: colors.text },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
});
