
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Platform } from "react-native";
import { StatusBar } from "expo-status-bar";

import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { FileProvider } from "@/contexts/FileContext";
import { AudioProvider } from "@/contexts/AudioContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { PremiumProvider, usePremium } from "@/contexts/PremiumContext";
import { useFilesSync } from "@/hooks/useFilesSync";
import { registerPushToken } from "@/lib/registerPushToken";
import { showAppOpenAd } from "@/services/ads/appOpen";
import { PremiumPromoModal } from "@/components/premium/PremiumPromoModal";
import { getNextPlacement } from "@/lib/adDecision";
import { isAdFreeNow } from "@/lib/adFree";

SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    // For iOS 15+ banners / list
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { currentUser, isLoading } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const { isSyncing } = useFilesSync();
  const { isPremium, isLoading: isPremiumLoading } = usePremium();
  const [showPromo, setShowPromo] = React.useState(false);
  const startupExecutedRef = React.useRef(false);
  const [initialUrlChecked, setInitialUrlChecked] = React.useState(false);
  const initialShareRef = React.useRef(false);

  // Register push token whenever user logs in
  useEffect(() => {
    if (currentUser?.id) {
      registerPushToken(currentUser.id);
    }
  }, [currentUser?.id]);

  // Check initial URL on startup to detect share routes
  useEffect(() => {
    const checkInitialUrl = async () => {
      try {
        const url = await Linking.getInitialURL();
        console.log('[InitialURL] getInitialURL:', url);
        
        if (url) {
          const parsed = Linking.parse(url);
          console.log('[InitialURL] Parsed path:', parsed.path, 'query:', parsed.queryParams);
          
          const path = parsed.path || '';
          const isShareRoute = 
            path === 'share' ||
            path.startsWith('share/') ||
            path.startsWith('s/') ||
            (path === 'share' && parsed.queryParams?.id);
          
          if (isShareRoute) {
            initialShareRef.current = true;
            setTimeout(() => {
              initialShareRef.current = false;
            }, 2500);
            console.log('[InitialURL] Share route detected, bypassing auth redirects for 2500ms');
          }
        }
      } catch (error) {
        console.error('[InitialURL] Error checking initial URL:', error);
      } finally {
        setInitialUrlChecked(true);
      }
    };
    
    checkInitialUrl();
  }, []);

  // TeraBox-like startup gate: 6.5-second splash then alternate between ad/promo
  useEffect(() => {
    if (Platform.OS === "web") {
      SplashScreen.hideAsync();
      return;
    }
    if (isPremiumLoading || isLoading) return;
    if (startupExecutedRef.current) return;

    startupExecutedRef.current = true;

    
const runStartupFlow = async () => {
      if (isPremium) {
        console.log("[Startup] User is premium, skipping gate");
        await SplashScreen.hideAsync();
        return;
      }

      const APP_OPEN_COOLDOWN_MS = 60 * 1000; // 1 minute between app-open placements
      const APP_OPEN_LAST_TS_KEY = "novabox/last_app_open_ad_at";

      console.log("[Startup] Waiting ~2.5 seconds with splash visible");
      await new Promise((resolve) => setTimeout(resolve, 2500));
      console.log("[Startup] Splash time elapsed");

      try {
        const now = Date.now();
        let canServePlacement = true;

        try {
          const lastTsRaw = await AsyncStorage.getItem(APP_OPEN_LAST_TS_KEY);
          if (lastTsRaw) {
            const lastTs = parseInt(lastTsRaw, 10);
            if (!Number.isNaN(lastTs)) {
              const diff = now - lastTs;
              if (diff < APP_OPEN_COOLDOWN_MS) {
                canServePlacement = false;
                console.log(
                  "[Startup] Skipping app_open placement, last shown",
                  (diff / 1000).toFixed(1),
                  "seconds ago"
                );
              }
            }
          }
        } catch (storageError) {
          console.warn("[Startup] Failed to read app open cooldown:", storageError);
        }

        if (!canServePlacement) {
          await SplashScreen.hideAsync();
          return;
        }

        // Rewarded "Ad-free boost" should only suppress app-open ads.
        // It must NOT affect banner/interstitial placements elsewhere.
        try {
          const adFreeActive = await isAdFreeNow();
          if (adFreeActive) {
            console.log("[Startup] Ad-free boost active -> skipping app_open ad");
            await SplashScreen.hideAsync();
            return;
          }
        } catch (e) {
          console.warn("[Startup] Failed to check ad-free state:", e);
        }

        const decision = await getNextPlacement("app_open");
        console.log("[Startup] Decision:", decision);

        
        if (decision === "ad") {
          const adShown = await showAppOpenAd();
          console.log("[Startup] Ad result:", adShown);
          try {
            await AsyncStorage.setItem(APP_OPEN_LAST_TS_KEY, String(Date.now()));
          } catch (setError) {
            console.warn("[Startup] Failed to persist app open timestamp:", setError);
          }
          await SplashScreen.hideAsync();
          if (!adShown) {
            console.log("[Startup] Ad failed or not shown, falling back to promo modal");
            setShowPromo(true);
          }
        } else {
          console.log("[Startup] Showing premium promo modal");
          await SplashScreen.hideAsync();
          setShowPromo(true);
        }
      } catch (error) {
        console.error("[Startup] Error in startup flow:", error);
        await SplashScreen.hideAsync();
        setShowPromo(true);
      }
    };


    runStartupFlow();
  }, [isPremium, isPremiumLoading, isLoading]);

  // Auth guarding / routing
  useEffect(() => {
    if (isLoading) return;
    if (!initialUrlChecked) return;
    if (initialShareRef.current) {
      console.log('[Auth Guard] Skipping redirects during share startup window');
      return;
    }

    const currentPath = segments.join('/');
    const inAuthGroup = segments[0] === "auth" || segments[0] === "forgot-password";
    const inOnboarding = segments[0] === "onboarding";
    const inShare = segments[0] === "share";
    const inPublicShare = segments[0] === "s";

    console.log('[Auth Guard] Current path:', currentPath, 'segments:', segments);

    // Public routes that don't require authentication
    if (inOnboarding || inShare || inPublicShare) {
      console.log('[Auth Guard] Public route detected, no redirect. Route:', segments[0]);
      return;
    }

    if (!currentUser && !inAuthGroup) {
      console.log('[Auth Guard] No user and not in auth, redirecting to /auth');
      router.replace("/auth");
    } else if (currentUser && inAuthGroup) {
      console.log('[Auth Guard] User logged in and in auth, redirecting to home');
      router.replace("/(drawer)/(tabs)/home");
    }
  }, [currentUser, isLoading, segments, router, initialUrlChecked]);

  if (isLoading) {
    return null;
  }

  return (
    <>
      <StatusBar style={colors.statusBar === "dark" ? "dark" : "light"} />
      <PremiumPromoModal visible={showPromo} onClose={() => setShowPromo(false)} />
      <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen
        name="(drawer)"
        options={{
          headerShown: false,
          animation: isSyncing ? "none" : "default",
        }}
      />
      <Stack.Screen name="video-player" options={{ title: "Video Player" }} />
      <Stack.Screen name="file-details" options={{ title: "File Details" }} />
      <Stack.Screen name="share/[fileId]" options={{ title: "Shared File" }} />
      <Stack.Screen name="s/[shareCode]" options={{ title: "Shared File" }} />
      <Stack.Screen name="about" options={{ title: "About NovaBox" }} />
      <Stack.Screen name="premium" options={{ title: "Premium" }} />
      <Stack.Screen
        name="music-player"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mobileAds = require('react-native-google-mobile-ads').default;
        mobileAds()
          .initialize()
          .then(() => {
            console.log('[AdMob] Mobile Ads initialized');
          })
          .catch((error: Error) => {
            console.error('[AdMob] Initialization failed:', error);
          });
      } catch {
        console.log('[AdMob] Package not available in Expo Go. Will work in EAS builds.');
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <PremiumProvider>
            <AuthProvider>
              <FileProvider>
                <AudioProvider>
                  <GestureHandlerRootView>
                    <RootLayoutNav />
                  </GestureHandlerRootView>
                </AudioProvider>
              </FileProvider>
            </AuthProvider>
          </PremiumProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
