import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { Upload, File, Image, Video, FileText } from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { FileType } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import * as FileSystem from "expo-file-system/legacy";
import { generateVideoThumbnail } from "@/lib/videoThumbnails";
import { getFriendlyErrorMessage } from "@/lib/utils";
import Toast from "react-native-root-toast";

const BUCKET_NAME = 'novabox-files';
const THUMBNAILS_FOLDER = 'thumbnails';

function sanitizeFileName(fileName: string): string {
  return fileName.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
}

function generateStorageKey(userId: string, originalName: string): string {
  const timestamp = Date.now();
  const safeName = sanitizeFileName(originalName || 'file');
  return `${userId}/${timestamp}_${safeName}`;
}

function getFileType(mimeType: string): FileType {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (
    mimeType.includes("pdf") ||
    mimeType.includes("document") ||
    mimeType.includes("text")
  )
    return "document";
  return "other";
}

async function uploadThumbnailToStorage(
  thumbnailLocalUri: string,
  userId: string,
  originalFileName: string
): Promise<string | null> {
  try {
    const thumbnailName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${sanitizeFileName(originalFileName)}.jpg`;
    console.log("[Thumbnail] Uploading thumbnail to storage:", thumbnailName);
    
    const thumbnailData = await FileSystem.readAsStringAsync(thumbnailLocalUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const arrayBuffer = Uint8Array.from(atob(thumbnailData), c => c.charCodeAt(0));
    const thumbnailStorageKey = `${THUMBNAILS_FOLDER}/${userId}/${thumbnailName}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(thumbnailStorageKey, arrayBuffer, {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      console.warn("[Thumbnail] Failed to upload thumbnail:", uploadError.message);
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(thumbnailStorageKey);

    const thumbnailUrl = publicUrlData?.publicUrl || null;
    console.log("[Thumbnail] Thumbnail uploaded successfully:", thumbnailUrl);
    return thumbnailUrl;
  } catch (error) {
    console.warn("[Thumbnail] Error uploading thumbnail:", error);
    return null;
  }
}

export default function UploadScreen() {
  const colors = useThemeColor();
  const { currentUser } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);

  const handlePickDocument = async () => {
    if (!currentUser) {
      Toast.show(getFriendlyErrorMessage("not_authenticated"), {
        duration: Toast.durations.SHORT,
        position: Toast.positions.TOP,
        backgroundColor: "#F59E0B",
        textColor: "#FFFFFF",
      });
      return;
    }

    try {
      setIsUploading(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setIsUploading(false);
        return;
      }

      const asset = result.assets[0];
      const fileType = getFileType(asset.mimeType || "application/octet-stream");
      const isVideo = fileType === "video";
      
      const storageKey = generateStorageKey(currentUser.id, asset.name);

      console.log("[Upload] Starting file upload:", {
        displayName: asset.name,
        storageKey,
        bucket: BUCKET_NAME,
        size: asset.size,
        type: fileType,
      });

      const fileData = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const arrayBuffer = Uint8Array.from(atob(fileData), c => c.charCodeAt(0));

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storageKey, arrayBuffer, {
          contentType: asset.mimeType || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        console.error("[Upload] Storage upload error:", {
          bucket: BUCKET_NAME,
          storageKey,
          error: uploadError.message,
        });
        throw new Error(getFriendlyErrorMessage("storage_error"));
      }

      console.log("[Upload] File uploaded to storage successfully:", uploadData.path);

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storageKey);

      const publicUrl = publicUrlData?.publicUrl || '';
      console.log("[Upload] Public URL generated:", publicUrl);

      let thumbnailUrl: string | null = null;
      if (isVideo) {
        console.log("[Upload] Generating thumbnail for video:", asset.name);
        try {
          const thumbnailLocalUri = await generateVideoThumbnail({
            uri: asset.uri,
            time: 1000,
          });

          if (thumbnailLocalUri) {
            thumbnailUrl = await uploadThumbnailToStorage(thumbnailLocalUri, currentUser.id, asset.name);
          } else {
            console.warn("[Upload] Thumbnail generation returned null");
          }
        } catch (error) {
          console.warn("[Upload] Failed to generate or upload thumbnail:", error);
        }
      }

      const { data: dbData, error: dbError } = await supabase
        .from('files')
        .insert({
          owner_id: currentUser.id,
          bucket_id: BUCKET_NAME,
          storage_key: storageKey,
          display_name: asset.name,
          mime_type: asset.mimeType || "application/octet-stream",
          size: asset.size || 0,
          type: fileType,
          thumbnail_url: thumbnailUrl,
          created_at: new Date().toISOString(),
          is_deleted: false,
          is_secured: false,
        })
        .select()
        .single();

      if (dbError) {
        console.error("[Upload] Database insert error:", dbError.message);
        throw new Error(getFriendlyErrorMessage("database_error"));
      }

      console.log("[Upload] File record created in database successfully with ID:", dbData?.id);
      
      await queryClient.invalidateQueries({ queryKey: ['files'], refetchType: 'all' });
      await queryClient.refetchQueries({ queryKey: ['files'], type: 'active' });
      
      Toast.show("File uploaded successfully!", {
        duration: Toast.durations.LONG,
        position: Toast.positions.TOP,
        backgroundColor: "#10B981",
        textColor: "#FFFFFF",
      });
      router.replace('/(drawer)/(tabs)/home');
    } catch (error) {
      console.error("Error uploading file:", error);
      const errorMessage = error instanceof Error ? error.message : getFriendlyErrorMessage("unknown");
      Toast.show(errorMessage, {
        duration: Toast.durations.LONG,
        position: Toast.positions.TOP,
        backgroundColor: "#EF4444",
        textColor: "#FFFFFF",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          title: "Upload Files",
        }}
      />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroSection}>
            <View
              style={[
                styles.uploadIconCircle,
                { backgroundColor: colors.primary + "20" },
              ]}
            >
              <Upload color={colors.primary} size={64} strokeWidth={2} />
            </View>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              Upload Your Files
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
              Upload photos, videos, documents, and more to your cloud storage
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.mainUploadButton,
              { backgroundColor: colors.primary },
              isUploading && styles.disabledButton,
            ]}
            onPress={handlePickDocument}
            disabled={isUploading}
            activeOpacity={0.8}
          >
            {isUploading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <File color="#FFFFFF" size={24} />
            )}
            <Text style={styles.mainUploadButtonText}>
              {isUploading ? "Uploading..." : "Choose Files"}
            </Text>
          </TouchableOpacity>

          <View style={styles.categoryGrid}>
            <View
              style={[styles.categoryCard, { backgroundColor: colors.card }]}
            >
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: "#10B981" + "20" },
                ]}
              >
                <Image color="#10B981" size={32} />
              </View>
              <Text style={[styles.categoryTitle, { color: colors.text }]}>
                Photos
              </Text>
              <Text
                style={[
                  styles.categoryDescription,
                  { color: colors.textSecondary },
                ]}
              >
                JPG, PNG, GIF
              </Text>
            </View>

            <View
              style={[styles.categoryCard, { backgroundColor: colors.card }]}
            >
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: "#EF4444" + "20" },
                ]}
              >
                <Video color="#EF4444" size={32} />
              </View>
              <Text style={[styles.categoryTitle, { color: colors.text }]}>
                Videos
              </Text>
              <Text
                style={[
                  styles.categoryDescription,
                  { color: colors.textSecondary },
                ]}
              >
                MP4, MOV, AVI
              </Text>
            </View>

            <View
              style={[styles.categoryCard, { backgroundColor: colors.card }]}
            >
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: "#3B82F6" + "20" },
                ]}
              >
                <FileText color="#3B82F6" size={32} />
              </View>
              <Text style={[styles.categoryTitle, { color: colors.text }]}>
                Documents
              </Text>
              <Text
                style={[
                  styles.categoryDescription,
                  { color: colors.textSecondary },
                ]}
              >
                PDF, DOC, TXT
              </Text>
            </View>

            <View
              style={[styles.categoryCard, { backgroundColor: colors.card }]}
            >
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: "#8B5CF6" + "20" },
                ]}
              >
                <File color="#8B5CF6" size={32} />
              </View>
              <Text style={[styles.categoryTitle, { color: colors.text }]}>
                Other Files
              </Text>
              <Text
                style={[
                  styles.categoryDescription,
                  { color: colors.textSecondary },
                ]}
              >
                ZIP, APK, etc.
              </Text>
            </View>
          </View>

          <View
            style={[styles.infoCard, { backgroundColor: colors.card }]}
          >
            <Text style={[styles.infoTitle, { color: colors.text }]}>
              💡 Upload Tips
            </Text>
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              • Files are stored securely in your cloud
            </Text>
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              • Maximum file size: 2GB
            </Text>
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              • All file types are supported
            </Text>
          </View>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 120,
  },
  heroSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  uploadIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "700" as const,
    marginBottom: 8,
    textAlign: "center",
  },
  heroSubtitle: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  mainUploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 16,
    marginBottom: 32,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  mainUploadButtonText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  disabledButton: {
    opacity: 0.6,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 32,
  },
  categoryCard: {
    width: "47%",
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
  },
  categoryIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: "600" as const,
    marginBottom: 4,
  },
  categoryDescription: {
    fontSize: 12,
    textAlign: "center",
  },
  infoCard: {
    padding: 20,
    borderRadius: 16,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 4,
  },
});
