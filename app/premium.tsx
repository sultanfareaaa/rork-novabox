import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { usePremium } from "@/contexts/PremiumContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Crown, Check, Sparkles, Zap, Shield, X } from "lucide-react-native";

const BENEFITS = [
  {
    icon: X,
    title: "Remove Ads",
    description: "Enjoy ad-free experience",
  },
  {
    icon: Zap,
    title: "Faster Performance",
    description: "Optimized app experience",
  },
  {
    icon: Shield,
    title: "Priority Support",
    description: "Get help when you need it",
  },
  {
    icon: Sparkles,
    title: "Better Experience",
    description: "Access premium features",
  },
];

export default function PremiumScreen() {
  const { isPremium, setPremium } = usePremium();
  const { colors: themeColors } = useTheme();

  const handleUpgrade = () => {
    console.log("[Premium] Upgrade pressed (stub)");
  };

  const handleRestore = () => {
    console.log("[Premium] Restore pressed (stub)");
  };

  const handleDevToggle = () => {
    setPremium(!isPremium);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Premium",
          headerStyle: {
            backgroundColor: themeColors.primary,
          },
          headerTintColor: "#FFFFFF",
          headerTitleStyle: {
            fontWeight: "700" as const,
            fontSize: 18,
          },
        }}
      />
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          <LinearGradient
            colors={[themeColors.gradient.start, themeColors.gradient.end]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.crownContainer}>
              <Crown color="#FFFFFF" size={64} strokeWidth={2} />
            </View>
            <Text style={styles.heroTitle}>NovaBox Premium</Text>
            <Text style={styles.heroSubtitle}>
              {isPremium ? "You're Premium!" : "Unlock the full experience"}
            </Text>
          </LinearGradient>

          <View style={styles.benefitsSection}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              Premium Benefits
            </Text>
            {BENEFITS.map((benefit, index) => {
              const Icon = benefit.icon;
              return (
                <View
                  key={index}
                  style={[
                    styles.benefitCard,
                    { backgroundColor: themeColors.card, borderColor: themeColors.border },
                  ]}
                >
                  <View style={[styles.benefitIconCircle, { backgroundColor: themeColors.primary + "20" }]}>
                    <Icon color={themeColors.primary} size={24} />
                  </View>
                  <View style={styles.benefitTextContainer}>
                    <Text style={[styles.benefitTitle, { color: themeColors.text }]}>
                      {benefit.title}
                    </Text>
                    <Text style={[styles.benefitDescription, { color: themeColors.textSecondary }]}>
                      {benefit.description}
                    </Text>
                  </View>
                  <View style={[styles.checkCircle, { backgroundColor: themeColors.primary }]}>
                    <Check color="#FFFFFF" size={18} strokeWidth={3} />
                  </View>
                </View>
              );
            })}
          </View>

          {!isPremium && (
            <View style={styles.actionsSection}>
              <TouchableOpacity
                style={[styles.upgradeButtonContainer, { shadowColor: themeColors.primary }]}
                onPress={handleUpgrade}
                testID="upgrade-button"
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={[themeColors.gradient.start, themeColors.gradient.end]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.upgradeButton}
                >
                  <Crown color="#FFFFFF" size={22} strokeWidth={2.5} />
                  <Text style={styles.upgradeButtonText}>Upgrade to Premium</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.restoreButton,
                  { backgroundColor: themeColors.card, borderColor: themeColors.border },
                ]}
                onPress={handleRestore}
                testID="restore-button"
                activeOpacity={0.7}
              >
                <Text style={[styles.restoreButtonText, { color: themeColors.text }]}>
                  Restore Purchase
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {__DEV__ && (
            <View style={styles.devSection}>
              <Text style={[styles.devTitle, { color: themeColors.textSecondary }]}>
                DEV MODE
              </Text>
              <TouchableOpacity
                style={[
                  styles.devToggleButton,
                  { 
                    backgroundColor: isPremium ? "#10B981" : themeColors.card,
                    borderColor: isPremium ? "#10B981" : themeColors.border,
                  },
                ]}
                onPress={handleDevToggle}
                testID="dev-toggle-premium"
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.devToggleText,
                    { color: isPremium ? "#FFFFFF" : themeColors.text },
                  ]}
                >
                  {isPremium ? "✓ Premium Active" : "Toggle Premium"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  heroCard: {
    borderRadius: 24,
    padding: 40,
    alignItems: "center",
    marginBottom: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  crownContainer: {
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: "900" as const,
    color: "#FFFFFF",
    marginBottom: 8,
    textAlign: "center",
  },
  heroSubtitle: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#FFFFFF",
    opacity: 0.9,
    textAlign: "center",
  },
  benefitsSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800" as const,
    marginBottom: 16,
    marginLeft: 4,
  },
  benefitCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  benefitIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  benefitTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  benefitTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
    marginBottom: 4,
  },
  benefitDescription: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  actionsSection: {
    gap: 12,
    marginBottom: 32,
  },
  upgradeButtonContainer: {
    borderRadius: 18,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  upgradeButton: {
    flexDirection: "row",
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  upgradeButtonText: {
    fontSize: 18,
    fontWeight: "800" as const,
    color: "#FFFFFF",
  },
  restoreButton: {
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: "center",
    borderWidth: 2,
  },
  restoreButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
  devSection: {
    marginTop: 20,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  devTitle: {
    fontSize: 12,
    fontWeight: "800" as const,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
    textAlign: "center",
  },
  devToggleButton: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    borderWidth: 2,
  },
  devToggleText: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
});
