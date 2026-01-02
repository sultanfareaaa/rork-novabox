const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Make Rork Metro optional so EAS build won't fail
try {
  const { withRorkMetro } = require("@rork-ai/toolkit-sdk/metro");
  module.exports = withRorkMetro(config);
} catch (err) {
  module.exports = config;
}
