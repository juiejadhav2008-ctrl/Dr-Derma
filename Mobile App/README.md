# Dr.Derma for Android

The mobile app for Dr.Derma. It is built with React Native and Expo, and uses the live server at https://drderma.vercel.app with the same accounts as the website.

## Install it on a phone

1. Copy `installer/DrDerma-1.1.1.apk` to the phone, for example with a USB cable or Google Drive.
2. Open the file on the phone. If Android asks, allow installing apps from that source.
3. Tap **Install**. Google Play Protect may say it does not know the app, because it does not come from the Play Store.

It needs Android 7 or newer.

## Build the installer

You need Node.js 22.13 or newer, Java 17 or newer, and the Android SDK with NDK 27.1.12297006. Then run:

```powershell
powershell -ExecutionPolicy Bypass -File tools\build-installer.ps1
```

The finished APK is placed in `installer\`. The script copies the app to a short folder (`S:\ddb`, or `C:\ddb` without an S: drive) and builds it there, because Android builds fail in long folder names and in names with an apostrophe.

| Option | Use |
|---|---|
| `-ForEmulator` | Makes an APK for a PC emulator instead of phones |
| `-Clean` | Starts the Android project again from scratch |
| `-BuildDir`, `-AndroidSdk`, `-GradleHome` | Use other folders |

## Back up the signing key

The `signing` folder holds the key that proves updates come from you. Git ignores it on purpose.

- **Copy the whole folder somewhere safe**, such as a USB stick or a private cloud folder.
- **If it is lost**, phones refuse updates. Everyone would have to uninstall the app and install it again.
- **Never share it.** Anyone who has it can publish updates as you.

## Release an update

1. In `app.json`, raise `version` (shown to people) and `android.versionCode` (must go up by at least 1).
2. Build the installer with the same `signing` folder.
3. Install the new APK over the old one. People stay signed in.

## Work on the code

Run these in a copy of this folder with a short path, such as the build folder:

```powershell
npm ci
npm run typecheck
npm run lint
npm test
```

| Folder | Contents |
|---|---|
| `src/app` | Screens. Each file is one screen |
| `src/features` | Parts of larger screens, such as the camera and the result |
| `src/data` | Server calls, sign-in, saved results, photos, routine, reminders |
| `src/ui` | Colours, text, buttons, charts and other shared pieces |
| `tests` | Unit tests |
| `tools` | Installer script, release signing, logo artwork |
| `screenshots` | The main screens, taken with a test photo |

Avoid folders named `lib`, `build`, `dist`, `scans`, `uploads`, `parts` or `var`. The main `.gitignore` of this repo ignores them.

## Good to know

- Results are estimates from simple image measurements, not a medical diagnosis.
- The server sleeps when nobody uses it, so the first request after a quiet time is slow. The app wakes it on opening.
- A sign-in lasts 7 days. The server has no way to extend it, so people sign in again after that.
- The server cannot change a username, email, password or profile picture, so the app does not offer it.
- "Forgot password" appears by itself once email is set up on the server.
