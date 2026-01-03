import { Tabs, usePathname } from "expo-router";
import React from "react";
import { View, StyleSheet } from "react-native";
import CustomTabBar from "@/components/CustomTabBar";
import { AppBanner } from "@/components/ads/AppBanner";
import { usePremium } from "@/contexts/PremiumContext";
import { useBannerAnchor } from "@/contexts/BannerAnchorContext";

const BANNER_HEIGHT = 60;

export default function TabLayout() {
  const { isPremium } = usePremium();
  const pathname = usePathname();
  const { bannerTopInWindow } = useBannerAnchor();
  
  const isHomeScreen = pathname === "/" || pathname === "/home";
  const shouldShowBanner = !isPremium && isHomeScreen && bannerTopInWindow !== null;

  return (
    <View style={styles.container}>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          lazy: false,
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            lazy: false,
          }}
        />
        <Tabs.Screen name="photos" />
        <Tabs.Screen name="upload" />
        <Tabs.Screen name="videos" />
        <Tabs.Screen name="files" />
      </Tabs>
      
      {!isPremium && (
        <View 
          style={[
            styles.bannerHost,
            { top: bannerTopInWindow ?? 0 },
            !shouldShowBanner && styles.bannerHidden
          ]} 
          pointerEvents={shouldShowBanner ? "auto" : "none"}
        >
          <AppBanner isPremium={false} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bannerHost: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    minHeight: BANNER_HEIGHT,
  },
  bannerHidden: {
    opacity: 0,
  },
});
