import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Dimensions,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import Svg, { Circle, G } from "react-native-svg";
import { useFiles } from "@/hooks/useFiles";
import { FileItem } from "@/types";
import colors from "@/constants/colors";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Trash2, ArrowLeft } from "lucide-react-native";
import { getFileDisplayName } from "@/lib/files";
import { formatFileSize } from "@/lib/utils";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_SIZE = Math.min(SCREEN_WIDTH - 80, 240);
const CHART_RADIUS = CHART_SIZE / 2;
const STROKE_WIDTH = 40;



interface StorageBreakdown {
  video: number;
  image: number;
  document: number;
  audio: number;
  other: number;
}

interface DonutSegment {
  type: "video" | "image" | "document" | "audio" | "other";
  bytes: number;
  percentage: number;
  color: string;
  startAngle: number;
  endAngle: number;
}

export default function AnalyticsScreen() {
  const { files: userFiles, deleteFile } = useFiles();
  const router = useRouter();
  const themeColors = useThemeColor();

  const storageBreakdown = useMemo<StorageBreakdown>(() => {
    return userFiles.reduce(
      (acc, file) => {
        acc[file.type] += file.sizeBytes;
        return acc;
      },
      { video: 0, image: 0, document: 0, audio: 0, other: 0 }
    );
  }, [userFiles]);

  const totalBytes = useMemo(() => {
    return Object.values(storageBreakdown).reduce((sum, bytes) => sum + bytes, 0);
  }, [storageBreakdown]);

  const donutSegments = useMemo<DonutSegment[]>(() => {
    if (totalBytes === 0) return [];

    const segments: DonutSegment[] = [];
    let currentAngle = -90;

    const typeOrder: ("video" | "image" | "document" | "audio" | "other")[] = ["video", "image", "document", "audio", "other"];

    typeOrder.forEach((type) => {
      const bytes = storageBreakdown[type];
      if (bytes > 0) {
        const percentage = (bytes / totalBytes) * 100;
        const sweepAngle = (percentage / 100) * 360;

        segments.push({
          type,
          bytes,
          percentage,
          color: colors.fileTypeColors[type].primary,
          startAngle: currentAngle,
          endAngle: currentAngle + sweepAngle,
        });

        currentAngle += sweepAngle;
      }
    });

    return segments;
  }, [storageBreakdown, totalBytes]);

  const largestFiles = useMemo(() => {
    return [...userFiles]
      .sort((a, b) => b.sizeBytes - a.sizeBytes)
      .slice(0, 5);
  }, [userFiles]);

  const handleDeleteLargeFile = (file: FileItem) => {
    const displayName = getFileDisplayName(file);
    Alert.alert(
      "Delete File",
      `Delete "${displayName}" to free up ${formatFileSize(file.sizeBytes)}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteFile(file.id);
          },
        },
      ]
    );
  };

  const renderDonutSegment = (segment: DonutSegment, index: number) => {
    return (
      <Circle
        key={index}
        cx={CHART_RADIUS}
        cy={CHART_RADIUS}
        r={CHART_RADIUS - STROKE_WIDTH / 2}
        stroke={segment.color}
        strokeWidth={STROKE_WIDTH}
        fill="transparent"
        strokeDasharray={`${(segment.percentage / 100) * (2 * Math.PI * (CHART_RADIUS - STROKE_WIDTH / 2))} ${2 * Math.PI * (CHART_RADIUS - STROKE_WIDTH / 2)}`}
        strokeDashoffset={
          -((segment.startAngle + 90) / 360) * (2 * Math.PI * (CHART_RADIUS - STROKE_WIDTH / 2))
        }
        rotation={0}
        origin={`${CHART_RADIUS}, ${CHART_RADIUS}`}
      />
    );
  };

  const getTypeLabel = (type: string) => {
    const labels = {
      video: "Videos",
      image: "Images",
      document: "Documents",
      audio: "Audio",
      other: "Others",
    };
    return labels[type as keyof typeof labels] || type;
  };

  const getTypeEmoji = (type: string) => {
    const emojis = {
      video: "🎬",
      image: "🖼️",
      document: "📄",
      audio: "🎵",
      other: "📦",
    };
    return emojis[type as keyof typeof emojis] || "📦";
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: "Storage Analytics",
          headerShown: true,
          headerStyle: {
            backgroundColor: themeColors.card,
          },
          headerTintColor: themeColors.primary,
          headerTitleStyle: {
            fontWeight: "700",
            fontSize: 18,
            color: themeColors.text,
          },
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => router.back()}
              style={{ paddingHorizontal: 16 }}
            >
              <ArrowLeft color={themeColors.primary} size={24} strokeWidth={2.5} />
            </TouchableOpacity>
          ),
        }}
      />
      <ScrollView style={[styles.container, { backgroundColor: themeColors.background }]} contentContainerStyle={styles.content}>
        <View style={[styles.section, { backgroundColor: themeColors.card }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Storage Breakdown</Text>
          <View style={styles.chartContainer}>
            {totalBytes === 0 ? (
              <View style={styles.emptyChart}>
                <Text style={styles.emptyChartText}>No files yet</Text>
              </View>
            ) : (
              <View style={styles.chartWrapper}>
                <Svg width={CHART_SIZE} height={CHART_SIZE}>
                  <G>
                    {donutSegments.map((segment, index) => renderDonutSegment(segment, index))}
                  </G>
                </Svg>
                <View style={styles.chartCenter}>
                  <Text style={[styles.chartCenterValue, { color: themeColors.primary }]}>{formatFileSize(totalBytes)}</Text>
                  <Text style={[styles.chartCenterLabel, { color: themeColors.textSecondary }]}>Total Used</Text>
                </View>
              </View>
            )}
          </View>

          {totalBytes > 0 && (
            <View style={styles.legend}>
              {donutSegments.map((segment, index) => (
                <View key={index} style={styles.legendItem}>
                  <View style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: segment.color }]} />
                    <Text style={[styles.legendType, { color: themeColors.text }]}>
                      {getTypeEmoji(segment.type)} {getTypeLabel(segment.type)}
                    </Text>
                  </View>
                  <View style={styles.legendStats}>
                    <Text style={[styles.legendSize, { color: themeColors.text }]}>{formatFileSize(segment.bytes)}</Text>
                    <Text style={[styles.legendPercentage, { color: themeColors.textSecondary }]}>{segment.percentage.toFixed(1)}%</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {largestFiles.length > 0 && (
          <View style={[styles.section, { backgroundColor: themeColors.card }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: themeColors.text }]}>Cleanup Suggestions</Text>
              <Text style={[styles.sectionSubtitle, { color: themeColors.textSecondary }]}>Largest files taking up space</Text>
            </View>
            {largestFiles.map((file) => (
              <View key={file.id} style={styles.largeFileItem}>
                <View style={styles.largeFileInfo}>
                  <Text style={[styles.largeFileName, { color: themeColors.text }]} numberOfLines={1}>
                    {getFileDisplayName(file)}
                  </Text>
                  <View style={styles.largeFileDetails}>
                    <Text style={[styles.largeFileSize, { color: themeColors.primary }]}>{formatFileSize(file.sizeBytes)}</Text>
                    <View style={[styles.largeFileTypeBadge, { backgroundColor: colors.fileTypeColors[file.type].light }]}>
                      <Text style={[styles.largeFileType, { color: colors.fileTypeColors[file.type].primary }]}>
                        {file.type}
                      </Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDeleteLargeFile(file)}
                >
                  <Trash2 color="#DC2626" size={20} strokeWidth={2.5} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  section: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionHeader: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800" as const,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
  chartContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 24,
  },
  chartWrapper: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  chartCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  chartCenterValue: {
    fontSize: 24,
    fontWeight: "800" as const,
    marginBottom: 2,
  },
  chartCenterLabel: {
    fontSize: 12,
    fontWeight: "600" as const,
  },
  emptyChart: {
    width: CHART_SIZE,
    height: CHART_SIZE,
    borderRadius: CHART_SIZE / 2,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyChartText: {
    fontSize: 16,
    color: "#9CA3AF",
    fontWeight: "600" as const,
  },
  legend: {
    marginTop: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  legendType: {
    fontSize: 15,
    fontWeight: "600" as const,
  },
  legendStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  legendSize: {
    fontSize: 14,
    fontWeight: "700" as const,
  },
  legendPercentage: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  largeFileItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  largeFileInfo: {
    flex: 1,
    marginRight: 12,
  },
  largeFileName: {
    fontSize: 15,
    fontWeight: "700" as const,
    marginBottom: 6,
  },
  largeFileDetails: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  largeFileSize: {
    fontSize: 14,
    fontWeight: "600" as const,
  },
  largeFileTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  largeFileType: {
    fontSize: 11,
    fontWeight: "700" as const,
    textTransform: "uppercase" as const,
  },
  deleteButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
});
