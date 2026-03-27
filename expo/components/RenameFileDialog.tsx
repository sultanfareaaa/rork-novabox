import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { validateFileName } from "@/lib/files";
import colors from "@/constants/colors";

interface RenameFileDialogProps {
  visible: boolean;
  initialName: string;
  onClose: () => void;
  onConfirm: (newName: string) => Promise<void>;
}

export default function RenameFileDialog({
  visible,
  initialName,
  onClose,
  onConfirm,
}: RenameFileDialogProps) {
  const [inputValue, setInputValue] = useState<string>(initialName);
  const [error, setError] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (visible) {
      setInputValue(initialName);
      setError("");
      setIsSaving(false);
    }
  }, [visible, initialName]);

  const handleSave = async () => {
    const errorMsg = validateFileName(inputValue);
    if (errorMsg) {
      setError(errorMsg);
      return;
    }

    try {
      setIsSaving(true);
      setError("");

      await onConfirm(inputValue.trim());
      onClose();
    } catch (err) {
      console.error("Error renaming file", err);
      setError("Failed to rename file. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>Rename File</Text>
          <Text style={styles.subtitle}>Enter a new name for this file</Text>

          <TextInput
            style={[styles.input, error ? styles.inputError : null]}
            value={inputValue}
            onChangeText={(text) => {
              setInputValue(text);
              if (error) setError("");
            }}
            placeholder="File name"
            placeholderTextColor="#9CA3AF"
            autoFocus
            selectTextOnFocus
            editable={!isSaving}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={isSaving}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveButtonContainer}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={
                  isSaving
                    ? ["#93C5FD", "#BFDBFE"]
                    : [colors.gradient.start, colors.gradient.end]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveButton}
              >
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  dialog: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginBottom: 20,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1A1A1A",
    fontWeight: "600" as const,
    marginBottom: 8,
  },
  inputError: {
    borderColor: "#EF4444",
  },
  errorText: {
    fontSize: 13,
    color: "#EF4444",
    marginBottom: 16,
    fontWeight: "600" as const,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  saveButtonContainer: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  saveButton: {
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
});
