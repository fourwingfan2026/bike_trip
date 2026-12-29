// Expo only inlines variables that are written out in full like this.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
export const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

/** With no backend, development builds fake it so the screens can be tried. */
export const DEMO_MODE = __DEV__ && !API_URL;
