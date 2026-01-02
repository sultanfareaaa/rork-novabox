/**
 * Public Share Link Access Route
 * 
 * This screen handles public access to shared files via share links.
 * - Validates share code and checks expiration
 * - Prompts for password if the link is protected
 * - Displays file preview and download options
 * - Records view for earnings tracking
 * 
 * SECURITY: Share passwords are stored as hashes in Supabase, never in plain text.
 * Password verification uses bcrypt to compare entered passwords against stored hashes.
 * 
 * Route: /s/[shareCode]
 * Example: /s/a7b3c9d1
 */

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
  Linking,
  Alert,
  Animated,
  TextInput,
  Keyboard,
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { shareRepository } from "@/repositories/ShareRepository";
import { fileRepository } from "@/repositories/FileRepository";
import { earningsRepository } from "@/repositories/EarningsRepository";
import { verifyPassword } from "@/lib/passwordHash";
import { FileItem, Share } from "@/types";
import {
  FileText,
  Image as ImageIcon,
  Video as VideoIcon,
  File as FileIcon,
  Share2,
  ArrowLeft,
  Download,
  Save,
  Lock,
  CheckCircle,
  XCircle,
} from "lucide-react-native";
import { Video, ResizeMode } from "expo-av";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/contexts/AuthContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import ConfettiCannon from "react-native-confetti-cannon";
import colors from "@/constants/colors";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

function getFileIcon(type: FileItem["type"]) {
  switch (type) {
    case "video":
      return <VideoIcon color="#EF4444" size={60} />;
    case "image":
      return <ImageIcon color="#10B981" size={60} />;
    case "document":
      return <FileText color="#3B82F6" size={60} />;
    default:
      return <FileIcon color="#6B7280" size={60} />;
  }
}

export default function PublicShareScreen() {
  const params = useLocalSearchParams<{ shareCode: string }>();
  const router = useRouter();
  const { currentUser } = useAuth();
  const themeColors = useThemeColor();

  const [share, setShare] = useState<Share | null>(null);
  const [file, setFile] = useState<FileItem | null>(null);
  const [ownerName, setOwnerName] = useState<string>("Someone");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [requiresPassword, setRequiresPassword] = useState<boolean>(false);
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [isValidatingPassword, setIsValidatingPassword] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPasswordValid, setIsPasswordValid] = useState<boolean>(false);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [savedFileId, setSavedFileId] = useState<string | null>(null);

  const videoRef = useRef<Video>(null);
  const confettiRef = useRef<ConfettiCannon>(null);
  const buttonPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loadShare = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!params.shareCode) {
          setError("Invalid share link");
          setIsLoading(false);
          return;
        }

        console.log("[PublicShare] Loading share by code:", params.shareCode);
        const shareData = await shareRepository.getShareByCode(params.shareCode);

        if (!shareData) {
          console.error("[PublicShare] Share not found or expired");
          setError("This link has expired or does not exist");
          setIsLoading(false);
          return;
        }

        console.log("[PublicShare] Share loaded:", shareData);
        setShare(shareData);

        if (shareData.password) {
          console.log("[PublicShare] Password protection enabled");
          setRequiresPassword(true);
          setIsLoading(false);
          return;
        }

        await loadFileAndOwner(shareData);
      } catch (err) {
        console.error("[PublicShare] Failed to load share:", err);
        setError("Failed to load shared file");
      } finally {
        setIsLoading(false);
      }
    };

    loadShare();

    const video = videoRef.current;
    return () => {
      if (video) {
        video.unloadAsync();
      }
    };
  }, [params.shareCode]);

  const loadFileAndOwner = async (shareData: Share) => {
    try {
      console.log("[PublicShare] Loading file:", shareData.fileId);
      const fileData = await fileRepository.getFileById(shareData.fileId);

      if (!fileData) {
        console.error("[PublicShare] File not found:", shareData.fileId);
        setError("File not found");
        return;
      }

      if (fileData.isDeleted) {
        console.error("[PublicShare] File is deleted:", shareData.fileId);
        setError("This file has been removed");
        return;
      }

      console.log("[PublicShare] File loaded:", fileData);
      setFile(fileData);

      if (fileData.ownerUserId) {
        // Record view for earnings tracking
        try {
          await earningsRepository.recordView(fileData.id, fileData.ownerUserId);
          console.log("[PublicShare] View recorded for owner:", fileData.ownerUserId);
        } catch (err) {
          console.warn("[PublicShare] Failed to record view (non-critical):", err);
        }

        // Increment share access count
        try {
          await shareRepository.incrementAccessCount(shareData.id);
          console.log("[PublicShare] Access count incremented");
        } catch (err) {
          console.warn("[PublicShare] Failed to increment access count (non-critical):", err);
        }

        // Load owner name from public profiles table
        try {
          const { data: userData, error: userError } = await supabase
            .from("profiles")
            .select("display_name, email")
            .eq("id", fileData.ownerUserId)
            .maybeSingle();

          if (!userError && userData) {
            setOwnerName(userData.display_name || userData.email?.split("@")[0] || "Someone");
          } else {
            console.log("[PublicShare] Owner profile not found or error (using fallback):", userError);
          }
        } catch (err) {
          console.warn("[PublicShare] Error loading owner profile:", err);
        }
      }
    } catch (err) {
      console.error("[PublicShare] Failed to load file:", err);
      setError("Failed to load file");
    }
  };

  const handlePasswordSubmit = async () => {
    if (!share || !passwordInput.trim()) {
      setPasswordError("Please enter the access code");
      return;
    }

    try {
      setIsValidatingPassword(true);
      setPasswordError(null);
      Keyboard.dismiss();

      console.log("[PublicShare] Validating password using bcrypt");

      // SECURITY: Verify the entered password against the stored bcrypt hash
      // The share.password field contains a bcrypt hash, not plain text
      if (!share.password) {
        console.error("[PublicShare] Share has password protection enabled but no hash stored");
        setPasswordError("Password validation error. Please contact support.");
        setIsValidatingPassword(false);
        return;
      }

      const isValid = await verifyPassword(passwordInput.trim(), share.password);

      if (isValid) {
        console.log("[PublicShare] Password valid - access granted");
        setIsPasswordValid(true);
        setRequiresPassword(false);
        await loadFileAndOwner(share);
      } else {
        console.log("[PublicShare] Password invalid - access denied");
        setPasswordError("Incorrect access code. Please try again.");
      }
    } catch (err) {
      console.error("[PublicShare] Password validation error:", err);
      setPasswordError("Failed to validate password");
    } finally {
      setIsValidatingPassword(false);
    }
  };

  const handleShare = async () => {
    if (!file) return;

    try {
      const shareUrl = `https://nova1box.com/s/${params.shareCode}`;
      console.log("[PublicShare] Sharing URL:", shareUrl);
      await RNShare.share({ message: shareUrl });
    } catch (error) {
      console.error("[PublicShare] Share error:", error);
    }
  };

  const handleDownloadOrOpen = async () => {
    if (!file || !file.uri) return;

    try {
      const canOpen = await Linking.canOpenURL(file.uri);
      if (canOpen) {
        await Linking.openURL(file.uri);
      } else {
        Alert.alert("Error", "Cannot open this file");
      }
    } catch (error) {
      console.error("[PublicShare] Open/download failed:", error);
      Alert.alert("Error", "Failed to open file");
    }
  };

  const handleSaveToMyNovaBox = async () => {
    if (!file) return;

    if (!currentUser) {
      Alert.alert(
        "Sign In Required",
        "Please sign in to save this file to your NovaBox account.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Sign In",
            onPress: () => router.push(`/auth?returnTo=/s/${params.shareCode}` as any),
          },
        ]
      );
      return;
    }

    if (file.ownerUserId === currentUser.id) {
      Alert.alert("Already Saved", "This file is already in your NovaBox.");
      return;
    }

    try {
      setIsSaving(true);
      console.log("[PublicShare] Saving shared file to current user:", file.id);

      // SECURITY: Fetch the original file to copy its metadata.
      // We don't filter by owner_id here because this is a share link context.
      // The share validation already happened above.
      const { data: originalFile, error: fetchError } = await supabase
        .from("files")
        .select("*")
        .eq("id", file.id)
        .eq("is_deleted", false)
        .maybeSingle();

      if (fetchError || !originalFile) {
        console.error("[PublicShare] Error fetching original file:", fetchError);
        throw new Error("Original file not found or has been deleted");
      }

      // SECURITY: Insert a copy of the file with the current user as owner.
      // The storage_key stays the same (same physical file), but ownership changes.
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
        console.error("[PublicShare] Error inserting file:", insertError);
        throw insertError || new Error("Failed to get saved file ID");
      }

      console.log("[PublicShare] File saved to user's NovaBox successfully with ID:", insertedFile.id);
      setSavedFileId(insertedFile.id);
      setShowCelebration(true);
      confettiRef.current?.start();

      setTimeout(() => {
        setShowCelebration(false);
      }, 3000);
    } catch (error: any) {
      console.error("[PublicShare] Error saving file to NovaBox:", error);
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
        <View style={[styles.centerContainer, { backgroundColor: themeColors.background }]}>
          <ActivityIndicator size="large" color={themeColors.primary} />
          <Text style={[styles.loadingText, { color: themeColors.textSecondary }]}>
            Loading shared file...
          </Text>
        </View>
      </>
    );
  }

  if (requiresPassword && !isPasswordValid) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centerContainer, { backgroundColor: themeColors.background }]}>
          <View style={styles.passwordContainer}>
            <View style={[styles.lockIconContainer, { backgroundColor: colors.primary + "20" }]}>
              <Lock color={colors.primary} size={48} />
            </View>
            <Text style={[styles.passwordTitle, { color: themeColors.text }]}>
              Password Protected
            </Text>
            <Text style={[styles.passwordSubtitle, { color: themeColors.textSecondary }]}>
              This file is protected. Enter the access code to continue.
            </Text>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={[
                  styles.passwordInput,
                  {
                    backgroundColor: themeColors.card,
                    borderColor: passwordError ? "#EF4444" : themeColors.border,
                    color: themeColors.text,
                  },
                ]}
                placeholder="Enter access code"
                placeholderTextColor={themeColors.textSecondary}
                value={passwordInput}
                onChangeText={(text) => {
                  setPasswordInput(text);
                  setPasswordError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={8}
                onSubmitEditing={handlePasswordSubmit}
                returnKeyType="go"
                testID="password-input"
              />
              {passwordError ? (
                <View style={styles.errorRow}>
                  <XCircle color="#EF4444" size={16} />
                  <Text style={styles.errorText}>{passwordError}</Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.submitPasswordButton,
                isValidatingPassword && styles.disabledButton,
              ]}
              onPress={handlePasswordSubmit}
              disabled={isValidatingPassword}
              testID="submit-password-button"
            >
              <LinearGradient
                colors={[colors.gradient.start, colors.gradient.end]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientButton}
              >
                {isValidatingPassword ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircle color="#FFFFFF" size={20} />
                    <Text style={styles.submitPasswordButtonText}>Verify Access Code</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.backButton, { backgroundColor: themeColors.card }]}
              onPress={() => router.back()}
            >
              <ArrowLeft color={themeColors.text} size={20} />
              <Text style={[styles.backButtonText, { color: themeColors.text }]}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  }

  if (error || !file) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.centerContainer, { backgroundColor: themeColors.background }]}>
          <Text style={styles.errorIcon}>🔗</Text>
          <Text style={[styles.errorTitle, { color: themeColors.text }]}>
            {error || "File not found"}
          </Text>
          <Text style={[styles.errorSubtext, { color: themeColors.textSecondary }]}>
            {error === "This link has expired or does not exist"
              ? "This share link may have expired or been removed by the owner."
              : "The file you're looking for doesn't exist or has been removed."}
          </Text>
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: themeColors.card }]}
            onPress={() => router.back()}
          >
            <ArrowLeft color={themeColors.primary} size={20} />
            <Text style={[styles.backButtonText, { color: themeColors.primary }]}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundColor: themeColors.background }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {file.type === "video" && file.uri ? (
            <View style={styles.videoContainer}>
              <Video
                ref={videoRef}
                style={styles.video}
                source={{ uri: file.uri }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                isLooping={false}
                shouldPlay={false}
              />
            </View>
          ) : file.type === "image" && file.uri ? (
            <View style={styles.imageContainer}>
              <RNImage source={{ uri: file.uri }} style={styles.image} resizeMode="contain" />
            </View>
          ) : (
            <View style={[styles.previewPlaceholder, { backgroundColor: themeColors.card }]}>
              {getFileIcon(file.type)}
            </View>
          )}

          <View style={styles.content}>
            <View style={styles.header}>
              <Text style={[styles.fileName, { color: themeColors.text }]}>
                {file.displayName || file.name}
              </Text>
              <Text style={[styles.fileSize, { color: themeColors.textSecondary }]}>
                {formatBytes(file.sizeBytes)} •{" "}
                {file.type.charAt(0).toUpperCase() + file.type.slice(1)}
              </Text>
              <View style={styles.sharedByContainer}>
                <Text style={[styles.sharedByText, { color: themeColors.textSecondary }]}>
                  Shared by{" "}
                </Text>
                <Text style={[styles.sharedByName, { color: themeColors.primary }]}>
                  {ownerName}
                </Text>
              </View>
            </View>

            {!showCelebration ? (
              <>
                <Animated.View style={{ transform: [{ scale: buttonPulse }] }}>
                  <TouchableOpacity
                    style={[styles.primaryButton, isSaving && styles.disabledButton]}
                    onPress={handleSaveToMyNovaBox}
                    disabled={isSaving}
                    activeOpacity={0.8}
                    testID="save-to-novabox-button"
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
                      <Text style={styles.primaryButtonText}>
                        {isSaving ? "Saving to Your NovaBox..." : "Save to My NovaBox"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>

                <TouchableOpacity
                  style={[
                    styles.secondaryButton,
                    { backgroundColor: themeColors.card, borderColor: themeColors.border },
                  ]}
                  onPress={handleDownloadOrOpen}
                  testID="download-button"
                >
                  <Download color={themeColors.text} size={24} />
                  <Text style={[styles.secondaryButtonText, { color: themeColors.text }]}>
                    Download to Device
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tertiaryButton, { backgroundColor: themeColors.card }]}
                  onPress={handleShare}
                  testID="share-button"
                >
                  <Share2 color={themeColors.primary} size={20} />
                  <Text style={[styles.tertiaryButtonText, { color: themeColors.primary }]}>
                    Share with Others
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.celebrationContainer}>
                <Text style={styles.celebrationEmoji}>🎉</Text>
                <Text style={[styles.celebrationTitle, { color: themeColors.text }]}>
                  File Saved!
                </Text>
                <Text style={[styles.celebrationSubtitle, { color: themeColors.textSecondary }]}>
                  {file.displayName || file.name} is now in your NovaBox
                </Text>
                {savedFileId && (
                  <TouchableOpacity
                    style={[styles.openInNovaBoxButton, { backgroundColor: themeColors.primary }]}
                    onPress={() => {
                      // Navigate to the file viewer with the saved file ID (not the original shared file ID)
                      // This ensures the user opens their own copy of the file
                      const fileToOpen = { ...file, id: savedFileId };
                      if (file.type === "video") {
                        router.replace({
                          pathname: "/video-player",
                          params: { file: JSON.stringify(fileToOpen) },
                        } as any);
                      } else {
                        router.replace({
                          pathname: "/file-details",
                          params: { file: JSON.stringify(fileToOpen) },
                        } as any);
                      }
                    }}
                    testID="open-in-novabox-button"
                  >
                    <Text style={styles.openInNovaBoxButtonText}>Open in NovaBox</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.viewFilesButton, { backgroundColor: themeColors.card, borderWidth: 1, borderColor: themeColors.border }]}
                  onPress={() => router.replace("/(drawer)/(tabs)/home" as any)}
                  testID="view-my-files-button"
                >
                  <Text style={[styles.viewFilesButtonText, { color: themeColors.text }]}>View My Files</Text>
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
  passwordContainer: {
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
    paddingHorizontal: 24,
  },
  lockIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  passwordTitle: {
    fontSize: 24,
    fontWeight: "700" as const,
    textAlign: "center",
    marginBottom: 8,
  },
  passwordSubtitle: {
    fontSize: 15,
    textAlign: "center",
    marginBottom: 32,
  },
  passwordInputContainer: {
    width: "100%",
    marginBottom: 20,
  },
  passwordInput: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: "600" as const,
    letterSpacing: 2,
    textAlign: "center",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  errorText: {
    fontSize: 13,
    color: "#EF4444",
  },
  submitPasswordButton: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitPasswordButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  errorIcon: {
    fontSize: 72,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "600" as const,
    textAlign: "center",
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
    paddingHorizontal: 16,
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
  videoContainer: {
    backgroundColor: "#000000",
  },
  video: {
    width: width,
    height: width * (9 / 16),
  },
  imageContainer: {
    backgroundColor: "#000000",
    height: width,
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  previewPlaceholder: {
    height: width,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 24,
  },
  header: {
    marginBottom: 32,
    alignItems: "center",
  },
  fileName: {
    fontSize: 28,
    fontWeight: "700" as const,
    textAlign: "center",
    marginBottom: 8,
  },
  fileSize: {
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
  primaryButton: {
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
  primaryButtonText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  secondaryButton: {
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
  secondaryButtonText: {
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
