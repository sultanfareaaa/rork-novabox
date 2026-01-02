import { Platform } from "react-native";
import { AD_UNITS } from "./adUnits";

let AppOpenAd: any;
let AdEventType: any;

if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const googleAds = require("react-native-google-mobile-ads");
    AppOpenAd = googleAds.AppOpenAd;
    AdEventType = googleAds.AdEventType;
  } catch {
    console.log("[AppOpen] react-native-google-mobile-ads not available");
  }
}

const TIMEOUT_MS = 6000;

export async function showAppOpenAd(): Promise<boolean> {
  if (Platform.OS === "web" || !AppOpenAd) {
    console.log("[AppOpen] Skipping (web or package unavailable)");
    return false;
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      console.log("[AppOpen] Timeout reached, continuing without ad");
      resolve(false);
    }, TIMEOUT_MS);

    const appOpenAd = AppOpenAd.createForAdRequest(AD_UNITS.APP_OPEN, {
      requestNonPersonalizedAdsOnly: false,
    });

    const unsubscribeLoaded = appOpenAd.addAdEventListener(
      AdEventType.LOADED,
      () => {
        console.log("[AppOpen] Ad loaded, showing now");
        appOpenAd.show();
      }
    );

    const unsubscribeShown = appOpenAd.addAdEventListener(
      AdEventType.OPENED,
      () => {
        console.log("[AppOpen] Ad shown to user");
      }
    );

    const unsubscribeClosed = appOpenAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        console.log("[AppOpen] Ad closed");
        clearTimeout(timeout);
        unsubscribeLoaded();
        unsubscribeShown();
        unsubscribeClosed();
        unsubscribeError();
        resolve(true);
      }
    );

    const unsubscribeError = appOpenAd.addAdEventListener(
      AdEventType.ERROR,
      (error: any) => {
        console.log("[AppOpen] Ad failed to load:", error);
        clearTimeout(timeout);
        unsubscribeLoaded();
        unsubscribeShown();
        unsubscribeClosed();
        unsubscribeError();
        resolve(false);
      }
    );

    console.log("[AppOpen] Requesting ad...");
    appOpenAd.load();
  });
}
