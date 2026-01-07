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
    const androidManifest = config.modResults;
    const root = androidManifest.manifest;
    const app = AndroidConfig.Manifest.getMainApplication(androidManifest);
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

    // ---- Android 11+ package visibility for Play Billing ----
    // Without these queries, some devices/builds can fail to discover the Play billing service,
    // resulting in empty product details from getSubscriptions/getProducts.
    root.queries = root.queries || [{}];
    const queriesNode = root.queries[0];
    queriesNode.intent = queriesNode.intent || [];
    const billingBindAction = 'com.android.vending.billing.InAppBillingService.BIND';
    const hasBillingIntent = queriesNode.intent.some((i) =>
      (i.action || []).some((a) => a?.$?.['android:name'] === billingBindAction)
    );
    if (!hasBillingIntent) {
      queriesNode.intent.push({
        action: [
          {
            $: {
              'android:name': billingBindAction,
            },
          },
        ],
      });
    }

    queriesNode.package = queriesNode.package || [];
    const playPkg = 'com.android.vending';
    const hasPlayPkg = queriesNode.package.some((p) => p?.$?.['android:name'] === playPkg);
    if (!hasPlayPkg) {
      queriesNode.package.push({
        $: {
          'android:name': playPkg,
        },
      });
    }

    // ---- Ensure AD_ID permission is present when ads are used ----
    // Play Console will warn/error if you declare Advertising ID usage but the permission isn't in the manifest.
    root['uses-permission'] = root['uses-permission'] || [];
    const perms = root['uses-permission'];
    const ensurePerm = (permName) => {
      const exists = perms.some((p) => p?.$?.['android:name'] === permName);
      if (!exists) perms.push({ $: { 'android:name': permName } });
    };
    ensurePerm('com.google.android.gms.permission.AD_ID');
    ensurePerm('com.android.vending.BILLING');

    return config;
  });
}

module.exports = function withPlayBillingV7(config) {
  config = withGradle(config);
  config = withManifest(config);
  return config;
};
