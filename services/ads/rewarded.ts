import { Platform } from "react-native";
import { AD_UNITS } from "./adUnits";

/**
 * Shows a rewarded ad to grant the user an "ad-free boost".
 *
 * Returns true if the user watched the ad and earned the reward,
 * false if the ad failed / was dismissed / not supported.
 */
export async function showAdFreeRewarded(): Promise<boolean> {
  if (Platform.OS === "web") {
    console.log("[Rewarded] Web platform, skipping rewarded ad");
    return false;
  }

  // We use require() to avoid breaking web / unsupported platforms.
  let RewardedAd: any;
  let AdEventType: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const googleAds = require("react-native-google-mobile-ads");
    RewardedAd = googleAds.RewardedAd;
    AdEventType = googleAds.AdEventType;
  } catch (error) {
    console.log("[Rewarded] react-native-google-mobile-ads not available:", error);
    return false;
  }

  const adUnitId = AD_UNITS.REWARDED;
  if (!adUnitId) {
    console.warn("[Rewarded] No rewarded ad unit configured");
    return false;
  }

  return new Promise<boolean>((resolve) => {
    let resolved = false;
    const safeResolve = (value: boolean) => {
      if (!resolved) {
        resolved = true;
        try {
          rewarded.removeAllListeners?.();
        } catch {
          // ignore
        }
        resolve(value);
      }
    };

    const rewarded = RewardedAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: false,
    });

    // Safety timeout in case load hangs
    const timeout = setTimeout(() => {
      console.log("[Rewarded] Timed out while loading rewarded ad");
      safeResolve(false);
    }, 15000);

    const clearAll = () => {
      clearTimeout(timeout);
    };

    rewarded.addAdEventListener(AdEventType.LOADED, () => {
      console.log("[Rewarded] Ad loaded, showing");
      try {
        rewarded.show();
      } catch (error) {
        console.log("[Rewarded] Failed to show rewarded ad:", error);
        clearAll();
        safeResolve(false);
      }
    });

    rewarded.addAdEventListener(AdEventType.EARNED_REWARD, () => {
      console.log("[Rewarded] User earned reward");
      clearAll();
      safeResolve(true);
    });

    rewarded.addAdEventListener(AdEventType.CLOSED, () => {
      console.log("[Rewarded] Ad closed");
      clearAll();
      safeResolve(false);
    });

    rewarded.addAdEventListener(AdEventType.ERROR, (error: any) => {
      console.log("[Rewarded] Ad error:", error);
      clearAll();
      safeResolve(false);
    });

    console.log("[Rewarded] Loading rewarded ad...");
    rewarded.load();
  });
}
