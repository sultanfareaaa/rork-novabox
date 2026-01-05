import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { initIap, endIap, restore, isPremiumPurchase } from '@/services/iap/iapService';
import { Platform } from 'react-native';

const PREMIUM_KEY = "is_premium";

export const [PremiumProvider, usePremium] = createContextHook(() => {
  const [isPremium, setIsPremiumState] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshPremium = useCallback(async () => {
    try {
      console.log('[Premium] Refreshing premium status...');
      
      if (Platform.OS === 'web') {
        console.log('[Premium] Web platform - checking AsyncStorage only');
        const stored = await AsyncStorage.getItem(PREMIUM_KEY);
        const premium = stored === "true";
        setIsPremiumState(premium);
        console.log('[Premium] Web premium status:', premium);
        return;
      }

      const purchases = await restore();
      console.log('[Premium] Restored purchases count:', purchases.length);
      
      const hasPremium = purchases.some(purchase => isPremiumPurchase(purchase));
      setIsPremiumState(hasPremium);
      console.log('[Premium] Premium status from IAP:', hasPremium);
      
      await AsyncStorage.setItem(PREMIUM_KEY, hasPremium.toString());
    } catch (error) {
      console.error('[Premium] Failed to refresh premium status:', error);
      
      const stored = await AsyncStorage.getItem(PREMIUM_KEY);
      const fallbackPremium = stored === "true";
      setIsPremiumState(fallbackPremium);
      console.log('[Premium] Using fallback from AsyncStorage:', fallbackPremium);
    }
  }, []);

  const loadPremium = useCallback(async () => {
    try {
      setIsLoading(true);
      console.log('[Premium] Initializing premium status...');
      
      if (Platform.OS === 'web') {
        console.log('[Premium] Web platform - skipping IAP init');
        const stored = await AsyncStorage.getItem(PREMIUM_KEY);
        const premium = stored === "true";
        setIsPremiumState(premium);
        console.log('[Premium] Web premium status:', premium);
        return;
      }

      const connected = await initIap();
      if (!connected) {
        console.warn('[Premium] IAP connection failed - using cached status');
        const stored = await AsyncStorage.getItem(PREMIUM_KEY);
        const premium = stored === "true";
        setIsPremiumState(premium);
        return;
      }

      await refreshPremium();
    } catch (error) {
      console.error('[Premium] Failed to load premium status:', error);
      const stored = await AsyncStorage.getItem(PREMIUM_KEY);
      const fallbackPremium = stored === "true";
      setIsPremiumState(fallbackPremium);
    } finally {
      setIsLoading(false);
    }
  }, [refreshPremium]);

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

    return () => {
      if (Platform.OS !== 'web') {
        console.log('[Premium] Cleaning up IAP connection');
        endIap();
      }
    };
  }, [loadPremium]);

  return useMemo(
    () => ({
      isPremium,
      isLoading,
      setPremium,
      loadPremium,
      refreshPremium,
    }),
    [isPremium, isLoading, setPremium, loadPremium, refreshPremium]
  );
});
