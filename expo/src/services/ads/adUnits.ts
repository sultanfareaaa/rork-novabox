import { Platform } from 'react-native';

let TestIds: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  TestIds = require('react-native-google-mobile-ads').TestIds;
} catch {
  TestIds = {
    BANNER: 'ca-app-pub-3940256099942544/6300978111',
    INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
    REWARDED: 'ca-app-pub-3940256099942544/5224354917',
    REWARDED_INTERSTITIAL: 'ca-app-pub-3940256099942544/5354046379',
    APP_OPEN: 'ca-app-pub-3940256099942544/3419835294',
  };
}

const IS_DEV = __DEV__;

export const AdUnits = {
  banner: {
    android: IS_DEV ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.BANNER : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  interstitial: {
    android: IS_DEV ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  rewarded: {
    android: IS_DEV ? TestIds.REWARDED : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.REWARDED : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  rewardedInterstitial: {
    android: IS_DEV ? TestIds.REWARDED_INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.REWARDED_INTERSTITIAL : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
  appOpen: {
    android: IS_DEV ? TestIds.APP_OPEN : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
    ios: IS_DEV ? TestIds.APP_OPEN : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY',
  },
} as const;

export const getAdUnitId = (
  adType: keyof typeof AdUnits
): string => {
  const platform = Platform.OS as 'android' | 'ios';
  return AdUnits[adType][platform];
};
