const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Fix for react-native-iap Android variant ambiguity (amazon vs play).
 * Gradle needs a missingDimensionStrategy for the "store" flavor dimension.
 */
module.exports = function withReactNativeIapPlay(config) {
  return withAppBuildGradle(config, (config) => {
    // Expo Android app/build.gradle is normally Groovy
    if (config.modResults.language !== 'groovy') return config;

    let contents = config.modResults.contents;

    // Inject missingDimensionStrategy inside defaultConfig {}
    const needle = "missingDimensionStrategy 'store', 'play'";
    if (!contents.includes(needle)) {
      contents = contents.replace(
        /defaultConfig\s*\{/, 
        "defaultConfig {\n        // react-native-iap: force Google Play flavor to avoid amazon/play variant conflict\n        missingDimensionStrategy 'store', 'play'"
      );
    }

    config.modResults.contents = contents;
    return config;
  });
};
