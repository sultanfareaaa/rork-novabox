/**
 * Share File Modal - NovaBox Premium Sharing Feature
 * 
 * Restores the old NovaBox share-link behavior with modern enhancements:
 * - Validity period selection (Forever, 7 Days, 1 Day)
 * - Optional password protection for secure links
 * - Generates unique share codes with proper expiration handling
 * 
 * SECURITY: Share passwords are stored as hashes in Supabase, never in plain text.
 * The plain password is only kept in memory during the creation flow to show
 * to the user, then discarded. It cannot be recovered later.
 * 
 * IMPORTANT: Share links use the legacy NovaBox URL format:
 *   https://nova1box.com/share?id=<uuid>
 * where <uuid> is the primary key of the share record.
 * This format is required for compatibility with the existing web/backend.
 * 
 * Recipients can access files via the public route /share?id=<uuid>
 * which validates the share, checks expiration, and prompts for
 * password if needed.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Share as RNShare,
  Linking,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { X, Copy, Share2, Lock, Clock, CheckCircle, MessageCircle } from "lucide-react-native";
import { FileItem } from "@/types";
import colors from "@/constants/colors";
import { shareRepository } from "@/repositories/ShareRepository";
import * as Clipboard from "expo-clipboard";

type ValidityPeriod = "1day" | "7days" | "forever";

interface ShareModalProps {
  visible: boolean;
  file: FileItem | null;
  onClose: () => void;
}

const VALIDITY_OPTIONS: { value: ValidityPeriod; label: string; hours: number | null }[] = [
  { value: "1day", label: "1 Day", hours: 24 },
  { value: "7days", label: "7 Days", hours: 168 },
  { value: "forever", label: "Forever", hours: null },
];

export default function ShareModal({ visible, file, onClose }: ShareModalProps) {
  const [step, setStep] = useState<"options" | "success">("options");
  const [validityPeriod, setValidityPeriod] = useState<ValidityPeriod>("7days");
  const [passwordProtected, setPasswordProtected] = useState<boolean>(false);
  const [password, setPassword] = useState<string>("");
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [shareLink, setShareLink] = useState<string>("");
  const [sharePassword, setSharePassword] = useState<string>("");

  const handleClose = () => {
    setStep("options");
    setValidityPeriod("7days");
    setPasswordProtected(false);
    setPassword("");
    setShareLink("");
    setSharePassword("");
    onClose();
  };

  const generateRandomPassword = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    for (let i = 0; i < 4; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
  };

  const handleCreateLink = async () => {
    if (!file) return;

    if (passwordProtected && !password.trim()) {
      Alert.alert("Password Required", "Please enter a password or disable password protection.");
      return;
    }

    try {
      setIsCreating(true);

      const selectedOption = VALIDITY_OPTIONS.find((opt) => opt.value === validityPeriod);
      let expiresAt: string | null = null;
      if (selectedOption?.hours) {
        const expiryDate = new Date();
        expiryDate.setHours(expiryDate.getHours() + selectedOption.hours);
        expiresAt = expiryDate.toISOString();
      }

      // SECURITY: Keep the plain password in memory for display purposes only
      const plainPassword = passwordProtected ? password.trim() : null;

      const share = await shareRepository.createShare({
        fileId: file.id,
        expiresAt,
        password: plainPassword,
      });

      // Build URL using the legacy NovaBox format: /share?id=<uuid>
      // The share.id is the primary key UUID of the share record
      const link = `https://nova1box.com/share?id=${encodeURIComponent(share.id)}`;
      setShareLink(link);
      
      // SECURITY: Display the plain password to the user (share.password now contains a hash)
      // The plain password is only stored in component state for the success screen,
      // and is discarded when the modal closes. It cannot be recovered later.
      setSharePassword(plainPassword || "");
      setStep("success");
    } catch (error: any) {
      console.error("Error creating share link:", error);
      Alert.alert("Error", error.message || "Failed to create share link. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareLink) return;

    try {
      await Clipboard.setStringAsync(shareLink);
      
      if (Platform.OS === "ios" || Platform.OS === "android") {
        Alert.alert("Copied!", "Share link copied to clipboard");
      }
    } catch (error) {
      console.error("Error copying to clipboard:", error);
      Alert.alert("Error", "Failed to copy link");
    }
  };

  const handleCopyPassword = async () => {
    if (!sharePassword) return;

    try {
      await Clipboard.setStringAsync(sharePassword);
      
      if (Platform.OS === "ios" || Platform.OS === "android") {
        Alert.alert("Copied!", "Password copied to clipboard");
      }
    } catch (error) {
      console.error("Error copying to clipboard:", error);
      Alert.alert("Error", "Failed to copy password");
    }
  };

  const handleSystemShare = async () => {
    if (!shareLink) return;

    try {
      let message = shareLink;
      if (sharePassword) {
        message += `\n\nAccess Code: ${sharePassword}`;
      }

      await RNShare.share({ message });
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  const handleShareViaWhatsApp = async () => {
    if (!shareLink) return;

    try {
      let message = `Check out this file: ${shareLink}`;
      if (sharePassword) {
        message += `\n\nAccess Code: ${sharePassword}`;
      }

      const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
      const canOpen = await Linking.canOpenURL(whatsappUrl);
      
      if (canOpen) {
        await Linking.openURL(whatsappUrl);
      } else {
        Alert.alert("WhatsApp Not Installed", "WhatsApp is not installed on your device.");
      }
    } catch (error) {
      console.error("Error sharing via WhatsApp:", error);
      Alert.alert("Error", "Failed to open WhatsApp");
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {step === "options" ? "Share File" : "Link Created!"}
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}
              testID="close-share-modal"
            >
              <X color="#6B7280" size={24} />
            </TouchableOpacity>
          </View>

          {step === "options" ? (
            <>
              <View style={styles.content}>
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Clock color={colors.primary} size={20} />
                    <Text style={styles.sectionTitle}>Validity Period</Text>
                  </View>
                  <View style={styles.segmentedControl}>
                    {VALIDITY_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.segmentButton,
                          validityPeriod === option.value && styles.segmentButtonActive,
                        ]}
                        onPress={() => setValidityPeriod(option.value)}
                        testID={`validity-${option.value}`}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            validityPeriod === option.value && styles.segmentTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Lock color={colors.primary} size={20} />
                    <Text style={styles.sectionTitle}>Protection</Text>
                  </View>
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>Encrypt with Password</Text>
                    <TouchableOpacity
                      style={[styles.toggle, passwordProtected && styles.toggleActive]}
                      onPress={() => {
                        setPasswordProtected(!passwordProtected);
                        if (!passwordProtected) {
                          setPassword(generateRandomPassword());
                        } else {
                          setPassword("");
                        }
                      }}
                      testID="password-toggle"
                    >
                      <View
                        style={[styles.toggleThumb, passwordProtected && styles.toggleThumbActive]}
                      />
                    </TouchableOpacity>
                  </View>

                  {passwordProtected && (
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={styles.passwordInput}
                        placeholder="Enter 4-digit code"
                        placeholderTextColor="#9CA3AF"
                        value={password}
                        onChangeText={setPassword}
                        maxLength={8}
                        autoCapitalize="none"
                        autoCorrect={false}
                        testID="password-input"
                      />
                      <TouchableOpacity
                        style={styles.generateButton}
                        onPress={() => setPassword(generateRandomPassword())}
                      >
                        <Text style={styles.generateButtonText}>Generate</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                <Text style={styles.infoText}>
                  Secure sharing powered by NovaBox. Recipients can view and download without an
                  account.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.createButton, isCreating && styles.createButtonDisabled]}
                onPress={handleCreateLink}
                disabled={isCreating}
                testID="create-link-button"
              >
                <LinearGradient
                  colors={[colors.gradient.start, colors.gradient.end]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.createButtonGradient}
                >
                  {isCreating ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Share2 color="#FFFFFF" size={20} />
                      <Text style={styles.createButtonText}>Create Link</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.successContent}>
                <View style={styles.successIcon}>
                  <CheckCircle color="#10B981" size={60} fill="#10B981" />
                </View>
                <Text style={styles.successTitle}>Link Created Successfully!</Text>
                <Text style={styles.successSubtitle}>Share this link with anyone</Text>

                <View style={styles.linkCard}>
                  <Text style={styles.linkLabel}>Share Link</Text>
                  <View style={styles.linkRow}>
                    <Text style={styles.linkText} numberOfLines={1}>
                      {shareLink}
                    </Text>
                    <TouchableOpacity
                      style={styles.copyButton}
                      onPress={handleCopyLink}
                      testID="copy-link-button"
                    >
                      <Copy color={colors.primary} size={18} />
                    </TouchableOpacity>
                  </View>
                </View>

                {sharePassword && (
                  <View style={styles.linkCard}>
                    <Text style={styles.linkLabel}>Access Code</Text>
                    <View style={styles.linkRow}>
                      <Text style={styles.passwordText}>{sharePassword}</Text>
                      <TouchableOpacity
                        style={styles.copyButton}
                        onPress={handleCopyPassword}
                        testID="copy-password-button"
                      >
                        <Copy color={colors.primary} size={18} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={styles.shareActions}>
                  <TouchableOpacity
                    style={styles.shareActionButton}
                    onPress={handleSystemShare}
                    testID="system-share-button"
                  >
                    <Share2 color="#FFFFFF" size={20} />
                    <Text style={styles.shareActionText}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.shareActionButton, styles.whatsappButton]}
                    onPress={handleShareViaWhatsApp}
                    testID="whatsapp-share-button"
                  >
                    <MessageCircle color="#FFFFFF" size={20} />
                    <Text style={styles.shareActionText}>WhatsApp</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity style={styles.doneButton} onPress={handleClose} testID="done-button">
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: "90%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#1A1A1A",
  },
  closeButton: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1A1A1A",
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  segmentButtonActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "500" as const,
    color: "#6B7280",
  },
  segmentTextActive: {
    color: colors.primary,
    fontWeight: "600" as const,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: "500" as const,
    color: "#1A1A1A",
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#D1D5DB",
    justifyContent: "center",
    padding: 3,
  },
  toggleActive: {
    backgroundColor: colors.primary,
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleThumbActive: {
    alignSelf: "flex-end",
  },
  passwordInputContainer: {
    flexDirection: "row",
    marginTop: 12,
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: "#1A1A1A",
    fontWeight: "600" as const,
    letterSpacing: 2,
  },
  generateButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
  },
  generateButtonText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#FFFFFF",
  },
  infoText: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
    textAlign: "center",
  },
  createButton: {
    marginHorizontal: 20,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  successContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: "center",
  },
  successIcon: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 4,
  },
  successSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 24,
  },
  linkCard: {
    width: "100%",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  linkLabel: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#6B7280",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linkText: {
    flex: 1,
    fontSize: 14,
    color: colors.primary,
    fontWeight: "500" as const,
  },
  passwordText: {
    fontSize: 18,
    color: "#1A1A1A",
    fontWeight: "700" as const,
    letterSpacing: 3,
  },
  copyButton: {
    padding: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    marginLeft: 8,
  },
  shareActions: {
    flexDirection: "row",
    width: "100%",
    gap: 12,
    marginTop: 12,
  },
  shareActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  whatsappButton: {
    backgroundColor: "#25D366",
  },
  shareActionText: {
    fontSize: 15,
    fontWeight: "600" as const,
    color: "#FFFFFF",
  },
  doneButton: {
    marginHorizontal: 20,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1A1A1A",
  },
});
