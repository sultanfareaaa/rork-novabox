
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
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
import { BannerAnchorProvider } from "@/contexts/BannerAnchorContext";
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
  const initialLinkHandledRef = React.useRef(false);
  const isPublicShareRouteRef = React.useRef(false);

  // Register push token whenever user logs in
  useEffect(() => {
    if (currentUser?.id) {
      registerPushToken(currentUser.id);
    }
  }, [currentUser?.id]);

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
  }, [isPremium, isPremiumLoading, isLoading]);

  // Handle initial deep link FIRST (race-proof)
  useEffect(() => {
    const checkInitialURL = async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        console.log("[Initial Link] Processing:", initialUrl);
        const url = Linking.parse(initialUrl);
        
        // Check if this is a public share route
        const isShareRoute = 
          url.path?.includes("/share") || 
          url.path?.startsWith("share/") ||
          url.queryParams?.id ||
          url.path?.includes("/s/") ||
          url.path?.startsWith("s/");
        
        if (isShareRoute) {
          console.log("[Initial Link] Detected public share route, preventing auth redirect");
          isPublicShareRouteRef.current = true;
        }
      }
      initialLinkHandledRef.current = true;
    };
    
    checkInitialURL();
  }, []);

  // Handle deep links (share links)
  useEffect(() => {
    const handleDeepLink = (event: { url: string }) => {
      console.log("[Deep Link] Received:", event.url);
      const url = Linking.parse(event.url);

      let fileId: string | null = null;
      let shareCode: string | null = null;

      // First priority: Check query params for id=<uuid>
      if (url.queryParams?.id) {
        fileId = Array.isArray(url.queryParams.id) ? url.queryParams.id[0] : url.queryParams.id;
        console.log("[Deep Link] Extracted fileId from query param:", fileId);
      }

      // Second priority: Check path-based share links: share/<uuid> or /share/<uuid>
      if (!fileId && url.path) {
        if (url.path.startsWith("share/")) {
          fileId = url.path.replace("share/", "").split('?')[0].split('&')[0];
          console.log("[Deep Link] Extracted fileId from path (share/):", fileId);
        } else if (url.path.startsWith("/share/")) {
          fileId = url.path.replace("/share/", "").split('?')[0].split('&')[0];
          console.log("[Deep Link] Extracted fileId from path (/share/):", fileId);
        } else if (url.path.startsWith("s/")) {
          shareCode = url.path.replace("s/", "").split('?')[0].split('&')[0];
          console.log("[Deep Link] Extracted shareCode from path (s/):", shareCode);
        } else if (url.path.startsWith("/s/")) {
          shareCode = url.path.replace("/s/", "").split('?')[0].split('&')[0];
          console.log("[Deep Link] Extracted shareCode from path (/s/):", shareCode);
        }
      }

      if (fileId) {
        console.log("[Deep Link] Navigating to shared file:", fileId);
        router.push({
          pathname: "/share/[fileId]",
          params: { fileId },
        });
      } else if (shareCode) {
        console.log("[Deep Link] Navigating to public share:", shareCode);
        router.push({
          pathname: "/s/[shareCode]",
          params: { shareCode },
        });
      } else {
        console.log("[Deep Link] No fileId or shareCode found in URL:", event.url);
      }
    };

    const getInitialURL = async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        console.log("[Deep Link] Initial URL:", initialUrl);
        handleDeepLink({ url: initialUrl });
      }
    };

    getInitialURL();

    const subscription = Linking.addEventListener("url", handleDeepLink);
    return () => {
      subscription.remove();
    };
  }, [router]);

  // Auth guarding / routing (race-proof: wait for initial link check)
  useEffect(() => {
    if (isLoading) return;
    
    // CRITICAL: Wait for initial link check to complete
    if (!initialLinkHandledRef.current) {
      console.log('[Auth Guard] Waiting for initial link check...');
      return;
    }
    
    // If initial URL was a public share route, skip auth redirect entirely
    if (isPublicShareRouteRef.current) {
      console.log('[Auth Guard] Initial link was public share, skipping auth redirect');
      // Reset after first check so normal navigation can work
      // But keep it true long enough for the route to stabilize
      setTimeout(() => {
        isPublicShareRouteRef.current = false;
      }, 2000);
      return;
    }

    const inAuthGroup = segments[0] === "auth";
    const inOnboarding = segments[0] === "onboarding";
    const inShare = segments[0] === "share";
    const inPublicShare = segments[0] === "s";

    // Public routes that don't require authentication
    if (inOnboarding || inShare || inPublicShare) {
      console.log('[Auth Guard] User on public route, skipping auth check:', segments[0]);
      return;
    }

    if (!currentUser && !inAuthGroup) {
      console.log('[Auth Guard] No user and not in auth, redirecting to /auth');
      router.replace("/auth");
    } else if (currentUser && inAuthGroup) {
      console.log('[Auth Guard] User logged in and in auth, redirecting to home');
      router.replace("/(drawer)/(tabs)/home");
    }
  }, [currentUser, isLoading, segments, router]);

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
            <BannerAnchorProvider>
              <AuthProvider>
                <FileProvider>
                  <AudioProvider>
                    <GestureHandlerRootView>
                      <RootLayoutNav />
                    </GestureHandlerRootView>
                  </AudioProvider>
                </FileProvider>
              </AuthProvider>
            </BannerAnchorProvider>
          </PremiumProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
