import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Share as RNShare,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { FileItem, FileType } from "@/types";
import { Play, MoreVertical, FileText, Image as ImageIcon, Video, FileType as FileTypeIcon } from "lucide-react-native";
import { formatFileSize } from "@/lib/utils";
import FileActionSheet from "@/components/FileActionSheet";
import { generateVideoThumbnail, getVideoUriForThumbnail } from "@/lib/videoThumbnails";

interface FileListProps {
  files: FileItem[];
  isLoading?: boolean;
  onDelete: (fileId: string) => void;
  onRefresh?: () => void;
}



function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getFileIcon(type: FileType) {
  switch (type) {
    case "video":
      return <Video color="#EF4444" size={40} />;
    case "image":
      return <ImageIcon color="#10B981" size={40} />;
    case "document":
      return <FileText color="#3B82F6" size={40} />;
    case "other":
      return <FileTypeIcon color="#6B7280" size={40} />;
  }
}

export default function FileList({
  files,
  isLoading = false,
  onDelete,
  onRefresh,
}: FileListProps) {
  const router = useRouter();
  const [actionSheetVisible, setActionSheetVisible] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);

  const handlePlay = (file: FileItem) => {
    if (file.type === "video") {
      router.push({
        pathname: "/video-player",
        params: { fileId: file.id },
      });
    }
  };

  const handleFilePress = (file: FileItem) => {
    if (file.type === "video") {
      router.push({
        pathname: "/video-player",
        params: { fileId: file.id },
      });
    } else {
      router.push({
        pathname: "/file-details",
        params: { fileId: file.id },
      });
    }
  };

  const handleShare = async (file: FileItem) => {
    try {
      const shareUrl = `https://nova1box.com/share?id=${file.id}`;
      console.log("Sharing URL:", shareUrl);
      await RNShare.share({
        message: shareUrl,
      });
    } catch (error) {
      console.error("Share error:", error);
    }
  };

  const handleMoreOptions = (file: FileItem) => {
    setSelectedFile(file);
    setActionSheetVisible(true);
  };

  const handleDeleteFile = (file: FileItem) => {
    Alert.alert(
      "Delete File",
      `Are you sure you want to delete "${file.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDelete(file.id),
        },
      ]
    );
  };

  const FileListItem = ({ item }: { item: FileItem }) => {
    const [generatedThumbnail, setGeneratedThumbnail] = useState<string | null>(null);
    const [thumbnailError, setThumbnailError] = useState(false);

    const isVideo = item.type === "video";
    const isImage = item.type === "image";

    useEffect(() => {
      const loadVideoThumbnail = async () => {
        if (!isVideo) return;
        if (item.thumbnailUrl) return;

        const videoUri = getVideoUriForThumbnail(item);
        if (!videoUri) return;

        try {
          const thumb = await generateVideoThumbnail({ uri: videoUri, time: 1000 });
          if (thumb) {
            setGeneratedThumbnail(thumb);
          }
        } catch (error) {
          console.warn("[FileList] Failed to generate video thumbnail", error);
        }
      };

      loadVideoThumbnail();
    }, [item, isVideo]);

    const thumbUrl = thumbnailError ? undefined :
      ((isVideo || isImage) && item.thumbnailUrl) ||
      (isVideo && generatedThumbnail) ||
      (isImage && item.uri ? item.uri : undefined);

    return (
    <TouchableOpacity
      style={styles.fileItem}
      onPress={() => handleFilePress(item)}
      testID={`file-item-${item.id}`}
    >
      <View style={styles.fileIcon}>
        {thumbUrl ? (
          <Image
            source={{ uri: thumbUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
            onError={() => {
              console.warn("[FileList] Thumbnail failed to load for", item.id);
              setThumbnailError(true);
            }}
          />
        ) : (
          getFileIcon(item.type)
        )}
      </View>
      <View style={styles.fileInfo}>
        <Text style={styles.fileName} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.fileMetaContainer}>
          <Text style={styles.fileMeta}>{formatFileSize(item.sizeBytes)}</Text>
          <Text style={styles.fileMeta}>•</Text>
          <Text style={styles.fileMeta}>{formatDate(item.createdAt)}</Text>
        </View>
      </View>
      <View style={styles.fileActions}>
        {item.type === "video" && (
          <TouchableOpacity
            style={styles.playButton}
            onPress={() => handlePlay(item)}
            testID={`play-button-${item.id}`}
          >
            <Play color="#3B82F6" size={20} fill="#3B82F6" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.moreButton}
          onPress={() => handleMoreOptions(item)}
          testID={`more-button-${item.id}`}
        >
          <MoreVertical color="#6B7280" size={20} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
    );
  };

  const renderItem = ({ item }: { item: FileItem }) => {
    return <FileListItem item={item} />;
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading files...</Text>
      </View>
    );
  }

  if (files.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyIcon}>📁</Text>
        <Text style={styles.emptyText}>No files yet</Text>
        <Text style={styles.emptySubtext}>
          Upload your first file to get started
        </Text>
      </View>
    );
  }

  return (
    <>
      <FlatList
        data={files}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        onRefresh={onRefresh}
        refreshing={isLoading}
      />

      <FileActionSheet
        visible={actionSheetVisible}
        file={selectedFile}
        onClose={() => {
          setActionSheetVisible(false);
          setSelectedFile(null);
        }}
        onPreview={() => selectedFile && handleFilePress(selectedFile)}
        onShare={() => selectedFile && handleShare(selectedFile)}
        onMoveToTrash={() => selectedFile && handleDeleteFile(selectedFile)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: 16,
  },
  fileItem: {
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
  fileIcon: {
    marginRight: 12,
    width: 56,
    height: 56,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1A1A1A",
    marginBottom: 4,
  },
  fileMetaContainer: {
    flexDirection: "row",
    gap: 6,
  },
  fileMeta: {
    fontSize: 13,
    color: "#6B7280",
  },
  fileActions: {
    flexDirection: "row",
    gap: 8,
  },
  playButton: {
    padding: 4,
  },
  moreButton: {
    padding: 4,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "600" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
});
