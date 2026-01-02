import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { Crown, Sparkles, Zap } from "lucide-react-native";

interface PremiumPromoModalProps {
  visible: boolean;
  onClose: () => void;
}

export function PremiumPromoModal({ visible, onClose }: PremiumPromoModalProps) {
  const router = useRouter();

  const handleUpgrade = () => {
    onClose();
    router.push("/premium");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.iconContainer}>
            <Crown size={64} color="#FFD700" fill="#FFD700" />
          </View>

          <Text style={styles.title}>Upgrade to Premium</Text>
          <Text style={styles.subtitle}>
            Unlock the full experience
          </Text>

          <View style={styles.benefits}>
            <View style={styles.benefit}>
              <Zap size={24} color="#FFD700" fill="#FFD700" />
              <Text style={styles.benefitText}>No Ads</Text>
            </View>
            <View style={styles.benefit}>
              <Sparkles size={24} color="#FFD700" />
              <Text style={styles.benefitText}>Better Experience</Text>
            </View>
            <View style={styles.benefit}>
              <Crown size={24} color="#FFD700" />
              <Text style={styles.benefitText}>Premium Support</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.upgradeButton} onPress={handleUpgrade}>
            <Text style={styles.upgradeButtonText}>Upgrade Now</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.notNowButton} onPress={onClose}>
            <Text style={styles.notNowButtonText}>Not Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  container: {
    backgroundColor: "#1a1a1a",
    borderRadius: 24,
    padding: 32,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#999",
    marginBottom: 32,
    textAlign: "center",
  },
  benefits: {
    width: "100%",
    marginBottom: 32,
    gap: 16,
  },
  benefit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  benefitText: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "500",
  },
  upgradeButton: {
    backgroundColor: "#FFD700",
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginBottom: 12,
  },
  upgradeButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#000",
  },
  notNowButton: {
    paddingVertical: 12,
  },
  notNowButtonText: {
    fontSize: 16,
    color: "#999",
    fontWeight: "500",
  },
});
