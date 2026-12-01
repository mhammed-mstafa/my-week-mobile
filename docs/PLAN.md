# my-week-mobile plan

React Native + Expo (SDK 53, RN 0.79, old architecture, Hermes) Android app for my-week. Same API as the web app (https://track-elweek.vercel.app). Arabic RTL, dark theme, moon identity.
Each phase is built and tested before the next. Status is tracked here.

| # | Phase | Status |
|---|-------|--------|
| 0 | Toolchain spike: empty Expo app builds an APK in the sandbox (1 CPU, 2 GB, resumable Gradle) | done |
| 1 | Foundation: theme, RTL, fonts, moon logo, navigation, API client, login/register, session kept on device | done (web-verified) |
| 2 | Notebook: week view with the v2 logic (dates, items, toggles), swipe between weeks | done (web-verified) |
| 3 | Offline: notebook stored on device, sync queue replayed when online | done (logic reused from v2; web-verified reload from server) |
| 4 | Local notifications: daily reminder, per-item reminders, settings, re-armed after reboot, offline | code done, NOT tested on a device |
| 5 | Release: icon, splash, signed APK, screenshots (web build in a browser, no emulator here), README, test notes | done: APK 9.8 MB, arm64 only, debug-key signed (no custom icon/splash yet) |
| 6 | Weekly summary notification | not started |

Test method: logic in plain JS with unit tests; UI screenshots from the same app built for react-native-web in headless Chrome against a local my-week server; APK built and signed with apksigner. Not verifiable here: running the APK on a device, real notification delivery, animation feel.
