import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import * as Clipboard from "expo-clipboard";
import { Link2, Download, Upload, X, CheckCircle, AlertCircle } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useFiles } from "@/hooks/useFiles";
import { FileItem } from "@/types";
import { supabase } from "@/lib/supabaseClient";
import { fileRepository } from "@/repositories/FileRepository";
import { useTheme } from "@/contexts/ThemeContext";
import Toast from "react-native-root-toast";
import { getFriendlyErrorMessage } from "@/lib/utils";

const BUCKET_NAME = "novabox-files";
const NOVABOX_DOMAIN = "nova1box.com";

interface RemoteUploadTask {
  id: string;
  url: string;
  filename: string;
  status: "loading" | "cloning" | "done" | "error";
  progress: number;
  errorMessage?: string;
  filesImported?: number;
}

/**
 * Extract file IDs from a NovaBox share URL
 * Supports: ?id=xxx or ?ids=xxx,yyy,zzz
 */
function getFileIdsFromShareUrl(url: URL): string[] {
  const singleId = url.searchParams.get("id");
  const multipleIds = url.searchParams.get("ids");
  
  if (multipleIds) {
    return multipleIds.split(",").map(id => id.trim()).filter(Boolean);
  }
  
  if (singleId) {
    return [singleId.trim()].filter(Boolean);
  }
  
  return [];
}

/**
 * Check if URL is a valid NovaBox share link
 */
function isNovaBoxShareUrl(url: URL): boolean {
  return url.hostname.endsWith(NOVABOX_DOMAIN) && url.pathname.startsWith("/share");
}

function sanitizeFileName(fileName: string): string {
  return fileName.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
}

function generateStorageKey(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).slice(2, 8);
  const safeName = sanitizeFileName(fileName);
  return `${userId}/${timestamp}-${randomStr}-${safeName}`;
}

export default function LinkSaverScreen() {
  const { currentUser } = useAuth();
  const { addFile: addFileToQuery } = useFiles();
  const { colors: themeColors } = useTheme();
  const insets = useSafeAreaInsets();

  const [urlInput, setUrlInput] = useState<string>("");
  const [tasks, setTasks] = useState<RemoteUploadTask[]>([]);

  useEffect(() => {
    const checkClipboard = async () => {
      try {
        const clipboardContent = await Clipboard.getStringAsync();
        
        if (clipboardContent && (clipboardContent.startsWith("http://") || clipboardContent.startsWith("https://"))) {
          setUrlInput(clipboardContent);
          
          Toast.show("Link detected! 🔗", {
            duration: Toast.durations.SHORT,
            position: Toast.positions.TOP,
            shadow: true,
            animation: true,
            hideOnPress: true,
            backgroundColor: themeColors.primary,
            textColor: "#FFFFFF",
          });
        }
      } catch (error) {
        console.log("Failed to read clipboard:", error);
      }
    };

    checkClipboard();
  }, [themeColors.primary]);

  /**
   * Resolve a share ID to its file ID(s)
   * Returns null if share not found or expired
   */
  const resolveShareToFileId = async (shareId: string): Promise<string | null> => {
    try {
      console.log(`[LinkSaver] Attempting to resolve share ID: ${shareId}`);
      
      const { data: share, error } = await supabase
        .from("shares")
        .select("*")
        .eq("id", shareId)
        .maybeSingle();

      if (error) {
        console.error(`[LinkSaver] Error querying shares table:`, error);
        return null;
      }

      if (!share) {
        console.log(`[LinkSaver] No share found with id ${shareId}`);
        return null;
      }

      // Check if share has expired
      if (share.expires_at) {
        const expiryDate = new Date(share.expires_at);
        if (expiryDate < new Date()) {
          console.log(`[LinkSaver] Share ${shareId} has expired`);
          return null;
        }
      }

      console.log(`[LinkSaver] Share resolved to file_id: ${share.file_id}`);
      return share.file_id;
    } catch (error) {
      console.error(`[LinkSaver] Exception resolving share:`, error);
      return null;
    }
  };

  /**
   * Import (clone) files from a NovaBox share link
   * This reads file metadata from Supabase and copies storage objects
   * 
   * The URL can contain:
   * - ?id=<SHARE_UUID> (most common - ID of a row in the shares table)
   * - ?id=<FILE_UUID> (legacy fallback - direct file ID)
   * - ?ids=<ID1>,<ID2>,... (multiple IDs)
   */
  const importFromNovaBoxLink = async (url: string, taskId: string) => {
    if (!currentUser) {
      throw new Error(getFriendlyErrorMessage("not_authenticated"));
    }

    let urlObj: URL;
    try {
      urlObj = new URL(url);
    } catch {
      throw new Error(getFriendlyErrorMessage("invalid_url"));
    }

    // Validate NovaBox domain
    if (!isNovaBoxShareUrl(urlObj)) {
      throw new Error(getFriendlyErrorMessage("unsupported_domain"));
    }

    // Extract IDs from URL (could be share IDs or file IDs)
    const extractedIds = getFileIdsFromShareUrl(urlObj);
    if (extractedIds.length === 0) {
      throw new Error(getFriendlyErrorMessage("no_file_ids"));
    }

    console.log(`[LinkSaver] Extracted ${extractedIds.length} ID(s) from URL:`, extractedIds);

    // Resolve IDs to actual file IDs
    const resolvedFileIds: string[] = [];
    
    for (const id of extractedIds) {
      // Strategy 1: Try as direct file ID first
      console.log(`[LinkSaver] Trying ID ${id} as direct file ID...`);
      const { data: directFile } = await supabase
        .from("files")
        .select("id")
        .eq("id", id)
        .maybeSingle();

      if (directFile) {
        console.log(`[LinkSaver] ✓ ID ${id} is a direct file ID`);
        resolvedFileIds.push(id);
        continue;
      }

      // Strategy 2: Try as share ID
      console.log(`[LinkSaver] ID ${id} not found as file, trying as share ID...`);
      const fileId = await resolveShareToFileId(id);
      
      if (fileId) {
        console.log(`[LinkSaver] ✓ Share ID ${id} resolved to file ID ${fileId}`);
        resolvedFileIds.push(fileId);
      } else {
        console.warn(`[LinkSaver] ✗ ID ${id} not found as file or share`);
      }
    }

    if (resolvedFileIds.length === 0) {
      throw new Error(getFriendlyErrorMessage("share_expired"));
    }

    console.log(`[LinkSaver] Resolved ${resolvedFileIds.length} file ID(s), starting import...`);

    let importedCount = 0;
    const userId = currentUser.id;

    // Process each resolved file ID
    for (let i = 0; i < resolvedFileIds.length; i++) {
      const fileId = resolvedFileIds[i];
      
      try {
        setTasks((prev) =>
          prev.map((t) => 
            t.id === taskId 
              ? { ...t, status: "loading" as const, progress: Math.round((i / resolvedFileIds.length) * 30) } 
              : t
          )
        );

        // Load original file metadata from Supabase
        const { data: originalFile, error: fetchError } = await supabase
          .from("files")
          .select("*")
          .eq("id", fileId)
          .maybeSingle();

        if (fetchError) {
          console.error(`[LinkSaver] Error fetching file ${fileId}:`, fetchError);
          continue;
        }

        if (!originalFile || originalFile.is_deleted) {
          console.warn(`[LinkSaver] File ${fileId} not found or deleted`);
          Toast.show("File is no longer available.", {
            duration: Toast.durations.SHORT,
            position: Toast.positions.TOP,
            backgroundColor: "#F59E0B",
            textColor: "#FFFFFF",
          });
          continue;
        }

        console.log(`[LinkSaver] Found file: ${originalFile.display_name}`);

        setTasks((prev) =>
          prev.map((t) => 
            t.id === taskId 
              ? { ...t, status: "cloning" as const, progress: 30 + Math.round((i / resolvedFileIds.length) * 40) } 
              : t
          )
        );

        // Generate new storage key for cloned file
        const newStorageKey = generateStorageKey(userId, originalFile.display_name);
        const oldStorageKey = originalFile.storage_key;

        // Copy the storage object (no download needed)
        const { error: copyError } = await supabase.storage
          .from(BUCKET_NAME)
          .copy(oldStorageKey, newStorageKey);

        if (copyError) {
          console.error(`[LinkSaver] Failed to copy storage object:`, copyError);
          Toast.show(getFriendlyErrorMessage("storage_error"), {
            duration: Toast.durations.SHORT,
            position: Toast.positions.TOP,
            backgroundColor: "#EF4444",
            textColor: "#FFFFFF",
          });
          continue;
        }

        console.log(`[LinkSaver] Storage object copied: ${oldStorageKey} → ${newStorageKey}`);

        setTasks((prev) =>
          prev.map((t) => 
            t.id === taskId 
              ? { ...t, progress: 70 + Math.round((i / resolvedFileIds.length) * 20) } 
              : t
          )
        );

        // Insert new row in files table for current user
        const { data: insertedRow, error: insertError } = await supabase
          .from("files")
          .insert({
            owner_id: userId,
            bucket_id: BUCKET_NAME,
            storage_key: newStorageKey,
            display_name: originalFile.display_name,
            mime_type: originalFile.mime_type,
            size: originalFile.size,
            type: originalFile.type,
            thumbnail_url: originalFile.thumbnail_url, // Reuse original thumbnail
            is_deleted: false,
          })
          .select("*")
          .single();

        if (insertError || !insertedRow) {
          console.error(`[LinkSaver] Database insert failed:`, insertError);
          // Try to clean up the copied storage object
          await supabase.storage.from(BUCKET_NAME).remove([newStorageKey]);
          continue;
        }

        console.log(`[LinkSaver] File imported successfully: ${insertedRow.id}`);

        // Get signed URL for the new file
        const { data: signedUrlData } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(newStorageKey, 3600);

        const fileUri = signedUrlData?.signedUrl || "";

        // Add to local query cache
        const newFile: FileItem = {
          id: insertedRow.id,
          ownerUserId: userId,
          name: insertedRow.display_name,
          displayName: insertedRow.display_name,
          type: insertedRow.type,
          sizeBytes: insertedRow.size,
          uri: fileUri,
          thumbnailUrl: insertedRow.thumbnail_url || undefined,
          createdAt: insertedRow.created_at || new Date().toISOString(),
          isDeleted: false,
          isSecured: false,
          bucketId: BUCKET_NAME,
          storageKey: newStorageKey,
        };

        addFileToQuery(newFile, {
          onSuccess: () => {
            console.log(`[LinkSaver] File added to query cache`);
          },
          onError: (error) => {
            console.error(`[LinkSaver] Failed to add to query cache:`, error);
          },
        });

        importedCount++;
      } catch (fileError) {
        console.error(`[LinkSaver] Error processing file ${fileId}:`, fileError);
      }
    }

    return importedCount;
  };

  const startRemoteUpload = async (url: string) => {
    if (!currentUser) {
      Toast.show(getFriendlyErrorMessage("not_authenticated"), {
        duration: Toast.durations.SHORT,
        position: Toast.positions.TOP,
        backgroundColor: "#F59E0B",
        textColor: "#FFFFFF",
      });
      return;
    }

    const taskId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const newTask: RemoteUploadTask = {
      id: taskId,
      url,
      filename: "NovaBox Share Link",
      status: "loading",
      progress: 0,
    };

    setTasks((prev) => [...prev, newTask]);
    setUrlInput("");

    try {
      const importedCount = await importFromNovaBoxLink(url, taskId);

      if (importedCount === 0) {
        throw new Error(getFriendlyErrorMessage("no_files_imported"));
      }

      // Refresh file list
      if (currentUser.id) {
        await fileRepository.initializeFromRemote(currentUser.id);
      }

      setTasks((prev) =>
        prev.map((t) => 
          t.id === taskId 
            ? { ...t, status: "done" as const, progress: 100, filesImported: importedCount } 
            : t
        )
      );

      const message = importedCount === 1 
        ? "File imported successfully!"
        : `${importedCount} files imported successfully!`;

      Toast.show(message, {
        duration: Toast.durations.LONG,
        position: Toast.positions.TOP,
        shadow: true,
        animation: true,
        backgroundColor: "#10B981",
        textColor: "#FFFFFF",
      });
    } catch (error) {
      console.error("[LinkSaver] Import failed:", error);

      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, status: "error" as const, errorMessage }
            : t
        )
      );

      Toast.show(errorMessage, {
        duration: Toast.durations.LONG,
        position: Toast.positions.TOP,
        shadow: true,
        animation: true,
        backgroundColor: "#EF4444",
        textColor: "#FFFFFF",
      });
    }
  };

  const handleStartUpload = () => {
    const trimmedUrl = urlInput.trim();
    
    if (!trimmedUrl) {
      Toast.show("Please enter a URL", {
        duration: Toast.durations.SHORT,
        position: Toast.positions.TOP,
        backgroundColor: "#F59E0B",
        textColor: "#FFFFFF",
      });
      return;
    }

    if (!trimmedUrl.startsWith("http://") && !trimmedUrl.startsWith("https://")) {
      Toast.show(getFriendlyErrorMessage("invalid_url"), {
        duration: Toast.durations.SHORT,
        position: Toast.positions.TOP,
        backgroundColor: "#F59E0B",
        textColor: "#FFFFFF",
      });
      return;
    }

    startRemoteUpload(trimmedUrl);
  };

  const handleCancelTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const getStatusIcon = (status: RemoteUploadTask["status"]) => {
    switch (status) {
      case "loading":
        return <Download color={themeColors.primary} size={18} />;
      case "cloning":
        return <Upload color={themeColors.primary} size={18} />;
      case "done":
        return <CheckCircle color="#10B981" size={18} />;
      case "error":
        return <AlertCircle color="#EF4444" size={18} />;
    }
  };

  const getStatusText = (task: RemoteUploadTask) => {
    switch (task.status) {
      case "loading":
        return `Loading metadata... ${task.progress}%`;
      case "cloning":
        return `Cloning files... ${task.progress}%`;
      case "done":
        if (task.filesImported) {
          return task.filesImported === 1 
            ? "1 file imported" 
            : `${task.filesImported} files imported`;
        }
        return "Complete";
      case "error":
        return task.errorMessage || getFriendlyErrorMessage("unknown");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <LinearGradient
        colors={[themeColors.gradient.start, themeColors.gradient.end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}
      >
        <Link2 color="#FFFFFF" size={32} />
        <Text style={styles.headerTitle}>Remote Upload</Text>
        <Text style={styles.headerSubtitle}>Save files from the web to your cloud</Text>
      </LinearGradient>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={[styles.inputCard, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
          <Text style={[styles.inputLabel, { color: themeColors.text }]}>Paste Link</Text>
          <TextInput
            style={[styles.input, { backgroundColor: themeColors.background, color: themeColors.text, borderColor: themeColors.border }]}
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="https://nova1box.com/share?id=..."
            placeholderTextColor={themeColors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            testID="url-input"
          />

          <TouchableOpacity
            style={styles.startButtonContainer}
            onPress={handleStartUpload}
            activeOpacity={0.8}
            testID="start-button"
          >
            <LinearGradient
              colors={[themeColors.gradient.start, themeColors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startButton}
            >
              <Link2 color="#FFFFFF" size={20} />
              <Text style={styles.startButtonText}>Start Upload</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {tasks.length > 0 && (
          <View style={styles.tasksSection}>
            <Text style={[styles.tasksTitle, { color: themeColors.text }]}>Active Tasks</Text>

            {tasks.map((task) => (
              <View
                key={task.id}
                style={[styles.taskCard, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}
              >
                <View style={styles.taskHeader}>
                  {getStatusIcon(task.status)}
                  <View style={styles.taskInfo}>
                    <Text style={[styles.taskFilename, { color: themeColors.text }]} numberOfLines={1}>
                      {task.filename}
                    </Text>
                    <Text style={[styles.taskStatus, { color: themeColors.textSecondary }]}>
                      {getStatusText(task)}
                    </Text>
                  </View>
                  
                  {(task.status === "done" || task.status === "error") && (
                    <TouchableOpacity
                      onPress={() => handleCancelTask(task.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <X color={themeColors.textSecondary} size={20} />
                    </TouchableOpacity>
                  )}
                </View>

                {(task.status === "loading" || task.status === "cloning") && (
                  <View style={[styles.progressBar, { backgroundColor: themeColors.background }]}>
                    <LinearGradient
                      colors={[themeColors.gradient.start, themeColors.gradient.end]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.progressFill, { width: `${task.progress}%` }]}
                    />
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={[styles.infoCard, { backgroundColor: themeColors.card, borderColor: themeColors.border }]}>
          <Text style={[styles.infoTitle, { color: themeColors.text }]}>💡 How it works</Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            1. Paste a NovaBox share link (from nova1box.com/share)
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            2. We&apos;ll load the original file metadata from your cloud
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            3. Clone the file(s) directly to your account (no download needed)
          </Text>
          <Text style={[styles.infoText, { color: themeColors.textSecondary }]}>
            4. Files appear instantly in your file list
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginTop: 12,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "500" as const,
    textAlign: "center",
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  inputCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "700" as const,
    marginBottom: 12,
  },
  input: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 16,
    fontSize: 15,
    fontWeight: "500" as const,
    marginBottom: 16,
  },
  startButtonContainer: {
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  startButton: {
    flexDirection: "row",
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  startButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  tasksSection: {
    marginBottom: 20,
  },
  tasksTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  taskCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  taskHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  taskInfo: {
    flex: 1,
  },
  taskFilename: {
    fontSize: 15,
    fontWeight: "600" as const,
    marginBottom: 4,
  },
  taskStatus: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  infoCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    fontWeight: "500" as const,
    marginBottom: 8,
    lineHeight: 20,
  },
});
