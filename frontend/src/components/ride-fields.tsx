import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChoiceField } from '@/components/choice-field';
import { colors } from '@/theme';
import { MAX_SEATS, type Ride } from '@/trips';
import type { Vehicle } from '@/vehicles';

type Props = {
  vehicles: Vehicle[];
  /** Null until the user has chosen. */
  value: Ride | null;
  error?: string;
  onChange: (value: Ride) => void;
};

/** Chooses a vehicle and how many seats to offer, or travelling as a passenger. */
export function RideFields({ vehicles, value, error, onChange }: Props) {
  const vehicle = vehicles.find((v) => v.id === value?.vehicle_id);
  const options = [
    ...vehicles.map((v) => ({ id: v.id, label: `${v.brand} ${v.model}` })),
    { id: null, label: 'No vehicle, I need a seat' },
  ];

  return (
    <>
      <View style={styles.field}>
        <Text style={styles.label}>How are you travelling?</Text>
        <View style={styles.options} accessibilityRole="radiogroup">
          {options.map(({ id, label }) => {
            const selected = value !== null && value.vehicle_id === id;
            return (
              <Pressable
                key={id ?? 'none'}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  if (!selected) onChange({ vehicle_id: id, seats_offered: 0 });
                }}
                style={[styles.option, selected && styles.selected]}>
                <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {vehicles.length === 0 && (
          <Text style={styles.hint}>To bring a vehicle, first add it in the Vehicles tab.</Text>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
      {value && vehicle && (
        <View style={styles.field}>
          <ChoiceField
            label="Free seats for others"
            value={String(value.seats_offered)}
            options={Array.from({ length: MAX_SEATS[vehicle.vehicle_type] + 1 }, (_, seats) => ({
              value: String(seats),
              label: seats === 0 ? 'Solo' : String(seats),
            }))}
            onChange={(seats) => onChange({ ...value, seats_offered: Number(seats) })}
          />
          <Text style={styles.hint}>
            {vehicle.vehicle_type === 'car'
              ? 'At most 5 people in a car, including the driver. Anyone in the trip can take a free seat.'
              : 'At most 2 people on a bike, including the rider. Anyone in the trip can take a free seat.'}
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '500', color: colors.text },
  options: { gap: 8 },
  option: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { fontSize: 16, color: colors.text },
  selectedText: { color: '#fff', fontWeight: '600' },
  hint: { fontSize: 14, color: colors.mutedText },
  error: { fontSize: 14, color: colors.error },
});
