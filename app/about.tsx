import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Cloud, Zap, Shield, Layers } from "lucide-react-native";
import colors from "@/constants/colors";

export default function AboutScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerSection}>
          <LinearGradient
            colors={[colors.gradient.start, colors.gradient.end]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoGradient}
          >
            <Text style={styles.logoEmoji}>📦</Text>
          </LinearGradient>
          <Text style={styles.appName}>NovaBox</Text>
          <Text style={styles.tagline}>Smart Cloud Storage</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconCircle}>
              <Layers color={colors.primary} size={20} />
            </View>
            <Text style={styles.cardTitle}>Version</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Build</Text>
            <Text style={styles.infoValue}>Beta</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconCircle}>
              <Shield color={colors.primary} size={20} />
            </View>
            <Text style={styles.cardTitle}>About</Text>
          </View>
          <Text style={styles.descriptionText}>
            NovaBox is a personal cloud storage app that lets you upload, organize, and stream
            your files securely from anywhere. With seamless sync across devices and intelligent
            file management, your content is always at your fingertips.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardIconCircle}>
              <Zap color={colors.primary} size={20} />
            </View>
            <Text style={styles.cardTitle}>Features</Text>
          </View>

          <View style={styles.featureRow}>
            <LinearGradient
              colors={[colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.featureIconGradient}
            >
              <Cloud color="#FFFFFF" size={24} />
            </LinearGradient>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Cloud Storage</Text>
              <Text style={styles.featureDescription}>
                Securely store and access your files from anywhere
              </Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <LinearGradient
              colors={[colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.featureIconGradient}
            >
              <Zap color="#FFFFFF" size={24} />
            </LinearGradient>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Fast Sync</Text>
              <Text style={styles.featureDescription}>
                Automatic sync keeps your files up to date across all devices
              </Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <LinearGradient
              colors={[colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.featureIconGradient}
            >
              <Shield color="#FFFFFF" size={24} />
            </LinearGradient>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Smart Organization</Text>
              <Text style={styles.featureDescription}>
                Intelligent categorization and powerful search
              </Text>
            </View>
          </View>
        </View>

        <LinearGradient
          colors={[colors.gradient.start, colors.gradient.end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.footerCard}
        >
          <Text style={styles.poweredByText}>Powered by</Text>
          <Text style={styles.techStackText}>Expo • React Native • Supabase</Text>
          <View style={styles.betaTagContainer}>
            <View style={styles.betaTag}>
              <Text style={styles.betaText}>BETA VERSION</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 24,
  },
  headerSection: {
    alignItems: "center",
    marginBottom: 32,
    paddingVertical: 24,
  },
  logoGradient: {
    width: 120,
    height: 120,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  logoEmoji: {
    fontSize: 64,
  },
  appName: {
    fontSize: 40,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  tagline: {
    fontSize: 18,
    color: "#6B7280",
    fontWeight: "600" as const,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 12,
  },
  cardIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: "800" as const,
    color: "#1A1A1A",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  infoLabel: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "600" as const,
  },
  infoValue: {
    fontSize: 15,
    color: "#1A1A1A",
    fontWeight: "700" as const,
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 10,
  },
  descriptionText: {
    fontSize: 15,
    lineHeight: 24,
    color: "#4B5563",
    fontWeight: "500" as const,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  featureIconGradient: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  featureContent: {
    flex: 1,
    paddingTop: 4,
  },
  featureTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 6,
  },
  featureDescription: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
    fontWeight: "500" as const,
  },
  footerCard: {
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    marginBottom: 16,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  poweredByText: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 8,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
  },
  techStackText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    marginBottom: 20,
  },
  betaTagContainer: {
    marginTop: 4,
  },
  betaTag: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  betaText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontWeight: "800" as const,
    letterSpacing: 1.5,
  },
  bottomSpacer: {
    height: 20,
  },
});
