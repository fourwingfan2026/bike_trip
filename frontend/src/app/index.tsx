import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { useSession } from '@/session';
import { colors } from '@/theme';

export default function HomeScreen() {
  const { session, logOut } = useSession();
  if (session.status !== 'loggedIn') return null;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Hello, {session.user.full_name}
        </Text>
        <Text style={styles.subtitle}>Your trips will appear here.</Text>
      </View>
      <Button title="Log out" onPress={logOut} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', gap: 12 },
  title: { fontSize: 32, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 16, color: colors.mutedText },
});
