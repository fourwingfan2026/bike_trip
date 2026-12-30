import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  /** `outline` for less important actions, `danger` for deleting. */
  variant?: 'primary' | 'outline' | 'danger';
};

export function Button({ title, onPress, loading = false, variant = 'primary' }: Props) {
  const color = { primary: '#fff', outline: colors.primary, danger: colors.error }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.primary : { borderColor: color },
        pressed && (variant === 'primary' ? styles.primaryPressed : styles.outlinePressed),
      ]}>
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={[styles.title, { color }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  outlinePressed: { backgroundColor: colors.card },
  title: { fontSize: 17, fontWeight: '600' },
});
