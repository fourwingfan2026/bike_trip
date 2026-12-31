import Constants from 'expo-constants';

const TIMEOUT_MS = 10_000;

export type User = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
};

export type SignupDetails = {
  full_name: string;
  email: string;
  phone: string;
  password: string;
};

type LoginResponse = { access_token: string; user: User };

/** A failed request. `status` is null when the backend could not be reached. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
  }
}

export const FIELD_ERRORS: Record<keyof SignupDetails, string> = {
  full_name: 'Enter your full name.',
  email: 'Enter a valid email address.',
  phone: 'Enter a phone number with 10 to 15 digits.',
  password: 'Use a password with 8 to 128 characters.',
};

/**
 * During development the backend runs on the same computer as the Expo server,
 * so reuse the address the phone loaded the app from.
 */
function getApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (!host) {
    throw new Error('Set EXPO_PUBLIC_API_URL to the address of the backend.');
  }
  return `http://${host}:8000`;
}

export const API_URL = getApiUrl();

function errorMessage(status: number, body: any): string {
  if (typeof body?.detail === 'string') {
    return body.detail;
  }
  if (status === 422) {
    const field = body?.detail?.[0]?.loc?.[1] as keyof SignupDetails | undefined;
    return (field && FIELD_ERRORS[field]) || 'Some details are not valid. Check them and try again.';
  }
  return 'Something went wrong. Please try again.';
}

export async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options: { body?: object; token?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(API_URL + path, {
      method,
      headers,
      body: options.body && JSON.stringify(options.body),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(errorMessage(response.status, parseJson(text)), response.status);
    }
    return parseJson(text) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Can't connect. Check your internet and try again.", null);
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const signup = (details: SignupDetails) =>
  request<User>('POST', '/auth/signup', { body: details });

export const login = (email: string, password: string) =>
  request<LoginResponse>('POST', '/auth/login', { body: { email, password } });

export const getMe = (token: string) => request<User>('GET', '/auth/me', { token });

export const logout = (token: string) => request<null>('POST', '/auth/logout', { token });
