import AsyncStorage from "@react-native-async-storage/async-storage";

const AD_FREE_UNTIL_KEY = "novabox/ad_free_until";

/**
 * Returns the timestamp (ms since epoch) until which the user
 * is considered in ad-free mode, or null if not set.
 */
export async function getAdFreeUntil(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(AD_FREE_UNTIL_KEY);
    if (!raw) return null;
    const ts = parseInt(raw, 10);
    if (Number.isNaN(ts)) return null;
    return ts;
  } catch (error) {
    console.error("[AdFree] Failed to read ad-free state:", error);
    return null;
  }
}

/**
 * Persists the ad-free-until timestamp. Pass null to clear.
 */
export async function setAdFreeUntil(timestamp: number | null): Promise<void> {
  try {
    if (timestamp == null) {
      await AsyncStorage.removeItem(AD_FREE_UNTIL_KEY);
    } else {
      await AsyncStorage.setItem(AD_FREE_UNTIL_KEY, String(timestamp));
    }
  } catch (error) {
    console.error("[AdFree] Failed to write ad-free state:", error);
  }
}

/**
 * Returns true if current time is still within ad-free window.
 * Automatically clears expired timestamps.
 */
export async function isAdFreeNow(): Promise<boolean> {
  try {
    const until = await getAdFreeUntil();
    if (!until) return false;
    const now = Date.now();
    if (now >= until) {
      await setAdFreeUntil(null);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[AdFree] Failed to evaluate ad-free state:", error);
    return false;
  }
}

/**
 * Activates ad-free mode for a number of minutes from now.
 */
export async function activateAdFreeForMinutes(minutes: number): Promise<void> {
  const now = Date.now();
  const durationMs = minutes * 60 * 1000;
  await setAdFreeUntil(now + durationMs);
}
