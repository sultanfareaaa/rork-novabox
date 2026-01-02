import { Platform } from 'react-native';

export type AdUnitType = 'APP_OPEN' | 'BANNER' | 'INTERSTITIAL';

const TEST_AD_UNITS = {
  APP_OPEN: Platform.select({
    ios: 'ca-app-pub-3940256099942544/5575463023',
    android: 'ca-app-pub-3940256099942544/9257395921',
    default: 'ca-app-pub-3940256099942544/9257395921',
  }),
  BANNER: Platform.select({
    ios: 'ca-app-pub-3940256099942544/2435281174',
    android: 'ca-app-pub-3940256099942544/6300978111',
    default: 'ca-app-pub-3940256099942544/6300978111',
  }),
  INTERSTITIAL: Platform.select({
    ios: 'ca-app-pub-3940256099942544/4411468910',
    android: 'ca-app-pub-3940256099942544/1033173712',
    default: 'ca-app-pub-3940256099942544/1033173712',
  }),
};

const PROD_AD_UNITS = {
  APP_OPEN: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
  }),
  BANNER: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
  }),
  INTERSTITIAL: Platform.select({
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    android: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
    default: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
  }),
};

export function getAdUnitId(type: AdUnitType): string {
  if (__DEV__) {
    return TEST_AD_UNITS[type];
  }
  return PROD_AD_UNITS[type];
}

export const AdUnits = {
  APP_OPEN: getAdUnitId('APP_OPEN'),
  BANNER: getAdUnitId('BANNER'),
  INTERSTITIAL: getAdUnitId('INTERSTITIAL'),
};
