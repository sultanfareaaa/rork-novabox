import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const GATE_VARIANT_KEY = "content_gate_variant";
const LAST_GATE_TIME_KEY = "last_gate_time";
const DEBOUNCE_MS = 1000;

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
  callbacks: ContentGateCallbacks,
  showInterstitialFn: (skipThrottle?: boolean) => Promise<void>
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
      console.log("[ContentGate] Showing promo modal");
      callbacks.onShowPromo();
    } else {
      console.log("[ContentGate] Starting ad flow");
      callbacks.onShowAdOverlay();

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5000);
      });

      callbacks.onHideAdOverlay();

      try {
        console.log("[ContentGate] Attempting to show interstitial");
        await showInterstitialFn(true);
        console.log("[ContentGate] Interstitial completed");
      } catch (error) {
        console.log("[ContentGate] Interstitial failed, falling back to promo:", error);
        callbacks.onShowPromo();
      }
    }
  } finally {
    isGateRunning = false;
  }
}
