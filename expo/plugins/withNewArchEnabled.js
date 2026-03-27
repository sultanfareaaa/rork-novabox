const { withGradleProperties } = require("@expo/config-plugins");

/**
 * Ensures `newArchEnabled=true` is written to android/gradle.properties during prebuild.
 * This is required by react-native-reanimated v4 on RN 0.81+.
 */
module.exports = function withNewArchEnabled(config) {
  return withGradleProperties(config, (config) => {
    const props = config.modResults ?? [];

    const setProp = (key, value) => {
      const idx = props.findIndex(
        (p) => p.type === "property" && p.key === key
      );
      if (idx >= 0) props[idx].value = value;
      else props.push({ type: "property", key, value });
    };

    setProp("newArchEnabled", "true");
    return config;
  });
};
