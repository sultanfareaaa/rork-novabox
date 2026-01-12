
import React from "react";
import { View, TouchableOpacity, StyleSheet, Platform, Text } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Home, Image, Upload, Video, Folder, Crown } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useRouter } from "expo-router";
import { usePremium } from "@/contexts/PremiumContext";

const iconMap: Record<string, React.ComponentType<{ color: string; size: number }>> = {
  home: Home,
  photos: Image,
  upload: Upload,
  videos: Video,
  files: Folder,
};

export default function CustomTabBar(props: BottomTabBarProps) {
  const { state, descriptors, navigation } = props;
  const insets = useSafeAreaInsets();
  const colors = useThemeColor();
  const router = useRouter();
  const { isPremium } = usePremium();

  const bottomInset = insets.bottom;

  const handlePremiumPress = () => {
    router.push("/premium");
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: bottomInset > 0 ? bottomInset : 8,
          backgroundColor: colors.card,
          borderTopColor: colors.text + "20",
          shadowColor: colors.text,
        },
      ]}
    >
      {/* Premium badge row */}
      <View style={styles.premiumRow}>
        <TouchableOpacity
          onPress={handlePremiumPress}
          activeOpacity={0.85}
          style={styles.premiumButtonWrapper}
        >
          <LinearGradient
            colors={isPremium ? ["#FFD700", "#FFA500"] : ["#6366F1", "#8B5CF6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.premiumBadgeGradient}
          >
            <Crown color="#FFFFFF" size={16} strokeWidth={2.4} />
            <Text style={styles.premiumBadgeText}>
              {isPremium ? "Premium" : "Go Premium"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Tabs row */}
      <View style={styles.tabsRow}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const isUploadTab = route.name === "upload";

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          const iconName = route.name;
          const IconComponent =
            iconMap[iconName] || iconMap.home;

          const iconColor = isFocused ? colors.primary : colors.text + "B3";

          if (isUploadTab) {
            return (
              <View key={route.key} style={styles.uploadTabWrapper}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={descriptors[route.key]?.options.tabBarAccessibilityLabel}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  activeOpacity={0.85}
                  style={[
                    styles.uploadButton,
                    {
                      backgroundColor: isFocused ? colors.primary : colors.primary + "E6",
                    },
                  ]}
                >
                  <Upload color="#FFFFFF" size={26} />
                </TouchableOpacity>
              </View>
            );
          }

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={descriptors[route.key]?.options.tabBarAccessibilityLabel}
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.8}
              style={styles.tabButton}
            >
              <View
                style={[
                  styles.iconContainer,
                  isFocused && {
                    backgroundColor: colors.primary + "15",
                  },
                ]}
              >
                <IconComponent color={iconColor} size={24} />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 16,
  },
  premiumRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginBottom: 8,
  },
  premiumButtonWrapper: {
    borderRadius: 999,
    overflow: "hidden",
  },
  premiumBadgeGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    columnGap: 6,
  },
  premiumBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  tabsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  iconContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  uploadTabWrapper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 12,
  },
});
