# my-week-mobile

React Native + Expo (SDK 53) Android app for my-week. Uses the same API as the web app, the same notebook logic (src/core, copied from my-week), Arabic RTL, moon identity, swipe between weeks, offline copy and sync, local notifications.

## Build
    npm install
    npx expo prebuild --platform android --clean
    cd android && ./gradlew assembleRelease   # needs JDK 17, Android SDK 34

app.json plugins limit the build to arm64-v8a and enable R8 so the APK is about 10 MB. On a small machine set org.gradle.jvmargs=-Xmx1700m and reactNativeArchitectures=arm64-v8a in android/gradle.properties after prebuild.
The release APK is signed with the Expo template debug keystore: fine for testing, not for the Play Store.

## Test notes
Verified in a browser build (react-native-web) against a real server: sign-up, week view, toggles, settings screen, data restored from the server after clearing local storage.
Not verified on a device: native cookie persistence, real notification delivery, boot re-arm, Hermes Arabic/Hijri date formats, animation feel.
