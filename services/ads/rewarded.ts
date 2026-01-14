import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
} from "react-native-google-mobile-ads";
import { Platform } from "react-native";
import { getAdUnitId } from "./adUnits";

/**
 * Simple rewarded-ad helper for the "Ad-free boost" feature.
 *
 * Flow:
 * - Preload rewarded ad in background (optional, but nice).
 * - When user taps "Watch Ad for 3 min Boost":
 *   - If ad is loaded -> show immediately.
 *   - If not loaded -> try loading once, then show.
 *   - If still fails -> call onError so UI can show an error message.
 */

type ShowRewardedOptions = {
  onStarted?: () => void;
  onReward?: () => void;
  onClosed?: () => void;
  onError?: (error: Error | unknown) => void;
};

let cachedRewarded: RewardedAd | null = null;
let isLoading = false;

/**
 * Create or reuse a RewardedAd instance with current ad unit id.
 */
function getRewardedInstance() {
  const adUnitId = getAdUnitId("rewarded");

  if (cachedRewarded && cachedRewarded.adUnitId === adUnitId) {
    return cachedRewarded;
  }

  cachedRewarded = RewardedAd.createForAdRequest(adUnitId, {
    requestNonPersonalizedAdsOnly: true,
  });

  return cachedRewarded;
}

/**
 * Try to preload the rewarded ad in background.
 */
export async function preloadRewardedAd() {
  try {
    const rewarded = getRewardedInstance();

    if (rewarded.loaded || isLoading) return;

    isLoading = true;

    await rewarded.load();

    isLoading = false;
  } catch {
    isLoading = false;
    // ignore preload errors – we'll handle them when user actually taps
  }
}

/**
 * Main helper to show rewarded ad for the "ad-free boost".
 */
export async function showRewardedAdForAdFreeBoost(
  options: ShowRewardedOptions = {}
): Promise<void> {
  const { onStarted, onReward, onClosed, onError } = options;

  const rewarded = getRewardedInstance();

  return new Promise<void>(async (resolve, reject) => {
    let hasRewarded = false;
    let hasClosed = false;
    let didFail = false;

    const cleanupListeners: Array<() => void> = [];

    function safeResolve() {
      if (!hasClosed) hasClosed = true;
      cleanupListeners.forEach((fn) => fn());
      resolve();
    }

    function safeReject(error: unknown) {
      if (didFail) return;
      didFail = true;
      cleanupListeners.forEach((fn) => fn());
      reject(error);
    }

    try {
      // ✅ IMPORTANT: use RewardedAdEventType.LOADED (not AdEventType.LOADED)
      const loadedSub = rewarded.addAdEventListener(
        RewardedAdEventType.LOADED,
        () => {
          // ad is loaded and ready
        }
      );

      const rewardSub = rewarded.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        () => {
          hasRewarded = true;
          if (onReward) onReward();
        }
      );

      const closedSub = rewarded.addAdEventListener(
        AdEventType.CLOSED,
        () => {
          if (onClosed) onClosed();

          // User must earn reward before we consider it successful
          if (hasRewarded) {
            safeResolve();
          } else {
            safeReject(
              new Error("User closed the ad before earning the reward.")
            );
          }
        }
      );

      const errorSub = rewarded.addAdEventListener(
        AdEventType.ERROR,
        (error: any) => {
          if (onError) {
            onError(error);
          }
          safeReject(error);
        }
      );

      cleanupListeners.push(
        () => loadedSub(),
        () => rewardSub(),
        () => closedSub(),
        () => errorSub()
      );

      // If not loaded yet, load once
      if (!rewarded.loaded) {
        isLoading = true;
        await rewarded.load();
        isLoading = false;
      }

      if (!rewarded.loaded) {
        throw new Error("Rewarded ad is not loaded");
      }

      if (onStarted) onStarted();

      rewarded.show();
    } catch (error) {
      isLoading = false;
      if (onError) {
        onError(error);
      }
      safeReject(error);
    }
  });
}

// Optionally, call this somewhere early in app (e.g. after login / on home mount)
// to warm up the first rewarded ad.
export function initRewardedAdsWarmup() {
  if (Platform.OS === "android") {
    preloadRewardedAd();
  }
}
