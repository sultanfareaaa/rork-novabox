import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { InterstitialManager } from "@/services/ads/interstitial";

const GATE_VARIANT_KEY = "content_gate_variant";
const LAST_GATE_TIME_KEY = "last_gate_time";
const DEBOUNCE_MS = 500;
const OVERLAY_DURATION_MS = 5000;

type GateVariant = "ad" | "promo";

let isGateRunning = false;

async function getNextVariant(): Promise<GateVariant> {
  try {
    const current = await AsyncStorage.getItem(GATE_VARIANT_KEY);
    const next: GateVariant = current === "ad" ? "promo" : "ad";
    await AsyncStorage.setItem(GATE_VARIANT_KEY, next);
    console.log(`[ContentGate] Toggled variant: ${current || "none"} -> ${next}`);
    return next;
  } catch (error) {
    console.error("[ContentGate] Failed to toggle variant:", error);
    return "promo";
  }
}

async function shouldDebounce(): Promise<boolean> {
  try {
    const lastTime = await AsyncStorage.getItem(LAST_GATE_TIME_KEY);
    if (!lastTime) return false;

    const elapsed = Date.now() - parseInt(lastTime, 10);
    return elapsed < DEBOUNCE_MS;
  } catch {
    return false;
  }
}

async function updateLastGateTime(): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_GATE_TIME_KEY, Date.now().toString());
  } catch (error) {
    console.error("[ContentGate] Failed to update last gate time:", error);
  }
}

export interface ContentGateCallbacks {
  onShowAdOverlay: () => void;
  onHideAdOverlay: () => void;
  onShowPromo: () => void;
}

export async function runContentGate(
  type: "video" | "image",
  isPremium: boolean,
  callbacks: ContentGateCallbacks
): Promise<void> {
  if (Platform.OS === "web") {
    console.log("[ContentGate] Skipping on web");
    return;
  }

  if (isPremium) {
    console.log("[ContentGate] Premium user, skipping gate");
    return;
  }

  if (isGateRunning) {
    console.log("[ContentGate] Gate already running, skipping");
    return;
  }

  const debounced = await shouldDebounce();
  if (debounced) {
    console.log("[ContentGate] Debounced, skipping");
    return;
  }

  isGateRunning = true;
  await updateLastGateTime();

  try {
    const variant = await getNextVariant();
    console.log(`[ContentGate] Running gate for ${type}, variant: ${variant}`);

    if (variant === "promo") {
      console.log("[ContentGate] Showing 5-second overlay then promo");
      callbacks.onShowAdOverlay();

      await new Promise<void>((resolve) => {
        setTimeout(resolve, OVERLAY_DURATION_MS);
      });

      callbacks.onHideAdOverlay();
      callbacks.onShowPromo();
    } else {
      console.log("[ContentGate] Starting ad flow with preload");
      callbacks.onShowAdOverlay();

      const manager = new InterstitialManager();
      const preloadPromise = manager.preload();

      await new Promise<void>((resolve) => {
        setTimeout(resolve, OVERLAY_DURATION_MS);
      });

      callbacks.onHideAdOverlay();

      const isLoaded = await preloadPromise;

      if (isLoaded) {
        console.log("[ContentGate] Ad preloaded, showing now");
        const shown = await manager.show();
        if (!shown) {
          console.log("[ContentGate] Failed to show ad, no fallback");
        }
      } else {
        console.log("[ContentGate] Ad not ready after 5 seconds, continuing without ad");
      }
    }
  } finally {
    isGateRunning = false;
  }
}
