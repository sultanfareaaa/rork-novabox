import React, { useState } from "react";
import { StyleSheet, View, ActivityIndicator, Text } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { AD_UNITS } from "@/services/ads/adUnits";

interface AppBannerProps {
  isPremium?: boolean;
}

export const AppBanner = React.memo(function AppBanner({
  isPremium,
}: AppBannerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // No ads for premium users
  if (isPremium) return null;

  return (
    <View style={styles.container}>
      {isLoading && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="small" />
        </View>
      )}

      {/* If the ad failed, show a small placeholder text instead of hiding everything */}
      {!isLoading && hasError && (
        <Text style={styles.placeholderText}>Ad failed to load.</Text>
      )}

      {/* Only render the BannerAd when we don't have an error */}
      {!hasError && (
        <BannerAd
          unitId={AD_UNITS.BANNER}
          size={BannerAdSize.BANNER}
          onAdLoaded={() => {
            setIsLoading(false);
            setHasError(false);
          }}
          onAdFailedToLoad={(error) => {
            console.warn("[AppBanner] Failed to load banner ad", error);
            setIsLoading(false);
            setHasError(true);
          }}
          requestOptions={{
            requestNonPersonalizedAdsOnly: false,
          }}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: "100%",
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    overflow: "hidden",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: {
    fontSize: 12,
    opacity: 0.6,
  },
});

export default AppBanner;
