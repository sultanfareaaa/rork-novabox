import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AD_UNITS } from "./adUnits";

let InterstitialAd: any;
let AdEventType: any;

if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const googleAds = require("react-native-google-mobile-ads");
    InterstitialAd = googleAds.InterstitialAd;
    AdEventType = googleAds.AdEventType;
  } catch {
    console.log("[Interstitial] react-native-google-mobile-ads not available");
  }
}

const TIMEOUT_MS = 10000;
const THROTTLE_KEY = "last_interstitial_time";
const THROTTLE_DURATION = 2 * 60 * 1000;

async function checkThrottle(): Promise<boolean> {
  try {
    const lastTime = await AsyncStorage.getItem(THROTTLE_KEY);
    if (!lastTime) return true;

    const elapsed = Date.now() - parseInt(lastTime, 10);
    const canShow = elapsed >= THROTTLE_DURATION;
    console.log(`[Interstitial] Throttle check: ${Math.round(elapsed / 1000)}s elapsed, canShow: ${canShow}`);
    return canShow;
  } catch (error) {
    console.error("[Interstitial] Throttle check failed:", error);
    return true;
  }
}

async function updateThrottle(): Promise<void> {
  try {
    await AsyncStorage.setItem(THROTTLE_KEY, Date.now().toString());
    console.log("[Interstitial] Throttle timestamp updated");
  } catch (error) {
    console.error("[Interstitial] Failed to update throttle:", error);
  }
}

export async function showInterstitial(skipThrottle: boolean = false): Promise<void> {
  if (Platform.OS === "web" || !InterstitialAd) {
    console.log("[Interstitial] Skipping (web or package unavailable)");
    return;
  }

  if (!skipThrottle) {
    const canShow = await checkThrottle();
    if (!canShow) {
      console.log("[Interstitial] Throttled, skipping ad");
      return;
    }
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      console.log("[Interstitial] Timeout reached, continuing without ad");
      resolve();
    }, TIMEOUT_MS);

    const interstitialAd = InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, {
      requestNonPersonalizedAdsOnly: false,
    });

    const unsubscribeLoaded = interstitialAd.addAdEventListener(
      AdEventType.LOADED,
      () => {
        console.log("[Interstitial] Ad loaded, showing now");
        interstitialAd.show();
      }
    );

    const unsubscribeShown = interstitialAd.addAdEventListener(
      AdEventType.OPENED,
      () => {
        console.log("[Interstitial] Ad shown to user");
        if (!skipThrottle) {
          updateThrottle();
        } else {
          console.log("[Interstitial] Skipping throttle update (content gate flow)");
        }
      }
    );

    const unsubscribeClosed = interstitialAd.addAdEventListener(
      AdEventType.CLOSED,
      () => {
        console.log("[Interstitial] Ad closed");
        clearTimeout(timeout);
        unsubscribeLoaded();
        unsubscribeShown();
        unsubscribeClosed();
        unsubscribeError();
        resolve();
      }
    );

    const unsubscribeError = interstitialAd.addAdEventListener(
      AdEventType.ERROR,
      (error: any) => {
        console.log("[Interstitial] Ad failed to load:", error);
        clearTimeout(timeout);
        unsubscribeLoaded();
        unsubscribeShown();
        unsubscribeClosed();
        unsubscribeError();
        resolve();
      }
    );

    console.log("[Interstitial] Requesting ad...");
    interstitialAd.load();
  });
}
