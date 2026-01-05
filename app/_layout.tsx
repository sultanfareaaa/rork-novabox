
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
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
  // ONLY for logged-in users (skip for logged-out users)
  useEffect(() => {
    if (Platform.OS === "web") {
      SplashScreen.hideAsync();
      return;
    }
    if (isPremiumLoading || isLoading) return;
    if (startupExecutedRef.current) return;

    startupExecutedRef.current = true;

    const runStartupFlow = async () => {
      // Skip startup gate for logged-out users
      if (!currentUser) {
        console.log("[Startup] User not logged in, hiding splash immediately");
        await SplashScreen.hideAsync();
        return;
      }

      if (isPremium) {
        console.log("[Startup] User is premium, skipping gate");
        await SplashScreen.hideAsync();
        return;
      }

      console.log("[Startup] Waiting 6.5 seconds with splash visible");
      await new Promise(resolve => setTimeout(resolve, 6500));
      console.log("[Startup] Splash time elapsed");

      try {
        const decision = await getNextPlacement("app_open");
        console.log("[Startup] Decision:", decision);

        if (decision === "ad") {
          const adShown = await showAppOpenAd();
          console.log("[Startup] Ad result:", adShown);
          await SplashScreen.hideAsync();
          if (!adShown) {
            console.log("[Startup] Ad failed, falling back to promo modal");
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
  }, [isPremium, isPremiumLoading, isLoading, currentUser]);

  // Auth guarding / routing
  useEffect(() => {
    if (isLoading) return;
    if (!initialUrlChecked) return;
    if (initialShareRef.current) {
      console.log('[Auth Guard] Skipping redirects during share startup window');
      return;
    }

    const currentPath = segments.join('/');
    const inAuthGroup = segments[0] === "auth";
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
