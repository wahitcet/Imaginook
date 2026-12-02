// Keeps native (C++) build paths under Windows' 260-character limit.
//
// CMake names object files after their full source path. For sources in node_modules that
// produces paths over 300 characters, and the bundled ninja cannot open them on Windows
// unless long paths are turned on system-wide (which needs admin rights).
// CMAKE_OBJECT_PATH_MAX makes CMake swap such long names for a short hash instead.
// Android toolchains default it to 1000; Windows' own default is 250.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'CMAKE_OBJECT_PATH_MAX';

module.exports = function withShortNativePaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes(MARKER)) return cfg;

    gradle = gradle.replace(
      /defaultConfig\s*\{/,
      (m) => `${m}
        externalNativeBuild {
            cmake {
                arguments "-D${MARKER}=250"
            }
        }`,
    );
    if (!gradle.includes(MARKER)) {
      throw new Error('withShortNativePaths: could not find defaultConfig in app/build.gradle');
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
