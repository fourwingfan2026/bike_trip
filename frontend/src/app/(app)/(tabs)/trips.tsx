import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { LoadState } from '@/components/load-state';
import { formatDateTime } from '@/format';
import { colors } from '@/theme';
import { listTrips, TRIP_STATUS_LABELS, type TripSummary } from '@/trips';
import { useLoad } from '@/use-load';

export default function TripsScreen() {
  const { data: trips, error, reload } = useLoad(listTrips);
  const [refreshing, setRefreshing] = useState(false);

  if (!trips) return <LoadState error={error} onRetry={reload} />;

  async function refresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={trips}
        keyExtractor={(trip) => String(trip.id)}
        renderItem={({ item }) => <TripCard trip={item} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={<ErrorText>{error}</ErrorText>}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No trips yet. Create one, or join a friend’s trip with their code.
          </Text>
        }
      />
      <View style={styles.footer}>
        <Button title="Create trip" onPress={() => router.push('/trips/new')} />
        <Button
          title="Join with code"
          variant="outline"
          onPress={() => router.push('/trips/join')}
        />
      </View>
    </View>
  );
}

function TripCard({ trip }: { trip: TripSummary }) {
  const people = `${trip.member_count} ${trip.member_count === 1 ? 'person' : 'people'}`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/trips/[id]', params: { id: trip.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.cardTop}>
        <Text style={styles.name}>{trip.name}</Text>
        <Text style={styles.status}>{TRIP_STATUS_LABELS[trip.status]}</Text>
      </View>
      <Text style={styles.detail}>
        {trip.start_place} → {trip.destination}
      </Text>
      <Text style={styles.detail}>{formatDateTime(new Date(trip.starts_at))}</Text>
      <Text style={styles.detail}>
        {people}
        {trip.is_organiser && ' · You are the organiser'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flexGrow: 1, padding: 20, gap: 12 },
  empty: { marginTop: 60, fontSize: 17, textAlign: 'center', color: colors.mutedText },
  card: { padding: 16, gap: 6, borderRadius: 14, backgroundColor: colors.card },
  cardPressed: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1, fontSize: 18, fontWeight: '600', color: colors.text },
  status: { fontSize: 14, fontWeight: '600', color: colors.primary },
  detail: { fontSize: 15, color: colors.mutedText },
  footer: { paddingHorizontal: 20, paddingVertical: 12, gap: 10 },
});
