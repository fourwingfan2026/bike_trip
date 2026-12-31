import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TextButton } from '@/components/text-button';
import { useSession } from '@/session';
import { colors } from '@/theme';

export default function TabLayout() {
  const { logOut } = useSession();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedText,
        headerTitleAlign: 'left',
        headerTitleStyle: { color: colors.text },
        headerRight: () => (
          <View style={styles.headerRight}>
            <TextButton title="Log out" onPress={logOut} />
          </View>
        ),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'My vehicles',
          tabBarLabel: 'Vehicles',
          tabBarIcon: () => <Text style={styles.icon}>🏍️</Text>,
        }}
      />
      <Tabs.Screen
        name="trips"
        options={{
          title: 'My trips',
          tabBarLabel: 'Trips',
          tabBarIcon: () => <Text style={styles.icon}>🗺️</Text>,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRight: { marginRight: 16 },
  // A set line height keeps the emoji from pushing the label out of the bar.
  icon: { fontSize: 18, lineHeight: 24 },
});
