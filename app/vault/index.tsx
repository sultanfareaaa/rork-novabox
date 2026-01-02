import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
  Pressable,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Lock, Shield, ArrowLeft, Eye, MoreVertical, Video } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { fileRepository } from "@/repositories/FileRepository";
import { FileItem, FileType } from "@/types";
import { getFileDisplayName } from "@/lib/files";
import FileGridItem, { ITEM_GAP, NUM_COLUMNS } from "@/components/FileGridItem";
import colors from "@/constants/colors";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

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
      return <Eye color={iconColor} size={size} />;
    case "document":
      return <Eye color={iconColor} size={size} />;
    case "other":
      return <Eye color={iconColor} size={size} />;
  }
};

type ViewMode = "list" | "grid";

export default function VaultScreen() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const securedFilesQuery = useQuery({
    queryKey: ["vault", currentUser?.id],
    queryFn: async () => {
      if (!currentUser?.id) return [];
      const files = await fileRepository.getFilesByUser(currentUser.id);
      return files.filter((file) => file.isSecured);
    },
    enabled: !!currentUser?.id && isUnlocked,
  });

  const removeFromVaultMutation = useMutation({
    mutationFn: async (fileId: string) => {
      if (!currentUser?.id) throw new Error("No user");
      const files = await fileRepository.getAllFiles();
      const file = files.find((f) => f.id === fileId);
      if (!file) throw new Error("File not found");

      const updated = files.map((f) =>
        f.id === fileId ? { ...f, isSecured: false } : f
      );
      await fileRepository.saveFiles(updated);
      await fileRepository.updateIsSecured(fileId, currentUser.id, false);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["vault"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["vault"], type: "active" });
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
    },
  });

  useEffect(() => {
    if (!isUnlocked) {
      authenticate();
    }
  }, []);

  const authenticate = async () => {
    try {
      setIsAuthenticating(true);

      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        Alert.alert("Error", "This device does not support biometric authentication");
        router.back();
        return;
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        Alert.alert(
          "Setup Required",
          "Please set up biometric authentication in your device settings to use Nova Vault"
        );
        router.back();
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Nova Vault",
        fallbackLabel: "Use Passcode",
        cancelLabel: "Cancel",
      });

      if (result.success) {
        setIsUnlocked(true);
      } else {
        router.back();
      }
    } catch (error) {
      console.error("Authentication error:", error);
      Alert.alert("Error", "Failed to authenticate");
      router.back();
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleFilePress = (item: FileItem) => {
    if (item.type === "video") {
      router.push({
        pathname: "/video-player",
        params: { file: JSON.stringify(item) },
      });
    } else {
      router.push({
        pathname: "/file-details",
        params: { file: JSON.stringify(item) },
      });
    }
  };

  const handleRemoveFromVault = (item: FileItem) => {
    Alert.alert(
      "Remove from Vault",
      `Move "${getFileDisplayName(item)}" back to your main files?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          onPress: () => {
            removeFromVaultMutation.mutate(item.id);
          },
        },
      ]
    );
  };

  const handleFileOptions = (item: FileItem) => {
    Alert.alert(
      getFileDisplayName(item),
      "Choose an action",
      [
        {
          text: "Remove from Vault",
          onPress: () => handleRemoveFromVault(item),
        },
        {
          text: item.type === "video" ? "Play" : "Open",
          onPress: () => handleFilePress(item),
        },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  const renderListItem = ({ item }: { item: FileItem }) => {
    return (
      <View style={styles.fileItem} testID={`vault-file-item-${item.id}`}>
        <Pressable style={styles.fileContent} onPress={() => handleFilePress(item)}>
          {item.thumbnailUrl ? (
            <View style={styles.thumbnailContainer}>
              <Image
                source={{ uri: item.thumbnailUrl }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
            </View>
          ) : (
            <LinearGradient
              colors={colors.fileTypeColors[item.type].gradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.fileIconGradient}
            >
              <FileTypeIcon type={item.type} />
            </LinearGradient>
          )}
          <View style={styles.fileInfo}>
            <Text style={styles.fileName}>{getFileDisplayName(item)}</Text>
            <Text style={styles.fileDetails}>
              {item.type} • {formatBytes(item.sizeBytes)} • {formatDate(item.createdAt)}
            </Text>
          </View>
        </Pressable>

        <TouchableOpacity style={styles.moreButton} onPress={() => handleFileOptions(item)}>
          <MoreVertical color="#FFFFFF" size={20} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderGridItem = ({ item }: { item: FileItem }) => {
    return (
      <TouchableOpacity onLongPress={() => handleFileOptions(item)}>
        <FileGridItem
          item={item}
          isSelected={false}
          onPress={() => handleFilePress(item)}
          onToggleSelect={() => {}}
        />
      </TouchableOpacity>
    );
  };

  const securedFiles = securedFilesQuery.data ?? [];

  if (!isUnlocked) {
    return (
      <View style={[styles.container, styles.darkContainer, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.lockedContainer}>
          <LinearGradient
            colors={["#1F2937", "#111827"]}
            style={styles.lockedGradient}
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <ArrowLeft color="#FFFFFF" size={24} />
            </TouchableOpacity>

            <View style={styles.lockedContent}>
              <View style={styles.lockIconContainer}>
                <Shield color="#FFFFFF" size={80} strokeWidth={1.5} />
              </View>
              <Text style={styles.lockedTitle}>Nova Vault</Text>
              <Text style={styles.lockedSubtitle}>Your personal safe</Text>

              {isAuthenticating ? (
                <View style={styles.authenticatingContainer}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                  <Text style={styles.authenticatingText}>Authenticating...</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.unlockButton}
                  onPress={authenticate}
                >
                  <Lock color="#1F2937" size={20} />
                  <Text style={styles.unlockButtonText}>Unlock Vault</Text>
                </TouchableOpacity>
              )}
            </View>
          </LinearGradient>
        </View>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, styles.darkContainer, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={["#1F2937", "#111827"]}
          style={styles.headerGradient}
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
            >
              <ArrowLeft color="#FFFFFF" size={24} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Shield color="#FFFFFF" size={24} />
              <Text style={styles.headerTitle}>Nova Vault</Text>
            </View>
            <View style={styles.headerRight} />
          </View>
          <Text style={styles.headerSubtitle}>
            {securedFiles.length} {securedFiles.length === 1 ? "file" : "files"} secured
          </Text>
        </LinearGradient>

        <View style={styles.content}>
          {securedFilesQuery.isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading secured files...</Text>
            </View>
          ) : securedFiles.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Lock color="#6B7280" size={60} />
              </View>
              <Text style={styles.emptyText}>No secured files</Text>
              <Text style={styles.emptySubtext}>
                Move files to the vault from your main files
              </Text>
            </View>
          ) : (
            <FlatList
              key={viewMode}
              data={securedFiles}
              renderItem={viewMode === "list" ? renderListItem : renderGridItem}
              keyExtractor={(item) => item.id}
              numColumns={viewMode === "grid" ? NUM_COLUMNS : 1}
              columnWrapperStyle={viewMode === "grid" ? styles.gridRow : undefined}
              contentContainerStyle={viewMode === "grid" ? styles.gridContent : styles.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  darkContainer: {
    backgroundColor: "#111827",
  },
  lockedContainer: {
    flex: 1,
  },
  lockedGradient: {
    flex: 1,
  },
  backButton: {
    position: "absolute",
    top: 16,
    left: 16,
    zIndex: 10,
    padding: 8,
  },
  lockedContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  lockIconContainer: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  lockedTitle: {
    fontSize: 32,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginBottom: 8,
  },
  lockedSubtitle: {
    fontSize: 18,
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 48,
  },
  authenticatingContainer: {
    alignItems: "center",
    gap: 16,
  },
  authenticatingText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
  },
  unlockButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 16,
  },
  unlockButtonText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#1F2937",
  },
  headerGradient: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  headerCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    justifyContent: "center",
    marginRight: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800" as const,
    color: "#FFFFFF",
  },
  headerRight: {
    width: 40,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.7)",
    textAlign: "center",
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.6)",
    textAlign: "center",
    maxWidth: 280,
  },
  listContent: {
    padding: 16,
  },
  gridContent: {
    padding: 16,
  },
  gridRow: {
    justifyContent: "flex-start" as const,
    gap: ITEM_GAP,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingVertical: 16,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  fileContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  fileIconGradient: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  thumbnailContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    overflow: "hidden",
    marginRight: 14,
  },
  thumbnail: {
    width: 56,
    height: 56,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  fileDetails: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.6)",
    fontWeight: "500" as const,
  },
  moreButton: {
    padding: 8,
  },
});
