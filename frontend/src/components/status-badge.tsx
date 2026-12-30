import { StyleSheet, Text } from 'react-native';

import type { ServiceStatus } from '@/vehicles';

const LOOKS = {
  ok: { label: 'OK', color: '#166534', backgroundColor: '#DCFCE7' },
  due_soon: { label: 'Due soon', color: '#854D0E', backgroundColor: '#FEF9C3' },
  overdue: { label: 'Overdue', color: '#991B1B', backgroundColor: '#FEE2E2' },
};

export function StatusBadge({ state }: { state: ServiceStatus['state'] }) {
  const { label, ...colors } = LOOKS[state];
  return <Text style={[styles.badge, colors]}>{label}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
    fontSize: 14,
    fontWeight: '600',
  },
});
