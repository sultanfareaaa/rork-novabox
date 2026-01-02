import React from "react";
import {
  Modal,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
} from "react-native";

interface StartupOverlayProps {
  visible: boolean;
}

export function StartupOverlay({ visible }: StartupOverlayProps) {
  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="none"
    >
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Loading your content</Text>
          <Text style={styles.subtitle}>
            A short ad may appear before your file opens. This helps keep NovaBox free.
          </Text>
          <View style={styles.spinnerContainer}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={styles.preparingText}>Preparing ad...</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  content: {
    alignItems: "center",
    maxWidth: 320,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 15,
    color: "#999",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 48,
  },
  spinnerContainer: {
    alignItems: "center",
    gap: 16,
  },
  preparingText: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
});
