import {
  initConnection,
  endConnection,
  fetchProducts,
  requestSubscription,
  getAvailablePurchases,
  finishTransaction,
  Subscription,
  Purchase,
  PurchaseError,
  SubscriptionPurchase,
} from 'expo-iap';
import { Platform } from 'react-native';
import { ANDROID_SUBS_SKUS } from './sku';

// -----------------------------
// IAP Diagnostics
// -----------------------------
// We keep an in-memory diagnostics object so we can surface the *exact* reason
// why Google Play Billing / subscriptions are not available (e.g. responseCode).
// This is critical when the UI only shows a generic "Failed to load".

export type IapDiagnostics = {
  updatedAt: string;
  // Keep this loose on purpose. We use more granular step values than a strict
  // union (e.g. "initConnection:start"). A strict union can break builds when
  // we add new steps.
  step: string;
  platform: 'ios' | 'android';
  connected?: boolean;
  skus?: string[];
  subscriptionsCount?: number;
  availablePurchasesCount?: number;
  lastError?: Record<string, any> | null;
  notes?: string[];

  // Extra debug fields (optional)
  lastSubscriptionsCount?: number | null;
  lastRestoreCount?: number | null;
  lastPurchaseSku?: string | null;
  lastPurchaseOfferToken?: string | null;
  lastPurchaseResultType?: string | null;
};

let _iapDiagnostics: IapDiagnostics = {
  updatedAt: new Date().toISOString(),
  step: 'idle',
  platform: Platform.OS as 'ios' | 'android',
  lastError: null,
  notes: [],
};

function normalizeError(error: unknown): Record<string, any> {
  const e: any = error;
  if (!e) return { message: 'Unknown error (empty)' };

  // expo-iap PurchaseError commonly exposes:
  // - code
  // - message
  // - responseCode (Android BillingResponseCode)
  // - debugMessage
  // - productId
  // - purchaseToken
  const out: Record<string, any> = {
    name: e?.name,
    message: e?.message ?? String(e),
    code: e?.code,
    responseCode: e?.responseCode,
    debugMessage: e?.debugMessage,
    productId: e?.productId,
  };

  // Keep stack for deeper debugging (safe to show in-app during testing)
  if (typeof e?.stack === 'string') out.stack = e.stack;
  // Preserve any additional fields if present
  for (const k of Object.keys(e)) {
    if (!(k in out)) out[k] = e[k];
  }
  return out;
}

// -----------------------------
// Normalized IAP error (Android-friendly)
// -----------------------------
// NOTE: expo-iap throws different shapes depending on the platform and
// the underlying billing client. We standardize it into a single object.

const BILLING_RESPONSE_LABELS: Record<number, string> = {
  0: 'OK',
  1: 'USER_CANCELED',
  2: 'SERVICE_UNAVAILABLE',
  3: 'BILLING_UNAVAILABLE',
  4: 'ITEM_UNAVAILABLE',
  5: 'DEVELOPER_ERROR',
  6: 'ERROR',
  7: 'ITEM_ALREADY_OWNED',
  8: 'ITEM_NOT_OWNED',
  9: 'NETWORK_ERROR',
  10: 'SERVICE_DISCONNECTED',
};

function billingHintFromResponseCode(code?: number): string | undefined {
  if (code === undefined || code === null) return undefined;
  switch (code) {
    case 3:
      return 'Billing is unavailable. Make sure the app is installed from Google Play (closed testing track) with your tester account, and that Google Play Store and Google Play Services are up to date.';
    case 5:
      return 'Developer error. Product IDs (SKUs) probably do not match what is configured in Play Console, or the app/products are not fully active.';
    case 2:
    case 9:
      return 'Network / connectivity problem. Try Wi‑Fi or updating Google Play Services.';
    case 10:
      return 'Billing service disconnected. Try reopening the app or restarting the device.';
    default:
      return undefined;
  }
}

function normalizeIapError(error: unknown): Record<string, any> {
  const base = normalizeError(error);

  const rc = typeof base.responseCode === 'number' ? base.responseCode : undefined;
  const responseCodeLabel = rc !== undefined ? BILLING_RESPONSE_LABELS[rc] : undefined;
  const googlePlayBillingHint = billingHintFromResponseCode(rc);

  return {
    ...base,
    responseCodeLabel,
    googlePlayBillingHint,
  };
}

function updateDiagnostics(patch: Partial<IapDiagnostics>) {
  _iapDiagnostics = {
    ..._iapDiagnostics,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
}

export function getIapDiagnostics(): IapDiagnostics {
  return _iapDiagnostics;
}

/**
 * User-friendly message while preserving the exact technical reason.
 * This is useful when you need to "prove" the root cause from inside the app.
 */
export function getFriendlyIapError(error: unknown): string {
  const e = normalizeIapError(error);

  const parts: string[] = [];
  // Main headline
  parts.push('Google Play Billing is not available or an error occurred while fetching subscriptions.');

  if (e.responseCode !== undefined) {
    parts.push(`BillingResponseCode: ${e.responseCode} (${e.responseCodeLabel ?? 'Unknown'})`);
  }
  if (e.code) parts.push(`Code: ${e.code}`);
  if (e.message) parts.push(`Message: ${e.message}`);
  if (e.debugMessage) parts.push(`Debug: ${e.debugMessage}`);
  if (e.googlePlayBillingHint) parts.push(`Hint: ${e.googlePlayBillingHint}`);

  return parts.join('\n');
}

function addNote(note: string) {
  const prev = _iapDiagnostics.notes ?? [];
  updateDiagnostics({ notes: [...prev, `[${new Date().toISOString()}] ${note}`] });
}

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
    updateDiagnostics({ step: 'initConnection:start', lastError: null });
    addNote('Calling initConnection()');
    console.log('[IAP] Initializing connection...');
    const connected = await initConnection();
    console.log('[IAP] Connection initialized:', connected);
    updateDiagnostics({ step: connected ? 'initConnection:ok' : 'initConnection:false', connected });
    return connected;
  } catch (error) {
    console.error('[IAP] Failed to initialize connection:', error);
    updateDiagnostics({ step: 'initConnection:error', connected: false, lastError: normalizeIapError(error) });
    addNote(`initConnection error: ${JSON.stringify(normalizeIapError(error))}`);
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
  updateDiagnostics({ step: 'getSubscriptions:start', lastError: null, lastSubscriptionsCount: null });
  addNote(`Fetching subscriptions for SKUs: ${ANDROID_SUBS_SKUS.join(',')}`);
  console.log('[IAP] Fetching subscriptions for SKUs:', ANDROID_SUBS_SKUS);
  let products: Subscription[] = [];
  try {
    const result = await fetchProducts({
      skus: [...ANDROID_SUBS_SKUS],
      type: 'subs',
    });
    products = result as Subscription[];

  } catch (error) {
    const normalized = normalizeIapError(error);
    updateDiagnostics({ step: 'getSubscriptions:error', lastError: normalized, lastSubscriptionsCount: 0 });
    addNote(`getSubscriptions error: ${JSON.stringify(normalized)}`);
    throw error;
  }
  console.log('[IAP] Fetched products:', products.length);
  updateDiagnostics({ step: 'getSubscriptions:ok', lastSubscriptionsCount: products.length });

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
    updateDiagnostics({
      step: 'requestSubscription:start',
      lastError: null,
      lastPurchaseSku: sku,
      lastPurchaseOfferToken: offerToken,
    });
    addNote(`requestSubscription sku=${sku} offerToken=${offerToken ? 'YES' : 'NO'}`);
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
    updateDiagnostics({
      step: 'requestSubscription:success',
      lastPurchaseResultType: Array.isArray(purchase) ? 'array' : typeof purchase,
    });
    if (!purchase) return null;
    if (Array.isArray(purchase)) return purchase[0] || null;
    return purchase as SubscriptionPurchase;
  } catch (error) {
    console.error('[IAP] Failed to purchase subscription:', error);
    updateDiagnostics({
      step: 'requestSubscription:error',
      lastError: normalizeIapError(error),
    });
    addNote('requestSubscription failed');
    return null;
  }
}

export async function restore(): Promise<Purchase[]> {
  try {
    updateDiagnostics({ step: 'restore:start', lastError: null });
    addNote('getAvailablePurchases()');
    console.log('[IAP] Restoring purchases...');
    const purchases = await getAvailablePurchases();
    console.log('[IAP] Restored purchases:', purchases.length);
    updateDiagnostics({ step: 'restore:success', lastRestoreCount: purchases.length });
    return purchases;
  } catch (error) {
    console.error('[IAP] Failed to restore purchases:', error);
    updateDiagnostics({ step: 'restore:error', lastError: normalizeIapError(error) });
    addNote('restore failed');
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
    updateDiagnostics({ step: 'finishTransaction:start', lastError: null });
    addNote(`finishTransaction tx=${purchase.transactionId ?? 'n/a'}`);
    console.log('[IAP] Finalizing transaction:', purchase.transactionId);
    await finishTransaction({ purchase, isConsumable: false });
    console.log('[IAP] Transaction finalized');
    updateDiagnostics({ step: 'finishTransaction:success' });
    return true;
  } catch (error) {
    console.error('[IAP] Failed to finalize transaction:', error);
    updateDiagnostics({ step: 'finishTransaction:error', lastError: normalizeIapError(error) });
    addNote('finishTransaction failed');
    return false;
  }
}
