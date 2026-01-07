import {
  initConnection,
  endConnection,
  getSubscriptions,
  flushFailedPurchasesCachedAsPendingAndroid,
  requestSubscription,
  getAvailablePurchases,
  finishTransaction,
  Subscription,
  Purchase,
  PurchaseError,
  SubscriptionPurchase,
} from 'react-native-iap';
import { Platform } from 'react-native';
import { ANDROID_SUBS_SKUS } from './sku';

export type { Subscription, Purchase, PurchaseError, SubscriptionPurchase };

export interface EnrichedSubscription {
  productId: string;
  localizedPrice: string;
  offerToken?: string;
  title?: string;
  description?: string;
  raw: Subscription;
}

export async function initIap(): Promise<boolean> {
  try {
    console.log('[IAP] Initializing connection...');
    const connected = await initConnection();
    console.log('[IAP] Connection initialized:', connected);

    // Recommended by react-native-iap to prevent cached pending purchases from
    // breaking subsequent calls (common in release / Play Store installs).
    if (connected && Platform.OS === 'android') {
      try {
        await flushFailedPurchasesCachedAsPendingAndroid();
        console.log('[IAP] Flushed pending purchases cache (Android).');
      } catch (e) {
        // Non-fatal.
        console.warn('[IAP] Failed to flush pending purchases cache (Android):', e);
      }
    }

    return connected;
  } catch (error) {
    console.error('[IAP] Failed to initialize connection:', error);
    return false;
  }
}

export async function endIap(): Promise<void> {
  try {
    console.log('[IAP] Ending connection...');
    await endConnection();
    console.log('[IAP] Connection ended');
  } catch (error) {
    console.error('[IAP] Failed to end connection:', error);
  }
}

export async function fetchSubscriptions(): Promise<EnrichedSubscription[]> {
  console.log('[IAP] Fetching subscriptions for SKUs:', ANDROID_SUBS_SKUS);
  let products: Subscription[] = [];

  // react-native-iap has shipped multiple calling conventions across versions.
  // We try the modern object-form first, then fall back to the legacy array-form.
  try {
    products = await getSubscriptions({ skus: [...ANDROID_SUBS_SKUS] });
  } catch (e1) {
    console.warn('[IAP] getSubscriptions({ skus }) failed, trying legacy getSubscriptions(skus[])...', e1);
    try {
      products = await (getSubscriptions as unknown as (skus: string[]) => Promise<Subscription[]>)([...ANDROID_SUBS_SKUS]);
    } catch (e2) {
      console.error('[IAP] getSubscriptions legacy call also failed:', e2);
      throw e1;
    }
  }
  console.log('[IAP] Fetched products:', products.length);

  if (!products || products.length === 0) {
    // This usually means Google Play did not return product details for these IDs.
    // It's not a code-crash, but it blocks purchasing. Surface a clear diagnostic.
    throw new Error(
      'No subscription products returned from Google Play. Verify: (1) you installed from the Play Store test track (not sideload), (2) the same Google account is a tester/license tester, (3) subscription products are ACTIVE with an active base plan/offer, and (4) product IDs match exactly.'
    );
  }

  const enriched: EnrichedSubscription[] = products.map((product) => {
      const androidProduct = product as any;
      const iosProduct = product as any;
      const localizedPrice = Platform.OS === 'android'
        ? androidProduct.subscriptionOfferDetails?.[0]?.pricingPhases?.pricingPhaseList?.[0]?.formattedPrice ||
          androidProduct.oneTimePurchaseOfferDetails?.formattedPrice ||
          'N/A'
        : iosProduct.localizedPrice || 'N/A';
      
      const base = {
        productId: product.productId,
        localizedPrice,
        title: product.title,
        description: product.description,
        raw: product,
      };

      if (Platform.OS === 'android') {
        const androidProduct = product as any;
        const offers = androidProduct.subscriptionOfferDetails;
        if (offers && Array.isArray(offers) && offers.length > 0) {
          const firstOffer = offers[0];
          const offerToken = firstOffer?.offerToken;
          console.log('[IAP] Android offer token for', product.productId, ':', offerToken);
          return { ...base, offerToken };
        }
      }

      return base;
    });

  console.log('[IAP] Enriched subscriptions:', enriched);
  return enriched;
}

export async function buySubscription(
  sku: string,
  offerToken?: string
): Promise<SubscriptionPurchase | null> {
  try {
    console.log('[IAP] Requesting subscription:', sku, 'with offerToken:', offerToken);
    
    let purchase;
    if (Platform.OS === 'android' && offerToken) {
      purchase = await requestSubscription({
        sku,
        subscriptionOffers: [{ sku, offerToken }],
      });
    } else {
      purchase = await requestSubscription({ sku });
    }
    
    console.log('[IAP] Purchase result:', purchase);
    if (!purchase) return null;
    if (Array.isArray(purchase)) return purchase[0] || null;
    return purchase as SubscriptionPurchase;
  } catch (error) {
    console.error('[IAP] Failed to purchase subscription:', error);
    return null;
  }
}

export async function restore(): Promise<Purchase[]> {
  try {
    console.log('[IAP] Restoring purchases...');
    const purchases = await getAvailablePurchases();
    console.log('[IAP] Restored purchases:', purchases.length);
    return purchases;
  } catch (error) {
    console.error('[IAP] Failed to restore purchases:', error);
    return [];
  }
}

export function isPremiumPurchase(purchase: Purchase): boolean {
  const isPremium = (ANDROID_SUBS_SKUS as readonly string[]).includes(purchase.productId);
  console.log('[IAP] isPremiumPurchase:', purchase.productId, '=', isPremium);
  return isPremium;
}

export async function finalize(purchase: Purchase): Promise<boolean> {
  try {
    console.log('[IAP] Finalizing transaction:', purchase.transactionId);
    await finishTransaction({ purchase, isConsumable: false });
    console.log('[IAP] Transaction finalized');
    return true;
  } catch (error) {
    console.error('[IAP] Failed to finalize transaction:', error);
    return false;
  }
}
