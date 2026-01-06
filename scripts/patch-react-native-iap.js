/**
 * Patch react-native-iap for React Native 0.81+ Kotlin changes.
 *
 * Why:
 * - RN 0.81 removed Kotlin synthetic property access for `currentActivity`.
 * - react-native-iap 12.x still references `currentActivity` in Kotlin code, causing:
 *   - Unresolved reference 'currentActivity'
 *   - Type mismatch (Any vs Activity) in some flows
 *
 * This patch runs on CI/EAS after dependencies install (postinstall).
 * It edits the installed library inside node_modules.
 */

const fs = require('fs');
const path = require('path');

function patchText(original) {
  let text = original;

  // 1) Fix: Kotlin synthetic property `currentActivity` is no longer available.
  //    Use the explicit method instead.
  text = text.replace(/\bcurrentActivity\b/g, 'getCurrentActivity()');

  // 2) Fix: Some versions infer `activity` as `Any` (e.g., when using Elvis with a run { ... } block).
  //    Make the launchBillingFlow call explicitly cast the activity to android.app.Activity.
  //    This resolves Kotlin compile errors like:
  //    "Argument type mismatch: actual type is 'Any', but 'Activity' was expected."
  //
  //    We only patch the most common callsite.
  text = text.replace(/launchBillingFlow\(activity\s*,/g, 'launchBillingFlow(activity as android.app.Activity,');

  // Also handle direct calls that pass getCurrentActivity() without storing.
  text = text.replace(/launchBillingFlow\(getCurrentActivity\(\)\s*,/g, 'launchBillingFlow(getCurrentActivity()!!,');

  return text;
}

function patchFile(filePath) {
  if (!fs.existsSync(filePath)) return false;

  const original = fs.readFileSync(filePath, 'utf8');
  const patched = patchText(original);

  if (patched === original) return false;

  fs.writeFileSync(filePath, patched, 'utf8');
  return true;
}

function removeManifestPackageAttribute(manifestPath) {
  // RN/AGP 8+ prefers namespace; package="..." in library manifests triggers warnings and may break some setups.
  // We remove ONLY the package attribute on the <manifest> tag, leaving everything else intact.
  if (!fs.existsSync(manifestPath)) return false;

  const original = fs.readFileSync(manifestPath, 'utf8');
  const patched = original.replace(/<manifest\s+([^>]*?)\s*package="[^"]+"\s*/i, (m, attrs) => {
    // Keep other attributes.
    return `<manifest ${attrs} `;
  });

  if (patched === original) return false;
  fs.writeFileSync(manifestPath, patched, 'utf8');
  return true;
}

function main() {
  const projectRoot = process.cwd();
  const base = path.join(projectRoot, 'node_modules', 'react-native-iap');

  const candidates = [
    path.join(base, 'android', 'src', 'play', 'java', 'com', 'dooboolab', 'rniap', 'RNIapModule.kt'),
    path.join(base, 'android', 'src', 'play', 'java', 'com', 'dooboolab', 'RNIap', 'RNIapModule.kt'),
    path.join(base, 'android', 'src', 'main', 'java', 'com', 'dooboolab', 'rniap', 'RNIapModule.kt'),
    path.join(base, 'android', 'src', 'main', 'java', 'com', 'dooboolab', 'RNIap', 'RNIapModule.kt'),
  ];

  let patchedAny = false;
  for (const file of candidates) {
    const did = patchFile(file);
    if (did) {
      patchedAny = true;
      console.log(`[postinstall] Patched react-native-iap Kotlin file: ${path.relative(projectRoot, file)}`);
    }
  }

  // Optional: Remove deprecated package attribute in library manifest (if present)
  const manifestCandidates = [
    path.join(base, 'android', 'src', 'main', 'AndroidManifest.xml'),
    path.join(base, 'android', 'src', 'play', 'AndroidManifest.xml'),
  ];

  for (const manifest of manifestCandidates) {
    const did = removeManifestPackageAttribute(manifest);
    if (did) {
      console.log(`[postinstall] Removed package attribute from: ${path.relative(projectRoot, manifest)}`);
    }
  }

  if (!patchedAny) {
    console.log('[postinstall] react-native-iap patch: no changes were necessary (or file not found).');
  }
}

try {
  main();
} catch (e) {
  // Never fail the install; just log.
  console.warn('[postinstall] react-native-iap patch failed:', e);
}
