import { Platform } from "react-native";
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

const PRELOAD_TIMEOUT_MS = 5000;
const SHOW_TIMEOUT_MS = 3000;

export class InterstitialManager {
  private adInstance: any = null;
  private isLoaded = false;
  private isLoading = false;
  private loadListeners: (() => void)[] = [];
  private errorListeners: (() => void)[] = [];

  constructor() {
    this.cleanup();
  }

  private cleanup() {
    if (this.adInstance) {
      try {
        this.adInstance = null;
      } catch (error) {
        console.log("[InterstitialManager] Cleanup error:", error);
      }
    }
    this.isLoaded = false;
    this.isLoading = false;
    this.loadListeners = [];
    this.errorListeners = [];
  }

  async preload(): Promise<boolean> {
    if (Platform.OS === "web" || !InterstitialAd) {
      console.log("[InterstitialManager] Cannot preload (web or package unavailable)");
      return false;
    }

    if (this.isLoaded) {
      console.log("[InterstitialManager] Ad already loaded");
      return true;
    }

    if (this.isLoading) {
      console.log("[InterstitialManager] Already loading, waiting...");
      return new Promise((resolve) => {
        this.loadListeners.push(() => resolve(true));
        this.errorListeners.push(() => resolve(false));
        setTimeout(() => resolve(false), PRELOAD_TIMEOUT_MS);
      });
    }

    return new Promise((resolve) => {
      this.isLoading = true;
      console.log("[InterstitialManager] Starting preload...");

      const timeout = setTimeout(() => {
        console.log("[InterstitialManager] Preload timeout");
        this.cleanup();
        this.notifyError();
        resolve(false);
      }, PRELOAD_TIMEOUT_MS);

      this.adInstance = InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, {
        requestNonPersonalizedAdsOnly: false,
      });

      const unsubscribeLoaded = this.adInstance.addAdEventListener(
        AdEventType.LOADED,
        () => {
          console.log("[InterstitialManager] Ad preloaded successfully");
          clearTimeout(timeout);
          this.isLoaded = true;
          this.isLoading = false;
          unsubscribeLoaded();
          unsubscribeError();
          this.notifyLoaded();
          resolve(true);
        }
      );

      const unsubscribeError = this.adInstance.addAdEventListener(
        AdEventType.ERROR,
        (error: any) => {
          console.log("[InterstitialManager] Preload failed:", error);
          clearTimeout(timeout);
          unsubscribeLoaded();
          unsubscribeError();
          this.cleanup();
          this.notifyError();
          resolve(false);
        }
      );

      this.adInstance.load();
    });
  }

  private notifyLoaded() {
    this.loadListeners.forEach(listener => listener());
    this.loadListeners = [];
    this.errorListeners = [];
  }

  private notifyError() {
    this.errorListeners.forEach(listener => listener());
    this.loadListeners = [];
    this.errorListeners = [];
  }

  async show(): Promise<boolean> {
    if (Platform.OS === "web" || !InterstitialAd) {
      console.log("[InterstitialManager] Cannot show (web or package unavailable)");
      return false;
    }

    if (!this.isLoaded || !this.adInstance) {
      console.log("[InterstitialManager] Ad not ready to show");
      return false;
    }

    return new Promise((resolve) => {
      console.log("[InterstitialManager] Showing ad...");

      const timeout = setTimeout(() => {
        console.log("[InterstitialManager] Show timeout");
        this.cleanup();
        resolve(false);
      }, SHOW_TIMEOUT_MS);

      const unsubscribeOpened = this.adInstance.addAdEventListener(
        AdEventType.OPENED,
        () => {
          console.log("[InterstitialManager] Ad opened");
          clearTimeout(timeout);
          unsubscribeOpened();
        }
      );

      const unsubscribeClosed = this.adInstance.addAdEventListener(
        AdEventType.CLOSED,
        () => {
          console.log("[InterstitialManager] Ad closed");
          clearTimeout(timeout);
          unsubscribeClosed();
          this.cleanup();
          resolve(true);
        }
      );

      try {
        this.adInstance.show();
      } catch (error) {
        console.log("[InterstitialManager] Show error:", error);
        clearTimeout(timeout);
        unsubscribeOpened();
        unsubscribeClosed();
        this.cleanup();
        resolve(false);
      }
    });
  }

  reset() {
    console.log("[InterstitialManager] Resetting");
    this.cleanup();
  }
}
