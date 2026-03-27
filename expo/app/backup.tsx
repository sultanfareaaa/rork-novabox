import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import * as MediaLibrary from "expo-media-library";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { decode as decodeBase64 } from "base64-arraybuffer";
import { ArrowLeft, CloudUpload, Check, RefreshCw, Image as ImageIcon, PartyPopper } from "lucide-react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useFiles } from "@/hooks/useFiles";
import { FileItem, FileType } from "@/types";
import { supabase } from "@/lib/supabaseClient";
import { fileRepository } from "@/repositories/FileRepository";
import colors from "@/constants/colors";

const BUCKET_NAME = "novabox-files";
const SCREEN_WIDTH = Dimensions.get("window").width;
const NUM_COLUMNS = 3;
const ITEM_GAP = 2;
const ITEM_SIZE = (SCREEN_WIDTH - 32 - ITEM_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface LocalPhoto {
  id: string;
  uri: string;
  filename: string;
  creationTime: number;
  width: number;
  height: number;
  mediaType: string;
}

function sanitizeFileName(fileName: string): string {
  return fileName.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
}

function generateStorageKey(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const safeName = sanitizeFileName(fileName);
  return `${userId}/${timestamp}_${safeName}`;
}

export default function BackupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const { files: cloudFiles, addFile: addFileToQuery } = useFiles();

  const [permissionStatus, setPermissionStatus] = useState<MediaLibrary.PermissionStatus | null>(null);
  const [localPhotos, setLocalPhotos] = useState<LocalPhoto[]>([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState<boolean>(true);
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set());
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });

  const cloudFileNames = useMemo(() => {
    const names = new Set<string>();
    cloudFiles.forEach((file) => {
      if (file.type === "image") {
        names.add(file.name.toLowerCase());
        if (file.displayName) {
          names.add(file.displayName.toLowerCase());
        }
      }
    });
    console.log("Cloud file names cached:", names.size);
    return names;
  }, [cloudFiles]);

  const newPhotos = useMemo(() => {
    return localPhotos.filter((photo) => {
      const filename = photo.filename.toLowerCase();
      return !cloudFileNames.has(filename);
    });
  }, [localPhotos, cloudFileNames]);

  const requestPermission = useCallback(async () => {
    console.log("Requesting MediaLibrary permission...");
    const { status } = await MediaLibrary.requestPermissionsAsync();
    console.log("MediaLibrary permission status:", status);
    setPermissionStatus(status);
    return status === MediaLibrary.PermissionStatus.GRANTED;
  }, []);

  const loadLocalPhotos = useCallback(async () => {
    if (Platform.OS === "web") {
      console.log("MediaLibrary not supported on web");
      setIsLoadingPhotos(false);
      return;
    }

    setIsLoadingPhotos(true);
    try {
      console.log("Fetching recent photos from device...");
      const { assets } = await MediaLibrary.getAssetsAsync({
        first: 50,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });

      console.log(`Found ${assets.length} photos on device`);

      const photos: LocalPhoto[] = assets.map((asset) => ({
        id: asset.id,
        uri: asset.uri,
        filename: asset.filename,
        creationTime: asset.creationTime,
        width: asset.width,
        height: asset.height,
        mediaType: asset.mediaType,
      }));

      setLocalPhotos(photos);
    } catch (error) {
      console.error("Error loading photos:", error);
      Alert.alert("Error", "Failed to load photos from your device");
    } finally {
      setIsLoadingPhotos(false);
    }
  }, []);

  useEffect(() => {
    const initPermissions = async () => {
      if (Platform.OS === "web") {
        setPermissionStatus(MediaLibrary.PermissionStatus.DENIED);
        setIsLoadingPhotos(false);
        return;
      }

      const { status } = await MediaLibrary.getPermissionsAsync();
      console.log("Initial MediaLibrary permission status:", status);
      setPermissionStatus(status);

      if (status === MediaLibrary.PermissionStatus.GRANTED) {
        await loadLocalPhotos();
      } else {
        setIsLoadingPhotos(false);
      }
    };

    initPermissions();
  }, [loadLocalPhotos]);

  const handleGrantPermission = async () => {
    const granted = await requestPermission();
    if (granted) {
      await loadLocalPhotos();
    }
  };

  const togglePhotoSelection = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(photoId)) {
        newSet.delete(photoId);
      } else {
        newSet.add(photoId);
      }
      return newSet;
    });
  };

  const selectAllPhotos = () => {
    if (selectedPhotos.size === newPhotos.length) {
      setSelectedPhotos(new Set());
    } else {
      setSelectedPhotos(new Set(newPhotos.map((p) => p.id)));
    }
  };

  const generateThumbnail = async (fileUri: string): Promise<string | null> => {
    try {
      const result = await ImageManipulator.manipulateAsync(
        fileUri,
        [{ resize: { width: 300 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );
      return result.uri;
    } catch (error) {
      console.error("Error generating thumbnail:", error);
      return null;
    }
  };

  const uploadThumbnail = async (
    thumbnailUri: string,
    userId: string
  ): Promise<string | null> => {
    try {
      const base64Thumbnail = await FileSystem.readAsStringAsync(thumbnailUri, {
        encoding: FileSystem.EncodingType.Base64 as any,
      });

      const thumbnailBuffer = decodeBase64(base64Thumbnail);
      const thumbnailPath = `${userId}/thumbnails/${Date.now()}_thumb.jpg`;

      const { data: storageData, error: storageError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(thumbnailPath, thumbnailBuffer, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (storageError) {
        console.error("Error uploading thumbnail:", storageError);
        return null;
      }

      if (storageData?.path) {
        const { data: publicUrlData } = supabase.storage
          .from(BUCKET_NAME)
          .getPublicUrl(storageData.path);
        return publicUrlData?.publicUrl ?? null;
      }

      return null;
    } catch (error) {
      console.error("Error uploading thumbnail:", error);
      return null;
    }
  };

  const uploadSinglePhoto = async (photo: LocalPhoto): Promise<boolean> => {
    if (!currentUser) return false;

    const userId = currentUser.id;
    const storageKey = generateStorageKey(userId, photo.filename);

    try {
      console.log("Uploading photo:", photo.filename);

      const assetInfo = await MediaLibrary.getAssetInfoAsync(photo.id);
      const localUri = assetInfo.localUri || photo.uri;

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        throw new Error("No access token available");
      }

      const SUPABASE_URL = "https://zrqeqghpjlycgdcofine.supabase.co";
      const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET_NAME}/${storageKey}`;

      const fileInfo = await FileSystem.getInfoAsync(localUri);
      const fileSize = (fileInfo as any).size || 0;

      const uploadResult = await FileSystem.uploadAsync(uploadUrl, localUri, {
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT as any,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "image/jpeg",
        },
      });

      if (uploadResult.status !== 200) {
        console.error("Storage upload failed:", uploadResult.status);
        return false;
      }

      const { data: signedUrlData, error: signedUrlError } = await supabase.storage
        .from(BUCKET_NAME)
        .createSignedUrl(storageKey, 3600);

      if (signedUrlError) {
        console.error("Failed to create signed URL:", signedUrlError);
      }

      const signedUrl = signedUrlData?.signedUrl;

      let thumbnailUrl: string | null = null;
      const thumbnailUri = await generateThumbnail(localUri);
      if (thumbnailUri) {
        thumbnailUrl = await uploadThumbnail(thumbnailUri, userId);
      }

      const { data: insertedRow, error: insertError } = await supabase
        .from("files")
        .insert({
          owner_id: userId,
          bucket_id: BUCKET_NAME,
          storage_key: storageKey,
          display_name: photo.filename,
          mime_type: "image/jpeg",
          size: fileSize,
          type: "image" as FileType,
          thumbnail_url: thumbnailUrl,
          is_deleted: false,
        })
        .select("*")
        .single();

      if (insertError || !insertedRow) {
        console.error("Database insert error:", insertError);
        return false;
      }

      const newFile: FileItem = {
        id: insertedRow.id,
        ownerUserId: userId,
        name: photo.filename,
        displayName: photo.filename,
        type: "image" as FileType,
        sizeBytes: fileSize,
        uri: signedUrl || "",
        thumbnailUrl: thumbnailUrl || undefined,
        createdAt: insertedRow.created_at || new Date().toISOString(),
        isDeleted: false,
        isSecured: false,
        bucketId: BUCKET_NAME,
        storageKey: storageKey,
      };

      addFileToQuery(newFile, {
        onSuccess: () => {
          console.log("Photo added to local storage:", photo.filename);
        },
        onError: (error) => {
          console.error("Error adding photo to local storage:", error);
        },
      });

      return true;
    } catch (error) {
      console.error("Error uploading photo:", error);
      return false;
    }
  };

  const handleBackupAll = async () => {
    const photosToUpload = selectedPhotos.size > 0
      ? newPhotos.filter((p) => selectedPhotos.has(p.id))
      : newPhotos;

    if (photosToUpload.length === 0) {
      Alert.alert("No Photos", "No new photos to backup");
      return;
    }

    Alert.alert(
      "Backup Photos",
      `Upload ${photosToUpload.length} photo${photosToUpload.length === 1 ? "" : "s"} to your cloud?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Backup",
          onPress: async () => {
            setIsUploading(true);
            setUploadProgress({ current: 0, total: photosToUpload.length });

            let successCount = 0;
            for (let i = 0; i < photosToUpload.length; i++) {
              const photo = photosToUpload[i];
              setUploadProgress({ current: i + 1, total: photosToUpload.length });

              const success = await uploadSinglePhoto(photo);
              if (success) {
                successCount++;
              }
            }

            setIsUploading(false);
            setSelectedPhotos(new Set());

            if (currentUser) {
              await fileRepository.initializeFromRemote(currentUser.id);
            }

            Alert.alert(
              "Backup Complete",
              `Successfully uploaded ${successCount} of ${photosToUpload.length} photos`,
              [{ text: "OK", onPress: () => loadLocalPhotos() }]
            );
          },
        },
      ]
    );
  };

  const renderPhotoItem = ({ item }: { item: LocalPhoto }) => {
    const isSelected = selectedPhotos.has(item.id);

    return (
      <TouchableOpacity
        style={styles.photoItem}
        onPress={() => togglePhotoSelection(item.id)}
        activeOpacity={0.8}
        testID={`photo-item-${item.id}`}
      >
        <Image source={{ uri: item.uri }} style={styles.photoImage} resizeMode="cover" />
        <View style={[styles.selectionOverlay, isSelected && styles.selectionOverlayActive]}>
          <View style={[styles.selectionCircle, isSelected && styles.selectionCircleActive]}>
            {isSelected && <Check color="#FFFFFF" size={16} strokeWidth={3} />}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderPermissionDenied = () => (
    <View style={styles.emptyState}>
      <LinearGradient
        colors={[colors.gradient.start, colors.gradient.end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.emptyIconGradient}
      >
        <ImageIcon color="#FFFFFF" size={64} />
      </LinearGradient>
      <Text style={styles.emptyTitle}>Access Your Photos</Text>
      <Text style={styles.emptySubtitle}>
        Grant permission to access your photo library and start backing up your memories
      </Text>
      <TouchableOpacity style={styles.grantButtonContainer} onPress={handleGrantPermission}>
        <LinearGradient
          colors={[colors.gradient.start, colors.gradient.end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.grantButton}
        >
          <Text style={styles.grantButtonText}>Grant Access</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );

  const renderWebNotSupported = () => (
    <View style={styles.emptyState}>
      <LinearGradient
        colors={["#6B7280", "#9CA3AF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.emptyIconGradient}
      >
        <CloudUpload color="#FFFFFF" size={64} />
      </LinearGradient>
      <Text style={styles.emptyTitle}>Camera Backup</Text>
      <Text style={styles.emptySubtitle}>
        Camera backup is available on mobile devices. Please open this screen on your phone to backup photos.
      </Text>
    </View>
  );

  const renderAllBackedUp = () => (
    <View style={styles.emptyState}>
      <LinearGradient
        colors={["#10B981", "#34D399"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.emptyIconGradient}
      >
        <PartyPopper color="#FFFFFF" size={64} />
      </LinearGradient>
      <Text style={styles.emptyTitle}>You Are All Set! 🎉</Text>
      <Text style={styles.emptySubtitle}>
        All your recent photos are safely backed up to the cloud
      </Text>
      <TouchableOpacity style={styles.refreshButton} onPress={loadLocalPhotos}>
        <RefreshCw color={colors.primary} size={20} />
        <Text style={styles.refreshButtonText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );

  const renderLoading = () => (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.loadingText}>Scanning your photos...</Text>
    </View>
  );

  const renderUploadProgress = () => (
    <View style={styles.uploadProgressOverlay}>
      <View style={styles.uploadProgressCard}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.uploadProgressTitle}>Uploading Photos</Text>
        <Text style={styles.uploadProgressText}>
          {uploadProgress.current} of {uploadProgress.total}
        </Text>
        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${(uploadProgress.current / uploadProgress.total) * 100}%` },
            ]}
          />
        </View>
      </View>
    </View>
  );

  const photosToBackup = selectedPhotos.size > 0 ? selectedPhotos.size : newPhotos.length;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={[colors.gradient.start, colors.gradient.end]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              testID="back-button"
            >
              <ArrowLeft color="#FFFFFF" size={24} />
            </TouchableOpacity>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle}>Camera Backup</Text>
              <Text style={styles.headerSubtitle}>
                {newPhotos.length > 0
                  ? `${newPhotos.length} new photo${newPhotos.length === 1 ? "" : "s"} found`
                  : "Sync your memories to the cloud"}
              </Text>
            </View>
            {newPhotos.length > 0 && (
              <TouchableOpacity style={styles.selectAllButton} onPress={selectAllPhotos}>
                <Text style={styles.selectAllText}>
                  {selectedPhotos.size === newPhotos.length ? "Deselect" : "Select All"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>

        <View style={styles.content}>
          {Platform.OS === "web" ? (
            renderWebNotSupported()
          ) : permissionStatus !== MediaLibrary.PermissionStatus.GRANTED ? (
            renderPermissionDenied()
          ) : isLoadingPhotos ? (
            renderLoading()
          ) : newPhotos.length === 0 ? (
            renderAllBackedUp()
          ) : (
            <FlatList
              data={newPhotos}
              renderItem={renderPhotoItem}
              keyExtractor={(item) => item.id}
              numColumns={NUM_COLUMNS}
              contentContainerStyle={styles.gridContent}
              columnWrapperStyle={styles.gridRow}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>

        {newPhotos.length > 0 && !isLoadingPhotos && permissionStatus === MediaLibrary.PermissionStatus.GRANTED && (
          <View style={[styles.fabContainer, { paddingBottom: insets.bottom + 16 }]}>
            <TouchableOpacity
              style={styles.fabButton}
              onPress={handleBackupAll}
              disabled={isUploading}
              activeOpacity={0.9}
              testID="backup-fab"
            >
              <LinearGradient
                colors={[colors.gradient.start, colors.gradient.end]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.fabGradient}
              >
                <CloudUpload color="#FFFFFF" size={24} />
                <Text style={styles.fabText}>
                  Backup {photosToBackup} Photo{photosToBackup === 1 ? "" : "s"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {isUploading && renderUploadProgress()}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "500" as const,
  },
  selectAllButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 20,
  },
  selectAllText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600" as const,
  },
  content: {
    flex: 1,
  },
  gridContent: {
    padding: 16,
  },
  gridRow: {
    gap: ITEM_GAP,
    marginBottom: ITEM_GAP,
  },
  photoItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  photoImage: {
    width: "100%",
    height: "100%",
  },
  selectionOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-start",
    alignItems: "flex-end",
    padding: 6,
  },
  selectionOverlayActive: {
    backgroundColor: "rgba(76, 111, 255, 0.3)",
  },
  selectionCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  selectionCircleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyIconGradient: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 12,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
    maxWidth: 300,
    marginBottom: 32,
  },
  grantButtonContainer: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  grantButton: {
    paddingHorizontal: 32,
    paddingVertical: 18,
  },
  grantButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700" as const,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  refreshButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "600" as const,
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
    color: "#6B7280",
    fontWeight: "500" as const,
  },
  fabContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
  },
  fabButton: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  fabGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    gap: 12,
  },
  fabText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700" as const,
  },
  uploadProgressOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  uploadProgressCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    width: "80%",
    maxWidth: 320,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 12,
  },
  uploadProgressTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginTop: 20,
    marginBottom: 8,
  },
  uploadProgressText: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 20,
  },
  progressBarContainer: {
    width: "100%",
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
});
