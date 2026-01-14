import React from "react";
import { Modal, View, Text, StyleSheet, ActivityIndicator } from "react-native";

interface ContentGateOverlayProps {
  visible: boolean;
}

export default function ContentGateOverlay({ visible }: ContentGateOverlayProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ActivityIndicator size="large" color="#FFFFFF" />

          <Text style={styles.title}>Preparing your content</Text>

          <Text style={styles.subtitle}>
            Just a moment while we get your file ready and optimize your experience.
          </Text>

          <Text style={styles.hint}>
            Thanks for supporting NovaBox by allowing ads. Premium removes these screens.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 24,
    backgroundColor: "#111827",
    alignItems: "center",
  },
  title: {
    marginTop: 18,
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    color: "#D1D5DB",
    textAlign: "center",
    lineHeight: 20,
  },
  hint: {
    marginTop: 16,
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
  },
});
