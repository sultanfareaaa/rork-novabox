import React, { useState } from "react";
import { StyleSheet, View, ActivityIndicator } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { AD_UNITS } from "@/services/ads/adUnits";

const BANNER_HEIGHT = 50;

interface AppBannerProps {
  isPremium?: boolean;
}

export const AppBanner = React.memo(function AppBanner({ isPremium }: AppBannerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (isPremium) {
    return null;
  }

  return (
    <View style={styles.container}>
      {isLoading && !hasError && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#999" />
        </View>
      )}
      <BannerAd
        unitId={AD_UNITS.BANNER}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: false,
        }}
        onAdLoaded={() => {
          console.log("[Banner] Ad loaded");
          setIsLoading(false);
          setHasError(false);
        }}
        onAdFailedToLoad={(error) => {
          console.log("[Banner] Ad failed to load:", error);
          setIsLoading(false);
          setHasError(true);
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    minHeight: BANNER_HEIGHT,
  },
  loadingContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },
});
