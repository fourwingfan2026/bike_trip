import { ResponseType, useAuthRequest } from 'expo-auth-session';
import { randomUUID } from 'expo-crypto';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { useState } from 'react';

import { logInWithGoogle } from '../auth/api';
import { GOOGLE_WEB_CLIENT_ID } from '../auth/config';
import { Button } from './Button';
import type { ProviderButtonProps } from './types';

// Closes the popup when Google sends it back to this page.
maybeCompleteAuthSession();

const discovery = { authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth' };

export function GoogleButton({ onSignedIn, onError }: ProviderButtonProps) {
  const [busy, setBusy] = useState(false);
  const [nonce] = useState(randomUUID);
  const [request, , promptAsync] = useAuthRequest(
    {
      clientId: GOOGLE_WEB_CLIENT_ID,
      // The page address. It must be listed as a redirect URI on the Google client.
      redirectUri: typeof window === 'undefined' ? '' : window.location.origin,
      responseType: ResponseType.IdToken,
      scopes: ['openid', 'email', 'profile'],
      usePKCE: false,
      extraParams: { nonce },
    },
    discovery,
  );

  async function press() {
    onError('');
    if (!GOOGLE_WEB_CLIENT_ID) return onError('Google sign-in is not configured.');
    setBusy(true);
    try {
      const result = await promptAsync();
      if (result.type === 'success') {
        onSignedIn(await logInWithGoogle(result.params.id_token));
      } else if (result.type === 'error') {
        onError('Google sign-in failed.');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      title="Continue with Google"
      variant="outline"
      busy={busy}
      disabled={!request}
      onPress={press}
    />
  );
}
