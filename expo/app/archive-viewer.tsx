import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { File, Paths } from "expo-file-system";
import JSZip from "jszip";
import {
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Archive,
  Folder,
  Download,
} from "lucide-react-native";

import { useThemeColor } from "@/contexts/ThemeContext";
import { FileItem } from "@/types";
import { getFileDisplayName } from "@/lib/files";


interface ZipEntry {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  compressedSize: number;
}

interface BreadcrumbItem {
  name: string;
  path: string;
}

function getFileIcon(fileName: string, size: number = 24, color: string = "#3B82F6") {
  const ext = fileName.toLowerCase().split(".").pop() || "";

  if (ext.match(/jpg|jpeg|png|gif|bmp|webp|svg/)) {
    return <ImageIcon color="#10B981" size={size} />;
  } else if (ext.match(/mp4|mov|avi|mkv|webm|flv/)) {
    return <Video color="#EF4444" size={size} />;
  } else if (ext.match(/mp3|wav|ogg|flac|m4a/)) {
    return <Music color="#8B5CF6" size={size} />;
  } else if (ext.match(/pdf|doc|docx|txt|xls|xlsx|ppt|pptx/)) {
    return <FileText color="#F59E0B" size={size} />;
  } else if (ext.match(/zip|rar|7z|tar|gz/)) {
    return <Archive color="#6B7280" size={size} />;
  } else {
    return <FileText color="#6B7280" size={size} />;
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

export default function ArchiveViewerScreen() {
  const params = useLocalSearchParams();
  const colors = useThemeColor();

  const file: FileItem = useMemo(() => {
    if (typeof params.file === "string") {
      return JSON.parse(params.file);
    }
    return params.file as unknown as FileItem;
  }, [params.file]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [zipEntries, setZipEntries] = useState<ZipEntry[]>([]);
  const [currentPath, setCurrentPath] = useState<string>("");
  const [zipInstance, setZipInstance] = useState<JSZip | null>(null);

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    if (!currentPath) {
      return [{ name: getFileDisplayName(file), path: "" }];
    }

    const parts = currentPath.split("/").filter(Boolean);
    const crumbs: BreadcrumbItem[] = [{ name: getFileDisplayName(file), path: "" }];

    let accumulatedPath = "";
    for (const part of parts) {
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${part}` : part;
      crumbs.push({ name: part, path: accumulatedPath });
    }

    return crumbs;
  }, [currentPath, file]);

  const visibleEntries = useMemo(() => {
    if (!currentPath) {
      return zipEntries.filter((entry) => {
        const parts = entry.path.split("/").filter(Boolean);
        return parts.length === 1 || (parts.length === 2 && entry.isDirectory);
      });
    }

    const normalizedPath = currentPath.endsWith("/") ? currentPath : currentPath + "/";

    return zipEntries.filter((entry) => {
      if (!entry.path.startsWith(normalizedPath)) return false;

      const relativePath = entry.path.substring(normalizedPath.length);
      const parts = relativePath.split("/").filter(Boolean);

      return parts.length === 1 || (parts.length === 2 && entry.isDirectory && relativePath.endsWith("/"));
    });
  }, [zipEntries, currentPath]);

  useEffect(() => {
    loadArchive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadArchive = async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log("Loading archive:", file.name);
      console.log("File URI:", file.uri);

      if (!file.uri) {
        throw new Error("File has no URI");
      }

      const tempFile = new File(Paths.cache, `temp_archive_${Date.now()}.zip`);
      console.log("Downloading to:", tempFile.uri);

      const downloadedFile = await File.downloadFileAsync(file.uri, tempFile);
      console.log("Download complete:", downloadedFile.uri);

      console.log("Reading archive file...");
      const base64Content = await downloadedFile.base64();

      console.log("Parsing ZIP...");
      const zip = new JSZip();
      const loadedZip = await zip.loadAsync(base64Content, { base64: true });
      setZipInstance(loadedZip);

      console.log("Extracting entries...");
      const entries: ZipEntry[] = [];
      loadedZip.forEach((relativePath, zipEntry) => {
        console.log("Found entry:", relativePath);
        
        const name = relativePath.split("/").filter(Boolean).pop() || relativePath;
        
        entries.push({
          name: name,
          path: relativePath,
          size: 0,
          isDirectory: zipEntry.dir,
          compressedSize: 0,
        });
      });

      console.log(`Loaded ${entries.length} entries`);
      setZipEntries(entries);

      downloadedFile.delete();
    } catch (err) {
      console.error("Error loading archive:", err);
      setError(err instanceof Error ? err.message : "Failed to load archive");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEntryPress = (entry: ZipEntry) => {
    if (entry.isDirectory) {
      const newPath = entry.path.endsWith("/") ? entry.path.slice(0, -1) : entry.path;
      setCurrentPath(newPath);
    } else {
      Alert.alert(
        entry.name,
        `Size: ${formatBytes(entry.size)}\nCompressed: ${formatBytes(entry.compressedSize)}`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Extract to Device",
            onPress: () => handleExtractToDevice(entry),
          },
        ]
      );
    }
  };

  const handleExtractToDevice = async (entry: ZipEntry) => {
    if (!zipInstance) {
      Alert.alert("Error", "Archive not loaded");
      return;
    }

    try {
      console.log("Extracting:", entry.path);
      const zipEntry = zipInstance.file(entry.path);

      if (!zipEntry) {
        throw new Error("Entry not found in archive");
      }

      const content = await zipEntry.async("uint8array");
      const extractedFile = new File(Paths.document, entry.name);

      extractedFile.create({ intermediates: true });
      extractedFile.write(content);

      Alert.alert(
        "Success",
        `Extracted to:\n${extractedFile.uri}`,
        [
          {
            text: "OK",
            onPress: () => console.log("Extracted file:", extractedFile.uri),
          },
        ]
      );
    } catch (err) {
      console.error("Error extracting file:", err);
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to extract file");
    }
  };

  const handleBreadcrumbPress = (path: string) => {
    setCurrentPath(path);
  };

  const renderEntry = ({ item }: { item: ZipEntry }) => (
    <TouchableOpacity
      style={[styles.entryItem, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => handleEntryPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.entryIcon}>
        {item.isDirectory ? (
          <Folder color="#F59E0B" size={28} />
        ) : (
          getFileIcon(item.name, 28)
        )}
      </View>
      <View style={styles.entryInfo}>
        <Text style={[styles.entryName, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        {!item.isDirectory && (
          <Text style={[styles.entrySize, { color: colors.textSecondary }]}>
            {formatBytes(item.size)}
          </Text>
        )}
      </View>
      {item.isDirectory && <ChevronRight color={colors.textSecondary} size={20} />}
      {!item.isDirectory && (
        <TouchableOpacity
          style={[styles.extractButton, { backgroundColor: colors.primary }]}
          onPress={() => handleExtractToDevice(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Download color="#FFFFFF" size={18} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: getFileDisplayName(file),
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.primary,
          headerShadowVisible: true,
        }}
      />

      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading archive...</Text>
          <Text style={[styles.loadingSubtext, { color: colors.textSecondary }]}>
            Reading ZIP structure
          </Text>
        </View>
      )}

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={[styles.errorText, { color: colors.text }]}>Failed to load archive</Text>
          <Text style={[styles.errorSubtext, { color: colors.textSecondary }]}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={loadArchive}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isLoading && !error && (
        <>
          {breadcrumbs.length > 1 && (
            <View style={[styles.breadcrumbContainer, { backgroundColor: colors.card }]}>
              <FlatList
                horizontal
                data={breadcrumbs}
                keyExtractor={(item, index) => `${item.path}-${index}`}
                renderItem={({ item, index }) => (
                  <View style={styles.breadcrumbItem}>
                    <TouchableOpacity onPress={() => handleBreadcrumbPress(item.path)}>
                      <Text
                        style={[
                          styles.breadcrumbText,
                          {
                            color:
                              index === breadcrumbs.length - 1
                                ? colors.primary
                                : colors.textSecondary,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                    {index < breadcrumbs.length - 1 && (
                      <ChevronRight color={colors.textSecondary} size={16} style={styles.breadcrumbSeparator} />
                    )}
                  </View>
                )}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.breadcrumbContent}
              />
            </View>
          )}

          <View style={styles.statsBar}>
            <View style={[styles.statsCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.statsValue, { color: colors.text }]}>
                {visibleEntries.length}
              </Text>
              <Text style={[styles.statsLabel, { color: colors.textSecondary }]}>Items</Text>
            </View>
            <View style={[styles.statsCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.statsValue, { color: colors.text }]}>
                {zipEntries.length}
              </Text>
              <Text style={[styles.statsLabel, { color: colors.textSecondary }]}>Total Files</Text>
            </View>
          </View>

          <FlatList
            data={visibleEntries}
            renderItem={renderEntry}
            keyExtractor={(item) => item.path}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Archive color={colors.textSecondary} size={48} />
                <Text style={[styles.emptyText, { color: colors.text }]}>Empty folder</Text>
                <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                  This folder has no files
                </Text>
              </View>
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
    fontSize: 18,
    fontWeight: "600",
  },
  loadingSubtext: {
    marginTop: 8,
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  errorIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  breadcrumbContainer: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  breadcrumbContent: {
    alignItems: "center",
  },
  breadcrumbItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  breadcrumbText: {
    fontSize: 14,
    fontWeight: "600",
    marginRight: 4,
  },
  breadcrumbSeparator: {
    marginRight: 4,
  },
  statsBar: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  statsCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  statsValue: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  statsLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  entryItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  entryIcon: {
    marginRight: 12,
  },
  entryInfo: {
    flex: 1,
  },
  entryName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  entrySize: {
    fontSize: 12,
    fontWeight: "500",
  },
  extractButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
  },
});
