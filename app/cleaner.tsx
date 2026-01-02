import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, Trash2, CheckCircle, Sparkles, File, Image as ImageIcon, Video, FileText } from "lucide-react-native";
import { useFiles } from "@/hooks/useFiles";
import { FileItem } from "@/types";
import colors from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface DuplicateGroup {
  name: string;
  size: number;
  files: FileItem[];
  totalWasted: number;
}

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
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const FileTypeIcon = ({ type, size = 18 }: { type: FileItem["type"]; size?: number }) => {
  const iconColor = colors.fileTypeColors[type].primary;

  switch (type) {
    case "video":
      return <Video color={iconColor} size={size} />;
    case "image":
      return <ImageIcon color={iconColor} size={size} />;
    case "document":
      return <FileText color={iconColor} size={size} />;
    default:
      return <File color={iconColor} size={size} />;
  }
};

export default function CleanerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { files: userFiles, deleteFile } = useFiles();

  const [isScanning, setIsScanning] = useState<boolean>(true);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showSuccess, setShowSuccess] = useState<boolean>(false);
  
  const scanProgress = useState(new Animated.Value(0))[0];
  const successScale = useState(new Animated.Value(0))[0];

  const duplicateGroups = useMemo(() => {
    const groups = new Map<string, FileItem[]>();

    userFiles.forEach((file) => {
      const key = `${file.name}-${file.sizeBytes}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(file);
    });

    const duplicates: DuplicateGroup[] = [];
    groups.forEach((files, key) => {
      if (files.length > 1) {
        const sortedFiles = [...files].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        
        const totalWasted = files[0].sizeBytes * (files.length - 1);
        
        duplicates.push({
          name: files[0].name,
          size: files[0].sizeBytes,
          files: sortedFiles,
          totalWasted,
        });
      }
    });

    return duplicates.sort((a, b) => b.totalWasted - a.totalWasted);
  }, [userFiles]);

  const totalWastedSpace = useMemo(() => {
    return duplicateGroups.reduce((sum, group) => sum + group.totalWasted, 0);
  }, [duplicateGroups]);

  const totalDuplicateFiles = useMemo(() => {
    return duplicateGroups.reduce((sum, group) => sum + (group.files.length - 1), 0);
  }, [duplicateGroups]);

  useEffect(() => {
    Animated.timing(scanProgress, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: false,
    }).start(() => {
      setTimeout(() => {
        setIsScanning(false);
        
        const autoSelectedIds = new Set<string>();
        duplicateGroups.forEach((group) => {
          group.files.slice(1).forEach((file) => {
            autoSelectedIds.add(file.id);
          });
        });
        setSelectedFileIds(autoSelectedIds);
      }, 300);
    });
  }, [duplicateGroups, scanProgress]);

  const handleToggleSelect = (fileId: string) => {
    setSelectedFileIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(fileId)) {
        newSet.delete(fileId);
      } else {
        newSet.add(fileId);
      }
      return newSet;
    });
  };

  const handleSelectAllInGroup = (group: DuplicateGroup) => {
    setSelectedFileIds((prev) => {
      const newSet = new Set(prev);
      group.files.slice(1).forEach((file) => {
        newSet.add(file.id);
      });
      return newSet;
    });
  };

  const handleDeselectAllInGroup = (group: DuplicateGroup) => {
    setSelectedFileIds((prev) => {
      const newSet = new Set(prev);
      group.files.slice(1).forEach((file) => {
        newSet.delete(file.id);
      });
      return newSet;
    });
  };

  const selectedSize = useMemo(() => {
    let total = 0;
    duplicateGroups.forEach((group) => {
      group.files.forEach((file) => {
        if (selectedFileIds.has(file.id)) {
          total += file.sizeBytes;
        }
      });
    });
    return total;
  }, [duplicateGroups, selectedFileIds]);

  const handleCleanup = () => {
    const count = selectedFileIds.size;
    if (count === 0) {
      Alert.alert("No Selection", "Please select files to delete");
      return;
    }

    Alert.alert(
      "Delete Duplicates",
      `Delete ${count} duplicate ${count === 1 ? "file" : "files"}? This will free up ${formatBytes(selectedSize)}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setIsDeleting(true);
            try {
              const idsToDelete = Array.from(selectedFileIds);
              for (const id of idsToDelete) {
                await deleteFile(id);
              }
              
              setIsDeleting(false);
              setShowSuccess(true);
              
              Animated.spring(successScale, {
                toValue: 1,
                friction: 4,
                tension: 40,
                useNativeDriver: true,
              }).start();

              setTimeout(() => {
                router.back();
              }, 2000);
            } catch (error) {
              console.error("Error deleting files:", error);
              setIsDeleting(false);
              Alert.alert("Error", "Failed to delete some files");
            }
          },
        },
      ]
    );
  };

  if (isScanning) {
    const progressWidth = scanProgress.interpolate({
      inputRange: [0, 1],
      outputRange: ["0%", "100%"],
    });

    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={["#EFF6FF", "#F5F7FA"]}
          style={styles.scanningContainer}
        >
          <View style={styles.scanningContent}>
            <View style={styles.scanningIconContainer}>
              <Sparkles color={colors.primary} size={48} strokeWidth={2} />
            </View>
            <Text style={styles.scanningTitle}>Scanning for Duplicates</Text>
            <Text style={styles.scanningSubtitle}>
              Analyzing {userFiles.length} files...
            </Text>
            
            <View style={styles.progressBarContainer}>
              <View style={styles.progressBarBg}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    {
                      width: progressWidth,
                    },
                  ]}
                >
                  <LinearGradient
                    colors={[colors.gradient.start, colors.gradient.end]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.progressGradient}
                  />
                </Animated.View>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  }

  if (showSuccess) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={["#ECFDF5", "#F5F7FA"]}
          style={styles.successContainer}
        >
          <Animated.View
            style={[
              styles.successContent,
              {
                transform: [{ scale: successScale }],
              },
            ]}
          >
            <View style={styles.successIconContainer}>
              <CheckCircle color="#10B981" size={80} fill="#10B981" strokeWidth={2} />
            </View>
            <Text style={styles.successTitle}>All Clean!</Text>
            <Text style={styles.successSubtitle}>
              You saved {formatBytes(selectedSize)}
            </Text>
          </Animated.View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          testID="back-button"
        >
          <ArrowLeft color={colors.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Duplicate Cleaner</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {duplicateGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Sparkles color={colors.primary} size={48} strokeWidth={2} />
            </View>
            <Text style={styles.emptyTitle}>All Clean!</Text>
            <Text style={styles.emptySubtitle}>
              No duplicate files found in your storage
            </Text>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={[colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.summaryCard}
            >
              <View style={styles.summaryContent}>
                <Sparkles color="#FFFFFF" size={32} strokeWidth={2} />
                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>
                    {duplicateGroups.length} Duplicate {duplicateGroups.length === 1 ? "Group" : "Groups"}
                  </Text>
                  <Text style={styles.summarySubtitle}>
                    {totalDuplicateFiles} files • Save up to {formatBytes(totalWastedSpace)}
                  </Text>
                </View>
              </View>
              <View style={styles.summaryStats}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{selectedFileIds.size}</Text>
                  <Text style={styles.statLabel}>Selected</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{formatBytes(selectedSize)}</Text>
                  <Text style={styles.statLabel}>To Free</Text>
                </View>
              </View>
            </LinearGradient>

            <View style={styles.groupsContainer}>
              <Text style={styles.sectionTitle}>Duplicate Files</Text>
              {duplicateGroups.map((group, index) => {
                const groupSelectedCount = group.files.filter((f) =>
                  selectedFileIds.has(f.id)
                ).length;
                const allSelected = groupSelectedCount === group.files.length - 1;

                return (
                  <View key={`${group.name}-${index}`} style={styles.groupCard}>
                    <View style={styles.groupHeader}>
                      <View style={styles.groupHeaderLeft}>
                        <View style={styles.groupIconBg}>
                          <FileTypeIcon type={group.files[0].type} size={20} />
                        </View>
                        <View style={styles.groupInfo}>
                          <Text style={styles.groupName} numberOfLines={1}>
                            {group.name}
                          </Text>
                          <Text style={styles.groupMeta}>
                            {group.files.length} copies • {formatBytes(group.size)} each
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.selectAllButton}
                        onPress={() =>
                          allSelected
                            ? handleDeselectAllInGroup(group)
                            : handleSelectAllInGroup(group)
                        }
                      >
                        <Text style={styles.selectAllText}>
                          {allSelected ? "Deselect" : "Select All"}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.wastedBadge}>
                      <Text style={styles.wastedText}>
                        Wasted: {formatBytes(group.totalWasted)}
                      </Text>
                    </View>

                    <View style={styles.filesInGroup}>
                      {group.files.map((file, fileIndex) => {
                        const isNewest = fileIndex === 0;
                        const isSelected = selectedFileIds.has(file.id);

                        return (
                          <TouchableOpacity
                            key={file.id}
                            style={[
                              styles.fileRow,
                              isSelected && styles.fileRowSelected,
                              isNewest && styles.fileRowNewest,
                            ]}
                            onPress={() => !isNewest && handleToggleSelect(file.id)}
                            disabled={isNewest}
                          >
                            <View style={styles.fileRowLeft}>
                              {isNewest ? (
                                <View style={styles.newestBadge}>
                                  <CheckCircle color="#10B981" size={18} fill="#10B981" />
                                </View>
                              ) : (
                                <View
                                  style={[
                                    styles.fileCheckbox,
                                    isSelected && styles.fileCheckboxSelected,
                                  ]}
                                >
                                  {isSelected && (
                                    <CheckCircle
                                      color="#FFFFFF"
                                      size={16}
                                      fill={colors.primary}
                                    />
                                  )}
                                </View>
                              )}
                              <View style={styles.fileRowInfo}>
                                <Text style={styles.fileRowDate}>
                                  {formatDate(file.createdAt)}
                                </Text>
                                {isNewest && (
                                  <View style={styles.keepBadge}>
                                    <Text style={styles.keepBadgeText}>Keep</Text>
                                  </View>
                                )}
                              </View>
                            </View>
                            {!isNewest && isSelected && (
                              <Trash2 color="#EF4444" size={16} />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {duplicateGroups.length > 0 && !showSuccess && (
        <View style={[styles.floatingFooter, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            style={[
              styles.cleanButton,
              (isDeleting || selectedFileIds.size === 0) && styles.cleanButtonDisabled,
            ]}
            onPress={handleCleanup}
            disabled={isDeleting || selectedFileIds.size === 0}
            testID="clean-button"
          >
            {isDeleting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Trash2 color="#FFFFFF" size={22} strokeWidth={2.5} />
                <Text style={styles.cleanButtonText}>
                  Delete {selectedFileIds.size} {selectedFileIds.size === 1 ? "File" : "Files"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#1A1A1A",
  },
  headerRight: {
    width: 44,
  },
  scanningContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scanningContent: {
    alignItems: "center",
    paddingHorizontal: 32,
  },
  scanningIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  scanningTitle: {
    fontSize: 24,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  scanningSubtitle: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 32,
  },
  progressBarContainer: {
    width: SCREEN_WIDTH - 64,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: 8,
  },
  progressGradient: {
    flex: 1,
  },
  successContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  successContent: {
    alignItems: "center",
    paddingHorizontal: 32,
  },
  successIconContainer: {
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 32,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 18,
    color: "#10B981",
    fontWeight: "600" as const,
  },
  content: {
    flex: 1,
  },
  summaryCard: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 24,
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  summaryContent: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  summaryText: {
    marginLeft: 16,
    flex: 1,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  summarySubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "500" as const,
  },
  summaryStats: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    padding: 16,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "600" as const,
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    marginHorizontal: 16,
  },
  groupsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 12,
  },
  groupCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  groupHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  groupIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 4,
  },
  groupMeta: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500" as const,
  },
  selectAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
  },
  selectAllText: {
    fontSize: 13,
    fontWeight: "700" as const,
    color: colors.primary,
  },
  wastedBadge: {
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  wastedText: {
    fontSize: 13,
    fontWeight: "700" as const,
    color: "#EF4444",
  },
  filesInGroup: {
    gap: 8,
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "transparent",
  },
  fileRowSelected: {
    backgroundColor: "#FEF2F2",
    borderColor: "#EF4444",
  },
  fileRowNewest: {
    backgroundColor: "#ECFDF5",
    borderColor: "#10B981",
  },
  fileRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  newestBadge: {
    marginRight: 12,
  },
  fileCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  fileCheckboxSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  fileRowInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  fileRowDate: {
    fontSize: 13,
    color: "#4B5563",
    fontWeight: "500" as const,
  },
  keepBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(16, 185, 129, 0.2)",
  },
  keepBadgeText: {
    fontSize: 11,
    fontWeight: "700" as const,
    color: "#10B981",
  },
  floatingFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cleanButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
    gap: 8,
  },
  cleanButtonDisabled: {
    backgroundColor: "#D1D5DB",
    shadowOpacity: 0,
  },
  cleanButtonText: {
    fontSize: 17,
    fontWeight: "800" as const,
    color: "#FFFFFF",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
});
