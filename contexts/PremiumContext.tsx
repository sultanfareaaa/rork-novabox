import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PREMIUM_KEY = "is_premium";

export const [PremiumProvider, usePremium] = createContextHook(() => {
  const [isPremium, setIsPremiumState] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadPremium = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(PREMIUM_KEY);
      const premium = stored === "true";
      setIsPremiumState(premium);
      console.log("[Premium] Loaded premium status:", premium);
    } catch (error) {
      console.error("[Premium] Failed to load premium status:", error);
      setIsPremiumState(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const setPremium = useCallback(async (premium: boolean) => {
    try {
      await AsyncStorage.setItem(PREMIUM_KEY, premium.toString());
      setIsPremiumState(premium);
      console.log("[Premium] Updated premium status:", premium);
    } catch (error) {
      console.error("[Premium] Failed to save premium status:", error);
    }
  }, []);

  useEffect(() => {
    loadPremium();
  }, [loadPremium]);

  return useMemo(
    () => ({
      isPremium,
      isLoading,
      setPremium,
      loadPremium,
    }),
    [isPremium, isLoading, setPremium, loadPremium]
  );
});
