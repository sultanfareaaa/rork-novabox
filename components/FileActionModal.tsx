import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  Animated,
} from "react-native";
import { BlurView } from "expo-blur";
import { 
  Edit3, 
  Share2, 
  Download, 
  Lock, 
  Play, 
  Eye, 
  Trash2, 
  X 
} from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { FileItem } from "@/types";

interface FileActionModalProps {
  visible: boolean;
  file: FileItem | null;
  onClose: () => void;
  onRename: () => void;
  onShare: () => void;
  onMakeOffline: () => void;
  onRemoveOffline: () => void;
  onMoveToVault: () => void;
  onOpen: () => void;
  onDelete: () => void;
}

export default function FileActionModal({
  visible,
  file,
  onClose,
  onRename,
  onShare,
  onMakeOffline,
  onRemoveOffline,
  onMoveToVault,
  onOpen,
  onDelete,
}: FileActionModalProps) {
  const colors = useThemeColor();
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 100,
        friction: 10,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible, scaleAnim]);

  if (!file) return null;

  const actions = [
    {
      id: "open",
      label: file.type === "video" ? "Play" : "Open",
      icon: file.type === "video" ? <Play color={colors.primary} size={22} /> : <Eye color={colors.primary} size={22} />,
      onPress: () => {
        onClose();
        onOpen();
      },
    },
    {
      id: "rename",
      label: "Rename",
      icon: <Edit3 color="#3B82F6" size={22} />,
      onPress: () => {
        onClose();
        onRename();
      },
    },
    {
      id: "share",
      label: "Share",
      icon: <Share2 color="#10B981" size={22} />,
      onPress: () => {
        onClose();
        onShare();
      },
    },
    {
      id: "offline",
      label: file.isOffline ? "Remove from Offline" : "Make Available Offline",
      icon: <Download color="#F59E0B" size={22} />,
      onPress: () => {
        onClose();
        if (file.isOffline) {
          onRemoveOffline();
        } else {
          onMakeOffline();
        }
      },
    },
    {
      id: "vault",
      label: "Move to Vault",
      icon: <Lock color="#8B5CF6" size={22} />,
      onPress: () => {
        onClose();
        onMoveToVault();
      },
    },
    {
      id: "delete",
      label: "Delete",
      icon: <Trash2 color="#EF4444" size={22} />,
      onPress: () => {
        onClose();
        onDelete();
      },
      isDestructive: true,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <BlurView intensity={20} tint={colors.statusBar === "light" ? "dark" : "light"} style={styles.blurView}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <Animated.View
              style={[
                styles.modalContent,
                { 
                  backgroundColor: colors.card,
                  transform: [{ scale: scaleAnim }],
                },
              ]}
            >
              <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <View style={styles.headerLeft}>
                  <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
                    {file.displayName || file.name}
                  </Text>
                  <Text style={[styles.fileType, { color: colors.textSecondary }]}>
                    {file.type.toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeButton, { backgroundColor: colors.background }]}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X color={colors.textSecondary} size={20} />
                </TouchableOpacity>
              </View>

              <View style={styles.actionsContainer}>
                {actions.map((action, index) => (
                  <TouchableOpacity
                    key={action.id}
                    style={[
                      styles.actionButton,
                      { backgroundColor: colors.background },
                      index === actions.length - 1 && styles.lastActionButton,
                    ]}
                    onPress={action.onPress}
                    activeOpacity={0.7}
                  >
                    <View style={styles.actionIconContainer}>
                      {action.icon}
                    </View>
                    <Text
                      style={[
                        styles.actionLabel,
                        { color: action.isDestructive ? "#EF4444" : colors.text },
                      ]}
                    >
                      {action.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Animated.View>
          </Pressable>
        </BlurView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  blurView: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  fileName: {
    fontSize: 17,
    fontWeight: "700" as const,
    marginBottom: 2,
  },
  fileType: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actionsContainer: {
    padding: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  lastActionButton: {
    marginBottom: 0,
  },
  actionIconContainer: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: "600" as const,
    flex: 1,
  },
});
