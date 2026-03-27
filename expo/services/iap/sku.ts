export const ANDROID_SUBS_SKUS = [
  "novabox_monthly",
  "novabox_yearly"
] as const;

export type AndroidSubsSku = typeof ANDROID_SUBS_SKUS[number];
