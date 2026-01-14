import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

const PROD_ANDROID = {
  APP_OPEN: "ca-app-pub-9754555645790936/8235455847",
  BANNER: "ca-app-pub-9754555645790936/6619353355",
  INTERSTITIAL: "ca-app-pub-9754555645790936/5306271685",
  REWARDED: "ca-app-pub-9754555645790936/6235068332",
};

const PROD_IOS = {
  APP_OPEN: TestIds.APP_OPEN,
  BANNER: TestIds.BANNER,
  INTERSTITIAL: TestIds.INTERSTITIAL,
  REWARDED: TestIds.REWARDED,
};

export const AD_UNITS = {
  APP_OPEN:
    __DEV__
      ? TestIds.APP_OPEN
      : Platform.OS === "android"
        ? PROD_ANDROID.APP_OPEN
        : PROD_IOS.APP_OPEN,

  BANNER: __DEV__
    ? TestIds.BANNER
    : Platform.OS === "android"
      ? PROD_ANDROID.BANNER
      : PROD_IOS.BANNER,

  INTERSTITIAL: __DEV__
    ? TestIds.INTERSTITIAL
    : Platform.OS === "android"
      ? PROD_ANDROID.INTERSTITIAL
      : PROD_IOS.INTERSTITIAL,

  REWARDED: __DEV__
    ? TestIds.REWARDED
    : Platform.OS === "android"
      ? PROD_ANDROID.REWARDED
      : PROD_IOS.REWARDED,
};
