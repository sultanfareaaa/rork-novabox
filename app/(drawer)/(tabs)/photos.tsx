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
import { Image as ImageIcon } from "lucide-react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import NovaHeader from "@/components/NovaHeader";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const NUM_COLUMNS = 3;
const ITEM_GAP = 2;
const ITEM_SIZE = (SCREEN_WIDTH - ITEM_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

export default function PhotosScreen() {

  const { files: userFiles } = useFiles();
  const router = useRouter();
  const colors = useThemeColor();

  const photos = useMemo(() => {
    return userFiles.filter(file => file.type === "image" && !file.isDeleted);
  }, [userFiles]);

  const handlePhotoPress = (item: FileItem) => {
    router.push({
      pathname: "/file-details",
      params: { file: JSON.stringify(item) },
    });
  };

  const renderPhoto = ({ item }: { item: FileItem }) => (
    <TouchableOpacity
      style={styles.photoItem}
      onPress={() => handlePhotoPress(item)}
      activeOpacity={0.8}
    >
      {item.thumbnailUrl || item.uri ? (
        <Image
          source={{ uri: item.thumbnailUrl || item.uri }}
          style={styles.photoImage}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.photoPlaceholder, { backgroundColor: colors.border }]}>
          <ImageIcon color={colors.textSecondary} size={32} />
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <NovaHeader 
          title="Images" 
          subtitle={`${photos.length} ${photos.length === 1 ? 'image' : 'images'}`}
        />

      {photos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconBg, { backgroundColor: colors.card }]}>
            <ImageIcon color={colors.textSecondary} size={48} />
          </View>
          <Text style={[styles.emptyText, { color: colors.text }]}>No photos yet</Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Upload your first photo to get started
          </Text>
        </View>
      ) : (
        <FlatList
          data={photos}
          renderItem={renderPhoto}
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
    paddingBottom: 120,
  },
  gridRow: {
    gap: ITEM_GAP,
  },
  photoItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
  },
  photoImage: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
  },
  photoPlaceholder: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    justifyContent: "center",
    alignItems: "center",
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
