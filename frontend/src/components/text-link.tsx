import { Link, type Href } from 'expo-router';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme';

type Props = { href: Href; title: string };

/** Swaps between the login and sign-up screens. */
export function TextLink({ href, title }: Props) {
  return (
    <Link href={href} replace style={styles.link}>
      {title}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: {
    paddingVertical: 12,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '500',
    color: colors.primary,
  },
});
