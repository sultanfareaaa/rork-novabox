import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  initIap, 
  endIap, 
  restore, 
  isPremiumPurchase, 
  fetchSubscriptions, 
  buySubscription, 
  getFriendlyIapError, 
  getIapDiagnostics, 
  type EnrichedSubscription 
} from '@/services/iap/iapService';
import { ANDROID_SUBS_SKUS } from '@/services/iap/sku';
import { Platform } from 'react-native';

const PREMIUM_KEY = "is_premium";

export const [PremiumProvider, usePremium] = createContextHook(() => {
  const [isPremium, setIsPremiumState] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [subscriptions, setSubscriptions] = useState<EnrichedSubscription[]>([]);
  const [iapError, setIapError] = useState<string | null>(null);
  const [iapDiagnostics, setIapDiagnostics] = useState(() => getIapDiagnostics());
  const isConfigured = !!iapDiagnostics?.connected;

  const refreshIapDiagnostics = useCallback(() => {
    // Clone to trigger rerender
    setIapDiagnostics({ ...getIapDiagnostics() } as any);
  }, []);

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
      setIapError(null);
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
      refreshIapDiagnostics();
      if (!connected) {
        console.warn('[Premium] IAP connection failed - using cached status');
        const diag = getIapDiagnostics();
        setIapError(
          getFriendlyIapError(diag.lastError) ||
            'Google Play Billing is not available on this device/account. Make sure you installed the test build from Google Play (closed testing track) with your tester account and that Google Play Store and Google Play Services are up to date.'
        );
        const stored = await AsyncStorage.getItem(PREMIUM_KEY);
        const premium = stored === "true";
        setIsPremiumState(premium);
        return;
      }

      const products = await fetchSubscriptions();
      refreshIapDiagnostics();
      console.log('[Premium] Loaded subscriptions:', products.length);
      setSubscriptions(products);

      await refreshPremium();
    } catch (error) {
      console.error('[Premium] Failed to load premium status:', error);
      setIapError(getFriendlyIapError(error));
      refreshIapDiagnostics();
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

  
  const purchaseMonthly = useCallback(async () => {
    if (Platform.OS === 'web') {
      console.warn('[Premium] Purchases not supported on web');
      return false;
    }

    if (!isConfigured) {
      console.warn('[Premium] IAP is not configured yet');
      setIapError('In-app purchases are not ready yet. Please try again in a moment.');
      return false;
    }

    try {
      console.log('[Premium] Starting monthly purchase...');
      const monthlySku = ANDROID_SUBS_SKUS[0];
      const product = subscriptions.find(s => s.productId === monthlySku);

      const purchase = await buySubscription(monthlySku, product?.offerToken);
      if (!purchase) {
        console.error('[Premium] Purchase failed or cancelled');
        setIapError('The purchase was cancelled or failed.');
        refreshIapDiagnostics();
        return false;
      }

      console.log('[Premium] Purchase successful, refreshing premium status...');
      await refreshPremium();
      return true;
    } catch (error) {
      console.error('[Premium] Monthly purchase error:', error);
      setIapError(getFriendlyIapError(error));
      refreshIapDiagnostics();
      return false;
    }
  }, [subscriptions, refreshPremium, isConfigured]);

  const purchaseYearly = useCallback(async () => {
    if (Platform.OS === 'web') {
      console.warn('[Premium] Purchases not supported on web');
      return false;
    }

    if (!isConfigured) {
      console.warn('[Premium] IAP is not configured yet');
      setIapError('In-app purchases are not ready yet. Please try again in a moment.');
      return false;
    }

    try {
      console.log('[Premium] Starting yearly purchase...');
      const yearlySku = ANDROID_SUBS_SKUS[1];
      const product = subscriptions.find(s => s.productId === yearlySku);

      const purchase = await buySubscription(yearlySku, product?.offerToken);
      if (!purchase) {
        console.error('[Premium] Purchase failed or cancelled');
        setIapError('The purchase was cancelled or failed.');
        refreshIapDiagnostics();
        return false;
      }

      console.log('[Premium] Purchase successful, refreshing premium status...');
      await refreshPremium();
      return true;
    } catch (error) {
      console.error('[Premium] Yearly purchase error:', error);
      setIapError(getFriendlyIapError(error));
      refreshIapDiagnostics();
      return false;
    }
  }, [subscriptions, refreshPremium, isConfigured]);
const restorePurchases = useCallback(async () => {
    console.log('[Premium] Restoring purchases...');

    if (Platform.OS === 'web') {
      console.log('[Premium] Web platform - restore just checks AsyncStorage');
      const stored = await AsyncStorage.getItem(PREMIUM_KEY);
      const premium = stored === "true";
      setIsPremiumState(premium);
      return { hasPremium: premium, purchaseCount: 0 };
    }

    try {
      const purchases = await restore();
      console.log('[Premium] Restored purchases count:', purchases.length);

      const hasPremium = purchases.some((purchase) => isPremiumPurchase(purchase));
      setIsPremiumState(hasPremium);
      await AsyncStorage.setItem(PREMIUM_KEY, hasPremium.toString());

      refreshIapDiagnostics();

      return { hasPremium, purchaseCount: purchases.length };
    } catch (error) {
      console.error('[Premium] Restore error:', error);
      setIapError(getFriendlyIapError(error));
      refreshIapDiagnostics();

      const stored = await AsyncStorage.getItem(PREMIUM_KEY);
      const fallbackPremium = stored === "true";
      setIsPremiumState(fallbackPremium);

      return { hasPremium: fallbackPremium, purchaseCount: 0 };
    }
  }, [refreshIapDiagnostics]);
  useEffect(() => {
    loadPremium();

    return () => {
      if (Platform.OS !== 'web') {
        console.log('[Premium] Cleaning up IAP connection');
        endIap();
      }
    };
  }, [loadPremium]);

  const showAds = useMemo(() => !isPremium, [isPremium]);

  return useMemo(
    () => ({
      isPremium,
      isLoading,
      iapError,
      iapDiagnostics,
      refreshIapDiagnostics,
      subscriptions,
      showAds,
      setPremium,
      loadPremium,
      refreshPremium,
      purchaseMonthly,
      purchaseYearly,
      restorePurchases,
    }),
    [isPremium, isLoading, iapError, iapDiagnostics, refreshIapDiagnostics, subscriptions, showAds, setPremium, loadPremium, refreshPremium, purchaseMonthly, purchaseYearly, restorePurchases]
  );
});
