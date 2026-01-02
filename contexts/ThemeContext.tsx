import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useEffect, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColorScheme } from "react-native";

const THEME_STORAGE_KEY = "novabox_theme";
const ACCENT_STORAGE_KEY = "novabox_accent_color";

export type ThemeMode = "light" | "dark" | "system";
export type AccentColor = "blue" | "purple" | "green" | "orange" | "red";

export interface ThemeColors {
  background: string;
  card: string;
  text: string;
  textSecondary: string;
  border: string;
  primary: string;
  gradient: {
    start: string;
    end: string;
  };
  statusBar: "light" | "dark";
}

const lightColors: Omit<ThemeColors, "primary" | "gradient" | "statusBar"> = {
  background: "#F5F7FA",
  card: "#FFFFFF",
  text: "#1A1A1A",
  textSecondary: "#6B7280",
  border: "#E5E7EB",
};

const darkColors: Omit<ThemeColors, "primary" | "gradient" | "statusBar"> = {
  background: "#020617",
  card: "#0f172a",
  text: "#e5e7eb",
  textSecondary: "#9ca3af",
  border: "rgba(148,163,184,0.15)",
};

const accentColors: Record<AccentColor, { primary: string; gradient: { start: string; end: string } }> = {
  blue: {
    primary: "#3B82F6",
    gradient: { start: "#3B82F6", end: "#1D4ED8" },
  },
  purple: {
    primary: "#A855F7",
    gradient: { start: "#A855F7", end: "#7C3AED" },
  },
  green: {
    primary: "#10B981",
    gradient: { start: "#10B981", end: "#059669" },
  },
  orange: {
    primary: "#F97316",
    gradient: { start: "#F97316", end: "#EA580C" },
  },
  red: {
    primary: "#EF4444",
    gradient: { start: "#EF4444", end: "#DC2626" },
  },
};

export const [ThemeProvider, useTheme] = createContextHook(() => {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [accentColor, setAccentColor] = useState<AccentColor>("blue");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadThemeSettings = async () => {
      try {
        const [savedTheme, savedAccent] = await Promise.all([
          AsyncStorage.getItem(THEME_STORAGE_KEY),
          AsyncStorage.getItem(ACCENT_STORAGE_KEY),
        ]);

        if (savedTheme && (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system")) {
          setThemeMode(savedTheme);
        }

        if (savedAccent && accentColors[savedAccent as AccentColor]) {
          setAccentColor(savedAccent as AccentColor);
        }
      } catch (error) {
        console.error("Failed to load theme settings:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadThemeSettings();
  }, []);

  const updateThemeMode = useCallback(async (mode: ThemeMode) => {
    try {
      setThemeMode(mode);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
      console.log("Theme mode updated:", mode);
    } catch (error) {
      console.error("Failed to save theme mode:", error);
    }
  }, []);

  const updateAccentColor = useCallback(async (color: AccentColor) => {
    try {
      setAccentColor(color);
      await AsyncStorage.setItem(ACCENT_STORAGE_KEY, color);
      console.log("Accent color updated:", color);
    } catch (error) {
      console.error("Failed to save accent color:", error);
    }
  }, []);

  const activeTheme = useMemo((): "light" | "dark" => {
    if (themeMode === "system") {
      return systemColorScheme === "dark" ? "dark" : "light";
    }
    return themeMode;
  }, [themeMode, systemColorScheme]);

  const colors = useMemo((): ThemeColors => {
    const baseColors = activeTheme === "dark" ? darkColors : lightColors;
    const accent = accentColors[accentColor];

    return {
      ...baseColors,
      primary: accent.primary,
      gradient: accent.gradient,
      statusBar: activeTheme === "dark" ? "light" : "dark",
    };
  }, [activeTheme, accentColor]);

  return useMemo(
    () => ({
      themeMode,
      accentColor,
      activeTheme,
      colors,
      isLoading,
      updateThemeMode,
      updateAccentColor,
    }),
    [themeMode, accentColor, activeTheme, colors, isLoading, updateThemeMode, updateAccentColor]
  );
});

export function useThemeColor() {
  const { colors } = useTheme();
  return colors;
}
