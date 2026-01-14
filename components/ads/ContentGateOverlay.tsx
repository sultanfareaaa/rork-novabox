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
        <View style={styles.container}>
          <ActivityIndicator size="large" color="#FFD700" />
          <Text style={styles.title}>Preparing your file</Text>
          <Text style={styles.subtitle}>
            To keep NovaBox free, a short ad may play before your content opens.
          </Text>
          <Text style={styles.preparing}>This will only take a moment…</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  container: {
    alignItems: "center",
    maxWidth: 400,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fff",
    marginTop: 24,
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24,
  },
  preparing: {
    fontSize: 14,
    color: "#FFD700",
    fontWeight: "500",
  },
});