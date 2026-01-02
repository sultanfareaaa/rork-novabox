import React from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  TouchableWithoutFeedback,
} from "react-native";
import { FileItem } from "@/types";
import { Eye, Download, Share2, Edit3, Trash2 } from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";

type FileActionSheetProps = {
  visible: boolean;
  file: FileItem | null;
  onClose: () => void;

  onPreview?: (file: FileItem) => void;
  onDownload?: (file: FileItem) => void;
  onShare?: (file: FileItem) => void;
  onRename?: (file: FileItem) => void;
  onMoveToTrash?: (file: FileItem) => void;
};

const FileActionSheet: React.FC<FileActionSheetProps> = ({
  visible,
  file,
  onClose,
  onPreview,
  onDownload,
  onShare,
  onRename,
  onMoveToTrash,
}) => {
  const colors = useThemeColor();

  if (!file) return null;

  const handlePress = (handler?: (f: FileItem) => void) => () => {
    if (handler) {
      handler(file);
    }
    onClose();
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  const subtitleParts = [
    file.type?.toUpperCase(),
    file.sizeBytes ? formatBytes(file.sizeBytes) : null,
  ].filter(Boolean);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheet,
                { backgroundColor: colors.card },
              ]}
            >
              <View
                style={[
                  styles.handle,
                  { backgroundColor: colors.textSecondary + "40" },
                ]}
              />

              <View style={styles.header}>
                <Text
                  numberOfLines={1}
                  style={[styles.title, { color: colors.text }]}
                >
                  {file.displayName || file.name}
                </Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  {subtitleParts.join(" • ")}
                </Text>
              </View>

              <View style={styles.actions}>
                {onPreview && (
                  <ActionRow
                    icon={<Eye color={colors.primary} size={22} />}
                    label="Preview"
                    onPress={handlePress(onPreview)}
                  />
                )}
                {onDownload && (
                  <ActionRow
                    icon={<Download color="#10B981" size={22} />}
                    label="Download"
                    onPress={handlePress(onDownload)}
                  />
                )}
                {onShare && (
                  <ActionRow
                    icon={<Share2 color="#3B82F6" size={22} />}
                    label="Share"
                    onPress={handlePress(onShare)}
                  />
                )}
                {onRename && (
                  <ActionRow
                    icon={<Edit3 color="#F59E0B" size={22} />}
                    label="Rename"
                    onPress={handlePress(onRename)}
                  />
                )}
                {onMoveToTrash && (
                  <ActionRow
                    icon={<Trash2 color="#EF4444" size={22} />}
                    label="Move to Trash"
                    onPress={handlePress(onMoveToTrash)}
                    danger
                  />
                )}
              </View>

              <View style={{ height: 20 }} />
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

type ActionRowProps = {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onPress: () => void;
};

const ActionRow: React.FC<ActionRowProps> = ({
  icon,
  label,
  danger,
  onPress,
}) => {
  const colors = useThemeColor();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionRow,
        { backgroundColor: pressed ? colors.background : "transparent" },
      ]}
    >
      <View style={styles.actionIcon}>{icon}</View>
      <Text
        style={[
          styles.actionLabel,
          { color: danger ? "#EF4444" : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingHorizontal: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 16,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700" as const,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  actions: {
    paddingTop: 8,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  actionIcon: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
});

export default FileActionSheet;
