import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Pressable,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { FileText, Video, Image as ImageIcon, File, Check, Play, CheckCircle, Music } from "lucide-react-native";
import { FileItem } from "@/types";
import { getFileDisplayName } from "@/lib/files";
import { generateVideoThumbnail, getVideoUriForThumbnail } from "@/lib/videoThumbnails";
import colors from "@/constants/colors";

const SCREEN_WIDTH = Dimensions.get("window").width;
const ITEM_GAP = 2;
const HORIZONTAL_PADDING = 16;
const NUM_COLUMNS = 3;
const ITEM_SIZE = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - ITEM_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

const FileTypeIcon = ({ type }: { type: FileItem["type"] }) => {
  const iconColor = colors.fileTypeColors[type]?.primary || colors.fileTypeColors.other.primary;
  const size = 40;

  switch (type) {
    case "video":
      return <Video color={iconColor} size={size} />;
    case "image":
      return <ImageIcon color={iconColor} size={size} />;
    case "document":
      return <FileText color={iconColor} size={size} />;
    case "audio":
      return <Music color={iconColor} size={size} />;
    default:
      return <File color={iconColor} size={size} />;
  }
};

interface FileGridItemProps {
  item: FileItem;
  isSelected: boolean;
  onPress: () => void;
  onToggleSelect: () => void;
}

export default function FileGridItem({
  item,
  isSelected,
  onPress,
  onToggleSelect,
}: FileGridItemProps) {
  const displayName = getFileDisplayName(item);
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
        console.warn("[FileGridItem] Failed to generate video thumbnail", error);
      }
    };

    loadVideoThumbnail();
  }, [item, isVideo]);
  
  const getThumbnailSource = () => {
    if (thumbnailError) return null;
    
    if ((isVideo || isImage) && item.thumbnailUrl) {
      return { uri: item.thumbnailUrl };
    }
    if (isVideo && generatedThumbnail) {
      return { uri: generatedThumbnail };
    }
    if (isImage && item.uri) {
      return { uri: item.uri };
    }
    return null;
  };

  const thumbnailSource = getThumbnailSource();
  const hasVisualMedia = (isVideo || isImage) && thumbnailSource;

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.gridItem, isSelected && styles.gridItemSelected]}
        onPress={onPress}
        testID={`file-grid-item-${item.id}`}
      >
        {thumbnailSource ? (
          <View style={styles.imageContainer}>
            <Image
              source={thumbnailSource}
              style={styles.image}
              resizeMode="cover"
              onError={() => {
                console.warn("[FileGridItem] Thumbnail failed to load for", item.id);
                setThumbnailError(true);
              }}
            />
            {hasVisualMedia && (
              <LinearGradient
                colors={["transparent", "rgba(0, 0, 0, 0.5)"]}
                style={styles.gradientOverlay}
              />
            )}
            {item.type === "video" && (
              <View style={styles.playIconContainer}>
                <View style={styles.playIconBg}>
                  <Play color="#FFFFFF" size={20} fill="#FFFFFF" />
                </View>
              </View>
            )}
            {item.isOffline && (
              <View style={styles.offlineBadge}>
                <CheckCircle color="#10B981" size={20} fill="#10B981" />
              </View>
            )}
          </View>
        ) : (
          <View style={styles.documentContainer}>
            <View style={styles.iconWrapper}>
              <FileTypeIcon type={item.type} />
            </View>
            {item.isOffline && (
              <View style={styles.offlineBadge}>
                <CheckCircle color="#10B981" size={20} fill="#10B981" />
              </View>
            )}
          </View>
        )}

        <TouchableOpacity
          style={styles.checkboxContainer}
          onPress={onToggleSelect}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          testID={`select-circle-grid-${item.id}`}
        >
          <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
            {isSelected && <Check color="#FFFFFF" size={14} strokeWidth={3} />}
          </View>
        </TouchableOpacity>

        {!hasVisualMedia && (
          <View style={styles.nameOverlay}>
            <Text style={styles.fileName} numberOfLines={2}>
              {displayName}
            </Text>
          </View>
        )}
      </Pressable>

      {hasVisualMedia && (
        <View style={styles.nameContainer}>
          <Text style={styles.fileNameBottom} numberOfLines={1}>
            {displayName}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: ITEM_SIZE,
    marginBottom: 8,
  },
  gridItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#F9FAFB",
    position: "relative",
  },
  gridItemSelected: {
    borderColor: colors.primary,
    borderWidth: 3,
  },
  imageContainer: {
    width: "100%",
    height: "100%",
    position: "relative",
    backgroundColor: "#E5E7EB",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  gradientOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "35%",
  },
  documentContainer: {
    width: "100%",
    height: "100%",
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  playIconContainer: {
    position: "absolute",
    bottom: 6,
    right: 6,
    zIndex: 5,
  },
  offlineBadge: {
    position: "absolute",
    bottom: 6,
    left: 6,
    zIndex: 5,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  playIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxContainer: {
    position: "absolute",
    top: 6,
    right: 6,
    zIndex: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  nameOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255, 255, 255, 1)",
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  fileName: {
    fontSize: 10,
    fontWeight: "600" as const,
    color: "#374151",
    textAlign: "center",
  },
  nameContainer: {
    marginTop: 4,
    paddingHorizontal: 2,
  },
  fileNameBottom: {
    fontSize: 11,
    fontWeight: "500" as const,
    color: "#6B7280",
    textAlign: "left",
  },
});

export { ITEM_SIZE, ITEM_GAP, NUM_COLUMNS };
