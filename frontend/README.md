# Bike Trip app

An Expo (React Native) app for Android and iOS. It uses the API in `../backend`.

Run all commands from this folder.

## Setup

```bash
npm install
```

## Run on your phone

1. Connect the phone and the computer to the same Wi-Fi.
2. Start the backend so the phone can reach it, from the `backend` folder:

   ```bash
   uv run fastapi dev app/main.py --host 0.0.0.0
   ```

3. In a second terminal, start the app from this folder:

   ```bash
   npx expo start
   ```

4. **Android:** install Expo Go from the Play Store and scan the QR code with it.

   **iPhone:** Expo Go needs extra setup. See the [Expo guide](https://docs.expo.dev/get-started/set-up-your-environment/).

To use an Android emulator instead, press `a` in the Expo terminal.

## Backend address

In development, the app uses port 8000 on the computer that runs `npx expo start`. To use another address, such as when running Expo with `--tunnel`, create `.env.local` and restart Expo:

```
EXPO_PUBLIC_API_URL=http://192.168.1.5:8000
```

## Code

| Path | Contents |
| --- | --- |
| `src/app/` | Screens, one file each (Expo Router) |
| `src/components/` | Shared buttons, fields and form layout |
| `src/api.ts` | Calls to the backend |
| `src/session.tsx` | Who is logged in, and the saved token |
| `src/vehicle-catalog.ts` | Brand and model suggestions |
| `src/reminders.ts` | Service reminder notifications, and when they arrive |
| `src/theme.ts` | Colours |

## Checks

```bash
npx tsc --noEmit
npx expo lint
```

## Troubleshooting

| Problem | What to try |
| --- | --- |
| The phone can't load the app | Check both devices are on the same Wi-Fi, and that the firewall allows Node.js. |
| "Can't connect" in the app | Open `http://<computer address>:8000/health` in the phone's browser. If it fails, check the backend was started with `--host 0.0.0.0` and that the firewall allows Python. |
| Wrong Expo Go version | Install the SDK 58 version from https://expo.dev/go. |
| Changes don't show | Press `r` in the Expo terminal. |
| Stale or odd errors | Run `npx expo start --clear`. |
