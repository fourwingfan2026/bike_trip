import { useState } from 'react';

import { Button } from '@/components/button';
import { FormScreen } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { useSession } from '@/session';

export default function LoginScreen() {
  const { logIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (loading) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await logIn(email.trim(), password);
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  return (
    <FormScreen title="Bike Trip" subtitle="Log in to continue." error={error}>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        onSubmitEditing={submit}
      />
      <Button title="Log in" onPress={submit} loading={loading} />
      <TextLink href="/signup" title="New here? Create account" />
    </FormScreen>
  );
}
