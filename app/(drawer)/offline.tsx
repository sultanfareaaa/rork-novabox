import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActionSheetIOS,
  Platform,
  Image,
  Pressable,
  ActivityIndicator,
} from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { Stack, useRouter } from "expo-router";

import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, Video, Image as ImageIcon, File, MoreVertical, Check, CloudOff } from "lucide-react-native";
import { FileItem } from "@/types";
import { getFileDisplayName } from "@/lib/files";
import { useAuth } from "@/contexts/AuthContext";
import colors from "@/constants/colors";
import { getOfflineFiles, deleteOfflineFileFromDevice, OfflineFile } from "@/lib/offlineFilesStore";
import { formatFileSize } from "@/lib/utils";
import { useThemeColor } from "@/contexts/ThemeContext";
import NovaHeader from "@/components/NovaHeader";



function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const FileTypeIcon = ({ type }: { type: FileItem["type"] }) => {
  const iconColor = colors.fileTypeColors[type].primary;
  const size = 24;

  switch (type) {
    case "video":
      return <Video color={iconColor} size={size} />;
    case "image":
      return <ImageIcon color={iconColor} size={size} />;
    case "document":
      return <FileText color={iconColor} size={size} />;
    case "other":
      return <File color={iconColor} size={size} />;
  }
};

export default function OfflineScreen() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const themeColors = useThemeColor();

  const queryClient = useQueryClient();
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState<boolean>(false);

  const offlineFilesQuery = useQuery<OfflineFile[]>({
    queryKey: ["offline-files", currentUser?.id],
    queryFn: async () => {
      if (!currentUser?.id) return [];
      const offlineFiles = await getOfflineFiles(currentUser.id);
      
      const validOfflineFiles: OfflineFile[] = [];
      for (const file of offlineFiles) {
        if (file.localUri) {
          try {
            const fileInfo = await FileSystem.getInfoAsync(file.localUri);
            if (fileInfo.exists) {
              validOfflineFiles.push(file);
            } else {
              console.log("Offline file missing locally, removing from offline:", file.name);
              await deleteOfflineFileFromDevice(currentUser.id, file.id);
            }
          } catch (error) {
            console.error("Error checking offline file:", error);
            await deleteOfflineFileFromDevice(currentUser.id, file.id);
          }
        } else {
          console.log("Offline file has no localUri, removing from offline:", file.name);
          await deleteOfflineFileFromDevice(currentUser.id, file.id);
        }
      }
      
      return validOfflineFiles;
    },
    enabled: !!currentUser?.id,
  });

  const removeOfflineMutation = useMutation({
    mutationFn: async ({ fileId, localUri }: { fileId: string; localUri?: string }) => {
      if (!currentUser?.id) throw new Error('No user');
      await deleteOfflineFileFromDevice(currentUser.id, fileId, localUri);
    },
    onSuccess: async () => {
      if (currentUser?.id) {
        await queryClient.invalidateQueries({ queryKey: ["offline-files", currentUser.id], refetchType: "all" });
        await queryClient.refetchQueries({ queryKey: ["offline-files", currentUser.id], type: "active" });
      }
    },
  });

  const handleFilePress = (item: FileItem) => {
    const fileWithLocalUri = item.isOffline && item.localUri ? { ...item, uri: item.localUri } : item;
    if (item.type === "video") {
      router.push({
        pathname: "/video-player" as any,
        params: { file: JSON.stringify(fileWithLocalUri) },
      });
    } else {
      router.push({
        pathname: "/file-details" as any,
        params: { file: JSON.stringify(fileWithLocalUri) },
      });
    }
  };

  const handleRemoveFromDevice = (item: FileItem) => {
    Alert.alert(
      "Remove from Device",
      `Remove "${getFileDisplayName(item)}" from offline storage? The file will remain in the cloud.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await removeOfflineMutation.mutateAsync({ fileId: item.id, localUri: item.localUri });
              Alert.alert("Success", "File removed from offline storage");
            } catch (error) {
              console.error("Error removing offline file:", error);
              Alert.alert("Error", "Failed to remove file from offline storage");
            }
          },
        },
      ]
    );
  };

  const handleFileOptions = (item: FileItem) => {
    const displayName = getFileDisplayName(item);
    
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [
            "Cancel",
            item.type === "video" ? "Play" : "Open",
            "Remove from Device",
          ],
          destructiveButtonIndex: 2,
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            handleFilePress(item);
          } else if (buttonIndex === 2) {
            handleRemoveFromDevice(item);
          }
        }
      );
    } else {
      Alert.alert(
        displayName,
        "Choose an action",
        [
          {
            text: item.type === "video" ? "Play" : "Open",
            onPress: () => handleFilePress(item),
          },
          {
            text: "Remove from Device",
            onPress: () => handleRemoveFromDevice(item),
            style: "destructive",
          },
          { text: "Cancel", style: "cancel" },
        ]
      );
    }
  };

  const handleToggleSelect = (fileId: string) => {
    setSelectedFileIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(fileId)) {
        newSet.delete(fileId);
      } else {
        newSet.add(fileId);
      }

      if (newSet.size === 0) {
        setIsSelectionMode(false);
      } else if (!isSelectionMode) {
        setIsSelectionMode(true);
      }

      return newSet;
    });
  };

  const handlePlayVideo = (item: FileItem) => {
    const fileWithLocalUri = item.isOffline && item.localUri ? { ...item, uri: item.localUri } : item;
    router.push({
      pathname: "/video-player" as any,
      params: { file: JSON.stringify(fileWithLocalUri) },
    });
  };

  const renderListItem = ({ item }: { item: FileItem }) => {
    const isSelected = selectedFileIds.has(item.id);

    return (
      <View style={[styles.fileItem, { backgroundColor: themeColors.card }, isSelected && styles.fileItemSelected]}>
        <TouchableOpacity
          style={styles.checkboxContainer}
          onPress={() => handleToggleSelect(item.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
            {isSelected && <Check color="#FFFFFF" size={16} strokeWidth={3} />}
          </View>
        </TouchableOpacity>

        <Pressable
          style={styles.fileContent}
          onPress={() => handleFilePress(item)}
        >
          {item.thumbnailUrl ? (
            <View style={styles.thumbnailContainer}>
              <Image
                source={{ uri: item.thumbnailUrl }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
            </View>
          ) : (
            <View style={styles.fileIconGradientWrapper}>
              <LinearGradient
                colors={colors.fileTypeColors[item.type].gradient as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.fileIconGradient}
              >
                <FileTypeIcon type={item.type} />
              </LinearGradient>
            </View>
          )}
          <View style={styles.fileInfo}>
            <Text style={[styles.fileName, { color: themeColors.text }]}>{getFileDisplayName(item)}</Text>
            <Text style={[styles.fileDetails, { color: themeColors.textSecondary }]}>
              {item.type} • {formatFileSize(item.sizeBytes)} • {formatDate(item.createdAt)}
            </Text>
          </View>
        </Pressable>

        {!isSelectionMode && item.type === "video" && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => handlePlayVideo(item)}
          >
            <View style={[styles.playIconBg, { backgroundColor: colors.fileTypeColors.video.light }]}>
              <Video color={colors.fileTypeColors.video.primary} size={18} fill={colors.fileTypeColors.video.primary} />
            </View>
          </TouchableOpacity>
        )}
        {!isSelectionMode && (
          <TouchableOpacity
            style={styles.moreButton}
            onPress={() => handleFileOptions(item)}
          >
            <MoreVertical color={themeColors.textSecondary} size={20} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const offlineFiles = offlineFilesQuery.data ?? [];
  const isLoading = offlineFilesQuery.isLoading;

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.container, { backgroundColor: themeColors.background }]}>
          <NovaHeader title="Offline" subtitle="Loading..." showBackButton={true} />
          <View style={styles.loadingContent}>
            <ActivityIndicator size="large" color={themeColors.primary} />
            <Text style={[styles.loadingText, { color: themeColors.text }]}>Loading offline files...</Text>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <NovaHeader 
          title="Offline" 
          subtitle={`${offlineFiles.length} ${offlineFiles.length === 1 ? 'file' : 'files'}`}
          showBackButton={true}
        />

        <FlatList
          data={offlineFiles}
          renderItem={renderListItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconContainer, { backgroundColor: themeColors.card }]}>
                <CloudOff color={themeColors.primary} size={56} strokeWidth={1.5} />
              </View>
              <Text style={[styles.emptyText, { color: themeColors.text }]}>No offline files</Text>
              <Text style={[styles.emptySubtext, { color: themeColors.textSecondary }]}>
                Make files available offline to access them without internet
              </Text>
            </View>
          }
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: "600" as const,
  },
  listContent: {
    padding: 16,
    paddingBottom: 120,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 16,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  fileContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  fileIconGradientWrapper: {
    width: 50,
    height: 50,
    marginRight: 12,
  },
  fileIconGradient: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailContainer: {
    width: 50,
    height: 50,
    borderRadius: 12,
    overflow: "hidden",
    marginRight: 12,
  },
  thumbnail: {
    width: 50,
    height: 50,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 15,
    fontWeight: "600" as const,
    marginBottom: 3,
  },
  fileDetails: {
    fontSize: 12,
    fontWeight: "500" as const,
  },
  playButton: {
    marginRight: 4,
  },
  playIconBg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  moreButton: {
    padding: 6,
  },
  fileItemSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: colors.primary,
    borderWidth: 2,
  },
  checkboxContainer: {
    paddingRight: 12,
    paddingLeft: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    paddingHorizontal: 24,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "700" as const,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: "center",
    maxWidth: 280,
  },
});
