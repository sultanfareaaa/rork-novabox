import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
} from "react-native";

import { useFiles } from "@/hooks/useFiles";
import { Stack, useRouter } from "expo-router";
import { FileItem } from "@/types";
import { FileText, File as FileIcon, Music } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { getFileDisplayName } from "@/lib/files";
import { formatFileSize } from "@/lib/utils";
import { useThemeColor } from "@/contexts/ThemeContext";
import NovaHeader from "@/components/NovaHeader";



function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const FileTypeIcon = ({ type }: { type: FileItem["type"] }) => {
  const size = 24;
  
  switch (type) {
    case "document":
      return <FileText color="#8B5CF6" size={size} />;
    case "other":
      return <FileIcon color="#6B7280" size={size} />;
    default:
      return <Music color="#F59E0B" size={size} />;
  }
};

export default function FilesScreen() {
  const { files: userFiles } = useFiles();
  const router = useRouter();
  const colors = useThemeColor();

  const documents = useMemo(() => {
    return userFiles.filter(
      file => (file.type === "document" || file.type === "other") && !file.isDeleted
    );
  }, [userFiles]);

  const handleFilePress = (item: FileItem) => {
    if (item.type === "document") {
      router.push({
        pathname: "/doc-viewer",
        params: {
          fileUri: item.uri,
          fileName: getFileDisplayName(item),
          fileType: item.type,
        },
      });
    } else {
      router.push({
        pathname: "/file-details",
        params: { file: JSON.stringify(item) },
      });
    }
  };

  const getGradientColors = (type: FileItem["type"]): [string, string] => {
    if (type === "document") {
      return ["#A855F7", "#7C3AED"];
    }
    return ["#6B7280", "#4B5563"];
  };

  const renderFile = ({ item }: { item: FileItem }) => (
    <Pressable
      style={[styles.fileItem, { backgroundColor: colors.card }]}
      onPress={() => handleFilePress(item)}
    >
      <LinearGradient
        colors={getGradientColors(item.type)}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.fileIcon}
      >
        <FileTypeIcon type={item.type} />
      </LinearGradient>
      <View style={styles.fileInfo}>
        <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
          {getFileDisplayName(item)}
        </Text>
        <Text style={[styles.fileDetails, { color: colors.textSecondary }]}>
          {item.type} • {formatFileSize(item.sizeBytes)} • {formatDate(item.createdAt)}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <NovaHeader 
          title="Documents" 
          subtitle={`${documents.length} ${documents.length === 1 ? 'file' : 'files'}`}
        />

      {documents.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconBg, { backgroundColor: colors.card }]}>
            <FileIcon color={colors.textSecondary} size={48} />
          </View>
          <Text style={[styles.emptyText, { color: colors.text }]}>No files yet</Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Upload documents and other files to get started
          </Text>
        </View>
      ) : (
        <FlatList
          data={documents}
          renderItem={renderFile}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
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
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 120,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  fileIcon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 15,
    fontWeight: "600" as const,
    marginBottom: 3,
  },
  fileDetails: {
    fontSize: 12,
    fontWeight: "500" as const,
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
