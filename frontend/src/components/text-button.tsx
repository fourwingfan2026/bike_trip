import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

type Props = {
  title: string;
  /** Read by screen readers when the title alone isn't clear. */
  label?: string;
  onPress: () => void;
  disabled?: boolean;
};

/** A small action inside a card or header. */
export function TextButton({ title, label, onPress, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.faded]}>
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 36, justifyContent: 'center' },
  faded: { opacity: 0.5 },
  title: { fontSize: 16, fontWeight: '600', color: colors.primary },
});
