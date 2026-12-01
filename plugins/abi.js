// Ship only arm64 libraries (every current Android phone), which keeps the APK small enough to send around.
const { withAppBuildGradle } = require('expo/config-plugins');
module.exports = config => withAppBuildGradle(config, c => {
  if (!c.modResults.contents.includes("abiFilters 'arm64-v8a'")) {
    c.modResults.contents = c.modResults.contents.replace(/defaultConfig\s*\{/, "defaultConfig {\n        ndk { abiFilters 'arm64-v8a' }");
  }
  return c;
});
