import { StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

export function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 15, color: colors.error },
});
