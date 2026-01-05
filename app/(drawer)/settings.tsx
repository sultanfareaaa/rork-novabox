import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/contexts/AuthContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTheme, AccentColor } from "@/contexts/ThemeContext";
import { User, LogOut, Info, ChevronRight, Mail, Save, Sun, Moon, Smartphone, Palette, Shield, Crown, Headphones } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import NovaHeader from "@/components/NovaHeader";

const accentColorMap: Record<AccentColor, { color: string; name: string }> = {
  blue: { color: "#3B82F6", name: "Blue" },
  purple: { color: "#A855F7", name: "Purple" },
  green: { color: "#10B981", name: "Green" },
  orange: { color: "#F97316", name: "Orange" },
  red: { color: "#EF4444", name: "Red" },
};

export default function SettingsScreen() {
  const { currentUser, updateDisplayName, logout } = useAuth();
  const { isPremium } = usePremium();
  const { themeMode, accentColor, colors: themeColors, updateThemeMode, updateAccentColor } = useTheme();
  const router = useRouter();

  const [displayName, setDisplayName] = useState<string>(currentUser?.displayName || "");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const handleSave = async () => {
    if (!currentUser) return;

    setIsSaving(true);
    try {
      await updateDisplayName(displayName);
      Alert.alert("Success", "Display name updated successfully");
    } catch (error) {
      console.error("Failed to save display name:", error);
      Alert.alert("Error", "Failed to save display name");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/auth");
          },
        },
      ]
    );
  };

  const handleOpenPrivacyPolicy = async () => {
    try {
      await WebBrowser.openBrowserAsync("https://nova1box.com/privacy");
    } catch (error) {
      console.error("Failed to open privacy policy:", error);
    }
  };

  const handlePrioritySupport = async () => {
    try {
      await WebBrowser.openBrowserAsync("mailto:support@nova1box.com");
    } catch (error) {
      console.error("Failed to open email client:", error);
      Alert.alert("Contact Support", "Please email us at support@nova1box.com");
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <NovaHeader title="Settings" showBackButton={true} />
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer}>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Appearance</Text>
            
            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              <View style={styles.iconLabelRow}>
                <View style={[styles.iconCircle, { backgroundColor: themeColors.primary + "20" }]}>
                  <Palette color={themeColors.primary} size={20} />
                </View>
                <View style={styles.inputContainer}>
                  <Text style={[styles.label, { color: themeColors.textSecondary }]}>Theme Mode</Text>
                  <View style={styles.themeToggleContainer}>
                    <TouchableOpacity
                      style={[
                        styles.themeButton,
                        { borderColor: themeColors.border },
                        themeMode === "light" && { backgroundColor: themeColors.primary },
                      ]}
                      onPress={() => updateThemeMode("light")}
                      testID="theme-light-button"
                    >
                      <Sun color={themeMode === "light" ? "#FFFFFF" : themeColors.textSecondary} size={18} />
                      <Text style={[
                        styles.themeButtonText,
                        { color: themeMode === "light" ? "#FFFFFF" : themeColors.textSecondary },
                      ]}>Light</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[
                        styles.themeButton,
                        { borderColor: themeColors.border },
                        themeMode === "dark" && { backgroundColor: themeColors.primary },
                      ]}
                      onPress={() => updateThemeMode("dark")}
                      testID="theme-dark-button"
                    >
                      <Moon color={themeMode === "dark" ? "#FFFFFF" : themeColors.textSecondary} size={18} />
                      <Text style={[
                        styles.themeButtonText,
                        { color: themeMode === "dark" ? "#FFFFFF" : themeColors.textSecondary },
                      ]}>Dark</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[
                        styles.themeButton,
                        { borderColor: themeColors.border },
                        themeMode === "system" && { backgroundColor: themeColors.primary },
                      ]}
                      onPress={() => updateThemeMode("system")}
                      testID="theme-system-button"
                    >
                      <Smartphone color={themeMode === "system" ? "#FFFFFF" : themeColors.textSecondary} size={18} />
                      <Text style={[
                        styles.themeButtonText,
                        { color: themeMode === "system" ? "#FFFFFF" : themeColors.textSecondary },
                      ]}>System</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              <View style={styles.iconLabelRow}>
                <View style={[styles.iconCircle, { backgroundColor: themeColors.primary + "20" }]}>
                  <Palette color={themeColors.primary} size={20} />
                </View>
                <View style={styles.inputContainer}>
                  <Text style={[styles.label, { color: themeColors.textSecondary }]}>Accent Color</Text>
                  <View style={styles.accentColorContainer}>
                    {(Object.keys(accentColorMap) as AccentColor[]).map((color) => (
                      <TouchableOpacity
                        key={color}
                        style={[
                          styles.accentColorCircle,
                          { backgroundColor: accentColorMap[color].color },
                          accentColor === color && styles.accentColorSelected,
                        ]}
                        onPress={() => updateAccentColor(color)}
                        testID={`accent-${color}-button`}
                      />
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Account</Text>
            
            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              <View style={styles.iconLabelRow}>
                <View style={[styles.iconCircle, { backgroundColor: themeColors.primary + "20" }]}>
                  <Mail color={themeColors.primary} size={20} />
                </View>
                <View style={styles.inputContainer}>
                  <Text style={[styles.label, { color: themeColors.textSecondary }]}>Email</Text>
                  <Text style={[styles.emailText, { color: themeColors.text }]}>{currentUser?.email || ""}</Text>
                </View>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
              <View style={styles.iconLabelRow}>
                <View style={[styles.iconCircle, { backgroundColor: themeColors.primary + "20" }]}>
                  <User color={themeColors.primary} size={20} />
                </View>
                <View style={styles.inputContainer}>
                  <Text style={[styles.label, { color: themeColors.textSecondary }]}>Display Name</Text>
                  <TextInput
                    style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.background }]}
                    placeholder="Enter your display name"
                    placeholderTextColor={themeColors.textSecondary}
                    value={displayName}
                    onChangeText={setDisplayName}
                    testID="display-name-input"
                  />
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.saveButtonContainer,
                { shadowColor: themeColors.primary },
              ]}
              onPress={handleSave}
              disabled={isSaving}
              testID="save-button"
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={isSaving ? ["#93C5FD", "#BFDBFE"] : [themeColors.gradient.start, themeColors.gradient.end]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveButton}
              >
                <Save color="#FFFFFF" size={20} />
                <Text style={styles.saveButtonText}>
                  {isSaving ? "Saving..." : "Save Changes"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {isPremium && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Premium Benefits</Text>
              
              <TouchableOpacity
                style={[styles.menuButton, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
                onPress={handlePrioritySupport}
                testID="priority-support-button"
                activeOpacity={0.7}
              >
                <View style={styles.menuButtonLeft}>
                  <View style={[styles.iconCircle, styles.iconCircleSmall, { backgroundColor: themeColors.primary + "20" }]}>
                    <Headphones color={themeColors.primary} size={20} />
                  </View>
                  <Text style={[styles.menuButtonText, { color: themeColors.text }]}>Priority Support</Text>
                  <View style={styles.premiumOnlyBadge}>
                    <Crown color="#FFD700" size={10} strokeWidth={3} />
                  </View>
                </View>
                <ChevronRight color={themeColors.textSecondary} size={22} />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>App</Text>
            
            <TouchableOpacity
              style={[styles.menuButton, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
              onPress={() => router.push("/premium")}
              testID="premium-button"
              activeOpacity={0.7}
            >
              <View style={styles.menuButtonLeft}>
                <View style={[styles.iconCircle, styles.iconCircleSmall, { backgroundColor: themeColors.primary + "20" }]}>
                  <Crown color={themeColors.primary} size={20} />
                </View>
                <Text style={[styles.menuButtonText, { color: themeColors.text }]}>Premium</Text>
              </View>
              <ChevronRight color={themeColors.textSecondary} size={22} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuButton, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
              onPress={() => router.push("/about")}
              testID="about-button"
              activeOpacity={0.7}
            >
              <View style={styles.menuButtonLeft}>
                <View style={[styles.iconCircle, styles.iconCircleSmall, { backgroundColor: themeColors.primary + "20" }]}>
                  <Info color={themeColors.primary} size={20} />
                </View>
                <Text style={[styles.menuButtonText, { color: themeColors.text }]}>About NovaBox</Text>
              </View>
              <ChevronRight color={themeColors.textSecondary} size={22} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuButton, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
              onPress={handleOpenPrivacyPolicy}
              testID="privacy-policy-button"
              activeOpacity={0.7}
            >
              <View style={styles.menuButtonLeft}>
                <View style={[styles.iconCircle, styles.iconCircleSmall, { backgroundColor: themeColors.primary + "20" }]}>
                  <Shield color={themeColors.primary} size={20} />
                </View>
                <Text style={[styles.menuButtonText, { color: themeColors.text }]}>Privacy Policy</Text>
              </View>
              <ChevronRight color={themeColors.textSecondary} size={22} />
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Actions</Text>
            
            <TouchableOpacity
              style={[styles.logoutButton, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
              onPress={handleLogout}
              testID="logout-button"
              activeOpacity={0.7}
            >
              <View style={styles.logoutIconCircle}>
                <LogOut color="#EF4444" size={20} />
              </View>
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>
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
    padding: 16,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 16,
    marginLeft: 4,
  },
  card: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
  },
  iconLabelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircleSmall: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  inputContainer: {
    flex: 1,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "700" as const,
    color: "#6B7280",
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  emailText: {
    fontSize: 16,
    color: "#1A1A1A",
    fontWeight: "600" as const,
  },
  input: {
    fontSize: 16,
    fontWeight: "600" as const,
    borderWidth: 2,
    borderRadius: 12,
    padding: 14,
  },
  themeToggleContainer: {
    flexDirection: "row" as const,
    gap: 8,
    marginTop: 4,
  },
  themeButton: {
    flex: 1,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 2,
    gap: 6,
  },
  themeButtonText: {
    fontSize: 14,
    fontWeight: "600" as const,
  },
  accentColorContainer: {
    flexDirection: "row" as const,
    gap: 12,
    marginTop: 8,
  },
  accentColorCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "transparent",
  },
  accentColorSelected: {
    borderColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  saveButtonContainer: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  saveButton: {
    flexDirection: "row",
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  saveButtonText: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  logoutButton: {
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
  },
  logoutIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutButtonText: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#EF4444",
  },
  menuButton: {
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
  },
  menuButtonLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  menuButtonText: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#1A1A1A",
  },
  premiumOnlyBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});
