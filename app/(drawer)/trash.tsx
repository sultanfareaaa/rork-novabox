import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Image,
  Pressable,
} from "react-native";
import { Stack } from "expo-router";
import {
  Trash2,
  RotateCcw,
  XCircle,
  FileText,
  Video,
  Image as ImageIcon,
  File as FileIcon,
  Music,
} from "lucide-react-native";
import { useTrash } from "@/hooks/useFiles";
import colors from "@/constants/colors";
import { useThemeColor } from "@/contexts/ThemeContext";
import NovaHeader from "@/components/NovaHeader";
import { FileItem } from "@/types";
import { getFileDisplayName } from "@/lib/files";

const FileTypeIcon = ({ type }: { type: FileItem["type"] }) => {
  const iconColor =
    colors.fileTypeColors[type]?.primary ||
    colors.fileTypeColors.other.primary;
  const size = 40;

  switch (type) {
    case "video":
      return <Video color={iconColor} size={size} />;
    case "image":
      return <ImageIcon color={iconColor} size={size} />;
    case "document":
      return <FileText color={iconColor} size={size} />;
    case "audio":
      return <Music color={iconColor} size={size} />;
    default:
      return <FileIcon color={iconColor} size={size} />;
  }
};

interface TrashFileItemProps {
  item: FileItem;
  onPress: (file: FileItem) => void;
  onRestore: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
}

function TrashFileItem({
  item,
  onPress,
  onRestore,
  onDelete,
}: TrashFileItemProps) {
  const displayName = getFileDisplayName(item);
  const hasVisualMedia =
    (item.type === "video" || item.type === "image") && item.thumbnailUrl;

  return (
    <View style={styles.gridItem}>
      <Pressable
        style={styles.fileCard}
        onPress={() => onPress(item)}
        testID={`trash-file-${item.id}`}
      >
        {hasVisualMedia && item.thumbnailUrl ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: item.thumbnailUrl }}
              style={styles.image}
              resizeMode="cover"
            />
          </View>
        ) : (
          <View style={styles.documentContainer}>
            <View style={styles.iconWrapper}>
              <FileTypeIcon type={item.type} />
            </View>
          </View>
        )}

        {!hasVisualMedia && (
          <View style={styles.nameOverlay}>
            <Text style={styles.fileName} numberOfLines={2}>
              {displayName}
            </Text>
          </View>
        )}
      </Pressable>

      {hasVisualMedia && (
        <View style={styles.nameContainer}>
          <Text style={styles.fileNameBottom} numberOfLines={1}>
            {displayName}
          </Text>
        </View>
      )}

      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onRestore(item)}
          testID={`restore-${item.id}`}
        >
          <RotateCcw color={colors.primary} size={16} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => onDelete(item)}
          testID={`delete-${item.id}`}
        >
          <XCircle color="#EF4444" size={16} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TrashScreen() {
  const { trashFiles, refetch, restore, permanentDelete, isLoading } =
    useTrash();
  const themeColors = useThemeColor();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const validTrashFiles = (trashFiles || []).filter(
    (file) => file && file.id
  );

  const handleRestore = (file: FileItem) => {
    Alert.alert("Restore File", `Restore "${file.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Restore",
        style: "default",
        onPress: () => {
          restore(file.id);
        },
      },
    ]);
  };

  const handlePermanentDelete = (file: FileItem) => {
    Alert.alert(
      "Permanently Delete",
      `Are you sure you want to permanently delete "${file.name}"? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Forever",
          style: "destructive",
          onPress: () => {
            permanentDelete(file.id);
          },
        },
      ]
    );
  };

  const handleFilePress = (file: FileItem) => {
    Alert.alert(file.name, "Choose an action for this file", [
      {
        text: "Restore",
        onPress: () => handleRestore(file),
      },
      {
        text: "Delete Forever",
        style: "destructive",
        onPress: () => handlePermanentDelete(file),
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Trash2
          color={colors.gray[400]}
          size={72}
          strokeWidth={1.5}
        />
      </View>
      <Text style={styles.emptyTitle}>No files in Recycle Bin</Text>
      <Text style={styles.emptySubtitle}>
        Deleted files will appear here and will be removed after 30 days.
      </Text>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <NovaHeader 
          title="Trash" 
          subtitle={validTrashFiles.length > 0 ? `${validTrashFiles.length} ${validTrashFiles.length === 1 ? 'file' : 'files'}` : undefined}
          showBackButton={true}
        />


        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: themeColors.text }]}>Loading...</Text>
          </View>
        ) : validTrashFiles.length === 0 ? (
          renderEmpty()
        ) : (
          <FlatList
            data={validTrashFiles}
            keyExtractor={(item) => item.id}
            numColumns={3}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
            renderItem={({ item }) => (
              <TrashFileItem
                item={item}
                onRestore={handleRestore}
                onDelete={handlePermanentDelete}
                onPress={handleFilePress}
              />
            )}
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  listContent: {
    padding: 8,
    flexGrow: 1,
  },
  gridItem: {
    flex: 1 / 3,
    padding: 4,
    maxWidth: "33.33%",
  },
  fileCard: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#1e293b",
    position: "relative",
  },
  imageContainer: {
    width: "100%",
    height: "100%",
    position: "relative",
    backgroundColor: "#E5E7EB",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  documentContainer: {
    width: "100%",
    height: "100%",
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  nameOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(15, 23, 42, 0.95)",
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  fileName: {
    fontSize: 10,
    fontWeight: "600",
    color: "#e5e7eb",
    textAlign: "center",
  },
  nameContainer: {
    marginTop: 4,
    paddingHorizontal: 2,
  },
  fileNameBottom: {
    fontSize: 11,
    fontWeight: "500",
    color: "#9ca3af",
    textAlign: "left",
  },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 6,
    gap: 4,
  },
  actionButton: {
    flex: 1,
    backgroundColor: "rgba(59, 130, 246, 0.15)",
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteButton: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    color: colors.gray[600],
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconContainer: {
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: colors.gray[400],
    marginBottom: 12,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: "center",
    lineHeight: 20,
  },
});
