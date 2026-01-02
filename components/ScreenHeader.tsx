import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation, DrawerActions } from "@react-navigation/native";
import { Menu } from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";

interface ScreenHeaderProps {
  title: string;
  rightButton?: React.ReactNode;
  subtitle?: string;
}

export default function ScreenHeader({ title, rightButton, subtitle }: ScreenHeaderProps) {
  const navigation = useNavigation();
  const colors = useThemeColor();

  const openDrawer = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  return (
    <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      <TouchableOpacity
        style={[styles.menuButton, { backgroundColor: colors.primary + '20' }]}
        onPress={openDrawer}
        testID="menu-button"
      >
        <Menu color={colors.primary} size={24} />
      </TouchableOpacity>
      <View style={styles.titleContainer}>
        <Text style={[styles.title, { color: colors.primary }]}>{title}</Text>
        {subtitle && (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
        )}
      </View>
      <View style={styles.rightContainer}>
        {rightButton || <View style={styles.placeholder} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  titleContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: "500" as const,
    marginTop: 2,
  },
  rightContainer: {
    width: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  placeholder: {
    width: 44,
    height: 44,
  },
});
