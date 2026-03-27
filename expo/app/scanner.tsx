/**
 * Scanner PDF Upload Fix:
 * 
 * Root cause: The previous implementation used `response.blob()` which doesn't exist in
 * React Native/Hermes environment, causing "Property 'blob' doesn't exist" errors.
 * 
 * Solution: Switched to expo-file-system's legacy API + base64-arraybuffer to upload PDFs:
 * 1. Read the generated PDF as base64 using FileSystem.readAsStringAsync()
 * 2. Convert base64 to ArrayBuffer using base64-arraybuffer's decode() function
 * 3. Upload the ArrayBuffer directly to Supabase Storage
 * 
 * This implementation reuses the same Supabase bucket and metadata system as the rest
 * of the app (bucket: "novabox-files", path: userId/timestamp_filename.pdf).
 */

import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  FlatList,
  Modal,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { X, Camera, Check, RotateCw, FileText, Wand2 } from "lucide-react-native";
import * as ImageManipulator from "expo-image-manipulator";
import * as Print from "expo-print";
import * as FileSystem from "expo-file-system/legacy";
import { decode as decodeBase64 } from "base64-arraybuffer";
import { useAuth } from "@/contexts/AuthContext";
import { useFiles } from "@/hooks/useFiles";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabaseClient";
import { fileRepository } from "@/repositories/FileRepository";
import { FileItem } from "@/types";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const BUCKET_NAME = "novabox-files";

function sanitizeFileName(fileName: string): string {
  const sanitized = fileName.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
  return sanitized;
}

function generateStorageKey(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const safeName = sanitizeFileName(fileName);
  return `${userId}/${timestamp}_${safeName}`;
}

interface CapturedImage {
  uri: string;
  width: number;
  height: number;
}

export default function ScannerScreen() {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { addFile: addFileToQuery } = useFiles();
  const colors = useThemeColor();
  const insets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [capturedImages, setCapturedImages] = useState<CapturedImage[]>([]);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [reviewModalVisible, setReviewModalVisible] = useState<boolean>(false);
  const [selectedImage, setSelectedImage] = useState<CapturedImage | null>(null);
  const [documentMode, setDocumentMode] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState<boolean>(false);

  const cameraRef = useRef<CameraView>(null);

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current || isCapturing) return;

    try {
      setIsCapturing(true);
      console.log("Taking photo...");

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });

      if (photo) {
        console.log("Photo captured:", photo.uri);
        setCapturedImages((prev) => [...prev, { uri: photo.uri, width: photo.width, height: photo.height }]);
      }
    } catch (error) {
      console.error("Error capturing photo:", error);
      Alert.alert("Error", "Failed to capture photo. Please try again.");
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing]);

  const handleRemoveImage = (index: number) => {
    setCapturedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleReviewImage = (image: CapturedImage) => {
    setSelectedImage(image);
    setDocumentMode(false);
    setReviewModalVisible(true);
  };

  const applyDocumentFilter = async () => {
    if (!selectedImage) return;

    try {
      setIsProcessing(true);
      console.log("Applying document filter to:", selectedImage.uri);

      const manipResult = await ImageManipulator.manipulateAsync(
        selectedImage.uri,
        [],
        {
          compress: 0.8,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      const updatedImages = capturedImages.map((img) =>
        img.uri === selectedImage.uri
          ? { ...img, uri: manipResult.uri }
          : img
      );

      setCapturedImages(updatedImages);
      setSelectedImage({ ...selectedImage, uri: manipResult.uri });
      setDocumentMode(!documentMode);

      console.log("Document filter applied");
    } catch (error) {
      console.error("Error applying filter:", error);
      Alert.alert("Error", "Failed to apply filter");
    } finally {
      setIsProcessing(false);
    }
  };

  const generatePDF = async () => {
    if (capturedImages.length === 0) {
      Alert.alert("No Images", "Please capture at least one image before generating PDF.");
      return;
    }

    if (!currentUser?.id) {
      Alert.alert("Error", "You must be signed in to upload files.");
      return;
    }

    try {
      setIsGeneratingPDF(true);
      const userId = currentUser.id;
      console.log("[Scanner] Generating PDF from", capturedImages.length, "images...");

      const imagesHtml = capturedImages
        .map((img, index) => {
          return `
            <div style="page-break-after: ${index === capturedImages.length - 1 ? "avoid" : "always"}; text-align: center; padding: 20px;">
              <img src="${img.uri}" style="max-width: 100%; max-height: 90vh; object-fit: contain;" />
            </div>
          `;
        })
        .join("");

      const html = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
              body { margin: 0; padding: 0; }
              @page { margin: 0; }
            </style>
          </head>
          <body>
            ${imagesHtml}
          </body>
        </html>
      `;

      const now = new Date();
      const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
      const fileName = `Scan_${timestamp}.pdf`;

      const { uri: pdfUri } = await Print.printToFileAsync({
        html,
        base64: false,
      });

      console.log("[Scanner] PDF generated:", pdfUri);

      const fileInfo = await FileSystem.getInfoAsync(pdfUri);
      if (!fileInfo.exists) {
        throw new Error("PDF file not found after generation");
      }

      const fileSize = fileInfo.size || 0;
      console.log("[Scanner] PDF file size:", fileSize, "bytes");

      const storageKey = generateStorageKey(userId, fileName);
      console.log("[Scanner] Storage key:", storageKey);
      console.log("[Scanner] Uploading to bucket:", BUCKET_NAME);

      console.log("[Scanner] Reading PDF file as base64...");
      const base64Data = await FileSystem.readAsStringAsync(pdfUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      if (!base64Data) {
        throw new Error("Failed to read PDF file as base64");
      }

      console.log("[Scanner] Converting base64 to ArrayBuffer...");
      const arrayBuffer = decodeBase64(base64Data);
      console.log("[Scanner] ArrayBuffer size:", arrayBuffer.byteLength, "bytes");

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storageKey, arrayBuffer, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        console.error("[Scanner] Supabase upload error:", {
          message: uploadError.message,
          bucket: BUCKET_NAME,
          storageKey,
          error: uploadError,
        });
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      console.log("[Scanner] PDF uploaded successfully:", uploadData);

      const { data: insertedRow, error: insertError } = await supabase
        .from("files")
        .insert({
          owner_id: userId,
          bucket_id: BUCKET_NAME,
          storage_key: storageKey,
          display_name: fileName,
          mime_type: "application/pdf",
          size: fileSize,
          type: "document",
          thumbnail_url: null,
          is_deleted: false,
        })
        .select("*")
        .single();

      if (insertError || !insertedRow) {
        console.error("[Scanner] Database insert error:", insertError);
        throw new Error(`Failed to save file metadata: ${insertError?.message || "Unknown error"}`);
      }

      console.log("[Scanner] File metadata inserted successfully:", insertedRow.id);

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storageKey);

      const fileUri = publicUrlData?.publicUrl || "";

      const newFile: FileItem = {
        id: insertedRow.id,
        ownerUserId: userId,
        name: fileName,
        displayName: fileName,
        type: "document",
        mimeType: "application/pdf",
        sizeBytes: fileSize,
        uri: fileUri,
        createdAt: insertedRow.created_at || new Date().toISOString(),
        isDeleted: false,
        isSecured: false,
        bucketId: BUCKET_NAME,
        storageKey: storageKey,
      };

      console.log("[Scanner] Adding file to local cache...");
      addFileToQuery(newFile, {
        onSuccess: async () => {
          console.log("[Scanner] Re-syncing all files from Supabase after upload...");
          await fileRepository.initializeFromRemote(userId);
          
          setIsGeneratingPDF(false);
          
          Alert.alert(
            "Success",
            `PDF "${fileName}" has been saved to your cloud storage.`,
            [
              {
                text: "OK",
                onPress: () => {
                  setCapturedImages([]);
                  router.back();
                },
              },
            ]
          );
          console.log("[Scanner] PDF upload complete");
        },
        onError: (error) => {
          setIsGeneratingPDF(false);
          console.error("[Scanner] Error adding file to local cache:", error);
          Alert.alert("Partial Success", "PDF uploaded to cloud but failed to sync locally. Please refresh the app.");
        },
      });
    } catch (error) {
      setIsGeneratingPDF(false);
      console.error("[Scanner] Error generating or uploading PDF:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
      Alert.alert("Error", `Failed to generate or upload PDF: ${errorMessage}`);
    }
  };

  const toggleCameraFacing = () => {
    setFacing((current: CameraType) => (current === "back" ? "front" : "back"));
  };

  if (!permission) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={styles.permissionContainer}>
          <View style={[styles.permissionIcon, { backgroundColor: colors.card }]}>
            <Camera color={colors.primary} size={48} />
          </View>
          <Text style={[styles.permissionTitle, { color: colors.text }]}>
            Camera Permission Required
          </Text>
          <Text style={[styles.permissionMessage, { color: colors.textSecondary }]}>
            We need your permission to use the camera to scan documents
          </Text>
          <TouchableOpacity
            style={[styles.permissionButton, { backgroundColor: colors.primary }]}
            onPress={requestPermission}
          >
            <Text style={styles.permissionButtonText}>Grant Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.cancelButton, { backgroundColor: colors.card }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.cancelButtonText, { color: colors.text }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing={facing}>
        <View style={[styles.overlay, { paddingTop: insets.top }]}>
          <View style={styles.topControls}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                if (capturedImages.length > 0) {
                  Alert.alert(
                    "Discard Scans?",
                    "Are you sure you want to discard all captured images?",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Discard",
                        style: "destructive",
                        onPress: () => router.back(),
                      },
                    ]
                  );
                } else {
                  router.back();
                }
              }}
            >
              <View style={styles.controlIconBg}>
                <X color="#FFFFFF" size={24} />
              </View>
            </TouchableOpacity>

            <Text style={styles.title}>Nova Scanner</Text>

            <TouchableOpacity style={styles.flipButton} onPress={toggleCameraFacing}>
              <View style={styles.controlIconBg}>
                <RotateCw color="#FFFFFF" size={24} />
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.guideline} />

          <View style={styles.bottomControls}>
            {capturedImages.length > 0 && (
              <View style={styles.thumbnailList}>
                <FlatList
                  horizontal
                  data={capturedImages}
                  keyExtractor={(item, index) => `${item.uri}-${index}`}
                  renderItem={({ item, index }) => (
                    <TouchableOpacity
                      style={styles.thumbnailItem}
                      onPress={() => handleReviewImage(item)}
                      onLongPress={() => {
                        Alert.alert(
                          "Remove Image",
                          "Remove this image from the scan?",
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Remove",
                              style: "destructive",
                              onPress: () => handleRemoveImage(index),
                            },
                          ]
                        );
                      }}
                    >
                      <Image source={{ uri: item.uri }} style={styles.thumbnail} />
                      <View style={styles.thumbnailBadge}>
                        <Text style={styles.thumbnailBadgeText}>{index + 1}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbnailContent}
                />
              </View>
            )}

            <View style={styles.captureRow}>
              {capturedImages.length > 0 && (
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: colors.primary }]}
                  onPress={generatePDF}
                  disabled={isGeneratingPDF}
                >
                  {isGeneratingPDF ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <FileText color="#FFFFFF" size={20} />
                      <Text style={styles.actionButtonText}>
                        Generate PDF ({capturedImages.length})
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.captureButton, isCapturing && styles.captureButtonDisabled]}
                onPress={handleCapture}
                disabled={isCapturing}
              >
                <LinearGradient
                  colors={[colors.gradient.start, colors.gradient.end]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.captureButtonGradient}
                >
                  <Camera color="#FFFFFF" size={32} />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </CameraView>

      <Modal
        visible={reviewModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setReviewModalVisible(false)}
      >
        <View style={[styles.reviewModal, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          <View style={styles.reviewHeader}>
            <TouchableOpacity
              style={styles.reviewCloseButton}
              onPress={() => setReviewModalVisible(false)}
            >
              <X color={colors.text} size={24} />
            </TouchableOpacity>
            <Text style={[styles.reviewTitle, { color: colors.text }]}>Review Image</Text>
            <TouchableOpacity
              style={[styles.filterButton, documentMode && { backgroundColor: colors.primary }]}
              onPress={applyDocumentFilter}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator color={documentMode ? "#FFFFFF" : colors.primary} size="small" />
              ) : (
                <Wand2 color={documentMode ? "#FFFFFF" : colors.primary} size={20} />
              )}
            </TouchableOpacity>
          </View>

          {selectedImage && (
            <View style={styles.reviewImageContainer}>
              <Image source={{ uri: selectedImage.uri }} style={styles.reviewImage} resizeMode="contain" />
            </View>
          )}

          <View style={styles.reviewActions}>
            <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>
              {documentMode ? "Document Filter Applied" : "Normal Mode"}
            </Text>
            <TouchableOpacity
              style={[styles.doneButton, { backgroundColor: colors.primary }]}
              onPress={() => setReviewModalVisible(false)}
            >
              <Check color="#FFFFFF" size={20} />
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
  },
  topControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  closeButton: {
    width: 44,
    height: 44,
  },
  flipButton: {
    width: 44,
    height: 44,
  },
  controlIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  guideline: {
    position: "absolute",
    top: "50%",
    left: 40,
    right: 40,
    height: SCREEN_HEIGHT * 0.6,
    marginTop: -(SCREEN_HEIGHT * 0.3),
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.6)",
    borderRadius: 16,
    borderStyle: "dashed",
  },
  bottomControls: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  thumbnailList: {
    marginBottom: 20,
  },
  thumbnailContent: {
    gap: 12,
  },
  thumbnailItem: {
    position: "relative",
  },
  thumbnail: {
    width: 80,
    height: 100,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  thumbnailBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700" as const,
  },
  captureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  captureButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  captureButtonGradient: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  captureButtonDisabled: {
    opacity: 0.6,
  },
  reviewModal: {
    flex: 1,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  reviewCloseButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(59, 130, 246, 0.1)",
  },
  reviewImageContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  reviewImage: {
    width: SCREEN_WIDTH - 40,
    height: SCREEN_HEIGHT - 300,
  },
  reviewActions: {
    padding: 20,
    gap: 12,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: "600" as const,
    textAlign: "center",
  },
  doneButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  doneButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  permissionContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  permissionIcon: {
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
  permissionTitle: {
    fontSize: 22,
    fontWeight: "700" as const,
    marginBottom: 12,
    textAlign: "center",
  },
  permissionMessage: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 32,
    maxWidth: 280,
  },
  permissionButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    marginBottom: 12,
    minWidth: 200,
    alignItems: "center",
  },
  permissionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  cancelButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    minWidth: 200,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
});
