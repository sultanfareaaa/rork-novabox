import AsyncStorage from "@react-native-async-storage/async-storage";

type Placement = "app_open" | "content_gate";
type Decision = "ad" | "promo";

export async function getNextPlacement(placement: Placement): Promise<Decision> {
  try {
    const storageKey = `${placement}_variant`;
    const current = await AsyncStorage.getItem(storageKey);
    
    const next: Decision = current === "ad" ? "promo" : "ad";
    await AsyncStorage.setItem(storageKey, next);
    
    console.log(`[AdDecision] ${placement}: ${current || "none"} -> ${next}`);
    return next;
  } catch (error) {
    console.error(`[AdDecision] Failed to get next placement for ${placement}:`, error);
    return "promo";
  }
}
