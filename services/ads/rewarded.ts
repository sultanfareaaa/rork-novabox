import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
} from "react-native-google-mobile-ads";
import { Platform } from "react-native";
import { getAdUnitId } from "./adUnits";

type ShowRewardedOptions = {
  onStarted?: () => void;
  onReward?: () => void;
  onClosed?: () => void;
  onError?: (error: Error | unknown) => void;
};

let rewardedInstance: RewardedAd | null = null;

function getRewardedInstance() {
  const adUnitId = getAdUnitId("rewarded");

  if (!rewardedInstance || rewardedInstance.adUnitId !== adUnitId) {
    rewardedInstance = RewardedAd.createForAdRequest(adUnitId, {
      requestNonPersonalizedAdsOnly: true,
    });
  }

  return rewardedInstance;
}

/**
 * نحاول نحمّل الإعلان في الخلفية (اختياري)
 */
export async function preloadRewardedAd() {
  try {
    const rewarded = getRewardedInstance();
    if (rewarded.loaded) return;

    await rewarded.load();
  } catch {
    // نتجاهل أي خطأ في التحميل الخلفي
  }
}

/**
 * عرض إعلان الريوارد الخاص بميزة "3 minutes ad-free boost"
 */
export async function showRewardedAdForAdFreeBoost(
  options: ShowRewardedOptions = {}
): Promise<void> {
  const { onStarted, onReward, onClosed, onError } = options;

  const rewarded = getRewardedInstance();

  return new Promise<void>(async (resolve, reject) => {
    let hasRewarded = false;

    try {
      // ✅ الأحداث الخاصة بالـ RewardedAd
      rewarded.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        () => {
          hasRewarded = true;
          if (onReward) onReward();
        }
      );

      rewarded.addAdEventListener(AdEventType.CLOSED, () => {
        if (onClosed) onClosed();

        if (hasRewarded) {
          resolve();
        } else {
          reject(new Error("User closed the ad before earning the reward."));
        }
      );

      rewarded.addAdEventListener(AdEventType.ERROR, (error: any) => {
        if (onError) onError(error);
        reject(error);
      });

      // لو الإعلان مش محمّل، نحمّله مرة
      if (!rewarded.loaded) {
        await rewarded.load();
      }

      if (!rewarded.loaded) {
        throw new Error("Rewarded ad is not loaded");
      }

      if (onStarted) onStarted();

      rewarded.show();
    } catch (error) {
      if (onError) onError(error);
      reject(error);
    }
  });
}

/**
 * نستدعيها مثلاً بعد تسجيل الدخول أو أول ما يدخل الهوم عشان ندفّي الإعلان
 */
export function initRewardedAdsWarmup() {
  if (Platform.OS === "android") {
    preloadRewardedAd();
  }
}
