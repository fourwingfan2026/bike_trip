import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { DEMO_MODE } from '../auth/config';
import { AppleButton } from '../components/AppleButton';
import { Button } from '../components/Button';
import { GoogleButton } from '../components/GoogleButton';
import { Screen, textStyles } from '../components/Screen';

export default function Login() {
  const { signIn } = useAuth();
  const [error, setError] = useState('');

  return (
    <Screen title="Bike Trip">
      <GoogleButton onSignedIn={signIn} onError={setError} />
      <AppleButton onSignedIn={signIn} onError={setError} />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={textStyles.error}>
          {error}
        </Text>
      ) : null}
      <Text style={textStyles.note}>New here?</Text>
      <Button title="Sign up with phone number" onPress={() => router.push('/signup')} />
      {DEMO_MODE ? (
        <Text style={textStyles.note}>Demo mode: sign-ins are not checked by a server.</Text>
      ) : null}
    </Screen>
  );
}
