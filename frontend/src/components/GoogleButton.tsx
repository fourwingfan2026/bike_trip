// Android and iOS. The web version is GoogleButton.web.tsx.
import { isRunningInExpoGo } from 'expo';
import { useState } from 'react';
import { Platform } from 'react-native';

import { logInWithGoogle } from '../auth/api';
import { GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID } from '../auth/config';
import { Button } from './Button';
import type { ProviderButtonProps } from './types';

async function getIdToken(): Promise<string | null> {
  if (isRunningInExpoGo()) {
    throw new Error('Google sign-in needs a development build. It does not work in Expo Go.');
  }
  if (!GOOGLE_WEB_CLIENT_ID || (Platform.OS === 'ios' && !GOOGLE_IOS_CLIENT_ID)) {
    throw new Error('Google sign-in is not configured.');
  }
  // Loaded here because importing it crashes Expo Go.
  const { GoogleOneTapSignIn, isNoSavedCredentialFoundResponse, isSuccessResponse } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react-native-nitro-google-signin') as typeof import('react-native-nitro-google-signin');

  GoogleOneTapSignIn.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  await GoogleOneTapSignIn.checkPlayServices();
  let response = await GoogleOneTapSignIn.signIn();
  if (isNoSavedCredentialFoundResponse(response)) {
    response = await GoogleOneTapSignIn.createAccount();
  }
  if (isNoSavedCredentialFoundResponse(response)) {
    response = await GoogleOneTapSignIn.presentExplicitSignIn();
  }
  // Anything else means the user closed the Google sheet.
  return isSuccessResponse(response) ? response.data.idToken : null;
}

export function GoogleButton({ onSignedIn, onError }: ProviderButtonProps) {
  const [busy, setBusy] = useState(false);

  async function press() {
    onError('');
    setBusy(true);
    try {
      const idToken = await getIdToken();
      if (idToken) onSignedIn(await logInWithGoogle(idToken));
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  return <Button title="Continue with Google" variant="outline" busy={busy} onPress={press} />;
}
