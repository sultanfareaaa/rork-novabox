let config = {};

try {
  const { getDefaultConfig } = require("expo/metro-config");
  config = getDefaultConfig(__dirname);
} catch (e) {
  // EAS may try to load metro.config.js before node_modules are fully available.
  config = {};
}

module.exports = config;
