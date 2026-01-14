import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Pressable,
  Dimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useFiles } from "@/hooks/useFiles";
import { useFilesSync } from "@/hooks/useFilesSync";
import { useRouter, useNavigation } from "expo-router";
import { 
  FileText, Video, Image as ImageIcon, File, Search, MoreVertical, 
  Check, X, Trash2, Share, Grid3x3, List, Lock, CheckCircle, Menu,
  CloudOff, RefreshCcw, ChevronRight, BarChart3, Sparkles, Scan, Cloud, ShieldCheck, Zap
} from "lucide-react-native";
import { FileItem } from "@/types";
import { getFileDisplayName } from "@/lib/files";
import { formatFileSize } from "@/lib/utils";
import RenameFileDialog from "@/components/RenameFileDialog";
import ShareModal from "@/components/ShareModal";
import FileActionSheet from "@/components/FileActionSheet";
import { fileRepository } from "@/repositories/FileRepository";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { downloadFileForOffline } from "@/lib/offlineFilesStore";
import FileGridItem, { ITEM_GAP, NUM_COLUMNS } from "@/components/FileGridItem";
import colors from "@/constants/colors";
import { useThemeColor } from "@/contexts/ThemeContext";

import { usePremium } from "@/contexts/PremiumContext";
import { AppBanner } from "@/components/ads/AppBanner";

const { width: SCREEN_WIDTH } = Dimensions.get("window");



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

type FilterType = "all" | "video" | "image" | "document" | "other" | "offline";
type ViewMode = "list" | "grid";

interface QuickAccessItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  action: () => void;
}

export default function HomeScreen() {
  const { currentUser } = useAuth();
  const { files: userFiles, deleteFile, renameFile, isLoading: isLoadingFiles, isFetchingNextPage, hasNextPage, fetchNextPage } = useFiles();
  const { isSyncing } = useFilesSync();
  const router = useRouter();
  const navigation = useNavigation();

  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const themeColors = useThemeColor();
  const { isPremium } = usePremium();

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [renameDialogVisible, setRenameDialogVisible] = useState<boolean>(false);
  const [fileToRename, setFileToRename] = useState<FileItem | null>(null);
  
  const [shareModalVisible, setShareModalVisible] = useState<boolean>(false);
  const [fileToShare, setFileToShare] = useState<FileItem | null>(null);
  
  const [actionSheetVisible, setActionSheetVisible] = useState<boolean>(false);
  const [fileForAction, setFileForAction] = useState<FileItem | null>(null);
  
  const [isSelectionMode, setIsSelectionMode] = useState<boolean>(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [, setIsLoadingViewMode] = useState<boolean>(true);
  const [showStorageWidget, setShowStorageWidget] = useState<boolean>(true);
  
  const isInitialLoading = isSyncing || isLoadingFiles;

  const openDrawer = useCallback(() => {
    (navigation as any).openDrawer?.();
  }, [navigation]);



  useEffect(() => {
    const loadViewMode = async () => {
      try {
        const savedMode = await AsyncStorage.getItem("novabox_view_mode");
        if (savedMode === "grid" || savedMode === "list") {
          setViewMode(savedMode);
        }
      } catch (error) {
        console.error("Error loading view mode:", error);
      } finally {
        setIsLoadingViewMode(false);
      }
    };
    loadViewMode();
  }, []);

  const toggleViewMode = async () => {
    const newMode: ViewMode = viewMode === "list" ? "grid" : "list";
    setViewMode(newMode);
    try {
      await AsyncStorage.setItem("novabox_view_mode", newMode);
    } catch (error) {
      console.error("Error saving view mode:", error);
    }
  };

  const filteredFiles = useMemo(() => {
    return userFiles.filter(file => {
      const displayName = getFileDisplayName(file);
      const matchesSearch = displayName.toLowerCase().includes(searchQuery.toLowerCase());
      let matchesFilter = true;
      if (activeFilter === "offline") {
        matchesFilter = file.isOffline === true;
      } else if (activeFilter !== "all") {
        matchesFilter = file.type === activeFilter;
      }
      return matchesSearch && matchesFilter;
    });
  }, [userFiles, searchQuery, activeFilter]);

  const recentFiles = useMemo(() => {
    return [...userFiles]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [userFiles]);

  const usedBytes = useMemo(() => {
    return userFiles.reduce((sum, file) => sum + file.sizeBytes, 0);
  }, [userFiles]);

  const totalBytes = 1024 * 1024 * 1024 * 1024;
  const usagePercent = (usedBytes / totalBytes) * 100;

  const isDark = themeColors.statusBar === "light";
  
  const quickAccessItems: QuickAccessItem[] = [
    {
      id: "scanner",
      label: "Scan",
      icon: <Scan color="#3B82F6" size={24} />,
      color: "#3B82F6",
      bgColor: isDark ? "rgba(59, 130, 246, 0.15)" : "#EFF6FF",
      action: () => router.push("/scanner" as any),
    },
    {
      id: "images",
      label: "Images",
      icon: <ImageIcon color="#10B981" size={24} />,
      color: "#10B981",
      bgColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
      action: () => setActiveFilter("image"),
    },
    {
      id: "videos",
      label: "Videos",
      icon: <Video color="#EF4444" size={24} />,
      color: "#EF4444",
      bgColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2",
      action: () => setActiveFilter("video"),
    },
    {
      id: "documents",
      label: "Documents",
      icon: <FileText color="#8B5CF6" size={24} />,
      color: "#8B5CF6",
      bgColor: isDark ? "rgba(139, 92, 246, 0.15)" : "#F5F3FF",
      action: () => setActiveFilter("document"),
    },
    {
      id: "offline",
      label: "Offline",
      icon: <CloudOff color="#0EA5E9" size={24} />,
      color: "#0EA5E9",
      bgColor: isDark ? "rgba(14, 165, 233, 0.15)" : "#F0F9FF",
      action: () => router.push("/offline" as any),
    },
    {
      id: "vault",
      label: "Vault",
      icon: <Lock color="#EC4899" size={24} />,
      color: "#EC4899",
      bgColor: isDark ? "rgba(236, 72, 153, 0.15)" : "#FDF2F8",
      action: () => router.push("/vault" as any),
    },
    {
      id: "cleaner",
      label: "Cleaner",
      icon: <Sparkles color="#F59E0B" size={24} />,
      color: "#F59E0B",
      bgColor: isDark ? "rgba(245, 158, 11, 0.15)" : "#FFFBEB",
      action: () => router.push("/cleaner" as any),
    },
    {
      id: "trash",
      label: "Trash",
      icon: <Trash2 color="#6B7280" size={24} />,
      color: "#6B7280",
      bgColor: isDark ? "rgba(107, 114, 128, 0.15)" : "#F3F4F6",
      action: () => router.push("/trash" as any),
    },
  ];

  const handleFilePress = (item: FileItem) => {
    const fileWithLocalUri = item.isOffline && item.localUri ? { ...item, uri: item.localUri } : item;
    
    const displayName = getFileDisplayName(item);
    const fileExtension = displayName.toLowerCase().split(".").pop() || "";
    
    if (fileExtension === "zip" || fileExtension === "rar" || fileExtension === "7z") {
      router.push({
        pathname: "/archive-viewer",
        params: { file: JSON.stringify(fileWithLocalUri) },
      });
    } else if (item.type === "video") {
      router.push({
        pathname: "/video-player",
        params: { file: JSON.stringify(fileWithLocalUri) },
      });
    } else if (item.type === "document") {
      router.push({
        pathname: "/doc-viewer",
        params: {
          fileUri: fileWithLocalUri.uri,
          fileName: displayName,
          fileType: item.type,
        },
      });
    } else {
      router.push({
        pathname: "/file-details",
        params: { file: JSON.stringify(fileWithLocalUri) },
      });
    }
  };

  const handlePlayVideo = (item: FileItem) => {
    const fileWithLocalUri = item.isOffline && item.localUri ? { ...item, uri: item.localUri } : item;
    router.push({
      pathname: "/video-player",
      params: { file: JSON.stringify(fileWithLocalUri) },
    });
  };

  const handleShareFile = async (item: FileItem) => {
    setFileToShare(item);
    setShareModalVisible(true);
  };

  const handleDeleteFile = (item: FileItem) => {
    const displayName = getFileDisplayName(item);
    Alert.alert(
      "Delete File",
      `Move "${displayName}" to trash?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteFile(item.id);
          },
        },
      ]
    );
  };

  const handleRenameFile = (item: FileItem) => {
    setFileToRename(item);
    setRenameDialogVisible(true);
  };

  const handleRenameConfirm = async (newName: string) => {
    if (!fileToRename) return;

    try {
      await renameFile({ fileId: fileToRename.id, newName });
      Alert.alert("Success", "File renamed successfully");
    } catch (error) {
      console.error("Error renaming file:", error);
      throw error;
    }
  };

  const moveToVaultMutation = useMutation({
    mutationFn: async (fileId: string) => {
      if (!currentUser?.id) throw new Error("No user");
      const files = await fileRepository.getAllFiles();
      const file = files.find((f) => f.id === fileId);
      if (!file) throw new Error("File not found");

      const updated = files.map((f) =>
        f.id === fileId ? { ...f, isSecured: true } : f
      );
      await fileRepository.saveFiles(updated);
      await fileRepository.updateIsSecured(fileId, currentUser.id, true);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
      await queryClient.invalidateQueries({ queryKey: ["vault"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["vault"], type: "active" });
    },
  });

  const makeOfflineMutation = useMutation({
    mutationFn: async (file: FileItem) => {
      if (!currentUser?.id) throw new Error('No user');
      return await downloadFileForOffline(currentUser.id, file);
    },
    onSuccess: async () => {
      if (currentUser?.id) {
        await queryClient.invalidateQueries({ queryKey: ["offline-files", currentUser.id], refetchType: "all" });
        await queryClient.refetchQueries({ queryKey: ["offline-files", currentUser.id], type: "active" });
      }
    },
  });





  const handleBulkMoveToVault = () => {
    const count = selectedFileIds.size;
    Alert.alert(
      "Move to Vault",
      `Secure ${count} ${count === 1 ? 'file' : 'files'} in Nova Vault?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Move",
          onPress: async () => {
            const idsToMove = Array.from(selectedFileIds);
            for (const id of idsToMove) {
              await moveToVaultMutation.mutateAsync(id);
            }
            exitSelectionMode();
          },
        },
      ]
    );
  };

  const handleToggleSelect = (fileId: string) => {
    setSelectedFileIds(prev => {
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

  const exitSelectionMode = () => {
    setIsSelectionMode(false);
    setSelectedFileIds(new Set());
  };

  const handleBulkDelete = () => {
    const count = selectedFileIds.size;
    Alert.alert(
      "Delete Files",
      `Move ${count} ${count === 1 ? 'file' : 'files'} to trash?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const idsToDelete = Array.from(selectedFileIds);
            for (const id of idsToDelete) {
              await deleteFile(id);
            }
            exitSelectionMode();
          },
        },
      ]
    );
  };

  const handleBulkShare = async () => {
    const selectedIds = Array.from(selectedFileIds);
    if (selectedIds.length === 0) return;

    if (selectedIds.length === 1) {
      const file = userFiles.find(f => f.id === selectedIds[0]);
      if (file) {
        handleShareFile(file);
      }
    } else {
      Alert.alert(
        "Bulk Sharing",
        "Bulk sharing with protected links is coming soon. For now, please share files individually for secure links.",
        [
          { text: "OK", style: "cancel" },
        ]
      );
    }
  };

  const handleMakeOffline = (item: FileItem) => {
    Alert.alert(
      "Download for Offline",
      `Download "${getFileDisplayName(item)}" for offline access?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Download",
          onPress: async () => {
            try {
              await makeOfflineMutation.mutateAsync(item);
              Alert.alert("Success", "File is now available offline");
            } catch (error) {
              console.error("Error making file offline:", error);
              Alert.alert("Error", "Failed to download file for offline access");
            }
          },
        },
      ]
    );
  };



  const handleFileOptions = (item: FileItem) => {
    setFileForAction(item);
    setActionSheetVisible(true);
  };

  const renderQuickAccessItem = (item: QuickAccessItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.quickAccessItem}
      onPress={item.action}
      activeOpacity={0.7}
      testID={`quick-access-${item.id}`}
    >
      <View style={[styles.quickAccessIcon, { backgroundColor: item.bgColor }]}>
        {item.icon}
      </View>
      <Text style={styles.quickAccessLabel}>{item.label}</Text>
    </TouchableOpacity>
  );

  const renderRecentItem = ({ item }: { item: FileItem }) => {
    const thumbUrl =
      item.thumbnailUrl ||
      (item.type === "image" && item.uri ? item.uri : undefined);

    return (
    <TouchableOpacity
      style={styles.recentItem}
      onPress={() => handleFilePress(item)}
      activeOpacity={0.8}
      testID={`recent-file-${item.id}`}
    >
      {thumbUrl ? (
        <Image
          source={{ uri: thumbUrl }}
          style={styles.recentThumbnail}
          resizeMode="cover"
        />
      ) : (
        <LinearGradient
          colors={colors.fileTypeColors[item.type].gradient as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.recentIconBg}
        >
          <FileTypeIcon type={item.type} />
        </LinearGradient>
      )}
      <Text style={[styles.recentFileName, { color: themeColors.text }]} numberOfLines={1}>
        {getFileDisplayName(item)}
      </Text>
      <Text style={[styles.recentFileSize, { color: themeColors.textSecondary }]}>{formatFileSize(item.sizeBytes)}</Text>
    </TouchableOpacity>
    );
  };

  const renderListItem = ({ item }: { item: FileItem }) => {
    const isSelected = selectedFileIds.has(item.id);
    
    return (
      <View
        style={[styles.fileItem, isSelected && styles.fileItemSelected]}
        testID={`file-item-${item.id}`}
      >
        <TouchableOpacity
          style={styles.checkboxContainer}
          onPress={() => handleToggleSelect(item.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          testID={`select-circle-${item.id}`}
        >
          <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
            {isSelected && <Check color="#FFFFFF" size={16} strokeWidth={3} />}
          </View>
        </TouchableOpacity>

        <Pressable
          style={styles.fileContent}
          onPress={() => handleFilePress(item)}
          testID={`file-content-${item.id}`}
        >
          {item.thumbnailUrl || (item.type === "image" && item.uri) ? (
            <View style={styles.thumbnailContainer}>
              <Image
                source={{ uri: item.thumbnailUrl || item.uri }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
              {item.isOffline && (
                <View style={styles.offlineBadgeList}>
                  <CheckCircle color="#10B981" size={16} fill="#10B981" />
                </View>
              )}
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
              {item.isOffline && (
                <View style={styles.offlineBadgeList}>
                  <CheckCircle color="#10B981" size={16} fill="#10B981" />
                </View>
              )}
            </View>
          )}
          <View style={styles.fileInfo}>
            <Text style={styles.fileName}>{getFileDisplayName(item)}</Text>
            <Text style={styles.fileDetails}>
              {item.type} • {formatFileSize(item.sizeBytes)} • {formatDate(item.createdAt)}
            </Text>
          </View>
        </Pressable>

        {!isSelectionMode && item.type === "video" && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => handlePlayVideo(item)}
            testID={`play-button-${item.id}`}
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
            testID={`more-button-${item.id}`}
          >
            <MoreVertical color="#6B7280" size={20} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderGridItem = ({ item }: { item: FileItem }) => {
    const isSelected = selectedFileIds.has(item.id);
    return (
      <FileGridItem
        item={item}
        isSelected={isSelected}
        onPress={() => handleFilePress(item)}
        onToggleSelect={() => handleToggleSelect(item.id)}
      />
    );
  };

  const renderDashboardHeader = () => (
    <View style={styles.dashboardContainer}>
      <View style={[styles.heroCard, { backgroundColor: themeColors.card }]}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroTextGroup}>
            <Text style={[styles.heroTitle, { color: themeColors.text }]}>
              Welcome back
            </Text>
            <Text
              style={[styles.heroSubtitle, { color: themeColors.textSecondary }]}
            >
              Smart cloud storage, ready when you are.
            </Text>
          </View>
          <View style={styles.heroBadge}>
            <Sparkles color={themeColors.primary} size={18} />
            <Text
              style={[styles.heroBadgeText, { color: themeColors.primary }]}
            >
              Nova Shield
            </Text>
          </View>
        </View>

        <View style={styles.heroUsageRow}>
          <View style={styles.heroUsageLabels}>
            <Text
              style={[styles.heroUsageLabel, { color: themeColors.textSecondary }]}
            >
              Storage
            </Text>
            <Text
              style={[styles.heroUsageValue, { color: themeColors.text }]}
            >
              {formatFileSize(usedBytes)} / 1 TB
            </Text>
          </View>
          <Text
            style={[styles.heroUsagePercent, { color: themeColors.textSecondary }]}
          >
            {usagePercent.toFixed(1)}%
          </Text>
        </View>

        <View style={styles.heroUsageBarBackground}>
          <View
            style={[
              styles.heroUsageBarFill,
              { width: `${Math.min(usagePercent, 100)}%`, backgroundColor: themeColors.primary },
            ]}
          />
        </View>

        <View style={styles.heroFooterRow}>
          <View style={styles.heroPill}>
            <Cloud color={themeColors.primary} size={16} />
            <Text
              style={[styles.heroPillText, { color: themeColors.textSecondary }]}
            >
              Cloud backup
            </Text>
          </View>
          <View style={styles.heroPill}>
            <ShieldCheck color={themeColors.primary} size={16} />
            <Text
              style={[styles.heroPillText, { color: themeColors.textSecondary }]}
            >
              Private vault
            </Text>
          </View>
          <View style={styles.heroPill}>
            <Zap color={themeColors.primary} size={16} />
            <Text
              style={[styles.heroPillText, { color: themeColors.textSecondary }]}
            >
              Fast upload
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.quickAccessWrapper, { backgroundColor: themeColors.card }]}>
        <View style={styles.quickAccessHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              Quick actions
            </Text>
            <Text
              style={[styles.sectionSubtitle, { color: themeColors.textSecondary }]}
            >
              Jump into the tools you use most.
            </Text>
          </View>
        </View>

        <View style={styles.quickAccessGrid}>
          <View style={styles.quickAccessRow}>
            {quickAccessItems.slice(0, 4).map(renderQuickAccessItem)}
          </View>
          <View style={styles.quickAccessRow}>
            {quickAccessItems.slice(4, 8).map(renderQuickAccessItem)}
          </View>
        </View>
      </View>


      {!isPremium && (
        <View style={styles.bannerSlot}>
          <AppBanner isPremium={isPremium} />
        </View>
      )}

      {showStorageWidget && (
        <Pressable
          style={[styles.storageWidget, { backgroundColor: themeColors.card }]}
          onPress={() => router.push("/analytics" as any)}
          testID="storage-widget"
        >
          <View style={styles.storageWidgetContent}>
            <View style={styles.storageWidgetLeft}>
              <View style={[styles.storageWidgetIconBg, { backgroundColor: themeColors.primary + '20' }]}>
                <BarChart3 color={themeColors.primary} size={20} />
              </View>
              <View style={styles.storageWidgetText}>
                <Text style={[styles.storageWidgetTitle, { color: themeColors.text }]}>Storage Analysis</Text>
                <Text style={[styles.storageWidgetSubtitle, { color: themeColors.textSecondary }]}>
                  {formatFileSize(usedBytes)} of 1 TB used
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.storageWidgetClose}
              onPress={(e) => {
                e.stopPropagation();
                setShowStorageWidget(false);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X color="#9CA3AF" size={18} />
            </TouchableOpacity>
          </View>
          <View style={styles.storageProgressBg}>
            <LinearGradient
              colors={[colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.storageProgressFill, { width: `${Math.max(usagePercent, 2)}%` }]}
            />
          </View>
        </Pressable>
      )}

      {recentFiles.length > 0 && (
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Recent Uploads</Text>
            <TouchableOpacity
              style={styles.seeAllButton}
              onPress={() => setActiveFilter("all")}
            >
              <Text style={[styles.seeAllText, { color: themeColors.primary }]}>See All</Text>
              <ChevronRight color={themeColors.primary} size={16} />
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentScrollContent}
          >
            {recentFiles.map((file) => (
              <View key={file.id}>
                {renderRecentItem({ item: file })}
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.allFilesHeader}>
        <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
          {activeFilter === "all" ? "All Files" : 
           activeFilter === "video" ? "Videos" :
           activeFilter === "image" ? "Images" :
           activeFilter === "document" ? "Documents" :
           activeFilter === "offline" ? "Offline Files" : "Other Files"}
        </Text>
        <TouchableOpacity
          style={[styles.viewToggleButton, { backgroundColor: themeColors.card }]}
          onPress={toggleViewMode}
          testID="view-toggle-button"
        >
          {viewMode === "list" ? (
            <Grid3x3 color={themeColors.primary} size={20} strokeWidth={2} />
          ) : (
            <List color={themeColors.primary} size={20} strokeWidth={2} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isInitialLoading && userFiles.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
        <View style={[styles.headerBar, { backgroundColor: themeColors.card, borderBottomColor: themeColors.border }]}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={openDrawer}
            testID="menu-button"
          >
            <Menu color={themeColors.primary} size={24} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: themeColors.primary }]}>NovaBox</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={themeColors.primary} />
          <Text style={[styles.loadingText, { color: themeColors.text }]}>Loading your files...</Text>
          <Text style={[styles.loadingSubtext, { color: themeColors.textSecondary }]}>Syncing from cloud storage</Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <View style={[styles.container, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
        {isSelectionMode && (
          <View style={[styles.selectionToolbar, { top: insets.top }]}>
            <View style={styles.selectionToolbarContent}>
              <TouchableOpacity
                style={styles.toolbarButton}
                onPress={exitSelectionMode}
                testID="cancel-selection-button"
              >
                <X color="#FFFFFF" size={18} strokeWidth={2.5} />
              </TouchableOpacity>
              
              <Text style={styles.selectionCount}>
                {selectedFileIds.size}
              </Text>
              
              <View style={styles.toolbarActions}>
                <TouchableOpacity
                  style={styles.toolbarActionButton}
                  onPress={handleBulkShare}
                  disabled={selectedFileIds.size === 0}
                  testID="bulk-share-button"
                >
                  <Share color="#FFFFFF" size={20} strokeWidth={2.5} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.toolbarActionButton}
                  onPress={handleBulkMoveToVault}
                  disabled={selectedFileIds.size === 0}
                  testID="bulk-vault-button"
                >
                  <Lock color="#FFFFFF" size={20} strokeWidth={2.5} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toolbarActionButton, styles.deleteActionButton]}
                  onPress={handleBulkDelete}
                  disabled={selectedFileIds.size === 0}
                  testID="bulk-delete-button"
                >
                  <Trash2 color="#FFFFFF" size={20} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        <View style={[styles.headerBar, { backgroundColor: themeColors.card, borderBottomColor: themeColors.border }]}>
          <TouchableOpacity
            style={[styles.menuButtonContainer, { backgroundColor: themeColors.primary + '20' }]}
            onPress={openDrawer}
            testID="menu-button"
          >
            <Menu color={themeColors.primary} size={24} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: themeColors.primary }]}>NovaBox</Text>
          <TouchableOpacity
            style={[styles.backupButton, { backgroundColor: themeColors.primary + '20' }]}
            onPress={() => router.push("/backup" as any)}
            testID="backup-button"
          >
            <RefreshCcw color={themeColors.primary} size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.contentSection}>
          <View style={[styles.searchContainer, { backgroundColor: themeColors.card }]}>
            <Search color={themeColors.textSecondary} size={20} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: themeColors.text }]}
              placeholder="Search files..."
              placeholderTextColor={themeColors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              testID="search-input"
            />
          </View>

          <FlatList
            key={viewMode}
            data={filteredFiles}
            renderItem={viewMode === "list" ? renderListItem : renderGridItem}
            keyExtractor={(item) => item.id}
            numColumns={viewMode === "grid" ? NUM_COLUMNS : 1}
            columnWrapperStyle={viewMode === "grid" ? styles.gridRow : undefined}
            contentContainerStyle={viewMode === "grid" ? styles.gridContent : styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={renderDashboardHeader}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <View style={styles.emptyIconContainer}>
                  <Text style={styles.emptyIcon}>📁</Text>
                </View>
                <Text style={styles.emptyText}>
                  {searchQuery || activeFilter !== "all" ? "No matching files" : "No files yet"}
                </Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery || activeFilter !== "all"
                    ? "Try adjusting your search or filter"
                    : "Tap the Upload tab to add your first file"}
                </Text>
              </View>
            }
            ListFooterComponent={
              isFetchingNextPage ? (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color={themeColors.primary} />
                  <Text style={[styles.footerLoaderText, { color: themeColors.textSecondary }]}>Loading more files...</Text>
                </View>
              ) : null
            }
            onEndReached={() => {
              if (hasNextPage && !isFetchingNextPage && !searchQuery && activeFilter === "all") {
                console.log("End reached, fetching next page...");
                fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.5}
          />
        </View>
      </View>

      <RenameFileDialog
        visible={renameDialogVisible}
        initialName={fileToRename ? getFileDisplayName(fileToRename) : ""}
        onClose={() => {
          setRenameDialogVisible(false);
          setFileToRename(null);
        }}
        onConfirm={handleRenameConfirm}
      />

      <ShareModal
        visible={shareModalVisible}
        file={fileToShare}
        onClose={() => {
          setShareModalVisible(false);
          setFileToShare(null);
        }}
      />

      <FileActionSheet
        visible={actionSheetVisible}
        file={fileForAction}
        onClose={() => {
          setActionSheetVisible(false);
          setFileForAction(null);
        }}
        onPreview={() => fileForAction && handleFilePress(fileForAction)}
        onDownload={() => fileForAction && handleMakeOffline(fileForAction)}
        onShare={() => fileForAction && handleShareFile(fileForAction)}
        onRename={() => fileForAction && handleRenameFile(fileForAction)}
        onMoveToTrash={() => fileForAction && handleDeleteFile(fileForAction)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  menuButtonContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.5,
  },
  headerRight: {
    width: 44,
  },
  backupButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  contentSection: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    padding: 0,
  },
  dashboardContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  heroCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 18,
    overflow: "hidden",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heroTextGroup: {
    flex: 1,
    paddingRight: 12,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 13,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: "600" as const,
    marginLeft: 6,
  },
  heroUsageRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  heroUsageLabels: {
    flexDirection: "column",
  },
  heroUsageLabel: {
    fontSize: 12,
  },
  heroUsageValue: {
    fontSize: 16,
    fontWeight: "700" as const,
    marginTop: 2,
  },
  heroUsagePercent: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  heroUsageBarBackground: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.08)",
    marginBottom: 12,
  },
  heroUsageBarFill: {
    height: "100%",
    borderRadius: 999,
  },
  heroFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.16)",
  },
  heroPillText: {
    fontSize: 12,
    marginLeft: 6,
  },
  quickAccessWrapper: {
    marginHorizontal: 16,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    marginBottom: 16,
  },
  quickAccessHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
    paddingTop: 8,
  },
  quickAccessGrid: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  quickAccessRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  quickAccessItem: {
    alignItems: "center",
    width: (SCREEN_WIDTH - 64) / 4,
  },
  quickAccessIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  quickAccessLabel: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#4B5563",
    textAlign: "center",
  },
  storageWidget: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  storageWidgetContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  storageWidgetLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  storageWidgetIconBg: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  storageWidgetText: {
    flex: 1,
  },
  storageWidgetTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
    marginBottom: 2,
  },
  storageWidgetSubtitle: {
    fontSize: 13,
  },
  storageWidgetClose: {
    padding: 4,
  },
  storageProgressBg: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 3,
    overflow: "hidden",
  },
  storageProgressFill: {
    height: 6,
    borderRadius: 3,
  },
  recentSection: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
  },
  seeAllButton: {
    flexDirection: "row",
    alignItems: "center",
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: "600" as const,
    marginRight: 2,
  },
  recentScrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  recentItem: {
    width: 100,
    alignItems: "center",
  },
  recentThumbnail: {
    width: 80,
    height: 80,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#E5E7EB",
  },
  recentIconBg: {
    width: 80,
    height: 80,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  recentFileName: {
    fontSize: 12,
    fontWeight: "600" as const,
    textAlign: "center",
    marginBottom: 2,
  },
  recentFileSize: {
    fontSize: 11,
  },
  allFilesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 8,
  },
  viewToggleButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  gridRow: {
    justifyContent: "flex-start" as const,
    gap: ITEM_GAP,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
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
    position: "relative",
    marginRight: 12,
  },
  fileIconGradient: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  offlineBadgeList: {
    position: "absolute",
    bottom: 2,
    right: 2,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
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
    color: "#1A1A1A",
    marginBottom: 3,
  },
  fileDetails: {
    fontSize: 12,
    color: "#6B7280",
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
    paddingRight: 10,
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
  selectionToolbar: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 1000,
    paddingTop: 8,
  },
  selectionToolbarContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.primary,
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  toolbarButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  toolbarActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  toolbarActionButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  deleteActionButton: {
    backgroundColor: "#DC2626",
  },
  selectionCount: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    maxWidth: 260,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#1A1A1A",
  },
  loadingSubtext: {
    marginTop: 8,
    fontSize: 14,
    color: "#6B7280",
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  footerLoaderText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "500" as const,
  },
  bannerSlot: {
    marginHorizontal: 16,
    marginBottom: 16,
    minHeight: 60,
  },
});
