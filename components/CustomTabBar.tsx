import React from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Text,
} from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import {
  Home,
  Image as PhotosIcon,
  Upload,
  Video,
  Folder,
  Crown,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useRouter } from "expo-router";
import { usePremium } from "@/contexts/PremiumContext";

const TAB_BAR_HEIGHT = 64;

const iconMap: Record<
  string,
  React.ComponentType<{ color: string; size: number }>
> = {
  home: Home,
  photos: PhotosIcon,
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

  // Keep some distance from Android system navigation bar
  const bottomOffset =
    Platform.OS === "android"
      ? Math.max(insets.bottom, 24)
      : insets.bottom;

  const handlePremiumPress = () => {
    router.push("/premium");
  };

  return (
    <View
      style={[
        styles.container,
        {
          bottom: bottomOffset,
          backgroundColor: colors.card,
          borderTopColor: colors.text + "20",
          shadowColor: colors.text,
        },
      ]}
    >
      {/* Floating Premium button (does not increase bar height) */}
      <View style={styles.premiumFloating}>
        <TouchableOpacity
          onPress={handlePremiumPress}
          activeOpacity={0.9}
          style={styles.premiumButtonWrapper}
        >
          <LinearGradient
            colors={isPremium ? ["#FFD700", "#FFA500"] : ["#6366F1", "#8B5CF6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.premiumGradient}
          >
            <Crown color="#FFFFFF" size={16} strokeWidth={2.4} />
            <Text style={styles.premiumText}>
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
          const IconComponent = iconMap[iconName] || iconMap.home;
          const iconColor = isFocused ? colors.primary : colors.text + "B3";

          if (isUploadTab) {
            return (
              <View key={route.key} style={styles.uploadWrapper}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={
                    descriptors[route.key]?.options.tabBarAccessibilityLabel
                  }
                  onPress={onPress}
                  onLongPress={onLongPress}
                  activeOpacity={0.9}
                  style={[
                    styles.uploadButton,
                    {
                      backgroundColor: colors.primary,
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
              accessibilityLabel={
                descriptors[route.key]?.options.tabBarAccessibilityLabel
              }
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.85}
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
    height: TAB_BAR_HEIGHT,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 16,
  },
  tabsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  uploadWrapper: {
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
  premiumFloating: {
    position: "absolute",
    left: 16,
    top: -26,
    zIndex: 10,
  },
  premiumButtonWrapper: {
    borderRadius: 999,
    overflow: "hidden",
  },
  premiumGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    columnGap: 6,
  },
  premiumText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
