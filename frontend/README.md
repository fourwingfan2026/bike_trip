# frontend

An Expo (React Native) app for web, Android and iOS with a login screen: Google, Apple (iOS only) and phone sign-up with a one-time code. Screens are in `src/app/`.

## Requirements

- Node.js and npm
- For Android: Android Studio with at least one virtual device
- For iOS (macOS only): Xcode with an iOS simulator runtime

Tested on macOS with Node 26, Expo SDK 58 and Xcode 27.3.

## Setup

Run all commands from this folder.

```bash
npm install
npx expo start

```

Leave that terminal open. It serves the app to every platform, and you choose one with a key press:

| Key | Opens          |
| --- | -------------- |
| `w` | Web browser    |
| `a` | Android emulator |
| `i` | iOS simulator  |

Press `Ctrl+C` to stop the server.

## Web

Press `w`, or go to http://localhost:8081.

## Android emulator

1. Start an emulator first. In Android Studio, open **Device Manager** and press the play button next to a device.

   Or from the terminal:

   ```bash
   ~/Library/Android/sdk/emulator/emulator -list-avds
   ~/Library/Android/sdk/emulator/emulator -avd <name-from-the-list>
   ```

2. Wait until the Android home screen appears.
3. In the Expo terminal, press `a`. The first run installs Expo Go on the emulator, which takes a few minutes.
4. If Expo Go shows its home screen instead of the app, tap **frontend** under **Development servers**.

## iOS simulator

1. In the Expo terminal, press `i`. The first run installs Expo Go on the simulator.
2. If you don't see the simulator window, open it from Xcode. In Xcode 27 the app is called **Device Hub**:

   ```bash
   open /Applications/Xcode.app/Contents/Applications/DeviceHub.app
   ```

To pick a specific simulator, press `Shift+I` instead of `i`.

## Sign-in setup

With no settings, the app runs in **demo mode** (development only): the one-time code is shown on screen, no text message is sent, and no sign-in is checked.

For real sign-in, copy `.env.example` to `.env.local` and fill it in.

| Sign-in | Needs |
| --- | --- |
| Google on web | A Web OAuth client, with the page address (such as `http://localhost:8081`) as both an authorised JavaScript origin and a redirect URI |
| Google on Android | Web and Android OAuth clients (package name and SHA-1), and a development build |
| Google on iOS | Web and iOS OAuth clients, and a development build |
| Apple (iOS) | An Apple Developer Program membership for builds. It can be tried in Expo Go without one |

`com.example.biketrip` in `app.json` is a placeholder. Change it before creating OAuth clients.

A development build is made with `npx expo run:ios` or `npx expo run:android`. Google sign-in does not work in Expo Go. Because the app uses Sign in with Apple, any iOS development build (simulator included) needs an Apple signing certificate from a paid developer account.

### Using the backend

Start the server (see [the backend README](../backend/README.md)), then set `EXPO_PUBLIC_API_URL` in `.env.local`:

| Running on | Address |
| --- | --- |
| Web or iOS simulator | `http://localhost:8000` |
| Android emulator | `http://10.0.2.2:8000` |

The login is kept in memory only, so closing or reloading the app logs you out.

## Typecheck

```bash
npx tsc --noEmit
```

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Android screen is black | The display may be asleep. Press the emulator's power button. |
| Android emulator doesn't boot in time | Start it from Device Manager first, then press `a`. |
| Port 8081 is in use | Stop the other server, or accept the port Expo offers and use that in the web address. |
| Changes don't show | Press `r` in the Expo terminal to reload. |
| Stale or odd errors | Run `npx expo start --clear`. |

## Native projects

The app (apart from native Google sign-in) runs in Expo Go, so there are no `android/` or `ios/` folders to open in Android Studio or Xcode. To generate them:

```bash
npx expo prebuild
```

Configure native settings in `app.json` rather than editing the generated folders.
