import {
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from "react-native-google-mobile-ads";
import { REWARDED_AD_UNIT } from "./adUnits";
import { enableAdFree } from "../../lib/adFree";

let rewardedAd: RewardedAd | null = null;

export const loadRewardedAd = () => {
  rewardedAd = RewardedAd.createForAdRequest(REWARDED_AD_UNIT, {
    requestNonPersonalizedAdsOnly: true,
  });

  rewardedAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
    console.log("Rewarded ad loaded");
  });

  rewardedAd.addAdEventListener(
    RewardedAdEventType.EARNED_REWARD,
    () => {
      console.log("User earned reward");
      enableAdFree(3); // 3 minutes
    }
  );

  rewardedAd.load();
};

export const showRewardedAd = async () => {
  if (!rewardedAd) {
    throw new Error("Rewarded ad not loaded");
  }

  await rewardedAd.show();
};
