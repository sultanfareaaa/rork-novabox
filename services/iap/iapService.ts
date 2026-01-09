import {
  initConnection,
  endConnection,
  fetchProducts,
  requestPurchase,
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
// why Google Play Billing / subscription purchase might fail, for debugging purposes.
interface IapDiagnostics {
  step: string;
  notes: string[];
  lastError: NormalizedIapError | null;
  lastSubscriptionsCount: number;
}
const initialDiagnostics: IapDiagnostics = {
  step: 'uninitialized',
  notes: [],
  lastError: null,
  lastSubscriptionsCount: 0,
};
let iapDiagnostics: IapDiagnostics = { ...initialDiagnostics };

function updateDiagnostics(update: Partial<IapDiagnostics>) {
  iapDiagnostics = { ...iapDiagnostics, ...update };
}

function addNote(note: string) {
  iapDiagnostics.notes.push(note);
}

interface NormalizedIapError {
  code: string;
  message: string;
  isBilling: boolean;
}

// -----------------------------
// IAP State
// -----------------------------
interface IapState {
  connected: boolean;
  products: Subscription[];
  purchaseInProgress: boolean;
}
const iapState: IapState = {
  connected: false,
  products: [],
  purchaseInProgress: false,
};

// -----------------------------
// Public API
// -----------------------------

/**
 * Initializes the in-app purchase connection.
 */
export async function initIAP(): Promise<boolean> {
  try {
    await initConnection();
    iapState.connected = true;
    updateDiagnostics({ step: 'init:ok', lastError: null });
    console.log('[IAP] Connection initialized');
    return true;
  } catch (error) {
    const err: NormalizedIapError = {
      code: 'INIT_ERROR',
      message: (error as Error).message,
      isBilling: true,
    };
    iapState.connected = false;
    updateDiagnostics({ step: 'init:error', lastError: err });
    console.warn('[IAP] initConnection failed:', error);
    return false;
  }
}

/**
 * Ends the in-app purchase connection.
 */
export async function terminateIAP(): Promise<void> {
  try {
    await endConnection();
    iapState.connected = false;
    console.log('[IAP] Connection terminated');
  } catch {
    // It's okay if endConnection fails (e.g., if called when not connected).
  }
}

/**
 * Fetches available subscription products.
 */
export async function getSubscriptions(): Promise<Subscription[]> {
  if (!iapState.connected) {
    console.warn('[IAP] getSubscriptions called while not connected');
    return [];
  }
  try {
    updateDiagnostics({ step: 'getSubscriptions:start', lastError: null });
    console.log('[IAP] Fetching subscription products...');

    // Fetch subscription products for Android (with offers) or iOS.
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
    return (iapState.products = products);
  } catch (error) {
    const err: NormalizedIapError = {
      code: 'FETCH_ERROR',
      message: (error as Error).message,
      isBilling: true,
    };
    updateDiagnostics({ step: 'getSubscriptions:error', lastError: err });
    console.warn('[IAP] fetchProducts failed:', error);
    return [];
  }
}

/**
 * Initiates the purchase flow for a subscription.
 * @param productId The SKU of the subscription product to purchase.
 * @param offerToken (Optional) The Google Play offerToken for the subscription (if applicable).
 * @returns The purchase object if successful, or null if not.
 */
export async function buySubscription(
  productId: string,
  offerToken?: string,
): Promise<Purchase | null> {
  if (!iapState.connected) {
    const err: NormalizedIapError = {
      code: 'NOT_CONNECTED',
      message: 'In-app purchases are not initialized.',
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
      `requestPurchase sku=${sku} ${
        offerToken ? `offerToken=${offerToken}` : 'offerToken=none'
      }`,
    );
    console.log('[IAP] Requesting subscription for', sku, 'offerToken:', offerToken);

    const isAndroid = Platform.OS === 'android';

    const request: any = isAndroid
      ? {
          // Android: include SKUs and offerToken (if available) under 'request.android'
          request: {
            android: {
              skus: [sku],
              ...(offerToken ? { subscriptionOffers: [{ sku, offerToken }] } : {}),
            },
          },
          type: 'subs',
        }
      : {
          // iOS: include SKU under 'request.ios'
          request: {
            ios: {
              sku,
            },
          },
          type: 'subs',
        };

    // NOTE:
    // requestPurchase is event-based. We do not rely on it returning a Purchase.
    await requestPurchase(request);
    addNote('[buySubscription] requestPurchase completed without throwing');
    console.log('[IAP] requestPurchase returned, waiting for purchase to appear...');

    // Wait for the store to report the active subscription for this SKU.
    const purchase = await waitForActiveSubscription(sku);
    if (!purchase) {
      console.warn('[IAP] No active subscription found after waiting for purchase');
      updateDiagnostics({ step: 'purchase:timeout', lastError: null });
      return null;
    }

    updateDiagnostics({ step: 'purchase:success', lastError: null });
    console.log('[IAP] Subscription purchase successful:', purchase);

    // It's important to finish the transaction (especially for iOS).
    try {
      await finishTransaction({ purchase, isConsumable: false });
    } catch (finishErr) {
      // Log and ignore finish transaction errors to not disrupt the user flow.
      console.warn('[IAP] finishTransaction failed:', finishErr);
    }

    return purchase;
  } catch (error) {
    const err: NormalizedIapError = {
      code: (error as PurchaseError)?.code || 'PURCHASE_ERROR',
      message: (error as Error).message,
      isBilling: true,
    };
    updateDiagnostics({ step: 'purchase:error', lastError: err });
    console.warn('[IAP] Subscription purchase failed:', error);
    // Note: Depending on the error, you might want to handle cancellations or specific codes.
    return null;
  }
}

/**
 * Restores purchases (e.g., to handle subscription reinstatement).
 */
export async function restorePurchases(): Promise<void> {
  if (!iapState.connected) {
    console.warn('[IAP] restorePurchases called while not connected');
    return;
  }
  try {
    updateDiagnostics({ step: 'restore:start', lastError: null });
    const history = await getAvailablePurchases();
    console.log('[IAP] Available purchases:', history.length);
    // In this example, we assume only one subscription, so we take the first available purchase (if any).
    if (history.length > 0) {
      const latestPurchase = history[0];
      // You could validate or update app state with this purchase info.
      console.log('[IAP] Restored purchase:', latestPurchase.productId);
    }
    updateDiagnostics({ step: 'restore:success', lastError: null });
  } catch (error) {
    const err: NormalizedIapError = {
      code: 'RESTORE_ERROR',
      message: (error as Error).message,
      isBilling: true,
    };
    updateDiagnostics({ step: 'restore:error', lastError: err });
    console.warn('[IAP] restorePurchases failed:', error);
  }
}

/**
 * Returns the current diagnostics information for debugging.
 */
export function getIapDiagnostics(): IapDiagnostics {
  return iapDiagnostics;
}

// -----------------------------
// Internal helper
// -----------------------------

/**
 * Waits for an active subscription purchase to appear in the available purchases.
 * This polls the getAvailablePurchases() for a short time to capture the new purchase.
 */
async function waitForActiveSubscription(sku: string, timeoutMs = 10000): Promise<Purchase | null> {
  const pollInterval = 500;
  const maxAttempts = Math.ceil(timeoutMs / pollInterval);
  let attempt = 0;
  while (attempt < maxAttempts) {
    const availablePurchases = await getAvailablePurchases();
    const subscriptionPurchase = availablePurchases.find(
      (p) => (p as SubscriptionPurchase).productId === sku
    );
    if (subscriptionPurchase) {
      return subscriptionPurchase;
    }
    await new Promise((res) => setTimeout(res, pollInterval));
    attempt++;
  }
  return null;
}
