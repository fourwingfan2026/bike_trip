import { getRandomBytes } from 'expo-crypto';

import { API_URL, DEMO_MODE } from './config';

export type Session = {
  /** Name, email or phone number to greet the user with. */
  label: string;
  /** Token from the backend. Missing in demo mode. */
  accessToken?: string;
};

type LoginResponse = {
  access_token: string;
  user: { full_name?: string; email?: string; phone?: string };
};

async function post(path: string, body: object): Promise<Response> {
  if (!API_URL) throw new Error('The sign-in server is not configured.');

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection.');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const detail = typeof error?.detail === 'string' ? error.detail : null;
    throw new Error(detail ?? `Sign-in failed (${response.status}).`);
  }
  return response;
}

async function logIn(path: string, body: object): Promise<Session> {
  const data: LoginResponse = await (await post(path, body)).json();
  const { full_name, email, phone } = data.user;
  return { label: full_name || email || phone || 'rider', accessToken: data.access_token };
}

let demoCode: { phone: string; code: string } | null = null;

/** Sends a one-time code by SMS. In demo mode, returns the code instead. */
export async function requestOtp(phone: string): Promise<string | null> {
  if (!DEMO_MODE) {
    await post('/auth/otp/request', { phone });
    return null;
  }
  const [a, b, c] = getRandomBytes(3);
  const code = String(((a << 16) | (b << 8) | c) % 1_000_000).padStart(6, '0');
  demoCode = { phone, code };
  return code;
}

export async function verifyOtp(phone: string, code: string): Promise<Session> {
  if (!DEMO_MODE) return logIn('/auth/otp/verify', { phone, code });

  if (demoCode?.phone !== phone || demoCode.code !== code) {
    throw new Error('That code is not correct.');
  }
  demoCode = null;
  return { label: phone };
}

export async function logInWithGoogle(idToken: string): Promise<Session> {
  if (DEMO_MODE) return { label: 'Google user' };
  return logIn('/auth/google', { id_token: idToken });
}

export async function logInWithApple(credential: {
  identityToken: string;
  nonce: string;
  fullName: string;
}): Promise<Session> {
  if (DEMO_MODE) return { label: credential.fullName || 'Apple user' };
  return logIn('/auth/apple', {
    identity_token: credential.identityToken,
    nonce: credential.nonce,
    full_name: credential.fullName,
  });
}
