import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useLocalSearchParams, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Moon, Sun, Save, CheckCircle } from "lucide-react-native";
import * as FileSystem from "expo-file-system";
import { WebView } from "react-native-webview";
import colors from "@/constants/colors";

export default function DocViewerScreen() {
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const fileUri = params.fileUri as string;
  const fileName = params.fileName as string;

  const [nightMode, setNightMode] = useState<boolean>(false);
  const [content, setContent] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isEditable, setIsEditable] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const fileExtension = fileName.split(".").pop()?.toLowerCase() || "";
  const isTextFile = ["txt", "md", "json", "js", "ts", "tsx", "jsx", "css", "html", "xml", "log"].includes(fileExtension);
  const isPDF = fileExtension === "pdf";

  const loadTextFile = useCallback(async () => {
    try {
      setIsLoading(true);
      console.log("Loading text file from URI:", fileUri);

      if (fileUri.startsWith("http://") || fileUri.startsWith("https://")) {
        const response = await fetch(fileUri);
        const text = await response.text();
        setContent(text);
        setIsEditable(false);
      } else if (fileUri.startsWith("file://")) {
        const text = await FileSystem.readAsStringAsync(fileUri);
        setContent(text);
        setIsEditable(true);
      } else {
        throw new Error("Unsupported URI format");
      }
    } catch (error) {
      console.error("Error loading text file:", error);
      Alert.alert("Error", "Failed to load document content");
      setContent("Failed to load document content.");
      setIsEditable(false);
    } finally {
      setIsLoading(false);
    }
  }, [fileUri]);

  useEffect(() => {
    if (isTextFile) {
      loadTextFile();
    } else {
      setIsLoading(false);
    }
  }, [isTextFile, loadTextFile]);

  const handleSave = async () => {
    if (!isEditable || !fileUri.startsWith("file://")) {
      Alert.alert("Cannot Save", "This document is read-only");
      return;
    }

    try {
      setIsSaving(true);
      await FileSystem.writeAsStringAsync(fileUri, content);
      
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
      
      console.log("Document saved successfully");
    } catch (error) {
      console.error("Error saving document:", error);
      Alert.alert("Error", "Failed to save document");
    } finally {
      setIsSaving(false);
    }
  };

  const toggleNightMode = () => {
    setNightMode(!nightMode);
  };

  const renderTextViewer = () => {
    const containerStyle = [
      styles.textViewerContainer,
      nightMode && styles.textViewerContainerNight,
    ];

    const inputStyle = [
      styles.textInput,
      nightMode && styles.textInputNight,
    ];

    return (
      <View style={containerStyle}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={true}
        >
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, nightMode && styles.loadingTextNight]}>
                Loading document...
              </Text>
            </View>
          ) : (
            <TextInput
              style={inputStyle}
              value={content}
              onChangeText={setContent}
              multiline
              editable={isEditable}
              placeholder="Document content will appear here..."
              placeholderTextColor={nightMode ? "#6B7280" : "#9CA3AF"}
              textAlignVertical="top"
              autoCorrect={false}
              autoCapitalize="none"
              testID="text-document-input"
            />
          )}
        </ScrollView>

        {isEditable && !isLoading && (
          <View style={styles.saveButtonContainer}>
            <TouchableOpacity
              style={[
                styles.saveButton,
                saveSuccess && styles.saveButtonSuccess,
                isSaving && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={isSaving}
              testID="save-button"
            >
              {saveSuccess ? (
                <>
                  <CheckCircle color="#FFFFFF" size={20} />
                  <Text style={styles.saveButtonText}>Saved!</Text>
                </>
              ) : (
                <>
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Save color="#FFFFFF" size={20} />
                  )}
                  <Text style={styles.saveButtonText}>
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderPDFViewer = () => {
    const injectedCSS = nightMode
      ? `
        body {
          background-color: #1a1a1a !important;
          filter: invert(0.9) hue-rotate(180deg);
        }
      `
      : "";

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes">
          <style>
            body {
              margin: 0;
              padding: 0;
              overflow: auto;
            }
            iframe {
              border: none;
              width: 100%;
              height: 100vh;
            }
            ${injectedCSS}
          </style>
        </head>
        <body>
          <iframe src="${fileUri}" type="application/pdf"></iframe>
        </body>
      </html>
    `;

    return (
      <View style={[styles.pdfViewerContainer, nightMode && styles.pdfViewerContainerNight]}>
        {Platform.OS === "web" ? (
          <WebView
            source={{ html }}
            style={styles.webView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, nightMode && styles.loadingTextNight]}>
                  Loading PDF...
                </Text>
              </View>
            )}
          />
        ) : (
          <WebView
            source={{ uri: fileUri }}
            style={styles.webView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            scalesPageToFit={true}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, nightMode && styles.loadingTextNight]}>
                  Loading PDF...
                </Text>
              </View>
            )}
          />
        )}
      </View>
    );
  };

  const renderUnsupportedViewer = () => (
    <View style={styles.unsupportedContainer}>
      <Text style={styles.unsupportedIcon}>📄</Text>
      <Text style={styles.unsupportedTitle}>Unsupported Format</Text>
      <Text style={styles.unsupportedText}>
        This document format is not yet supported for in-app viewing.
      </Text>
      <Text style={styles.unsupportedSubtext}>
        File: {fileName}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: fileName,
          headerRight: () => (
            <TouchableOpacity
              style={styles.nightModeButton}
              onPress={toggleNightMode}
              testID="night-mode-toggle"
            >
              {nightMode ? (
                <Sun color={colors.primary} size={22} />
              ) : (
                <Moon color={colors.primary} size={22} />
              )}
            </TouchableOpacity>
          ),
          headerStyle: {
            backgroundColor: nightMode ? "#1a1a1a" : "#FFFFFF",
          },
          headerTintColor: nightMode ? "#e0e0e0" : colors.primary,
          headerTitleStyle: {
            fontWeight: "700" as const,
          },
        }}
      />

      <View style={[styles.content, { paddingBottom: insets.bottom }]}>
        {isTextFile && renderTextViewer()}
        {isPDF && renderPDFViewer()}
        {!isTextFile && !isPDF && renderUnsupportedViewer()}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    flex: 1,
  },
  nightModeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  textViewerContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  textViewerContainerNight: {
    backgroundColor: "#1a1a1a",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  textInput: {
    fontSize: 15,
    lineHeight: 24,
    color: "#1A1A1A",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    minHeight: 500,
  },
  textInputNight: {
    color: "#e0e0e0",
    backgroundColor: "#1a1a1a",
  },
  saveButtonContainer: {
    padding: 16,
    backgroundColor: "transparent",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    gap: 8,
  },
  saveButtonSuccess: {
    backgroundColor: "#10B981",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  pdfViewerContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  pdfViewerContainerNight: {
    backgroundColor: "#1a1a1a",
  },
  webView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1A1A1A",
  },
  loadingTextNight: {
    color: "#e0e0e0",
  },
  unsupportedContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: "#F5F7FA",
  },
  unsupportedIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  unsupportedTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  unsupportedText: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 4,
  },
  unsupportedSubtext: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
  },
});
