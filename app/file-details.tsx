// RORK: Updated to handle fileId from route params and fetch file info from repository
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,

  Image as RNImage,
  Linking,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { fileRepository } from "@/repositories/FileRepository";
import ShareModal from "@/components/ShareModal";
import { FileText, Image as ImageIcon, Video, FileType as FileTypeIcon, Share2, Trash2, Play, ExternalLink, Download, Eye } from "lucide-react-native";
import { FileItem, FileType } from "@/types";
import { getFileDisplayName } from "@/lib/files";
import { formatFileSize } from "@/lib/utils";
import { downloadFileToDevice, DownloadableFile } from "@/lib/downloadToDevice";
import { usePremium } from "@/contexts/PremiumContext";
import ContentGateOverlay from "@/components/ads/ContentGateOverlay";
import { PremiumPromoModal } from "@/components/premium/PremiumPromoModal";
import { showInterstitial } from "@/services/ads/interstitial";
import { runContentGate } from "@/services/gating/contentGate";



function inferMimeType(type: FileType, fileName: string): string {
  if (type === "video") return "video/mp4";
  if (type === "image") return "image/jpeg";
  if (type === "document") {
    if (fileName.toLowerCase().endsWith(".pdf")) return "application/pdf";
    return "application/octet-stream";
  }
  return "application/octet-stream";
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getFileIcon(type: FileType) {
  switch (type) {
    case "video":
      return <Video color="#EF4444" size={80} />;
    case "image":
      return <ImageIcon color="#10B981" size={80} />;
    case "document":
      return <FileText color="#3B82F6" size={80} />;
    case "other":
      return <FileTypeIcon color="#6B7280" size={80} />;
  }
}

export default function FileDetailsScreen() {
  const params = useLocalSearchParams<{ fileId?: string; file?: string }>();
  const router = useRouter();
  const { isPremium } = usePremium();
  const [file, setFile] = useState<FileItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [shareModalVisible, setShareModalVisible] = useState<boolean>(false);
  const [showGateOverlay, setShowGateOverlay] = useState<boolean>(false);
  const [showPromoModal, setShowPromoModal] = useState<boolean>(false);
  const [gateComplete, setGateComplete] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [imageGateComplete, setImageGateComplete] = useState<boolean>(false);

  useEffect(() => {
    const loadFile = async () => {
      try {
        setIsLoading(true);
        
        if (params.fileId) {
          console.log("Loading file by ID:", params.fileId);
          const loadedFile = await fileRepository.getFileById(params.fileId as string);
          if (loadedFile) {
            setFile(loadedFile);
          } else {
            console.error("File not found with ID:", params.fileId);
          }
        } else if (params.file) {
          const parsedFile = JSON.parse(params.file as string) as FileItem;
          setFile(parsedFile);
        }
      } catch (error) {
        console.error("Failed to load file:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadFile();
  }, [params.fileId, params.file]);

  useEffect(() => {
    const runGateForImage = async () => {
      if (!file || file.type !== "image") {
        setImageGateComplete(true);
        return;
      }

      if (isPremium) {
        setImageGateComplete(true);
        return;
      }

      console.log("[FileDetails] Running content gate for image");
      setImageGateComplete(false);

      await runContentGate("image", isPremium, {
        onShowAdOverlay: () => setShowGateOverlay(true),
        onHideAdOverlay: () => setShowGateOverlay(false),
        onShowPromo: () => setShowPromoModal(true),
      }, showInterstitial);

      console.log("[FileDetails] Image gate complete");
      setImageGateComplete(true);
    };

    runGateForImage();
  }, [file, isPremium]);

  useEffect(() => {
    if (gateComplete && pendingAction) {
      pendingAction();
      setPendingAction(null);
      setGateComplete(false);
    }
  }, [gateComplete, pendingAction]);

  const handlePromoClose = () => {
    setShowPromoModal(false);
    if (pendingAction) {
      setGateComplete(true);
    }
    if (file?.type === "image" && !imageGateComplete) {
      setImageGateComplete(true);
    }
  };

  const handlePlay = async () => {
    if (!file || file.type !== "video") return;

    const action = () => {
      router.push({
        pathname: "/video-player" as any,
        params: { file: JSON.stringify(file) },
      });
    };

    setPendingAction(() => action);
    setGateComplete(false);

    await runContentGate("video", isPremium, {
      onShowAdOverlay: () => setShowGateOverlay(true),
      onHideAdOverlay: () => setShowGateOverlay(false),
      onShowPromo: () => setShowPromoModal(true),
    }, showInterstitial);

    setGateComplete(true);
  };

  const handleOpenDocument = () => {
    if (!file) return;
    const displayName = getFileDisplayName(file);
    router.push({
      pathname: "/doc-viewer" as any,
      params: {
        fileUri: file.uri,
        fileName: displayName,
        fileType: file.type,
      },
    });
  };

  const handleShare = async () => {
    if (!file) return;
    setShareModalVisible(true);
  };

  const handleDownload = async () => {
    if (!file) return;

    if (!file.uri) {
      Alert.alert(
        "Error",
        "This file is missing from cloud storage or its URL is unavailable."
      );
      return;
    }

    const mimeType = file.mimeType || inferMimeType(file.type, file.name);
    const downloadable: DownloadableFile = {
      id: file.id,
      displayName: file.displayName || file.name,
      mimeType,
      downloadUrl: file.uri,
      storageKey: file.storageKey,
      bucketId: file.bucketId,
    };

    await downloadFileToDevice(downloadable);
  };

  const handleDelete = () => {
    if (!file) return;

    Alert.alert(
      "Delete File",
      `Are you sure you want to delete "${file.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await fileRepository.softDelete(file.id);
            Alert.alert("Success", "File moved to trash", [
              {
                text: "OK",
                onPress: () => router.back(),
              },
            ]);
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.loadingText}>Loading file...</Text>
      </View>
    );
  }

  if (!file) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>File not found</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>{getFileIcon(file.type)}</View>
        <Text style={styles.fileName}>{file.name}</Text>
        <Text style={styles.fileType}>
          {file.type.charAt(0).toUpperCase() + file.type.slice(1)}
        </Text>
      </View>

      {file.type === "image" && file.uri && imageGateComplete ? (
        <View style={styles.imagePreviewContainer}>
          <RNImage
            source={{ uri: file.uri }}
            style={styles.imagePreview}
            resizeMode="contain"
          />
        </View>
      ) : file.type === "image" && !imageGateComplete ? (
        <View style={styles.imagePreviewContainer}>
          <View style={styles.imageLoadingPlaceholder}>
            <Text style={styles.imageLoadingText}>Loading image...</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.detailsCard}>
        <Text style={styles.cardTitle}>File Information</Text>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Size</Text>
          <Text style={styles.detailValue}>{formatFileSize(file.sizeBytes)}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Type</Text>
          <Text style={styles.detailValue}>
            {file.type.charAt(0).toUpperCase() + file.type.slice(1)}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Created</Text>
          <Text style={styles.detailValue}>{formatDate(file.createdAt)}</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>File ID</Text>
          <Text style={styles.detailValue} numberOfLines={1}>
            {file.id}
          </Text>
        </View>
      </View>

      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Actions</Text>

        {file.type === "video" && (
          <TouchableOpacity style={styles.actionButton} onPress={handlePlay}>
            <View style={styles.actionIcon}>
              <Play color="#3B82F6" size={24} />
            </View>
            <Text style={styles.actionText}>Play Video</Text>
          </TouchableOpacity>
        )}

        {file.type === "document" && (
          <TouchableOpacity style={styles.actionButton} onPress={handleOpenDocument}>
            <View style={styles.actionIcon}>
              <Eye color="#3B82F6" size={24} />
            </View>
            <Text style={styles.actionText}>View Document</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.actionButton} onPress={handleDownload}>
          <View style={styles.actionIcon}>
            <Download color="#3B82F6" size={24} />
          </View>
          <Text style={styles.actionText}>Download to Device</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
          <View style={styles.actionIcon}>
            <Share2 color="#3B82F6" size={24} />
          </View>
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>

        {(file.type === "document" || file.type === "other") && file.uri ? (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={async () => {
              if (!file.uri) return;
              try {
                const canOpen = await Linking.canOpenURL(file.uri);
                if (canOpen) {
                  await Linking.openURL(file.uri);
                } else {
                  Alert.alert("Error", "Cannot open this file externally");
                }
              } catch (error) {
                console.error("Open externally failed:", error);
                Alert.alert("Error", "Failed to open file externally");
              }
            }}
          >
            <View style={styles.actionIcon}>
              <ExternalLink color="#3B82F6" size={24} />
            </View>
            <Text style={styles.actionText}>Open Externally</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={handleDelete}
        >
          <View style={styles.actionIcon}>
            <Trash2 color="#EF4444" size={24} />
          </View>
          <Text style={[styles.actionText, styles.deleteText]}>
            Move to Trash
          </Text>
        </TouchableOpacity>
      </View>

      <ShareModal
        visible={shareModalVisible}
        file={file}
        onClose={() => setShareModalVisible(false)}
      />

      <ContentGateOverlay visible={showGateOverlay} />

      <PremiumPromoModal
        visible={showPromoModal}
        onClose={handlePromoClose}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F7FA",
  },
  imagePreviewContainer: {
    backgroundColor: "#000000",
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  imagePreview: {
    width: "100%",
    height: 300,
  },
  loadingText: {
    fontSize: 18,
    color: "#6B7280",
    textAlign: "center",
  },
  errorText: {
    fontSize: 18,
    color: "#EF4444",
    textAlign: "center",
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: "#3B82F6",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 16,
  },
  backButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  header: {
    backgroundColor: "#FFFFFF",
    padding: 32,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  iconContainer: {
    marginBottom: 20,
  },
  fileName: {
    fontSize: 24,
    fontWeight: "600" as const,
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: 8,
  },
  fileType: {
    fontSize: 16,
    color: "#6B7280",
  },
  detailsCard: {
    backgroundColor: "#FFFFFF",
    margin: 16,
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    color: "#1A1A1A",
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500" as const,
  },
  detailValue: {
    fontSize: 14,
    color: "#1A1A1A",
    fontWeight: "600" as const,
    flex: 1,
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
  },
  actionsSection: {
    margin: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#6B7280",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  actionIcon: {
    marginRight: 12,
  },
  actionText: {
    fontSize: 16,
    fontWeight: "500" as const,
    color: "#1A1A1A",
  },
  deleteButton: {
    backgroundColor: "#FEF2F2",
  },
  deleteText: {
    color: "#EF4444",
  },
  imageLoadingPlaceholder: {
    width: "100%",
    height: 300,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
  },
  imageLoadingText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "500" as const,
  },
});
