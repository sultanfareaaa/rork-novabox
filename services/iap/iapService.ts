import {
  initConnection,
  endConnection,
  getSubscriptions,
  requestSubscription,
  getAvailablePurchases,
  finishTransaction,
  Subscription,
  Purchase,
  PurchaseError,
  SubscriptionPurchase,
} from 'react-native-iap';
import { ANDROID_SUBS_SKUS } from './sku';

export type { Subscription, Purchase, PurchaseError, SubscriptionPurchase };

export async function initIap(): Promise<boolean> {
  try {
    console.log('[IAP] Initializing connection...');
    const connected = await initConnection();
    console.log('[IAP] Connection initialized:', connected);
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

export async function fetchSubscriptions(): Promise<Subscription[]> {
  try {
    console.log('[IAP] Fetching subscriptions for SKUs:', ANDROID_SUBS_SKUS);
    const products = await getSubscriptions({ skus: [...ANDROID_SUBS_SKUS] });
    console.log('[IAP] Fetched products:', products.length);
    return products;
  } catch (error) {
    console.error('[IAP] Failed to fetch subscriptions:', error);
    return [];
  }
}

export async function buySubscription(sku: string): Promise<SubscriptionPurchase | null> {
  try {
    console.log('[IAP] Requesting subscription:', sku);
    const purchase = await requestSubscription({ sku });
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
