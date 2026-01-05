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
import { usePremium } from "@/contexts/PremiumContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Crown, Check, Sparkles, Zap, Shield, X } from "lucide-react-native";
import {
  fetchSubscriptions,
  buySubscription,
  restore,
  finalize,
  type EnrichedSubscription,
} from "@/services/iap/iapService";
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
    icon: Shield,
    title: "Priority Support",
    description: "Get help when you need it",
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

export default function PremiumScreen() {
  const { isPremium, setPremium, refreshPremium } = usePremium();
  const { colors: themeColors } = useTheme();
  const [selectedPlan, setSelectedPlan] = React.useState<"monthly" | "yearly">("yearly");
  const [products, setProducts] = React.useState<EnrichedSubscription[]>([]);
  const [loadingProducts, setLoadingProducts] = React.useState<boolean>(true);
  const [purchasing, setPurchasing] = React.useState<boolean>(false);
  const [restoring, setRestoring] = React.useState<boolean>(false);

  React.useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      setLoadingProducts(true);
      console.log("[Premium] Loading products...");
      const subs = await fetchSubscriptions();
      setProducts(subs);
      console.log("[Premium] Loaded products:", subs.length);
    } catch (error) {
      console.error("[Premium] Failed to load products:", error);
      Alert.alert("Error", "Failed to load subscription plans. Please try again.");
    } finally {
      setLoadingProducts(false);
    }
  };

  const getProduct = (planId: "monthly" | "yearly") => {
    const sku = planId === "monthly" ? ANDROID_SUBS_SKUS[0] : ANDROID_SUBS_SKUS[1];
    return products.find((p) => p.productId === sku);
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
      const purchase = await buySubscription(product.productId, product.offerToken);
      
      if (!purchase) {
        Alert.alert("Purchase Cancelled", "The purchase was cancelled or failed.");
        return;
      }

      console.log("[Premium] Purchase successful, finalizing...");
      await finalize(purchase);
      await refreshPremium();
      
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
      const purchases = await restore();
      await refreshPremium();
      
      if (purchases.length > 0) {
        Alert.alert("Restored", "Your purchases have been restored.");
      } else {
        Alert.alert("No Purchases", "No previous purchases found.");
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
              {loadingProducts ? (
                <View style={[styles.loadingContainer, { backgroundColor: themeColors.card }]}>
                  <ActivityIndicator size="large" color={themeColors.primary} />
                  <Text style={[styles.loadingText, { color: themeColors.textSecondary }]}>
                    Loading plans...
                  </Text>
                </View>
              ) : (
                PRICING_PLANS.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  const product = getProduct(plan.id as "monthly" | "yearly");
                  const displayPrice = (product as any)?.localizedPrice || (product as any)?.price || plan.fallbackPrice;
                  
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
                      disabled={loadingProducts || !product}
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
                style={[styles.subscribeButtonContainer, { shadowColor: themeColors.primary }]}
                onPress={() => handleSubscribe(selectedPlan)}
                testID="subscribe-button"
                activeOpacity={0.8}
                disabled={loadingProducts || purchasing || restoring}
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
                disabled={loadingProducts || purchasing || restoring}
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
});
