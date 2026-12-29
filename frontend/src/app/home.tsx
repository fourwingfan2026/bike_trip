import { Text } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen, textStyles } from '../components/Screen';

export default function Home() {
  const { session, signOut } = useAuth();

  return (
    <Screen title="You're signed in">
      <Text style={textStyles.note}>Welcome, {session?.label}.</Text>
      <Button title="Log out" variant="outline" onPress={signOut} />
    </Screen>
  );
}
