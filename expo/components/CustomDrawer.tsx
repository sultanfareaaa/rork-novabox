import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { DrawerContentScrollView, DrawerContentComponentProps } from "@react-navigation/drawer";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  Camera,
  CloudOff,
  Shield,
  BarChart3,
  Trash2,
  Settings,
  LogOut,
  ChevronRight,
  Link2,
  DollarSign,
  Crown,
} from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useFiles } from "@/hooks/useFiles";
import { useTheme } from "@/contexts/ThemeContext";
import { usePremium } from "@/contexts/PremiumContext";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 MB";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  route: string;
  isNew?: boolean;
}

export default function CustomDrawer(props: DrawerContentComponentProps) {
  const { currentUser, logout } = useAuth();
  const { files } = useFiles();
  const { colors: themeColors } = useTheme();
  const { isPremium } = usePremium();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const usedBytes = useMemo(() => {
    return files.reduce((sum, file) => sum + file.sizeBytes, 0);
  }, [files]);

  const totalBytes = 1024 * 1024 * 1024 * 1024;
  const usagePercentage = Math.min((usedBytes / totalBytes) * 100, 100);

  const menuItems: MenuItem[] = [
    {
      id: "premium",
      label: "Premium",
      icon: <Crown color="#FFD700" size={22} strokeWidth={2.5} />,
      route: "/premium",
    },
    {
      id: "earnings",
      label: "Earnings",
      icon: <DollarSign color="#FFFFFF" size={22} strokeWidth={2.5} />,
      route: "/(drawer)/earnings",
      isNew: true,
    },
    {
      id: "backup",
      label: "Camera Backup",
      icon: <Camera color="#FFFFFF" size={22} />,
      route: "/(drawer)/backup",
      isNew: true,
    },
    {
      id: "link-saver",
      label: "Remote Upload",
      icon: <Link2 color="#FFFFFF" size={22} />,
      route: "/(drawer)/link-saver",
      isNew: true,
    },
    {
      id: "offline",
      label: "Offline Files",
      icon: <CloudOff color="#FFFFFF" size={22} />,
      route: "/(drawer)/offline",
    },
    {
      id: "vault",
      label: "Personal Vault",
      icon: <Shield color="#FFFFFF" size={22} />,
      route: "/(drawer)/vault",
    },
    {
      id: "analytics",
      label: "Storage Analytics",
      icon: <BarChart3 color="#FFFFFF" size={22} />,
      route: "/(drawer)/analytics",
    },
    {
      id: "recycle-bin",
      label: "Recycle Bin",
      icon: <Trash2 color="#FFFFFF" size={22} />,
      route: "/(drawer)/trash",
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings color="#FFFFFF" size={22} />,
      route: "/(drawer)/settings",
    },
  ];

  const handleMenuPress = (route: string) => {
    props.navigation.closeDrawer();
    router.push(route as any);
  };

  const handleLogout = async () => {
    props.navigation.closeDrawer();
    await logout();
    router.replace("/auth");
  };

  const displayName = currentUser?.displayName || currentUser?.email?.split("@")[0] || "User";
  const email = currentUser?.email || "";
  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <View style={[styles.container, { backgroundColor: themeColors.card }]}>
      <LinearGradient
        colors={[themeColors.gradient.start, themeColors.gradient.end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 20 }]}
      >
        <View style={styles.userSection}>
          <View style={styles.avatarContainer}>
            <LinearGradient
              colors={["#FFFFFF", themeColors.primary + "30"]}
              style={styles.avatar}
            >
              <Text style={[styles.avatarText, { color: themeColors.primary }]}>{avatarInitial}</Text>
            </LinearGradient>
          </View>
          <View style={styles.userInfo}>
            <View style={styles.userNameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              {isPremium && (
                <View style={styles.premiumBadge}>
                  <Crown color="#FFD700" size={12} strokeWidth={3} />
                  <Text style={styles.premiumBadgeText}>Premium</Text>
                </View>
              )}
            </View>
            <Text style={styles.userEmail} numberOfLines={1}>
              {email}
            </Text>
          </View>
        </View>

        <View style={styles.storageSection}>
          <View style={styles.storageHeader}>
            <Text style={styles.storageLabel}>Storage Used</Text>
            <Text style={styles.storageValue}>
              {formatBytes(usedBytes)} / 1 TB
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.max(usagePercentage, 1)}%` },
                ]}
              />
            </View>
          </View>
        </View>
      </LinearGradient>

      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.menuSection}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.menuItem}
              onPress={() => handleMenuPress(item.route)}
              activeOpacity={0.7}
              testID={`drawer-${item.id}`}
            >
              <View style={styles.menuIconContainer}>
                <LinearGradient
                  colors={[themeColors.gradient.start, themeColors.gradient.end]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.menuIconBg}
                >
                  {item.icon}
                </LinearGradient>
              </View>
              <Text style={[styles.menuLabel, { color: themeColors.text }]}>{item.label}</Text>
              {item.isNew && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              )}
              <ChevronRight color={themeColors.textSecondary} size={18} />
            </TouchableOpacity>
          ))}
        </View>
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: themeColors.border }]}>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
          testID="drawer-logout"
        >
          <LogOut color="#DC2626" size={20} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  avatarContainer: {
    marginRight: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: "800" as const,
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 215, 0, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  premiumBadgeText: {
    fontSize: 11,
    fontWeight: "700" as const,
    color: "#FFD700",
    letterSpacing: 0.3,
  },
  userName: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  userEmail: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "500" as const,
  },
  storageSection: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 16,
    padding: 16,
  },
  storageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  storageLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "600" as const,
  },
  storageValue: {
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "700" as const,
  },
  progressBarContainer: {
    width: "100%",
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 4,
  },
  scrollContent: {
    paddingTop: 16,
  },
  menuSection: {
    paddingHorizontal: 16,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 4,
  },
  menuIconContainer: {
    marginRight: 14,
  },
  menuIconBg: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600" as const,
  },
  newBadge: {
    backgroundColor: "#10B981",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: "#FEE2E2",
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#DC2626",
    marginLeft: 10,
  },
});
