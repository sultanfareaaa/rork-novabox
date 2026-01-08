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

type IapState = {
  connected: boolean;
};

const iapState: IapState = {
  connected: false,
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

// Small utility to wait between polling attempts when checking for a new purchase.
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const DEFAULT_PURCHASE_TIMEOUT_MS = 120000; // 2 minutes
const DEFAULT_PURCHASE_POLL_INTERVAL_MS = 1500;

// Poll Google Play / App Store for an active subscription with the given SKU.
async function waitForActiveSubscription(
  sku: string,
  options?: { timeoutMs?: number },
): Promise<Purchase | null> {
  const timeoutAt = Date.now() + (options?.timeoutMs ?? DEFAULT_PURCHASE_TIMEOUT_MS);

  while (Date.now() < timeoutAt) {
    try {
      const purchases = await getAvailablePurchases();
      addNote(
        `[waitForActiveSubscription] getAvailablePurchases() -> ${purchases.length} items`,
      );

      const match = purchases.find((p) => p.productId === sku) || null;
      if (match) {
        addNote(
          `[waitForActiveSubscription] Found purchase for sku=${sku} (transactionId=${
            (match as any).transactionId || (match as any).purchaseToken || 'unknown'
          })`,
        );
        return match;
      }
    } catch (error) {
      const normalized = normalizeIapError(error);
      addNote(
        `[waitForActiveSubscription] getAvailablePurchases error: ${JSON.stringify(
          normalized,
        )}`,
      );
    }

    await sleep(DEFAULT_PURCHASE_POLL_INTERVAL_MS);
  }

  addNote(
    `[waitForActiveSubscription] Timeout waiting for active subscription sku=${sku}`,
  );
  return null;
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
    iapState.connected = !!connected;
    console.log('[IAP] Connection initialized:', connected);
    updateDiagnostics({ step: connected ? 'initConnection:ok' : 'initConnection:false', connected });
    return connected;
  } catch (error) {
    console.error('[IAP] Failed to initialize connection:', error);
    iapState.connected = false;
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
  } finally {
    iapState.connected = false;
    updateDiagnostics({ connected: false });
  }
}


export async function restore(): Promise<Purchase[]> {
  try {
    updateDiagnostics({
      step: 'restore:start',
      lastError: null,
      availablePurchasesCount: null,
    });
    addNote('[restore] Calling getAvailablePurchases()');

    const purchases = await getAvailablePurchases();
    console.log('[IAP] Restored purchases from store:', purchases.length);

    updateDiagnostics({
      step: 'restore:ok',
      lastError: null,
      availablePurchasesCount: purchases.length,
      lastRestoreCount: purchases.length,
    });
    addNote(`[restore] getAvailablePurchases() -> ${purchases.length} items`);

    return purchases;
  } catch (error) {
    const normalized = normalizeIapError(error);
    console.error('[IAP] Failed to restore purchases:', normalized);
    updateDiagnostics({ step: 'restore:error', lastError: normalized });
    addNote(`[restore] error: ${JSON.stringify(normalized)}`);
    return [];
  }
}

export function isPremiumPurchase(purchase: Purchase): boolean {
  if (!purchase) return false;
  const anyPurchase = purchase as any;

  const productId: string | undefined =
    anyPurchase.productId ??
    anyPurchase.productIdAndroid ??
    anyPurchase.productIdIOS ??
    anyPurchase.sku;

  if (!productId) return false;

  return (ANDROID_SUBS_SKUS as readonly string[]).includes(productId);
}

export async function fetchSubscriptions(): Promise<EnrichedSubscription[]> {
  updateDiagnostics({
    step: 'getSubscriptions:start',
    lastError: null,
    lastSubscriptionsCount: null,
  });
  addNote(`Fetching subscriptions for SKUs: ${ANDROID_SUBS_SKUS.join(',')}`);
  console.log('[IAP] Fetching subscriptions for SKUs:', ANDROID_SUBS_SKUS);

  try {
    const result = await fetchProducts({
      skus: [...ANDROID_SUBS_SKUS],
      type: 'subs',
    });

    const products = result as Subscription[];
    console.log('[IAP] Fetched products:', products.length);

    updateDiagnostics({
      step: 'getSubscriptions:ok',
      lastError: null,
      lastSubscriptionsCount: products.length,
    });

    const enriched: EnrichedSubscription[] = products.map((product) => {
      const androidProduct = product as any;
      const iosProduct = product as any;

      // Expo IAP uses `id` as the main product identifier.
      const productId: string =
        (androidProduct.id as string) ??
        (androidProduct.productId as string) ??
        '';

      const rawPrice: string | undefined =
        (androidProduct.displayPrice as string) ??
        (androidProduct.localizedPrice as string) ??
        (iosProduct.localizedPrice as string) ??
        (androidProduct.price != null ? String(androidProduct.price) : undefined);

      const localizedPrice: string = rawPrice || 'N/A';

      let offerToken: string | undefined;
      if (Platform.OS === 'android') {
        const offer =
          androidProduct.subscriptionOfferDetailsAndroid?.[0] ??
          androidProduct.subscriptionOfferDetails?.[0];

        offerToken = offer?.offerToken;
        console.log('[IAP] Android offer token for', productId, ':', offerToken);
      }

      const base: EnrichedSubscription = {
        productId,
        localizedPrice,
        title: product.title,
        description: product.description,
        raw: product,
        ...(offerToken ? { offerToken } : {}),
      };

      return base;
    });

    console.log('[IAP] Enriched subscriptions:', enriched);
    return enriched;
  } catch (error) {
    const normalized = normalizeIapError(error);
    console.error('[IAP] Failed to fetch subscriptions:', normalized);
    updateDiagnostics({
      step: 'getSubscriptions:error',
      lastError: normalized,
      lastSubscriptionsCount: 0,
    });
    addNote(`getSubscriptions error: ${JSON.stringify(normalized)}`);
    return [];
  }
}





export async function buySubscription(
  productId: string,
  offerToken?: string,
): Promise<Purchase | null> {
  if (!iapState.connected) {
    const err: NormalizedIapError = {
      code: 'NOT_CONNECTED',
      message: 'In-app purchases are not initialised.',
      isBilling: false,
    };
    console.warn('[IAP] buySubscription called while not connected');
    updateDiagnostics({ step: 'purchase:error', lastError: err });
    addNote('[buySubscription] called while not connected');
    return null;
  }

  const sku = productId;

  try {
    updateDiagnostics({ step: 'purchase:start', lastError: null });
    addNote(
      `requestSubscription sku=${sku} ${
        offerToken ? `offerToken=${offerToken}` : 'offerToken=none'
      }`,
    );
    console.log('[IAP] Requesting subscription for', sku, 'offerToken:', offerToken);

    // Expo IAP 2.7+ expects a `request` object for requestSubscription().
    // On Android, `request.skus` MUST be a non-empty array, otherwise it throws:
    // "Invalid request for Android. The `skus` property is required and must be a non-empty array."
    const request: any = {
      sku,
      skus: [sku],
    };

    if (Platform.OS === 'android') {
      // For Android subscriptions, subscriptionOffers is required but may be empty.
      request.subscriptionOffers =
        offerToken != null
          ? [{ sku, offerToken }]
          : [{ sku, offerToken: '' }];
    } else if (Platform.OS === 'ios' && offerToken) {
      // iOS ignores subscriptionOffers, but it's safe to pass for completeness.
      request.subscriptionOffers = [{ sku, offerToken }];
    }

    // NOTE:
    // requestSubscription is event-based. We do not rely on it returning a Purchase.
    await requestSubscription({ request });
    addNote('[buySubscription] requestSubscription completed without throwing');
    console.log('[IAP] requestSubscription returned, waiting for purchase to appear...');

    // Wait for Google Play to report the active subscription for this SKU.
    const purchase = await waitForActiveSubscription(sku);
    if (!purchase) {
      console.warn('[IAP] No active subscription found after waiting for purchase');
      updateDiagnostics({ step: 'purchase:timeout', lastError: null });
      addNote('[buySubscription] timeout waiting for purchase');
      return null;
    }

    // Acknowledge / finish the transaction so Google Play does not treat it as pending.
    const finalized = await finalize(purchase);
    if (!finalized) {
      console.warn('[IAP] finalize() returned false for purchase', purchase);
      addNote('[buySubscription] finalize() returned false');
      updateDiagnostics({
        step: 'purchase:finalizeError',
        lastError: {
          code: 'FINALIZE_FAILED',
          message: 'Failed to finalise subscription purchase.',
          isBilling: false,
        },
      });
      return null;
    }

    console.log('[IAP] Subscription purchase completed and finalised');
    updateDiagnostics({ step: 'purchase:success', lastError: null });
    return purchase;
  } catch (error) {
    const normalized = normalizeIapError(error);
    console.warn('[IAP] Subscription purchase failed:', normalized);
    updateDiagnostics({ step: 'purchase:error', lastError: normalized });
    addNote(`[buySubscription] error: ${JSON.stringify(normalized)}`);
    return null;
  }
}
  const sku = productId;

  try {
    updateDiagnostics({ step: 'purchase:start', lastError: null });
    addNote(
      `requestSubscription sku=${sku} ${
        offerToken ? `offerToken=${offerToken}` : 'offerToken=none'
      }`,
    );
    console.log('[IAP] Requesting subscription for', sku, 'offerToken:', offerToken);

    const options: any = {
      sku,
    };

    if (Platform.OS === 'android' && offerToken) {
      options.subscriptionOffers = [{ sku, offerToken }];
    }

    // NOTE:
    // requestSubscription is event-based. We do not rely on it returning a Purchase.
    await requestSubscription(options);
    addNote('[buySubscription] requestSubscription completed without throwing');
    console.log('[IAP] requestSubscription returned, waiting for purchase to appear...');

    // Wait for Google Play to report the active subscription for this SKU.
    const purchase = await waitForActiveSubscription(sku);
    if (!purchase) {
      console.warn('[IAP] No active subscription found after waiting for purchase');
      updateDiagnostics({ step: 'purchase:timeout', lastError: null });
      addNote('[buySubscription] timeout waiting for purchase');
      return null;
    }

    // Acknowledge / finish the transaction so Google Play does not treat it as pending.
    const finalized = await finalize(purchase);
    if (!finalized) {
      console.warn('[IAP] finalize() returned false for purchase', purchase);
      addNote('[buySubscription] finalize() returned false');
      updateDiagnostics({
        step: 'purchase:finalizeError',
        lastError: {
          code: 'FINALIZE_FAILED',
          message: 'Failed to finalise subscription purchase.',
          isBilling: false,
        },
      });
      return null;
    }

    console.log('[IAP] Subscription purchase completed and finalised');
    updateDiagnostics({ step: 'purchase:success', lastError: null });
    return purchase;
  } catch (error) {
    const normalized = normalizeIapError(error);
    console.warn('[IAP] Subscription purchase failed:', normalized);
    updateDiagnostics({ step: 'purchase:error', lastError: normalized });
    addNote(`[buySubscription] error: ${JSON.stringify(normalized)}`);
    return null;
  }
}

