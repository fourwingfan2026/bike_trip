import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { FieldButton } from '@/components/field-button';
import { formatDate, parseDate, toDateString } from '@/format';
import { colors } from '@/theme';

type Props = {
  label: string;
  /** A date such as "2026-10-10". */
  value: string;
  onChange: (value: string) => void;
};

/** Picks a date up to today. */
export function DateField({ label, value, onChange }: Props) {
  const options = {
    value: parseDate(value),
    maximumDate: new Date(),
    onValueChange: (_event: unknown, date: Date) => onChange(toDateString(date)),
  };

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <DateTimePicker {...options} mode="date" display="compact" />
      </View>
    );
  }
  return (
    <FieldButton
      label={label}
      value={formatDate(value)}
      placeholder="Choose date"
      onPress={() => DateTimePickerAndroid.open({ ...options, mode: 'date' })}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 15, fontWeight: '500', color: colors.text },
});
