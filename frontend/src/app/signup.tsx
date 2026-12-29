import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { requestOtp, verifyOtp } from '../auth/api';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen, textStyles } from '../components/Screen';

const RESEND_SECONDS = 30;

export default function SignUp() {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  /** The number the code was sent to. Empty while asking for the number. */
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function sendCode() {
    const number = phone.replace(/[\s()-]/g, '');
    if (!/^\+[1-9][0-9]{9,14}$/.test(number)) {
      setError('Enter your number with its country code, such as +91 98765 43210.');
      return;
    }
    run(async () => {
      setDemoCode(await requestOtp(number));
      setSentTo(number);
      setCode('');
      setWait(RESEND_SECONDS);
    });
  }

  function verify() {
    run(async () => signIn(await verifyOtp(sentTo, code)));
  }

  function changeNumber() {
    setSentTo('');
    setError('');
  }

  return (
    <Screen title={sentTo ? 'Enter the code' : 'Sign up'}>
      {sentTo ? (
        <>
          <Text style={textStyles.note}>We sent a 6-digit code to {sentTo}.</Text>
          {demoCode ? <Text style={textStyles.note}>Demo code: {demoCode}</Text> : null}
          <TextInput
            key="code"
            accessibilityLabel="One-time code"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            keyboardType="number-pad"
            maxLength={6}
            placeholder="123456"
            placeholderTextColor="#9ca3af"
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
            onSubmitEditing={verify}
            style={[styles.input, styles.code]}
          />
          <Button title="Verify" busy={busy} disabled={code.length !== 6} onPress={verify} />
          <Button
            title={wait ? `Resend code in ${wait}s` : 'Resend code'}
            variant="outline"
            disabled={busy || wait > 0}
            onPress={sendCode}
          />
          <Button title="Change number" variant="outline" disabled={busy} onPress={changeNumber} />
        </>
      ) : (
        <>
          <TextInput
            key="phone"
            accessibilityLabel="Phone number"
            autoComplete="tel"
            textContentType="telephoneNumber"
            keyboardType="phone-pad"
            placeholder="+91 98765 43210"
            placeholderTextColor="#9ca3af"
            value={phone}
            onChangeText={setPhone}
            onSubmitEditing={sendCode}
            style={styles.input}
          />
          <Button title="Send code" busy={busy} onPress={sendCode} />
        </>
      )}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={textStyles.error}>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 18,
    color: '#111827',
  },
  code: { textAlign: 'center', letterSpacing: 8 },
});
