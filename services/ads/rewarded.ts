import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
} from "react-native-google-mobile-ads";
import { Platform } from "react-native";
import { getAdUnitId } from "./adUnits";

export type ShowRewardedOptions = {
  onStarted?: () => void;
  onReward?: () => void;
  onClosed?: () => void;
  onError?: (error: Error | unknown) => void;
};

let rewardedInstance: RewardedAd | null = null;

function getRewardedInstance(): RewardedAd {
  const adUnitId = getAdUnitId("rewarded");

  if (!rewardedInstance || rewardedInstance.adUnitId !== adUnitId) {
    rewardedInstance = RewardedAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: true,
    });
  }

  return rewardedInstance;
}

/**
 * Try to preload rewarded ad in background
 */
export async function preloadRewardedAd() {
  try {
    const rewarded = getRewardedInstance();
    if (rewarded.loaded) return;

    await rewarded.load();
  } catch {
    // ignore preload errors
  }
}

/**
 * Show rewarded ad for "3 minutes ad-free boost"
 */
export function showRewardedAdForAdFreeBoost(
  options: ShowRewardedOptions = {}
): Promise<void> {
  const { onStarted, onReward, onClosed, onError } = options;
  const rewarded = getRewardedInstance();

  return new Promise<void>((resolve, reject) => {
    let hasRewarded = false;

    const handleReward = () => {
      hasRewarded = true;
      if (onReward) onReward();
    };

    const handleClosed = () => {
      if (onClosed) onClosed();
      unsubscribeAll();

      if (hasRewarded) {
        resolve();
      } else {
        reject(new Error("User closed the ad before earning the reward."));
      }
    };

    const handleError = (err: any) => {
      const error =
        err instanceof Error ? err : new Error(String(err ?? "Unknown error"));

      if (onError) onError(error);
      unsubscribeAll();
      reject(error);
    };

    // listeners
    const unsubscribeLoaded = rewarded.addAdEventListener(
      RewardedAdEventType.LOADED,
      () => {
        // when loaded, show the ad
        if (onStarted) onStarted();
        rewarded.show();
      }
    );

    const unsubscribeReward = rewarded.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      handleReward
    );

    const unsubscribeClosed = rewarded.addAdEventListener(
      AdEventType.CLOSED,
      handleClosed
    );

    const unsubscribeError = rewarded.addAdEventListener(
      AdEventType.ERROR,
      handleError
    );

    function unsubscribeAll() {
      unsubscribeLoaded();
      unsubscribeReward();
      unsubscribeClosed();
      unsubscribeError();
    }

    try {
      if (rewarded.loaded) {
        // already loaded → show immediately
        if (onStarted) onStarted();
        rewarded.show();
      } else {
        // load ad; when it finishes, LOADED event will fire and show it
        rewarded.load().catch(handleError);
      }
    } catch (err) {
      handleError(err);
    }
  });
}

/**
 * Call this somewhere after login / app start to warm up rewarded ads
 */
export function initRewardedAdsWarmup() {
  if (Platform.OS === "android") {
    preloadRewardedAd();
  }
}
