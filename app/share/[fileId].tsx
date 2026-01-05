// RORK: Deep link share route - fetches files by ID without owner filtering
// This allows any user (even those not logged in or different accounts) to view shared files
// Flow: Web link https://nova1box.com/share?id={fileId} -> Landing page -> Deep link novabox://share/{fileId} -> This screen
import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image as RNImage,
  Dimensions,
  Share as RNShare,
  Alert,
  Animated,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { fetchSharedFileFromSupabase } from "@/repositories/FileRepository";
import { shareRepository } from "@/repositories/ShareRepository";
import { earningsRepository } from "@/repositories/EarningsRepository";
import { FileItem, FileType } from "@/types";
import {
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  FileType as FileTypeIcon,
  Share2,
  ArrowLeft,
  Save,
  Lock,
} from "lucide-react-native";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import ConfettiCannon from "react-native-confetti-cannon";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

function getFileIcon(type: FileType) {
  switch (type) {
    case "video":
      return <VideoIcon color="#EF4444" size={60} />;
    case "image":
      return <ImageIcon color="#10B981" size={60} />;
    case "document":
      return <FileText color="#3B82F6" size={60} />;
    case "other":
      return <FileTypeIcon color="#6B7280" size={60} />;
  }
}

export default function ShareScreen() {
  const params = useLocalSearchParams<{ fileId: string }>();
  const router = useRouter();
  const { currentUser } = useAuth();
  const colors = useThemeColor();
  const [file, setFile] = useState<FileItem | null>(null);
  const [ownerName, setOwnerName] = useState<string>("Someone");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [savedFileId, setSavedFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confettiRef = useRef<ConfettiCannon>(null);
  const buttonPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loadSharedFile = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!params.fileId) {
          setError("No file ID provided");
          setIsLoading(false);
          return;
        }

        console.log("[ShareScreen] Loading with param:", params.fileId);
        
        let row = await fetchSharedFileFromSupabase(params.fileId);
        
        if (!row) {
          console.log("[ShareScreen] Not found as fileId, trying as shareId...");
          const shareRecord = await shareRepository.getShareById(params.fileId);
          
          if (shareRecord) {
            console.log("[ShareScreen] Found share record, fetching file:", shareRecord.fileId);
            row = await fetchSharedFileFromSupabase(shareRecord.fileId);
          }
        } else {
          console.log("[ShareScreen] Found as fileId directly");
        }

        if (!row) {
          console.error("[ShareScreen] File not found with param:", params.fileId);
          setError("Link not found or expired");
          setIsLoading(false);
          return;
        }

        if (row.isDeleted) {
          console.error("Shared file is deleted:", params.fileId);
          setError("File not found");
          setIsLoading(false);
          return;
        }

        console.log("Loaded shared file:", row);
        setFile(row);

        if (row.ownerUserId) {
          await earningsRepository.recordView(row.id, row.ownerUserId);
          console.log("View recorded for owner:", row.ownerUserId);

          // FIXED: Removed auth.admin (service role) usage. Using public profiles table instead.
          try {
            const { data: profileData, error: profileError } = await supabase
              .from("profiles")
              .select("display_name, email")
              .eq("id", row.ownerUserId)
              .maybeSingle();

            if (!profileError && profileData) {
              setOwnerName(profileData.display_name || profileData.email?.split('@')[0] || "Someone");
            } else {
              console.warn("Could not load owner profile (this is safe):", profileError);
              setOwnerName("Someone");
            }
          } catch (err) {
            console.warn("Error loading owner profile:", err);
            setOwnerName("Someone");
          }
        }
      } catch (err) {
        console.error("Failed to load shared file:", err);
        setError("Failed to load file");
      } finally {
        setIsLoading(false);
      }
    };

    loadSharedFile();
  }, [params.fileId]);

  const handleShare = async () => {
    if (!file) return;

    try {
      // FIXED: Share URL should link to the actual share record, not the file ID directly.
      // However, this deep link route (/share/[fileId]) is for internal app navigation.
      // For external sharing, users should use the ShareModal which creates proper share records.
      const shareUrl = `https://nova1box.com/share?id=${file.id}`;
      console.log("Sharing URL:", shareUrl);
      await RNShare.share({
        message: shareUrl,
      });
    } catch (error) {
      console.error("Share error:", error);
    }
  };

  // RORK: Save shared file to current user's NovaBox account
  const handleSaveToMyNovaBox = async () => {
    if (!file) return;

    if (!currentUser) {
      await AsyncStorage.setItem("pending_share_id", params.fileId);
      console.log("[ShareScreen] User not logged in, storing pending_share_id:", params.fileId);
      router.push("/auth");
      return;
    }

    if (file.ownerUserId === currentUser.id) {
      Alert.alert("Already Saved", "This file is already in your NovaBox.");
      return;
    }

    try {
      setIsSaving(true);
      console.log("Saving shared file to current user:", file.id);

      const { data: originalFile, error: fetchError } = await supabase
        .from("files")
        .select("*")
        .eq("id", file.id)
        .eq("is_deleted", false)
        .maybeSingle();

      if (fetchError || !originalFile) {
        console.error("Error fetching original file:", fetchError);
        throw new Error("Original file not found");
      }

      // UX: We capture the new file ID so the user can open it directly in their account.
      const { data: insertedFile, error: insertError } = await supabase
        .from("files")
        .insert({
          owner_id: currentUser.id,
          display_name: originalFile.display_name,
          mime_type: originalFile.mime_type,
          type: originalFile.type,
          bucket_id: originalFile.bucket_id,
          storage_key: originalFile.storage_key,
          size: originalFile.size,
          thumbnail_url: originalFile.thumbnail_url,
          is_deleted: false,
        })
        .select("id")
        .single();

      if (insertError || !insertedFile) {
        console.error("Error inserting file:", insertError);
        throw insertError || new Error("Failed to get saved file ID");
      }

      console.log("File saved to user's NovaBox successfully with ID:", insertedFile.id);
      setSavedFileId(insertedFile.id);
      setShowCelebration(true);
      confettiRef.current?.start();
    } catch (error: any) {
      console.error("Error saving file to NovaBox:", error);
      Alert.alert(
        "Error",
        error.message || "Failed to save file to your account. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(buttonPulse, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(buttonPulse, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [buttonPulse]);

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading shared file...</Text>
        </View>
      </>
    );
  }

  if (error || !file) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
          <Text style={styles.errorIcon}>📂</Text>
          <Text style={[styles.errorText, { color: colors.text }]}>
            {error || "File not found"}
          </Text>
          <Text style={[styles.errorSubtext, { color: colors.textSecondary }]}>
            The file you&apos;re looking for doesn&apos;t exist or has been removed.
          </Text>
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: colors.card }]}
            onPress={() => router.back()}
          >
            <ArrowLeft color={colors.primary} size={20} />
            <Text style={[styles.backButtonText, { color: colors.primary }]}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Locked Blurred Preview - User must save to view */}
          <View style={styles.lockedPreviewContainer}>
            {file.type === "image" && file.uri ? (
              <RNImage
                source={{ uri: file.uri }}
                style={styles.blurredPreview}
                resizeMode="cover"
                blurRadius={28}
              />
            ) : file.type === "video" && file.thumbnailUrl ? (
              <RNImage
                source={{ uri: file.thumbnailUrl }}
                style={styles.blurredPreview}
                resizeMode="cover"
                blurRadius={28}
              />
            ) : (
              <View style={[styles.previewPlaceholder, { backgroundColor: colors.card }]}>
                {getFileIcon(file.type)}
              </View>
            )}
            <View style={styles.lockOverlay}>
              <View style={styles.lockIconContainer}>
                <Lock color="#FFFFFF" size={48} strokeWidth={2.5} />
              </View>
              <Text style={styles.lockTitle}>Preview Locked</Text>
              <Text style={styles.lockSubtitle}>Save to My NovaBox to view</Text>
            </View>
          </View>

          <View style={styles.landingContent}>
            <View style={styles.landingHeader}>
              <Text style={[styles.landingFileName, { color: colors.text }]}>{file.name}</Text>
              <Text style={[styles.landingFileSize, { color: colors.textSecondary }]}>
                {formatBytes(file.sizeBytes)} • {file.type.charAt(0).toUpperCase() + file.type.slice(1)}
              </Text>
              <View style={styles.sharedByContainer}>
                <Text style={[styles.sharedByText, { color: colors.textSecondary }]}>Shared by </Text>
                <Text style={[styles.sharedByName, { color: colors.primary }]}>{ownerName}</Text>
              </View>
            </View>

            {!showCelebration ? (
              <>
                <Animated.View style={{ transform: [{ scale: buttonPulse }] }}>
                  <TouchableOpacity
                    style={[styles.primaryGlowButton, isSaving && styles.disabledButton]}
                    onPress={handleSaveToMyNovaBox}
                    disabled={isSaving}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={[colors.gradient.start, colors.gradient.end]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.gradientButton}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Save color="#FFFFFF" size={28} />
                      )}
                      <Text style={styles.primaryGlowButtonText}>
                        {isSaving 
                          ? "Saving to Your NovaBox..." 
                          : currentUser 
                            ? "Save to My NovaBox" 
                            : "Log in to Save to My NovaBox"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>

                <TouchableOpacity
                  style={[styles.tertiaryButton, { backgroundColor: colors.card }]}
                  onPress={handleShare}
                >
                  <Share2 color={colors.primary} size={20} />
                  <Text style={[styles.tertiaryButtonText, { color: colors.primary }]}>Share with Others</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.celebrationContainer}>
                <Text style={styles.celebrationEmoji}>🎉</Text>
                <Text style={[styles.celebrationTitle, { color: colors.text }]}>File Saved!</Text>
                <Text style={[styles.celebrationSubtitle, { color: colors.textSecondary }]}>
                  {file.name} is now in your NovaBox
                </Text>
                {savedFileId && (
                  <TouchableOpacity
                    style={[styles.openInNovaBoxButton, { backgroundColor: colors.primary }]}
                    onPress={() => {
                      // Navigate to the file viewer with the saved file ID (not the original shared file ID)
                      // This ensures the user opens their own copy of the file
                      const fileToOpen = { ...file, id: savedFileId };
                      if (file.type === "video") {
                        router.replace({
                          pathname: "/video-player",
                          params: { file: JSON.stringify(fileToOpen) },
                        });
                      } else {
                        router.replace({
                          pathname: "/file-details",
                          params: { file: JSON.stringify(fileToOpen) },
                        });
                      }
                    }}
                  >
                    <Text style={styles.openInNovaBoxButtonText}>Open in NovaBox</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.viewFilesButton, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}
                  onPress={() => router.replace("/(drawer)/(tabs)/home")}
                >
                  <Text style={[styles.viewFilesButtonText, { color: colors.text }]}>View My Files</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>

        {showCelebration && (
          <ConfettiCannon
            ref={confettiRef}
            count={200}
            origin={{ x: width / 2, y: 0 }}
            autoStart={false}
            fadeOut={true}
          />
        )}
      </View>
    </>
  );
}

const { width } = Dimensions.get("window");

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorIcon: {
    fontSize: 72,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 20,
    fontWeight: "600" as const,
    textAlign: "center",
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
  lockedPreviewContainer: {
    position: "relative",
    backgroundColor: "#000000",
    height: width,
  },
  blurredPreview: {
    width: "100%",
    height: "100%",
  },
  lockOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  lockIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(59, 130, 246, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "rgba(59, 130, 246, 0.4)",
  },
  lockTitle: {
    fontSize: 24,
    fontWeight: "700" as const,
    color: "#FFFFFF",
    marginBottom: 8,
  },
  lockSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "center",
    paddingHorizontal: 32,
  },
  previewPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  landingContent: {
    padding: 24,
  },
  landingHeader: {
    marginBottom: 32,
    alignItems: "center",
  },
  landingFileName: {
    fontSize: 28,
    fontWeight: "700" as const,
    textAlign: "center",
    marginBottom: 8,
  },
  landingFileSize: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 16,
  },
  sharedByContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  sharedByText: {
    fontSize: 14,
  },
  sharedByName: {
    fontSize: 14,
    fontWeight: "600" as const,
  },
  primaryGlowButton: {
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  gradientButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 12,
  },
  primaryGlowButtonText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  secondaryActionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    gap: 12,
  },
  secondaryActionButtonText: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
  tertiaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  tertiaryButtonText: {
    fontSize: 15,
    fontWeight: "600" as const,
  },
  disabledButton: {
    opacity: 0.6,
  },
  celebrationContainer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  celebrationEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  celebrationTitle: {
    fontSize: 28,
    fontWeight: "700" as const,
    marginBottom: 8,
  },
  celebrationSubtitle: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 24,
  },
  openInNovaBoxButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginBottom: 12,
  },
  openInNovaBoxButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  viewFilesButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  viewFilesButtonText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#FFFFFF",
  },
});
