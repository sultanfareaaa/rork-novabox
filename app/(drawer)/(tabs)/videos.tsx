import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Dimensions,
} from "react-native";

import { useFiles } from "@/hooks/useFiles";
import { Stack, useRouter } from "expo-router";
import { FileItem } from "@/types";
import { Video, Play } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useThemeColor } from "@/contexts/ThemeContext";
import NovaHeader from "@/components/NovaHeader";
import { formatFileSize } from "@/lib/utils";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const NUM_COLUMNS = 2;
const ITEM_GAP = 12;
const ITEM_SIZE = (SCREEN_WIDTH - 32 - ITEM_GAP) / NUM_COLUMNS;



export default function VideosScreen() {
  const { files: userFiles } = useFiles();
  const router = useRouter();
  const colors = useThemeColor();

  const videos = useMemo(() => {
    return userFiles.filter(file => file.type === "video" && !file.isDeleted);
  }, [userFiles]);

  const handleVideoPress = (item: FileItem) => {
    router.push({
      pathname: "/video-player",
      params: { file: JSON.stringify(item) },
    });
  };

  const renderVideo = ({ item }: { item: FileItem }) => {
    const thumbUrl = item.thumbnailUrl || (item.type === "video" && item.uri ? item.uri : undefined);

    return (
    <TouchableOpacity
      style={styles.videoItem}
      onPress={() => handleVideoPress(item)}
      activeOpacity={0.8}
    >
      {thumbUrl ? (
        <>
          <Image
            source={{ uri: thumbUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
          <View style={styles.playOverlay}>
            <View style={styles.playButton}>
              <Play color="#FFFFFF" size={24} fill="#FFFFFF" />
            </View>
          </View>
        </>
      ) : (
        <LinearGradient
          colors={["#EF4444", "#DC2626"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.placeholder}
        >
          <Video color="#FFFFFF" size={40} />
        </LinearGradient>
      )}
      <View style={[styles.info, { backgroundColor: colors.card }]}>
        <Text style={[styles.videoName, { color: colors.text }]} numberOfLines={1}>
          {item.name || "Untitled"}
        </Text>
        <Text style={[styles.videoSize, { color: colors.textSecondary }]}>
          {formatFileSize(item.sizeBytes)}
        </Text>
      </View>
    </TouchableOpacity>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <NovaHeader 
          title="Videos" 
          subtitle={`${videos.length} ${videos.length === 1 ? 'video' : 'videos'}`}
        />

      {videos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconBg, { backgroundColor: colors.card }]}>
            <Video color={colors.textSecondary} size={48} />
          </View>
          <Text style={[styles.emptyText, { color: colors.text }]}>No videos yet</Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Upload your first video to get started
          </Text>
        </View>
      ) : (
        <FlatList
          data={videos}
          renderItem={renderVideo}
          keyExtractor={(item) => item.id}
          numColumns={NUM_COLUMNS}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.gridContent}
          columnWrapperStyle={styles.gridRow}
        />
      )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 120,
  },
  gridRow: {
    gap: ITEM_GAP,
    marginBottom: ITEM_GAP,
  },
  videoItem: {
    width: ITEM_SIZE,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  thumbnail: {
    width: ITEM_SIZE,
    height: ITEM_SIZE * 0.75,
  },
  placeholder: {
    width: ITEM_SIZE,
    height: ITEM_SIZE * 0.75,
    justifyContent: "center",
    alignItems: "center",
  },
  playOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 50,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
  playButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(239, 68, 68, 0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  info: {
    padding: 12,
  },
  videoName: {
    fontSize: 14,
    fontWeight: "600" as const,
    marginBottom: 4,
  },
  videoSize: {
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: "700" as const,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: "center",
  },
});
