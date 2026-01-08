import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import { usePremium } from "@/contexts/PremiumContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getFriendlyIapError, getIapDiagnostics } from "@/services/iap/iapService";
import { Crown, Check, Sparkles, Zap, Shield, X, Headphones } from "lucide-react-native";
import { ANDROID_SUBS_SKUS } from "@/services/iap/sku";

const BENEFITS = [
  {
    icon: X,
    title: "Remove All Ads",
    description: "No more interruptions",
  },
  {
    icon: Zap,
    title: "Instant Access",
    description: "No waiting, no delays",
  },
  {
    icon: Headphones,
    title: "Priority Support",
    description: "Direct email support channel",
  },
  {
    icon: Shield,
    title: "Secure & Private",
    description: "Enhanced security features",
  },
  {
    icon: Sparkles,
    title: "Premium Experience",
    description: "Best app experience",
  },
];

const PRICING_PLANS = [
  {
    id: "yearly",
    title: "Yearly",
    fallbackPrice: "$20",
    period: "/year",
    description: "Best value",
    savings: "Save 17%",
    isPopular: true,
  },
  {
    id: "monthly",
    title: "Monthly",
    fallbackPrice: "$1.99",
    period: "/month",
    description: "Flexible",
    savings: null,
    isPopular: false,
  },
];

const withAlpha = (hex: string, alpha: number) => {
  // React Native Android does NOT reliably support #RRGGBBAA. Use rgba() instead.
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

export default function PremiumScreen() {
  const {
    isPremium,
    isLoading: contextLoading,
    iapError,
    iapDiagnostics,
    refreshIapDiagnostics,
    subscriptions,
    purchaseMonthly,
    purchaseYearly,
    restorePurchases,
    loadPremium,
    setPremium,
  } = usePremium();
  const { colors: themeColors } = useTheme();
  const [selectedPlan, setSelectedPlan] = React.useState<"monthly" | "yearly">("yearly");
  const [purchasing, setPurchasing] = React.useState<boolean>(false);
  const [restoring, setRestoring] = React.useState<boolean>(false);
  const [showDiagnostics, setShowDiagnostics] = React.useState<boolean>(false);

  const diagnosticsText = React.useMemo(() => {
    try {
      return JSON.stringify(iapDiagnostics ?? {}, null, 2);
    } catch {
      return String(iapDiagnostics ?? {});
    }
  }, [iapDiagnostics]);

  // Hidden toggle: tap the "Premium" title 5 times quickly to show/hide IAP diagnostics.
  const headerTapRef = React.useRef<{ count: number; lastTap: number }>({
    count: 0,
    lastTap: 0,
  });

  const handleHeaderTap = React.useCallback(() => {
    const now = Date.now();
    const windowMs = 1200;

    const isFast = now - headerTapRef.current.lastTap < windowMs;
    const nextCount = isFast ? headerTapRef.current.count + 1 : 1;

    headerTapRef.current = { count: nextCount, lastTap: now };

    if (nextCount >= 5) {
      headerTapRef.current = { count: 0, lastTap: 0 };
      setShowDiagnostics((v) => !v);
    }
  }, []);

    const copyDiagnostics = React.useCallback(async () => {
    try {
      const payload = JSON.stringify(iapDiagnostics ?? {}, null, 2);
      await Clipboard.setStringAsync(payload);
      Alert.alert('Diagnostics copied', 'Billing diagnostics have been copied to the clipboard.');
    } catch {
      Alert.alert('Copy failed', 'Failed to copy diagnostics.');
    }
  }, [iapDiagnostics]);

  const getProduct = (planId: "monthly" | "yearly") => {
    const sku = planId === "monthly" ? ANDROID_SUBS_SKUS[0] : ANDROID_SUBS_SKUS[1];
    return subscriptions.find((p) => p.productId === sku);
  };

  const handleSubscribe = async (planId: "monthly" | "yearly") => {
    try {
      setPurchasing(true);
      const product = getProduct(planId);
      if (!product) {
        Alert.alert("Error", "Product not available. Please try again.");
        return;
      }

      console.log(`[Premium] Purchasing ${planId}:`, product.productId);
      const success = planId === "monthly" ? await purchaseMonthly() : await purchaseYearly();

      if (!success) {
        const diagnostics = getIapDiagnostics();
        let message =
          iapError || "The purchase was cancelled or failed. Please try again in a moment.";

        if (diagnostics?.lastError) {
          try {
            message = getFriendlyIapError(diagnostics.lastError);
          } catch (formatError) {
            console.warn("[Premium] Failed to format IAP error", formatError);
          }
        }

        Alert.alert("Purchase Failed", message);
        return;
      }

      Alert.alert(
        "Success!",
        "You are now a premium member. Enjoy ad-free experience!",
        [{ text: "OK" }]
      );
    } catch (error) {
      console.error("[Premium] Purchase failed:", error);
      Alert.alert(
        "Purchase Failed",
        "Something went wrong. Please try again or contact support."
      );
    } finally {
      setPurchasing(false);
    }
  };
  const handleRestore = async () => {
    try {
      setRestoring(true);
      console.log("[Premium] Restoring purchases...");
      const result = await restorePurchases();

      if (result?.hasPremium) {
        Alert.alert("Restored", "Your premium subscription has been restored.");
      } else if (result?.purchaseCount === 0) {
        Alert.alert(
          "No Purchases Found",
          "We couldn't find any previous purchases for this Google account."
        );
      } else {
        Alert.alert("Restored", "Your purchases have been refreshed.");
      }
    } catch (error) {
      console.error("[Premium] Restore failed:", error);
      Alert.alert("Restore Failed", "Failed to restore purchases. Please try again.");
    } finally {
      setRestoring(false);
    }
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
          headerTitle: () => (
            <TouchableOpacity onPress={handleHeaderTap} activeOpacity={1}>
              <Text style={{ fontWeight: "700", fontSize: 18, color: "#FFFFFF" }}>Premium</Text>
            </TouchableOpacity>
          ),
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
              {isPremium ? "You&apos;re Premium!" : "Unlock the full experience"}
            </Text>
          </LinearGradient>

          {!isPremium && (
            <View style={styles.pricingSection}>
              <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
                Choose Your Plan
              </Text>
              {contextLoading ? (
                <View style={[styles.loadingContainer, { backgroundColor: themeColors.card }]}>
                  <ActivityIndicator size="large" color={themeColors.primary} />
                  <Text style={[styles.loadingText, { color: themeColors.textSecondary }]}>
                    Loading plans...
                  </Text>
                </View>
              ) : subscriptions.length === 0 ? (
                <View style={[styles.loadingContainer, { backgroundColor: themeColors.card }]}>
                  <Text style={[styles.errorText, { color: themeColors.text }]}>
                    Failed to load subscription plans
                  </Text>
                  <Text style={[styles.errorSubtext, { color: themeColors.textSecondary }]}>
                    {iapError || 'Please check your internet connection and try again'}
                  </Text>
                </View>
              ) : (
                PRICING_PLANS.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  const product = getProduct(plan.id as "monthly" | "yearly");
                  const displayPrice = product?.localizedPrice || plan.fallbackPrice;
                  
                  return (
                    <TouchableOpacity
                      key={plan.id}
                      style={[
                        styles.pricingCard,
                        {
                          backgroundColor: themeColors.card,
                          borderColor: isSelected ? themeColors.primary : themeColors.border,
                          borderWidth: isSelected ? 2.5 : 1,
                        },
                      ]}
                      onPress={() => setSelectedPlan(plan.id as "monthly" | "yearly")}
                      activeOpacity={0.8}
                      disabled={contextLoading || !product}
                    >
                      {plan.isPopular && (
                        <View style={[styles.popularBadge, { backgroundColor: themeColors.primary }]}>
                          <Text style={styles.popularBadgeText}>BEST VALUE</Text>
                        </View>
                      )}
                      <View style={styles.pricingHeader}>
                        <View>
                          <Text style={[styles.pricingTitle, { color: themeColors.text }]}>
                            {plan.title}
                          </Text>
                          <Text style={[styles.pricingDescription, { color: themeColors.textSecondary }]}>
                            {plan.description}
                          </Text>
                        </View>
                        <View style={styles.pricingRight}>
                          <View style={styles.priceContainer}>
                            <Text style={[styles.priceAmount, { color: themeColors.text }]}>
                              {displayPrice}
                            </Text>
                            <Text style={[styles.pricePeriod, { color: themeColors.textSecondary }]}>
                              {plan.period}
                            </Text>
                          </View>
                          {plan.savings && (
                            <View style={styles.savingsBadge}>
                              <Text style={styles.savingsText}>{plan.savings}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      {isSelected && (
                        <View style={[styles.selectedIndicator, { backgroundColor: themeColors.primary }]}>
                          <Check color="#FFFFFF" size={16} strokeWidth={3} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          )}

  
        {showDiagnostics && (
          <View
            style={[
              styles.diagnosticsCard,
              { backgroundColor: themeColors.card, borderColor: themeColors.border },
            ]}
          >
            <View style={styles.diagnosticsHeader}>
              <Text style={[styles.diagnosticsTitle, { color: themeColors.text }]}>
                IAP Diagnostics
              </Text>
              <View style={styles.diagnosticsActions}>
                <TouchableOpacity
                  style={[styles.diagnosticsButton, { backgroundColor: themeColors.primary }]}
                  onPress={async () => {
                    try {
                      refreshIapDiagnostics();
                      await loadPremium();
                      Alert.alert("Diagnostics", "Refreshed");
                    } catch {
                      Alert.alert("Diagnostics", "Refresh failed");
                    }
                  }}
                >
                  <Text style={styles.diagnosticsButtonText}>Refresh</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.diagnosticsButton, { backgroundColor: themeColors.primary }]}
                  onPress={copyDiagnostics}
                >
                  <Text style={styles.diagnosticsButtonText}>Copy</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text selectable style={[styles.diagnosticsText, { color: themeColors.textSecondary }]}>
              {diagnosticsText}
            </Text>

            <Text style={[styles.diagnosticsHint, { color: themeColors.textSecondary }]}>
              Tip: tap the Premium title 5 times to hide/show this panel.
            </Text>
          </View>
	        )}

        <View style={styles.benefitsSection}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              What You&apos;ll Get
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
                  <View style={[styles.benefitIconCircle, { backgroundColor: withAlpha(themeColors.primary, 0.12) }]}>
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
                style={[styles.subscribeButtonContainer, { shadowColor: themeColors.primary }]}
                onPress={() => handleSubscribe(selectedPlan)}
                testID="subscribe-button"
                activeOpacity={0.8}
                disabled={contextLoading || subscriptions.length === 0 || purchasing || restoring}
              >
                <LinearGradient
                  colors={[themeColors.gradient.start, themeColors.gradient.end]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.subscribeButton}
                >
                  {purchasing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Crown color="#FFFFFF" size={22} strokeWidth={2.5} />
                  )}
                  <Text style={styles.subscribeButtonText}>
                    {purchasing
                      ? "Processing..."
                      : `Subscribe ${selectedPlan === "yearly" ? "Yearly" : "Monthly"}`}
                  </Text>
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
                disabled={contextLoading || purchasing || restoring}
              >
                {restoring ? (
                  <ActivityIndicator size="small" color={themeColors.primary} />
                ) : (
                  <Text style={[styles.restoreButtonText, { color: themeColors.text }]}>
                    Restore Purchase
                  </Text>
                )}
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
  pricingSection: {
    marginBottom: 32,
  },
  pricingCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    position: "relative" as const,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  popularBadge: {
    position: "absolute" as const,
    top: -8,
    right: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  popularBadgeText: {
    fontSize: 11,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  pricingHeader: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
  },
  pricingTitle: {
    fontSize: 20,
    fontWeight: "800" as const,
    marginBottom: 4,
  },
  pricingDescription: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
  pricingRight: {
    alignItems: "flex-end" as const,
  },
  priceContainer: {
    flexDirection: "row" as const,
    alignItems: "baseline" as const,
    marginBottom: 4,
  },
  priceAmount: {
    fontSize: 28,
    fontWeight: "900" as const,
  },
  pricePeriod: {
    fontSize: 14,
    fontWeight: "600" as const,
    marginLeft: 4,
  },
  savingsBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  savingsText: {
    fontSize: 11,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  selectedIndicator: {
    position: "absolute" as const,
    top: 20,
    right: 20,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  actionsSection: {
    gap: 12,
    marginBottom: 32,
  },
  subscribeButtonContainer: {
    borderRadius: 18,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  subscribeButton: {
    flexDirection: "row" as const,
    paddingVertical: 20,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 10,
  },
  subscribeButtonText: {
    fontSize: 17,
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
  loadingContainer: {
    borderRadius: 20,
    padding: 40,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600" as const,
    marginTop: 12,
  },
  errorText: {
    fontSize: 16,
    fontWeight: "700" as const,
    textAlign: "center" as const,
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 13,
    fontWeight: "500" as const,
    textAlign: "center" as const,
  },

  diagnosticsCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
  },
  diagnosticsHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    marginBottom: 12,
    gap: 12,
  },
  diagnosticsTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
    flex: 1,
  },
  diagnosticsActions: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
  },
  diagnosticsButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#2563EB",
  },
  diagnosticsButtonText: {
    color: "#FFFFFF",
    fontWeight: "700" as const,
    fontSize: 12,
  },
  diagnosticsText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: "monospace",
  },
  diagnosticsHint: {
    marginTop: 10,
    fontSize: 12,
    opacity: 0.9,
  },

});
