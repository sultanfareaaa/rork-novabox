import { Platform } from "react-native";
import { AD_UNITS } from "./adUnits";

let RewardedAd: any;
let AdEventType: any;
let RewardedAdEventType: any;

if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const googleAds = require("react-native-google-mobile-ads");
    RewardedAd = googleAds.RewardedAd;
    AdEventType = googleAds.AdEventType;
    RewardedAdEventType = googleAds.RewardedAdEventType;
  } catch {
    console.log("[Rewarded] react-native-google-mobile-ads not available");
  }
}

/**
 * Shows a rewarded ad intended to grant the user an "ad-free boost"
 * when they earn the reward.
 *
 * Returns true if the user watched the ad and earned the reward,
 * or false if the ad failed, was skipped, or the platform is unsupported.
 */
export async function showAdFreeRewarded(): Promise<boolean> {
  if (Platform.OS === "web") {
    console.log("[Rewarded] Web platform, skipping rewarded ad");
    return false;
  }

  if (!RewardedAd || !AdEventType) {
    console.log("[Rewarded] RewardedAd not available");
    throw new Error("UNAVAILABLE");
  }

  const adUnitId = AD_UNITS.REWARDED;
  if (!adUnitId) {
    console.warn("[Rewarded] No rewarded ad unit configured");
    throw new Error("NO_AD_UNIT");
  }

  return new Promise<boolean>((resolve) => {
    let hasResolved = false;
    let timeout: ReturnType<typeof setTimeout> | null = null;

    const rewarded = RewardedAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: false,
    });

    const cleanup = () => {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }
      try {
        rewarded.removeAllListeners?.();
      } catch {
        // ignore
      }
    };

    // Faster feedback so users aren't stuck waiting.
    timeout = setTimeout(() => {
      console.log("[Rewarded] Timed out while loading rewarded ad");
      if (!hasResolved) {
        hasResolved = true;
        cleanup();
        resolve(false);
      }
    }, 10000);

    rewarded.addAdEventListener(AdEventType.LOADED, () => {
      console.log("[Rewarded] Ad loaded, showing...");
      try {
        rewarded.show();
      } catch (error) {
        console.log("[Rewarded] Failed to show rewarded ad:", error);
        if (!hasResolved) {
          hasResolved = true;
          cleanup();
          resolve(false);
        }
      }
    });

    const earnedEvent =
      RewardedAdEventType?.EARNED_REWARD ?? (AdEventType as any).EARNED_REWARD;

    if (earnedEvent) {
      rewarded.addAdEventListener(earnedEvent, () => {
        console.log("[Rewarded] User earned reward");
        if (!hasResolved) {
          hasResolved = true;
          cleanup();
          resolve(true);
        }
      });
    } else {
      console.log(
        "[Rewarded] EARNED_REWARD event not available; reward detection may fail"
      );
    }

    rewarded.addAdEventListener(AdEventType.CLOSED, () => {
      console.log("[Rewarded] Ad closed");
      if (!hasResolved) {
        hasResolved = true;
        cleanup();
        resolve(false);
      }
    });

    rewarded.addAdEventListener(AdEventType.ERROR, (error: any) => {
      console.log("[Rewarded] Ad error:", error);
      if (!hasResolved) {
        hasResolved = true;
        cleanup();
        resolve(false);
      }
    });

    console.log("[Rewarded] Requesting rewarded ad...");
    rewarded.load();
  });
}
