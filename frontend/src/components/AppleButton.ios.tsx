import * as AppleAuthentication from 'expo-apple-authentication';
import { randomUUID } from 'expo-crypto';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { logInWithApple } from '../auth/api';
import type { ProviderButtonProps } from './types';

export function AppleButton({ onSignedIn, onError }: ProviderButtonProps) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    AppleAuthentication.isAvailableAsync().then(setAvailable);
  }, []);

  async function press() {
    onError('');
    try {
      const nonce = randomUUID();
      const { identityToken, fullName } = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce,
      });
      if (!identityToken) throw new Error('Apple did not return a sign-in token.');
      // Apple sends the name only on the first sign-in.
      const name = [fullName?.givenName, fullName?.familyName].filter(Boolean).join(' ');
      onSignedIn(await logInWithApple({ identityToken, nonce, fullName: name }));
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      onError(error instanceof Error ? error.message : 'Apple sign-in failed.');
    }
  }

  if (!available) return null;

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={8}
      style={styles.button}
      onPress={press}
    />
  );
}

const styles = StyleSheet.create({
  button: { height: 48 },
});
