import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, DrawerActions } from "@react-navigation/native";
import { Menu, ArrowLeft } from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

interface NovaHeaderProps {
  title: string;
  subtitle?: string;
  rightContent?: React.ReactNode;
  showBackButton?: boolean;
}

export default function NovaHeader({ title, subtitle, rightContent, showBackButton = false }: NovaHeaderProps) {
  const navigation = useNavigation();
  const router = useRouter();
  const colors = useThemeColor();
  const insets = useSafeAreaInsets();

  const openDrawer = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  return (
    <View style={[styles.outerContainer, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={["rgba(59, 130, 246, 0.05)", "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.menuButton, { backgroundColor: colors.primary + '15' }]}
          onPress={showBackButton ? handleBack : openDrawer}
          testID={showBackButton ? "nova-back-button" : "nova-menu-button"}
        >
          {showBackButton ? (
            <ArrowLeft color={colors.primary} size={22} strokeWidth={2.5} />
          ) : (
            <Menu color={colors.primary} size={22} strokeWidth={2.5} />
          )}
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle && (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          )}
        </View>

        <View style={styles.rightContainer}>
          {rightContent || <View style={styles.placeholder} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: "relative",
  },
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  titleContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "700" as const,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500" as const,
    marginTop: 2,
    letterSpacing: 0.1,
  },
  rightContainer: {
    width: 42,
    justifyContent: "center",
    alignItems: "center",
  },
  placeholder: {
    width: 42,
    height: 42,
  },
});
