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

export default function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColor();
  const router = useRouter();
  const { isPremium } = usePremium();
  const bottomInset = Platform.OS === "ios" ? insets.bottom : 0;

  const handlePremiumPress = () => {
    router.push("/premium");
  };

  const getIconForRoute = (routeName: string) => {
    return iconMap[routeName] || Home;
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: bottomInset + 8,
          backgroundColor: "transparent",
        },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.premiumBadge,
          {
            top: bottomInset + 8,
            shadowColor: "#FFD700",
          },
        ]}
        onPress={handlePremiumPress}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={isPremium ? ["#FFD700", "#FFA500"] : ["#6366F1", "#8B5CF6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.premiumBadgeGradient}
        >
          <Crown color="#FFFFFF" size={16} strokeWidth={2.5} />
          <Text style={styles.premiumBadgeText}>
            {isPremium ? "Premium" : "Go Premium"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
      <View
        style={[
          styles.tabBarContainer,
          {
            backgroundColor: colors.card,
            shadowColor: colors.text,
          },
        ]}
      >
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

          const IconComponent = getIconForRoute(route.name);
          const iconColor = isFocused ? colors.primary : colors.textSecondary;

          if (isUploadTab) {
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.uploadButtonContainer}
                activeOpacity={0.8}
              >
                <View style={styles.uploadButtonWrapper}>
                  <LinearGradient
                    colors={[colors.gradient.start, colors.gradient.end]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                      styles.uploadButton,
                      {
                        borderColor: colors.card,
                      },
                    ]}
                  >
                    <Upload color="#FFFFFF" size={30} strokeWidth={2.5} />
                  </LinearGradient>
                </View>
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
              activeOpacity={0.7}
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
    position: "absolute" as const,
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tabBarContainer: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-around" as const,
    borderRadius: 24,
    height: 70,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 12,
    ...Platform.select({
      web: {
        boxShadow: "0px -2px 16px rgba(0, 0, 0, 0.1)",
      },
    }),
  },
  tab: {
    flex: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    height: "100%",
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  uploadButtonContainer: {
    flex: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    height: "100%",
    marginTop: -40,
  },
  uploadButtonWrapper: {
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  uploadButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderWidth: 5,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  premiumBadge: {
    position: "absolute" as const,
    right: 24,
    zIndex: 100,
    borderRadius: 20,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  premiumBadgeGradient: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 6,
  },
  premiumBadgeText: {
    fontSize: 13,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
});
