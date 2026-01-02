import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

const PROD_ANDROID = {
  BANNER: "ca-app-pub-9754555645790936/6619353355",
  INTERSTITIAL: "ca-app-pub-9754555645790936/5306271685",
};

const PROD_IOS = {
  // لما تسوي iOS لاحقًا، حط IDs حق iOS هنا
  BANNER: TestIds.BANNER,
  INTERSTITIAL: TestIds.INTERSTITIAL,
};

export const AD_UNITS = {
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
};
