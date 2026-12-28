# frontend

An Expo (React Native) app that shows "Hello World 👋" on web, Android and iOS. The screen is defined in `App.tsx`.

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

## What to check

- "Hello World 👋" appears in the middle of the screen.
- Change the text in `App.tsx` and save. The screen should update without a restart.

The gear button on the phone screens is Expo Go's developer menu, not part of the app.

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

The app runs in Expo Go, so there are no `android/` or `ios/` folders to open in Android Studio or Xcode. To generate them:

```bash
npx expo prebuild
```

Configure native settings in `app.json` rather than editing the generated folders.
