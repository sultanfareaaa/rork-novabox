import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";

const STORAGE_KEY = "novabox:adFreeUntil";

/**
 * (اختياري) تفعيل فترة بدون إعلانات فتح التطبيق (App Open) بالدقائق.
 * تقدر تستدعيها لو حبيت في المستقبل، حالياً مافي كود يستخدمها.
 */
export async function activateAdFreeForMinutes(
  minutes: number
): Promise<void> {
  try {
    const ms = minutes * 60_000;
    const until = Date.now() + ms;
    await AsyncStorage.setItem(STORAGE_KEY, String(until));
  } catch (error) {
    console.warn("[AdFree] Failed to store ad-free timestamp", error);
  }
}

/**
 * ترجع true لو المستخدم حالياً داخل فترة ad-free (حسب التخزين).
 * لو انتهت المدة تنظف القيمة وتعيد false.
 */
export async function isAdFreeNow(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    const until = parseInt(raw, 10);
    if (Number.isNaN(until)) return false;

    if (until <= Date.now()) {
      // expired → نزوّلها
      await AsyncStorage.removeItem(STORAGE_KEY);
      return false;
    }

    return true;
  } catch (error) {
    console.warn("[AdFree] Failed to read ad-free timestamp", error);
    return false;
  }
}

/**
 * تنظيف أي حالة ad-free محفوظة.
 */
export async function clearAdFree(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("[AdFree] Failed to clear ad-free flag", error);
  }
}

/**
 * دوال وهمية (stubs) عشان لو في أي مكان قديم يستورد useAdFree أو AdFreeProvider
 * ما يطيّح الـ build. ما تسوي أي منطق حقيقي، بس ترجع قيم ثابتة.
 */

type AdFreeHookValue = {
  adFreeActive: boolean;
  boostUntil: number | null;
  setBoostUntil: (value: number | null) => void;
};

export function useAdFree(): AdFreeHookValue {
  return {
    adFreeActive: false,
    boostUntil: null,
    setBoostUntil: () => {
      // no-op
    },
  };
}

// Provider بسيط يرجّع children بدون JSX (باستخدام React.createElement)
type AdFreeProviderProps = {
  children: React.ReactNode;
};

export const AdFreeProvider: React.FC<AdFreeProviderProps> = ({ children }) => {
  return React.createElement(React.Fragment, null, children);
};
