import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { FieldButton } from '@/components/field-button';
import { formatDateTime } from '@/format';
import { colors } from '@/theme';

type Props = {
  label: string;
  value: Date;
  error?: string;
  onChange: (value: Date) => void;
};

/** Picks a date and a time, from today onwards. */
export function DateTimeField({ label, value, error, onChange }: Props) {
  // A picker can't start on a date before its minimum.
  const now = new Date();
  const minimumDate = value < now ? value : now;

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.field}>
        <View style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <DateTimePicker
            value={value}
            mode="datetime"
            display="compact"
            minimumDate={minimumDate}
            onValueChange={(_event, date) => onChange(date)}
          />
        </View>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }

  // Android has no combined picker, so ask for the date and then the time.
  function pickDate() {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      minimumDate,
      onValueChange: (_event, date) => pickTime(date),
    });
  }

  function pickTime(date: Date) {
    const day = new Date(value);
    day.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    DateTimePickerAndroid.open({
      value: day,
      mode: 'time',
      onValueChange: (_event, time) => {
        const chosen = new Date(day);
        chosen.setHours(time.getHours(), time.getMinutes(), 0, 0);
        onChange(chosen);
      },
    });
  }

  return (
    <FieldButton
      label={label}
      value={formatDateTime(value)}
      placeholder="Choose date and time"
      error={error}
      onPress={pickDate}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 15, fontWeight: '500', color: colors.text },
  error: { fontSize: 14, color: colors.error },
});
