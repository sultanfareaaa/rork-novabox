cat > metro.config.js <<'EOF'
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Rork toolkit is optional. If it breaks on EAS, fall back safely.
try {
  const { withRorkMetro } = require("@rork-ai/toolkit-sdk/metro");
  module.exports = withRorkMetro(config);
} catch (e) {
  module.exports = config;
}
EOF
