# AdMob Setup Instructions for NovaBox

## Current Status
✅ Package ready: `react-native-google-mobile-ads` v15.6.0 (add to package.json)
✅ Config plugin ready for `app.json`
✅ Test Ad Unit IDs configured in `src/services/ads/adUnits.ts`
✅ AdMob initialization added to `app/_layout.tsx`

## ⚠️ CRITICAL: Package Installation Required

**The package `react-native-google-mobile-ads` is NOT installed yet** because it requires a custom dev client and won't work in Expo Go.

You MUST manually add it to `package.json` and build with EAS:

### Step 1: Add to package.json
Add this line to the `dependencies` section in `package.json`:
```json
"react-native-google-mobile-ads": "^15.6.0"
```

### Step 2: Add Config Plugin to app.json
Add this to the `plugins` array in `app.json` (after the expo-camera plugin):
```json
[
  "react-native-google-mobile-ads",
  {
    "androidAppId": "ca-app-pub-3940256099942544~3347511713",
    "iosAppId": "ca-app-pub-3940256099942544~1458002511"
  }
]
```
Note: These are Google's TEST App IDs. Replace with your real IDs before production.

### Step 3: Building with EAS
Since `react-native-google-mobile-ads` requires native code, you MUST build with EAS:

```bash
# Development build (with test ads)
eas build --profile development --platform android
eas build --profile development --platform ios

# Production build (requires real Ad Unit IDs - see below)
eas build --profile production --platform android
eas build --profile production --platform ios
```

## Steps to Add Production Ad Unit IDs

### 1. Get Your AdMob App IDs
1. Go to https://apps.admob.com/
2. Sign in to your AdMob account
3. Create/select your app
4. Copy your App IDs:
   - Android: `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`
   - iOS: `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`

### 2. Update app.json
Replace the test App IDs in `app.json` plugins section:

```json
[
  "react-native-google-mobile-ads",
  {
    "androidAppId": "ca-app-pub-YOUR_ANDROID_APP_ID",
    "iosAppId": "ca-app-pub-YOUR_IOS_APP_ID"
  }
]
```

### 3. Create Ad Units in AdMob
For each ad format you want to use:
1. Go to AdMob → Apps → Select your app → Ad units
2. Click "Add ad unit"
3. Choose format (Banner, Interstitial, Rewarded, etc.)
4. Follow the setup wizard
5. Copy the Ad Unit ID: `ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY`

### 4. Update src/services/ads/adUnits.ts
Replace the placeholder Ad Unit IDs with your real ones:

```typescript
export const AdUnits = {
  banner: {
    android: IS_DEV ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  interstitial: {
    android: IS_DEV ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  // ... etc
};
```

## Ad Types Configured

All ad types are pre-configured with test IDs:

- **Banner**: Small ads at top/bottom of screens
- **Interstitial**: Full-screen ads between content
- **Rewarded**: Video ads that reward users
- **Rewarded Interstitial**: Full-screen video ads with rewards
- **App Open**: Ads shown when app opens from background

## Usage Example

### Banner Ad
```typescript
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { getAdUnitId } from '@/src/services/ads/adUnits';

<BannerAd
  unitId={getAdUnitId('banner')}
  size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
  requestOptions={{
    requestNonPersonalizedAdsOnly: true,
  }}
/>
```

### Interstitial Ad
```typescript
import { InterstitialAd, AdEventType } from 'react-native-google-mobile-ads';
import { getAdUnitId } from '@/src/services/ads/adUnits';

const interstitial = InterstitialAd.createForAdRequest(getAdUnitId('interstitial'));

// Load the ad
interstitial.load();

// Show when loaded
const unsubscribe = interstitial.addAdEventListener(AdEventType.LOADED, () => {
  interstitial.show();
});
```

## Testing
- Test ads will automatically show in development builds (`__DEV__ === true`)
- Always test with real device, not just simulator
- Verify ads load and display correctly before production release

## Troubleshooting
- If ads don't show, check console logs: `[AdMob] Mobile Ads initialized`
- Ensure you've run `eas build` (not `expo build`)
- Verify AdMob account is active and not suspended
- Check that Ad Unit IDs match exactly (no spaces or typos)
