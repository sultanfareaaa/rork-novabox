import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";

interface VideoAdOverlayProps {
  onComplete: () => void;
}

export default function VideoAdOverlay({ onComplete }: VideoAdOverlayProps) {
  const [countdown, setCountdown] = useState<number>(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#FFFFFF" />
      <Text style={styles.loadingText}>Loading...</Text>
      <Text style={styles.countdownText}>{countdown}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  loadingText: {
    fontSize: 18,
    color: "#FFFFFF",
    marginTop: 16,
    fontWeight: "600" as const,
  },
  countdownText: {
    fontSize: 48,
    color: "#FFFFFF",
    marginTop: 24,
    fontWeight: "700" as const,
  },
});
