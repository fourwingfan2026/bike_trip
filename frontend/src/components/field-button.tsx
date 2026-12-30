import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

type Props = {
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  onPress: () => void;
};

/** Looks like a text field, but opens a picker when pressed. */
export function FieldButton({ label, value, placeholder, error, onPress }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || placeholder}`}
        onPress={onPress}
        style={[styles.box, error && styles.boxError]}>
        <Text style={[styles.value, !value && styles.placeholder]}>{value || placeholder}</Text>
        <Text style={styles.placeholder}>▾</Text>
      </Pressable>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '500', color: colors.text },
  box: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  boxError: { borderColor: colors.error },
  value: { flex: 1, fontSize: 16, color: colors.text },
  placeholder: { color: colors.mutedText },
  error: { fontSize: 14, color: colors.error },
});
