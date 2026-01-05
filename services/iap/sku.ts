export const ANDROID_SUBS_SKUS = [
  "novabox_premium_monthly",
  "novabox_premium_yearly"
] as const;

export type AndroidSubsSku = typeof ANDROID_SUBS_SKUS[number];
