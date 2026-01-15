import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart } from "react-native-chart-kit";
import { ArrowUpRight, Calendar, TrendingUp } from "lucide-react-native";

import { Stack } from "expo-router";
import NovaHeader from "@/components/NovaHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { earningsRepository } from "@/repositories/EarningsRepository";
import { UserWallet } from "@/types";

const screenWidth = Dimensions.get("window").width;

type ViewsLast7Item = {
  date: string; // "2024-01-21"
  views: number;
};

function formatCurrency(amount: number | null | undefined) {
  if (!amount) return "$0.00";
  return `$${amount.toFixed(2)}`;
}

export default function EarningsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors } = useTheme();

  const [wallet, setWallet] = useState<UserWallet | null>(null);
  const [viewsLast7, setViewsLast7] = useState<ViewsLast7Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const [walletRes, viewsRes] = await Promise.all([
          earningsRepository.getUserWallet(user.id),
          earningsRepository.getViewsLast7Days(user.id),
        ]);

        if (!isMounted) return;

        setWallet(walletRes ?? null);
        setViewsLast7(Array.isArray(viewsRes) ? viewsRes : []);
      } catch (error) {
        console.error("[Earnings] Failed to load data", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const totalViews = wallet?.totalViews ?? 0;

  const chartData = useMemo(() => {
    if (!viewsLast7.length) {
      return {
        labels: ["", "", "", "", "", "", ""],
        datasets: [{ data: [0, 0, 0, 0, 0, 0, 0] }],
      };
    }

    const labels: string[] = [];
    const values: number[] = [];

    viewsLast7.forEach((item) => {
      // نعرض فقط اليوم (مثلاً "21")
      const dayLabel = item.date?.slice(-2) ?? "";
      labels.push(dayLabel);
      values.push(item.views ?? 0);
    });

    // تأكد دائمًا من طول ٧ عناصر
    while (labels.length < 7) {
      labels.unshift("");
      values.unshift(0);
    }

    return {
      labels,
      datasets: [{ data: values }],
    };
  }, [viewsLast7]);

  const backgroundColor = colors?.background ?? "#020617";
  const cardColor = colors?.card ?? "#0f172a";
  const textPrimary = colors?.textPrimary ?? "#ffffff";
  const textSecondary = colors?.textSecondary ?? "#9ca3af";

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        {
          paddingTop: insets.top,
          backgroundColor,
        },
      ]}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <NovaHeader title="Partner Earnings" showBackButton />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* بطاقة الرصيد */}
        <LinearGradient
          colors={["#f97316", "#fb923c"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <View style={styles.balanceHeaderRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>PARTNER</Text>
              <ArrowUpRight size={16} color="#fef3c7" />
            </View>

            <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
          </View>

          <Text style={styles.balanceValue}>
            {formatCurrency(wallet?.currentBalance)}
          </Text>

          <View style={styles.balanceStatsRow}>
            <View style={styles.balanceStatItem}>
              <Text style={styles.statLabel}>Total Earnings</Text>
              <Text style={styles.statValue}>
                {formatCurrency(wallet?.totalEarnings)}
              </Text>
            </View>

            <View style={styles.balanceStatItem}>
              <Text style={styles.statLabel}>Total Views</Text>
              <Text style={styles.statValue}>{totalViews}</Text>
            </View>
          </View>

          <View style={styles.payoutRow}>
            <Text style={styles.payoutText}>Minimum $10 required to withdraw</Text>
          </View>
        </LinearGradient>

        {/* حالة التحميل */}
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#60a5fa" />
            <Text style={[styles.loadingText, { color: textSecondary }]}>
              Loading earnings...
            </Text>
          </View>
        )}

        {/* مخطط آخر ٧ أيام */}
        {!loading && (
          <View style={[styles.card, { backgroundColor: cardColor }]}>
            <View style={styles.cardHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TrendingUp size={18} color="#60a5fa" />
                <Text style={[styles.cardTitle, { color: textPrimary }]}>
                  Views Last 7 Days
                </Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Calendar size={14} color={textSecondary} />
                <Text style={[styles.cardSubtitle, { color: textSecondary }]}>
                  Last 7 days
                </Text>
              </View>
            </View>

            {viewsLast7.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyStateText, { color: textSecondary }]}>
                  No views yet. Share your files to start earning!
                </Text>
              </View>
            ) : (
              <LineChart
                data={chartData}
                width={screenWidth - 32}
                height={200}
                withInnerLines={false}
                withVerticalLines={false}
                withHorizontalLabels={true}
                withDots={true}
                chartConfig={{
                  backgroundColor: cardColor,
                  backgroundGradientFrom: cardColor,
                  backgroundGradientTo: cardColor,
                  decimalPlaces: 0,
                  color: (opacity = 1) =>
                    `rgba(96, 165, 250, ${opacity})`, // الأزرق
                  labelColor: (opacity = 1) =>
                    `rgba(148, 163, 184, ${opacity})`,
                  propsForDots: {
                    r: "3",
                    strokeWidth: "2",
                    stroke: "#60a5fa",
                  },
                }}
                bezier
                style={styles.chart}
              />
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  balanceCard: {
    borderRadius: 24,
    padding: 20,
    marginTop: 12,
    marginBottom: 16,
  },
  balanceHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(30,64,175,0.25)",
    gap: 6,
  },
  badgeText: {
    color: "#fef3c7",
    fontWeight: "600",
    fontSize: 12,
    letterSpacing: 0.4,
  },
  balanceLabel: {
    color: "#fffbeb",
    fontSize: 13,
    letterSpacing: 1,
  },
  balanceValue: {
    marginTop: 16,
    fontSize: 32,
    fontWeight: "800",
    color: "#fff7ed",
  },
  balanceStatsRow: {
    flexDirection: "row",
    marginTop: 16,
    gap: 24,
  },
  balanceStatItem: {
    flex: 1,
  },
  statLabel: {
    color: "#ffedd5",
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    color: "#fef3c7",
    fontSize: 18,
    fontWeight: "700",
  },
  payoutRow: {
    marginTop: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  payoutText: {
    color: "#fffbeb",
    fontSize: 13,
    fontWeight: "500",
  },
  loadingContainer: {
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
  },
  card: {
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  cardSubtitle: {
    fontSize: 12,
  },
  emptyState: {
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStateText: {
    fontSize: 13,
    textAlign: "center",
  },
  chart: {
    marginTop: 4,
    marginLeft: -16,
  },
});
