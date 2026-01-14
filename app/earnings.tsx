import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Dimensions,
  Platform,
} from "react-native";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart } from "react-native-chart-kit";
import {
  DollarSign,
  Eye,
  TrendingUp,
  Download,
  Calendar,
  ArrowUpRight,
  X,
  CreditCard,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { usePremium } from "@/contexts/PremiumContext";
import { activateAdFreeForMinutes, isAdFreeNow } from "@/lib/adFree";
import { showAdFreeRewarded } from "@/services/ads/rewarded";

import NovaHeader from "@/components/NovaHeader";
import { earningsRepository } from "@/repositories/EarningsRepository";
import { ViewLog, UserWallet } from "@/types";

const { width } = Dimensions.get("window");

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatChartDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function EarningsScreen() {
  const { currentUser } = useAuth();
  const { colors: themeColors, activeTheme } = useTheme();
  const { isPremium } = usePremium();
  const [isAdFree, setIsAdFree] = useState<boolean>(false);
  const [isBoostLoading, setIsBoostLoading] = useState<boolean>(false);
  const [wallet, setWallet] = useState<UserWallet | null>(null);
  const [recentActivity, setRecentActivity] = useState<ViewLog[]>([]);
  const [chartData, setChartData] = useState<{ date: string; views: number }[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showWithdrawModal, setShowWithdrawModal] = useState<boolean>(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("");

  const loadEarningsData = useCallback(async () => {
    if (!currentUser) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      const [walletData, activityData, viewsData] = await Promise.all([
        earningsRepository.getUserWallet(currentUser.id),
        earningsRepository.getRecentActivity(currentUser.id, 20),
        earningsRepository.getViewsLast7Days(currentUser.id),
      ]);

      setWallet(walletData);
      setRecentActivity(activityData);
      setChartData(viewsData);
    } catch (error) {
      console.error("Error loading earnings data:", error);
      Alert.alert("Error", "Failed to load earnings data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadEarningsData();
  }, [loadEarningsData]);

  useEffect(() => {
    let mounted = true;

    const checkAdFree = async () => {
      try {
        const active = await isAdFreeNow();
        if (mounted) {
          setIsAdFree(active);
        }
      } catch (error) {
        console.error("[Earnings] Failed to check ad-free state:", error);
      }
    };

    checkAdFree();

    return () => {
      mounted = false;
    };
  }, []);


  
  const handleAdFreeBoost = useCallback(async () => {
    if (isPremium) {
      Alert.alert(
        "Already Premium",
        "You already have an ad-free experience with NovaBox Premium."
      );
      return;
    }

    if (Platform.OS === "web") {
      Alert.alert(
        "Not supported",
        "Ad-free boost is only available on Android and iOS devices."
      );
      return;
    }

    try {
      setIsBoostLoading(true);
      const rewarded = await showAdFreeRewarded();

      if (rewarded) {
        await activateAdFreeForMinutes(30);
        setIsAdFree(true);
        Alert.alert(
          "Ad-free activated",
          "Enjoy NovaBox without app-open ads for the next 30 minutes."
        );
      } else {
        Alert.alert(
          "Ad not completed",
          "You need to watch the full ad to activate ad-free mode."
        );
      }
    } catch (error) {
      console.error("[Earnings] Failed to start ad-free boost:", error);
      Alert.alert("Error", "Failed to start ad-free boost. Please try again later.");
    } finally {
      setIsBoostLoading(false);
    }
  }, [isPremium]);

const handleWithdraw = () => {
    if (!wallet || wallet.balance < 10) {
      Alert.alert(
        "Minimum Balance Required",
        "You need at least $10.00 in your account to request a withdrawal."
      );
      return;
    }
    setShowWithdrawModal(true);
  };

  const handleWithdrawSubmit = () => {
    const amount = parseFloat(withdrawAmount);
    
    if (!amount || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid withdrawal amount.");
      return;
    }

    if (!wallet || amount > wallet.balance) {
      Alert.alert("Insufficient Balance", "You don't have enough balance to withdraw this amount.");
      return;
    }

    if (!paymentMethod.trim()) {
      Alert.alert("Payment Method Required", "Please enter your PayPal email or bank details.");
      return;
    }

    setShowWithdrawModal(false);
    Alert.alert(
      "Withdrawal Request Submitted",
      `Your request to withdraw ${formatCurrency(amount)} has been submitted. You&apos;ll receive payment within 5-7 business days.`,
      [{ text: "OK" }]
    );
    
    setWithdrawAmount("");
    setPaymentMethod("");
  };

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <NovaHeader title="Earnings test" showBackButton={true} />
        <View style={[styles.centerContainer, { backgroundColor: themeColors.background }]}>
          <ActivityIndicator size="large" color={themeColors.primary} />
          <Text style={[styles.loadingText, { color: themeColors.textSecondary }]}>
            Loading earnings...
          </Text>
        </View>
      </>
    );
  }

  const chartLabels = chartData.map((d) => formatChartDate(d.date).split(" ")[1]);
  const chartValues = chartData.map((d) => d.views);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.screenContainer, { backgroundColor: themeColors.background }]}>
        <NovaHeader title="Partner Earnings test" showBackButton={true} />
        <ScrollView style={styles.container}>
        <View style={styles.headerCard}>
          <LinearGradient
            colors={["#FFD700", "#FFA500", "#FF8C00"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceGradient}
          >
            <View style={styles.balanceHeader}>
              <Text style={styles.balanceLabel}>Current Balance</Text>
              <View style={styles.badge}>
                <TrendingUp color="#FFFFFF" size={16} />
                <Text style={styles.badgeText}>PARTNER</Text>
              </View>
            </View>

            <View style={styles.balanceRow}>
              <DollarSign color="#FFFFFF" size={40} strokeWidth={3} />
              <Text style={styles.balanceAmount}>
                {wallet ? formatCurrency(wallet.balance) : "$0.00"}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Eye color="rgba(255, 255, 255, 0.9)" size={20} />
                <Text style={styles.statLabel}>Total Views</Text>
                <Text style={styles.statValue}>{wallet?.totalViews || 0}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <DollarSign color="rgba(255, 255, 255, 0.9)" size={20} />
                <Text style={styles.statLabel}>Total Earnings</Text>
                <Text style={styles.statValue}>
                  {wallet ? formatCurrency(wallet.totalEarnings) : "$0.00"}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.withdrawButton,
                (!wallet || wallet.balance < 10) && styles.withdrawButtonDisabled,
              ]}
              onPress={handleWithdraw}
              disabled={!wallet || wallet.balance < 10}
            >
              <Download color="#FF8C00" size={20} />
              <Text style={styles.withdrawButtonText}>
                {(!wallet || wallet.balance < 10) ? "Minimum $10 Required" : "Withdraw"}
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>


        <View style={[styles.boostCard, { backgroundColor: themeColors.card }]}>
          <View style={styles.boostHeader}>
            <Text style={[styles.boostTitle, { color: themeColors.text }]}>Ad-free boost</Text>
            {isAdFree && (
              <View style={styles.boostBadge}>
                <Text style={styles.boostBadgeText}>Active</Text>
              </View>
            )}
          </View>
          <Text style={[styles.boostDescription, { color: themeColors.textSecondary }]}>
            Watch a short rewarded video to enjoy NovaBox without app-open ads for 30 minutes.
          </Text>
          <TouchableOpacity
            style={[
              styles.boostButton,
              (isBoostLoading || isPremium) && styles.boostButtonDisabled,
            ]}
            onPress={handleAdFreeBoost}
            disabled={isBoostLoading || isPremium}
          >
            <Text style={styles.boostButtonText}>
              {isBoostLoading
                ? "Loading ad..."
                : isPremium
                  ? "Premium is already ad-free"
                  : "Watch ad for 30 min boost"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.section, { backgroundColor: themeColors.card }]}>
          <View style={styles.sectionHeader}>
            <Calendar color={themeColors.primary} size={20} />
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              Views Last 7 Days
            </Text>
          </View>
          
          {chartData.length > 0 && chartValues.some(v => v > 0) ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <LineChart
                data={{
                  labels: chartLabels,
                  datasets: [
                    {
                      data: chartValues.length > 0 ? chartValues : [0],
                    },
                  ],
                }}
                width={Math.max(width - 48, 350)}
                height={220}
                chartConfig={{
                  backgroundColor: themeColors.card,
                  backgroundGradientFrom: themeColors.card,
                  backgroundGradientTo: themeColors.card,
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(255, 165, 0, ${opacity})`,
                  labelColor: (opacity = 1) => activeTheme === "dark" 
                    ? `rgba(255, 255, 255, ${opacity * 0.7})` 
                    : `rgba(0, 0, 0, ${opacity * 0.7})`,
                  style: {
                    borderRadius: 16,
                  },
                  propsForDots: {
                    r: "6",
                    strokeWidth: "2",
                    stroke: "#FFA500",
                  },
                }}
                bezier
                style={styles.chart}
              />
            </ScrollView>
          ) : (
            <View style={styles.emptyChart}>
              <TrendingUp color={themeColors.textSecondary} size={48} />
              <Text style={[styles.emptyChartText, { color: themeColors.textSecondary }]}>
                No views yet. Share your files to start earning!
              </Text>
            </View>
          )}
        </View>


        <View style={[styles.boostCard, { backgroundColor: themeColors.card }]}>
          <View style={styles.boostHeader}>
            <Text style={[styles.boostTitle, { color: themeColors.text }]}>Ad-free boost</Text>
            {isAdFree && (
              <View style={styles.boostBadge}>
                <Text style={styles.boostBadgeText}>Active</Text>
              </View>
            )}
          </View>
          <Text style={[styles.boostDescription, { color: themeColors.textSecondary }]}>
            Watch a short rewarded video to enjoy NovaBox without app-open ads for 30 minutes.
          </Text>
          <TouchableOpacity
            style={[
              styles.boostButton,
              (isBoostLoading || isPremium) && styles.boostButtonDisabled,
            ]}
            onPress={handleAdFreeBoost}
            disabled={isBoostLoading || isPremium}
          >
            <Text style={styles.boostButtonText}>
              {isBoostLoading
                ? "Loading ad..."
                : isPremium
                  ? "Premium is already ad-free"
                  : "Watch ad for 30 min boost"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.section, { backgroundColor: themeColors.card }]}>
          <View style={styles.sectionHeader}>
            <ArrowUpRight color={themeColors.primary} size={20} />
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              Recent Activity
            </Text>
          </View>

          {recentActivity.length > 0 ? (
            <View style={styles.activityList}>
              {recentActivity.map((log) => (
                <View key={log.id} style={[styles.activityItem, { borderBottomColor: themeColors.border }]}>
                  <View style={styles.activityIcon}>
                    <Eye color="#10B981" size={18} />
                  </View>
                  <View style={styles.activityDetails}>
                    <Text style={[styles.activityTitle, { color: themeColors.text }]}>
                      File Viewed
                    </Text>
                    <Text style={[styles.activityDate, { color: themeColors.textSecondary }]}>
                      {formatDate(log.viewedAt)}
                    </Text>
                  </View>
                  <Text style={styles.activityEarnings}>+{formatCurrency(log.earnings)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyActivity}>
              <Eye color={themeColors.textSecondary} size={48} />
              <Text style={[styles.emptyActivityText, { color: themeColors.textSecondary }]}>
                No activity yet. Start sharing files to earn!
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.infoCard, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
          <Text style={[styles.infoTitle, { color: themeColors.text }]}>💡 How It Works</Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            • Earn ${EARNINGS_PER_VIEW.toFixed(4)} every time someone views your shared file
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            • That&apos;s $1.50 per 1,000 views
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            • Minimum withdrawal amount: $10.00
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            • Payments processed within 5-7 business days
          </Text>
        </View>
        </ScrollView>
      </View>

      <Modal
        visible={showWithdrawModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowWithdrawModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: themeColors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>
                Request Withdrawal
              </Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setShowWithdrawModal(false)}
              >
                <X color={themeColors.textSecondary} size={24} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: themeColors.text }]}>
                  Withdrawal Amount
                </Text>
                <View style={[styles.input, { backgroundColor: themeColors.background, borderColor: themeColors.border }]}>
                  <DollarSign color={themeColors.textSecondary} size={20} />
                  <TextInput
                    style={[styles.inputField, { color: themeColors.text }]}
                    placeholder="0.00"
                    placeholderTextColor={themeColors.textSecondary}
                    keyboardType="decimal-pad"
                    value={withdrawAmount}
                    onChangeText={setWithdrawAmount}
                  />
                </View>
                <Text style={[styles.inputHint, { color: themeColors.textSecondary }]}>
                  Available: {wallet ? formatCurrency(wallet.balance) : "$0.00"}
                </Text>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: themeColors.text }]}>
                  Payment Method
                </Text>
                <View style={[styles.input, { backgroundColor: themeColors.background, borderColor: themeColors.border }]}>
                  <CreditCard color={themeColors.textSecondary} size={20} />
                  <TextInput
                    style={[styles.inputField, { color: themeColors.text }]}
                    placeholder="PayPal email or bank details"
                    placeholderTextColor={themeColors.textSecondary}
                    value={paymentMethod}
                    onChangeText={setPaymentMethod}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleWithdrawSubmit}
              >
                <LinearGradient
                  colors={["#FFD700", "#FFA500"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitButtonGradient}
                >
                  <Text style={styles.submitButtonText}>Submit Request</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const EARNINGS_PER_VIEW = 0.0015;

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  headerCard: {
    margin: 16,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  balanceGradient: {
    padding: 24,
  },
  balanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  balanceLabel: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "rgba(255, 255, 255, 0.9)",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    letterSpacing: 1,
  },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    gap: 8,
  },
  balanceAmount: {
    fontSize: 48,
    fontWeight: "800" as const,
    color: "#FFFFFF",
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    marginHorizontal: 16,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500" as const,
    color: "rgba(255, 255, 255, 0.8)",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  withdrawButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  withdrawButtonDisabled: {
    opacity: 0.5,
  },
  withdrawButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FF8C00",
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  emptyChart: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  emptyChartText: {
    marginTop: 16,
    fontSize: 14,
    textAlign: "center",
  },
  activityList: {
    gap: 0,
  },
  activityItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#D1FAE5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  activityDetails: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: "600" as const,
    marginBottom: 2,
  },
  activityDate: {
    fontSize: 13,
  },
  activityEarnings: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#10B981",
  },
  emptyActivity: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  emptyActivityText: {
    marginTop: 16,
    fontSize: 14,
    textAlign: "center",
  },
  infoCard: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
  },
  modalClose: {
    padding: 4,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600" as const,
    marginBottom: 8,
  },
  input: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  inputField: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500" as const,
  },
  inputHint: {
    fontSize: 12,
    marginTop: 6,
  },
  submitButton: {
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonGradient: {
    paddingVertical: 16,
    alignItems: "center",
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },

  boostCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  boostHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  boostTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
  boostBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(16, 185, 129, 0.15)",
  },
  boostBadgeText: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#10B981",
  },
  boostDescription: {
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 12,
  },
  boostButton: {
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3B82F6",
  },
  boostButtonDisabled: {
    opacity: 0.6,
  },
  boostButtonText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#FFFFFF",
  },
});
