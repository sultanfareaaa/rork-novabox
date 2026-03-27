import { File, Directory, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { Platform, Alert } from "react-native";

export type DownloadableFile = {
  id: string;
  displayName: string;
  mimeType: string;
  downloadUrl: string;
  storageKey?: string;
  bucketId?: string;
};

function getFileExtension(mimeType: string, displayName: string): string {
  if (displayName.includes(".")) {
    const parts = displayName.split(".");
    return "." + parts[parts.length - 1];
  }

  const mimeToExt: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
    "video/x-msvideo": ".avi",
    "application/pdf": ".pdf",
    "text/plain": ".txt",
    "application/zip": ".zip",
  };

  return mimeToExt[mimeType] || "";
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Downloads a file to the device's local storage or media library.
 * HARDENED: Comprehensive error handling with user-friendly messages.
 * 
 * For images/videos: Saves to gallery/photos app with permission checks.
 * For other files: Saves to NovaBox_Downloads folder in documents.
 * 
 * @param file - File metadata including download URL and MIME type
 * @throws Never throws - all errors are caught and shown to user via Alert
 */
export async function downloadFileToDevice(
  file: DownloadableFile
): Promise<void> {
  try {
    console.log("[Download] Starting download for file:", file.displayName);

    // HARDENED: Validate file object and required fields
    if (!file || !file.id) {
      console.error("[Download] Invalid file object");
      Alert.alert(
        "Download Failed",
        "Invalid file information. Please try again."
      );
      return;
    }

    if (!file.downloadUrl || file.downloadUrl.trim() === "") {
      console.error("[Download] Cannot download - missing URL:", {
        fileId: file.id,
        displayName: file.displayName,
        storageKey: file.storageKey,
        bucketId: file.bucketId,
      });
      Alert.alert(
        "Download Failed",
        "This file is not available for download. The file might be missing from cloud storage."
      );
      return;
    }

    if (!file.mimeType || file.mimeType.trim() === "") {
      console.warn("[Download] File has no MIME type, proceeding with generic handling");
    }

    const downloadUrl = file.downloadUrl;

    const extension = getFileExtension(file.mimeType, file.displayName);
    const sanitizedName = sanitizeFileName(
      file.displayName.replace(extension, "")
    );
    const fileName = `${sanitizedName}_${file.id.substring(0, 8)}${extension}`;

    const isMedia =
      file.mimeType.startsWith("image/") || file.mimeType.startsWith("video/");

    if (isMedia && Platform.OS !== "web") {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission denied",
          "Cannot save to gallery without permission"
        );
        return;
      }
    }

    // HARDENED: Create downloads directory with error handling
    const downloadsDir = new Directory(Paths.document, "NovaBox_Downloads");
    try {
      if (!downloadsDir.exists) {
        console.log("[Download] Creating downloads directory");
        downloadsDir.create({ intermediates: true });
      }
    } catch (dirError) {
      console.error("[Download] Failed to create downloads directory:", dirError);
      Alert.alert(
        "Download Failed",
        "Could not create download folder on your device. Please check storage permissions."
      );
      return;
    }

    const targetFile = new File(downloadsDir, fileName);

    console.log("[Download] Downloading to:", targetFile.uri);
    
    // HARDENED: Download with comprehensive error handling
    let downloadedFile;
    try {
      downloadedFile = await File.downloadFileAsync(
        downloadUrl,
        targetFile,
        { idempotent: true }
      );
    } catch (downloadError: any) {
      console.error("[Download] Network or filesystem error:", downloadError);
      
      // Provide user-friendly error message based on error type
      let errorMessage = "Failed to download file. ";
      if (downloadError?.message?.includes("network") || downloadError?.message?.includes("connection")) {
        errorMessage += "Please check your internet connection and try again.";
      } else if (downloadError?.message?.includes("space") || downloadError?.message?.includes("storage")) {
        errorMessage += "Your device may be running low on storage space.";
      } else {
        errorMessage += "Please try again later.";
      }
      
      Alert.alert("Download Failed", errorMessage);
      return;
    }

    if (!downloadedFile || !downloadedFile.uri) {
      console.error("[Download] Download completed but no file URI returned");
      Alert.alert(
        "Download Failed",
        "File download completed but the file could not be located on your device."
      );
      return;
    }

    console.log("[Download] Download completed successfully:", downloadedFile.uri);

    // HARDENED: Save to media library for images/videos with detailed error handling
    if (isMedia && Platform.OS !== "web") {
      try {
        // Create asset in media library
        let asset;
        try {
          asset = await MediaLibrary.createAssetAsync(downloadedFile.uri);
          console.log("[Download] Asset created in media library:", asset.id);
        } catch (assetError) {
          console.error("[Download] Failed to create media library asset:", assetError);
          throw new Error("Failed to save to Photos/Gallery. Your device may not allow media access.");
        }

        // Create or add to NovaBox album
        try {
          let album = await MediaLibrary.getAlbumAsync("NovaBox");
          if (album === null) {
            console.log("[Download] Creating NovaBox album");
            album = await MediaLibrary.createAlbumAsync("NovaBox", asset, false);
            console.log("[Download] NovaBox album created");
          } else {
            console.log("[Download] Adding to existing NovaBox album");
            await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
          }
        } catch (albumError) {
          // Non-critical: file is still in media library, just not in our album
          console.warn("[Download] Failed to add to NovaBox album (non-critical):", albumError);
        }

        Alert.alert(
          "Download Complete",
          `${file.displayName} has been saved to your ${Platform.OS === 'ios' ? 'Photos' : 'Gallery'} app.`,
          [{ text: "OK" }]
        );
      } catch (mediaError: any) {
        console.error("[Download] Failed to save to media library:", mediaError);
        Alert.alert(
          "Partially Saved",
          `File downloaded to NovaBox Downloads folder, but could not be added to your ${Platform.OS === 'ios' ? 'Photos' : 'Gallery'} app. ${mediaError?.message || ''}`
        );
      }
    } else {
      // Non-media files or web platform
      Alert.alert(
        "Download Complete",
        `${file.displayName} has been saved to your device in the NovaBox Downloads folder.`,
        [{ text: "OK" }]
      );
    }
  } catch (error: any) {
    // HARDENED: Catch-all error handler with logging and user feedback
    console.error("[Download] Unexpected error in downloadFileToDevice:", error);
    
    const errorMessage = error?.message 
      ? `Download failed: ${error.message}` 
      : "An unexpected error occurred while downloading the file. Please try again.";
    
    Alert.alert("Download Failed", errorMessage);
  }
}
