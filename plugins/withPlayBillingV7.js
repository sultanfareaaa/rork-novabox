const {
  withAppBuildGradle,
  withAndroidManifest,
  AndroidConfig,
} = require('@expo/config-plugins');

// Keep this in sync with what you want Play Console to detect.
// v7+ is required for new apps & updates (and is the safest baseline).
const BILLING_VERSION = '7.0.0';

function ensureGradleForceBilling(contents) {
  const marker = '// --- NovaBox: Force Google Play Billing Library version (do not remove) ---';
  if (contents.includes(marker)) return contents;

  const block = `

${marker}
configurations.all {
    // Force billing client to a compliant version even if a transitive dependency pins an older one.
    resolutionStrategy.force "com.android.billingclient:billing:${BILLING_VERSION}"
    resolutionStrategy.force "com.android.billingclient:billing-ktx:${BILLING_VERSION}"
}
`;

  return `${contents}${block}`;
}

function withGradle(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') return config;
    config.modResults.contents = ensureGradleForceBilling(config.modResults.contents);
    return config;
  });
}

function withManifest(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults;
    const app = AndroidConfig.Manifest.getMainApplication(manifest);
    if (!app) return config;

    const name = 'com.google.android.play.billingclient.version';
    app['meta-data'] = app['meta-data'] || [];
    const metaData = app['meta-data'];

    const existing = metaData.find((m) => m?.$?.['android:name'] === name);
    if (existing) {
      existing.$['android:value'] = BILLING_VERSION;
    } else {
      metaData.push({
        $: {
          'android:name': name,
          'android:value': BILLING_VERSION,
        },
      });
    }

    return config;
  });
}

module.exports = function withPlayBillingV7(config) {
  config = withGradle(config);
  config = withManifest(config);
  return config;
};
