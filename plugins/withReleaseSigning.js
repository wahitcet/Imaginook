// Signs Android release builds with Imaginook's own upload key.
//
// The key and its passwords never live in this repository. Put them in the user-level
// Gradle properties file (%USERPROFILE%\.gradle\gradle.properties on Windows):
//
//   IMAGINOOK_UPLOAD_STORE_FILE=C:/path/to/imaginook-upload.jks
//   IMAGINOOK_UPLOAD_STORE_PASSWORD=...
//   IMAGINOOK_UPLOAD_KEY_ALIAS=imaginook
//   IMAGINOOK_UPLOAD_KEY_PASSWORD=...
//
// Without them, release builds fall back to the debug key (fine for trying things out,
// but such an APK cannot be updated by a properly signed one later).
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('IMAGINOOK_UPLOAD_STORE_FILE')) {
                storeFile file(IMAGINOOK_UPLOAD_STORE_FILE)
                storePassword IMAGINOOK_UPLOAD_STORE_PASSWORD
                keyAlias IMAGINOOK_UPLOAD_KEY_ALIAS
                keyPassword IMAGINOOK_UPLOAD_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('IMAGINOOK_UPLOAD_STORE_FILE')) return cfg;

    // Add a "release" signing config next to the template's "debug" one.
    gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_CONFIG}`);

    // Point the release build type at it (the template signs release builds with the debug key).
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('IMAGINOOK_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    );

    if (!gradle.includes("signingConfigs.release : signingConfigs.debug")) {
      throw new Error('withReleaseSigning: could not find the release build type in app/build.gradle');
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
