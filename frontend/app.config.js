// Adds settings from the environment on top of app.json.
module.exports = ({ config }) => {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  // The URL scheme is the client ID with its parts in reverse order. The plugin is needed
  // even without a client ID (iOS dependencies fail to install), so use a placeholder.
  const iosUrlScheme = clientId
    ? clientId.split('.').reverse().join('.')
    : 'com.googleusercontent.apps.not-configured';
  return {
    ...config,
    plugins: [...config.plugins, ['react-native-nitro-google-signin', { iosUrlScheme }]],
  };
};
