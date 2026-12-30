import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { colors } from '@/theme';

type Props = { error?: string; onRetry: () => void };

/** Fills the screen until its data has loaded. */
export function LoadState({ error, onRetry }: Props) {
  return (
    <View style={styles.center}>
      {error ? (
        <>
          <Text style={styles.message}>{error}</Text>
          <Button title="Try again" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator size="large" color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 20,
    backgroundColor: colors.background,
  },
  message: { fontSize: 17, textAlign: 'center', color: colors.text },
});
