// RORK: Updated logo to use app icon instead of emoji
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import colors from "@/constants/colors";

const { width } = Dimensions.get("window");

export default function OnboardingScreen() {
  const router = useRouter();

  const handleGetStarted = async () => {
    try {
      await AsyncStorage.setItem("novabox/onboarding_done", "1");
      router.replace("/auth");
    } catch (error) {
      console.error("Error saving onboarding status:", error);
      router.replace("/auth");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.backgroundShapeContainer}>
        <View style={[styles.backgroundShape, styles.backgroundShape1]} />
        <View style={[styles.backgroundShape, styles.backgroundShape2]} />
      </View>

      <View style={styles.container}>
        <View style={styles.content}>
          <LinearGradient
            colors={[colors.gradient.start, colors.gradient.end]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoContainer}
          >
            <Image
              source={require("@/assets/images/icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </LinearGradient>

          <View style={styles.textContainer}>
            <Text style={styles.brandName}>NovaBox</Text>
            <Text style={styles.tagline}>Your Smart Cloud Storage</Text>
            <View style={styles.featuresContainer}>
              <Text style={styles.featureText}>✓ Secure cloud backup</Text>
              <Text style={styles.featureText}>✓ Access anywhere</Text>
              <Text style={styles.featureText}>✓ Easy file sharing</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.getStartedButtonContainer}
          onPress={handleGetStarted}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={[colors.gradient.start, colors.gradient.end]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.getStartedButton}
          >
            <Text style={styles.getStartedButtonText}>Get Started</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  backgroundShapeContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  backgroundShape: {
    position: "absolute",
    borderRadius: 9999,
    opacity: 0.08,
  },
  backgroundShape1: {
    width: 400,
    height: 400,
    backgroundColor: colors.gradient.start,
    top: -200,
    right: -150,
  },
  backgroundShape2: {
    width: 350,
    height: 350,
    backgroundColor: colors.gradient.end,
    bottom: -100,
    left: -150,
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logoContainer: {
    width: 180,
    height: 180,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 12,
  },
  logo: {
    width: 140,
    height: 140,
  },
  textContainer: {
    alignItems: "center",
    paddingHorizontal: 20,
  },
  brandName: {
    fontSize: 48,
    fontWeight: "900" as const,
    color: "#1A1A1A",
    marginBottom: 12,
    textAlign: "center",
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 18,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 26,
    fontWeight: "500" as const,
    maxWidth: width - 80,
    marginBottom: 32,
  },
  featuresContainer: {
    alignItems: "flex-start",
    gap: 12,
    marginTop: 8,
  },
  featureText: {
    fontSize: 16,
    color: "#374151",
    fontWeight: "600" as const,
  },
  getStartedButtonContainer: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 32,
  },
  getStartedButton: {
    paddingVertical: 20,
    paddingHorizontal: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  getStartedButtonText: {
    fontSize: 18,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
});
