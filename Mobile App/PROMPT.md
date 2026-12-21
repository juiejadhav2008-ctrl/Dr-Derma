# Build the Dr.Derma Android app

Build a production-quality Android app for Dr.Derma, my skin and hair analysis website, and finish with a signed APK that I can install on my phone. Work in this repo and put everything in a new top-level folder named `Mobile App`.

It must feel like an app designed for phones first. If a screen looks like the website squeezed into a phone, redesign it.

## Rules

- Do not change any file outside `Mobile App/`. The website and backend are live and working.
- Never load the website or any app screen in a WebView.
- Use the live server: `https://drderma.vercel.app`. API calls go to `/api/...`, photos to `/uploads/...`.
- Build only features the server really supports. No fake data, dead buttons or "coming soon".
- Do not commit or push unless I ask.
- Work through the steps without stopping for approval. Ask me only if you are blocked, need admin rights, or would have to break one of these rules.

## Read first

`README.md`, `frontend/src/api.ts`, `types.ts`, `imageResize.ts`, every file in `frontend/src/views/` and `components/`, and `backend/app/routers/` and `schemas/`. The code is the source of truth for endpoints, field names, limits and error messages. Where this prompt and the code disagree, follow the code and tell me.

## Technology

- Latest stable Expo SDK (58 in December 2026, not the 59 beta), React Native, strict TypeScript, Expo Router. Read the docs for that exact version, and install packages with `npx expo install` so versions match.
- TanStack Query for server data, `expo-secure-store` for the login token, Reanimated and Gesture Handler for motion, `expo-camera`, `expo-image`, `expo-image-manipulator`, `expo-print`, `expo-sharing`, `expo-notifications`.
- Do not use shadcn/ui or its skill. It is for web pages and does not run in React Native. Build a small set of your own components on shared design tokens.
- Prefer what ships with Expo. Add another library only when it clearly earns its place.

## Navigation

Bottom tabs: **Home, Routine, Scan, Progress, Profile**. Scan is the raised centre button and opens full screen.

| Screen | What it does |
|---|---|
| Welcome, sign in, sign up | Short welcome. Sign-up has two steps: account details, then age, skin type, hair type and gender. Show "Forgot password" only if `/api/auth/config` allows it. |
| Home | Latest skin and hair scores, change since the last scan, today's next routine step, recent scans, and a way into the chat. New users see one clear action: take the first scan. |
| Scan | Guided camera for five angles: front (required), left profile, right profile, hairline, top of scalp. Then review and analyse. |
| Result | Opens from any scan. Two sections: **Results** (scores, photo and heatmap, 9 skin and 4 hair findings, lighting quality) and **Care plan** (causes, what to avoid, home remedies, ingredients, products with INR first and USD second). |
| Routine | Morning, night and weekly steps to tick off, with progress for the day. Optional reminders. |
| Progress | Score chart over time, before/after photo comparison, full scan history. |
| Report | Opens from a result. Native summary, "Share PDF" made from `/api/reports/{id}/html`, and CSV export through the Android share sheet. |
| Chat | Full-screen assistant with suggested questions. |
| Profile | Edit details, copy Patient ID, theme (system, light, dark), reminders, feedback, privacy, delete one scan, delete all scans, delete account, sign out. |
| Admin | Inside Profile, only when `is_admin` is true: totals, user list, feedback list. |

## Design

- **Brand:** Outfit font bundled in the app, teal `#0294a5`, lavender `#7d7bf2`, slate neutrals, and the sparkle logo from the website.
- **Gradient:** use it for the app icon, the splash and the Scan button only. Everything else is calm, flat colour. No glass cards, glows, cards inside cards, or emoji as icons.
- **Colour meaning:** teal is always skin, lavender is always hair. Never show severity by colour alone.
- **Contrast:** white text on `#0294a5` or `#7d7bf2` is too weak at small sizes. Use `#027a89` and `#6764e5` behind white text.
- **Size:** body text 15 to 16, nothing below 12, touch targets at least 48dp. The website's 10 to 12px text must not carry over.
- **Reach:** the main action sits near the bottom, within thumb reach. Use bottom sheets for choices and confirmations.
- **Feel:** instant press feedback, light haptics on capture, tick and success, native screen transitions, pull to refresh, skeletons shaped like the content. Motion is 150 to 300 ms and respects the reduce-motion setting.
- **Android details:** edge-to-edge with correct insets, predictive back, the keyboard never covers an input, correct keyboard type and autofill on every field.
- **Every screen that loads data** has designed loading, empty, error-with-retry and offline states.
- **Dark mode** is designed, not inverted.
- Draw the main screens as a consistent set before building all of them. Look at your own screenshots critically and fix whatever looks generic or cramped.

## Splash and icon

- Native Android splash with the logo on a solid background, in light and dark versions, with no white flash.
- Hold it only until fonts and the saved login are ready, then move smoothly into the first screen. Never add a fake delay or wait for the network.
- Adaptive icon with foreground, background and monochrome layers, checked in circle and rounded-square shapes.

## Scan behaviour

- Ask for the camera only when the user opens Scan, and explain why first. If they refuse, gallery upload still works, with a link to settings.
- Show a clear outline and one short instruction for each angle. The other four angles can be skipped.
- Use the front camera for face angles with a mirrored preview, but **save the photo unmirrored** so left and right stay correct. For the scalp, offer the back camera and a 3-second timer.
- Make every photo an upright JPEG, at most 1280px on its longest side and 800 KB, as `imageResize.ts` does. The whole upload must stay under Vercel's 4.5 MB limit. Convert HEIC photos.
- Multipart field names: `front`, `left_profile`, `right_profile`, `hairline`, `top_scalp`. Call `/api/scans/warmup` when Scan opens.
- The server does not report progress, so show honest activity and never a fake percentage.
- A 422 means no face was found. Show the server's message, keep the other photos, and offer "Retake front photo".
- Never retry an analysis automatically, because it could create a second scan. After a timeout, check the scan list first.
- Keep "Try a demo scan" as a small secondary option. Label those scans "Demo" (their photo path contains `mock_front`).

## Details that are easy to get wrong

1. **Signing out by mistake.** The website signs the user out when any profile refresh fails, even offline. In the app, sign out only when a signed-in request returns 401. Do not count sign-in itself, or `DELETE /api/users/profile`, which returns 401 for a wrong password.
2. **Login lasts 7 days** with no refresh. When it ends, say so kindly and return to sign-in.
3. **Photo links expire after 1 hour.** Cache images by path without the `?exp=&sig=` part, and fetch the scan again if a link has expired.
4. **Theme is not saved by the server**, although it accepts `dark_mode`. Keep the theme on the phone.
5. **Routine ticks never reset on the website.** In the app, reset daily steps each day and weekly steps each week, and store them per user.
6. **The website's before/after slider squashes the older photo.** In the app, both photos stay fixed and only the dividing line moves.
7. **The chat does not remember earlier messages.** Do not suggest that it does. Replies can take over 20 seconds and use simple bold and bullet text.
8. **No endpoints exist** for changing a password, username, email or profile picture. Use initials for the avatar.
9. **Severity:** Clear below 0.15, Mild from 0.15, Moderate from 0.45, Severe from 0.75.
10. **Feedback** works for every user at `POST /api/admin/feedback`, although the website shows it only to admins.

## Honesty and privacy

- Results are estimates from rule-based image processing, not a trained medical AI and not a diagnosis. Show this note on every result, and tell people to see a dermatologist about any concern.
- Do not carry over website claims such as "hospital-grade", "8 AI Systems Active" or "dermatologist-backed".
- Before the first chat message, explain that messages go to an outside AI service together with age, gender, skin and hair type and latest scores, and that the question also goes to a search service.
- These are face photos and health data. Keep the token in secure storage, turn off Android backup, log nothing personal, request only the permissions you use, and clear all saved data and images on sign-out.
- Deleting a scan or account needs a clear confirmation. Account deletion needs the password and the word DELETE, as the server requires.

## This PC (Windows 11)

- Drive C: is nearly full (about 3.5 GB free) and S: has about 16 GB. Put the Android SDK, NDK and Gradle cache on S:, set by the build script only. Do not change system settings. Check free space before large downloads.
- The existing SDK on C: has no NDK, CMake or command-line tools. It does have an emulator, `Medium_Phone_API_36.0`. Java 21 is installed.
- This repo's path is long and contains spaces and an apostrophe, which breaks native builds. Copy the app to a short path such as `S:\ddb` to build it, then copy the APK back. `Mobile App/` stays the only source.
- The root `.gitignore` silently ignores folders named `lib`, `build`, `dist`, `scans`, `uploads`, `parts` and `var`. Do not use those names for source code.
- Memory is limited, so cap Gradle's memory and do not run the emulator during a build.

## Steps

1. **Prove the installer first.** Create the bare app with its name, icon and splash, and get a signed release APK running on the emulator. Solve all build problems now.
2. **Foundation.** Design tokens, components, navigation, typed API client, sign-in and sign-up.
3. **Scan and Result.** This is the heart of the app, so give it the most care.
4. **Routine, Progress, Report, Chat.**
5. **Profile, Admin, reminders, offline use.** The last loaded results stay readable offline. Actions that need the internet say so.
6. **Polish, test and package.**

After each step, run it on the emulator, look at screenshots, and fix problems before moving on.

## Testing

- Type check and lint are clean. Unit tests cover error messages, sign-out rules, severity levels, photo limits and routine resets.
- Test the **release APK**, not only the development version. Use one throwaway account on the live server and `backend/test_assets/face.jpg` from the gallery. Delete that account through the app at the end.
- Check all of these: sign up, sign in, wrong password, scan with one photo, scan with five, photo with no face, result, care plan, routine, comparison, PDF, CSV, chat, theme, each kind of delete, sign out, reopening after a force stop, no internet, a slow first request, camera refused, large text, a small screen, and light and dark mode.

## Installer

- Output: `Mobile App/installer/DrDerma-1.0.0.apk`. App name `Dr.Derma`, package `com.drderma.app`, version 1.0.0.
- Signed release build for `arm64-v8a` and `armeabi-v7a`, optimised, with no development tools inside. Build `x86_64` separately for emulator tests only.
- Create a proper signing key in `Mobile App/signing/`. Keep the key, its passwords and the APK out of Git with `Mobile App/.gitignore`. Never print the passwords.
- Provide one script that rebuilds the installer, and a short `Mobile App/README.md` covering how to run, build, install and update the app, and how to back up the signing key.

## Finished means

The signed release APK installs, opens through the splash and passes every check above, and `git status` shows changes only in `Mobile App/`. Then tell me, briefly: where the APK is, how to install it, what you tested, and anything you could not test or that still has a problem. Do not say something works unless you saw it work.
