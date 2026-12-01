// Ship arm64 + 32-bit ARM libraries (covers every real Android phone, no x86 emulators), and keep the build light enough for a 2 GB machine.
const { withAppBuildGradle, withGradleProperties, withAndroidManifest } = require('expo/config-plugins');
const ABIS = 'arm64-v8a,armeabi-v7a';
module.exports = config => {
  config = withAndroidManifest(config, c => { c.modResults.manifest.application[0].$['android:supportsRtl'] = 'false'; return c; });
  config = withAppBuildGradle(config, c => {
    if (!c.modResults.contents.includes("abiFilters 'arm64-v8a'")) {
      c.modResults.contents = c.modResults.contents.replace(/defaultConfig\s*\{/, "defaultConfig {\n        ndk { abiFilters 'arm64-v8a', 'armeabi-v7a' }");
    }
    return c;
  });
  return withGradleProperties(config, c => {
    const set = (key, value) => {
      c.modResults = c.modResults.filter(x => !(x.type === 'property' && x.key === key));
      c.modResults.push({ type: 'property', key, value });
    };
    set('reactNativeArchitectures', ABIS);
    set('org.gradle.jvmargs', '-Xmx1100m -XX:MaxMetaspaceSize=300m');
    set('org.gradle.daemon', 'false');
    set('org.gradle.workers.max', '1');
    set('kotlin.compiler.execution.strategy', 'in-process');
    return c;
  });
};
