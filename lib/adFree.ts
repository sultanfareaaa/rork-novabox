import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "novabox:adFreeUntil";
export const AD_FREE_BOOST_MINUTES = 3;

type AdFreeContextValue = {
  adFreeActive: boolean;
  boostUntil: number | null;
  setBoostUntil: (timestamp: number | null) => void;
};

const AdFreeContext = createContext<AdFreeContextValue | undefined>(undefined);

type Props = {
  children: React.ReactNode;
};

export const AdFreeProvider = ({ children }: Props) => {
  const [boostUntil, setBoostUntilState] = useState<number | null>(null);

  // تحميل القيمة المخزنة (لو في شيء قديم من التجارب السابقة عادي يُتجاهل لو منتهي)
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = parseInt(stored, 10);
          if (!Number.isNaN(parsed)) {
            setBoostUntilState(parsed);
          }
        }
      } catch (error) {
        console.warn("[AdFree] Failed to load state", error);
      }
    })();
  }, []);

  const setBoostUntil = useCallback((timestamp: number | null) => {
    setBoostUntilState(timestamp);

    if (timestamp && timestamp > Date.now()) {
      AsyncStorage.setItem(STORAGE_KEY, String(timestamp)).catch((error) => {
        console.warn("[AdFree] Failed to save state", error);
      });
    } else {
      AsyncStorage.removeItem(STORAGE_KEY).catch((error) => {
        console.warn("[AdFree] Failed to clear state", error);
      });
    }
  }, []);

  const adFreeActive = !!(boostUntil && boostUntil > Date.now());

  const value: AdFreeContextValue = {
    adFreeActive,
    boostUntil,
    setBoostUntil,
  };

  return (
    <AdFreeContext.Provider value={value}>{children}</AdFreeContext.Provider>
  );
};

export const useAdFree = (): AdFreeContextValue => {
  const ctx = useContext(AdFreeContext);
  if (!ctx) {
    throw new Error("useAdFree must be used inside AdFreeProvider");
  }
  return ctx;
};
