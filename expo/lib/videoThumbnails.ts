/**
 * Video thumbnail generation helper for NovaBox.
 * 
 * Generates thumbnails from video files using expo-video-thumbnails.
 * Supports both remote (Supabase) and offline (local) video files.
 */

import * as VideoThumbnails from "expo-video-thumbnails";
import { File, Paths } from "expo-file-system";

export type GenerateVideoThumbnailParams = {
  uri: string;
  time?: number;
};

/**
 * Generates a thumbnail from a video URI.
 * 
 * @param uri - The video URI (remote HTTP(s) URL or local file:// path)
 * @param time - Timestamp in milliseconds to capture (default: 1000ms = 1 second)
 * @returns The generated thumbnail URI, or null if generation fails
 */
export async function generateVideoThumbnail({
  uri,
  time = 1000,
}: GenerateVideoThumbnailParams): Promise<string | null> {
  try {
    if (!uri) return null;

    let sourceUri = uri;

    // If this is an HTTP/HTTPS Supabase URL, download to a temporary file first
    if (sourceUri.startsWith("http")) {
      const fileName =
        sourceUri.split("/").pop()?.split("?")[0] ??
        `video-${Date.now()}.mp4`;

      const targetFile = new File(Paths.cache, `novabox-thumb-src-${fileName}`);

      const downloadedFile = await File.downloadFileAsync(
        sourceUri,
        targetFile,
        { idempotent: true }
      );

      sourceUri = downloadedFile.uri;
    } else if (!sourceUri.startsWith("file://")) {
      // Local path without file://
      sourceUri = `file://${sourceUri}`;
    }

    console.log("[VideoThumbnail] Generating thumbnail for:", sourceUri);

    const { uri: thumbnailUri } = await VideoThumbnails.getThumbnailAsync(
      sourceUri,
      { time }
    );

    if (thumbnailUri) {
      console.log(
        "[VideoThumbnail] Successfully generated thumbnail:",
        thumbnailUri
      );
    }

    return thumbnailUri ?? null;
  } catch (error) {
    console.warn(
      "[VideoThumbnail] Failed to generate thumbnail for",
      uri,
      error
    );
    return null;
  }
}

/**
 * Gets the video URI to use for thumbnail generation based on file properties.
 * 
 * @param file - The file item
 * @returns The URI to use for thumbnail generation, or null if unavailable
 */
export function getVideoUriForThumbnail(file: {
  isOffline?: boolean;
  localUri?: string;
  uri?: string;
}): string | null {
  if (file.isOffline && file.localUri) {
    return file.localUri;
  }
  
  if (file.uri) {
    return file.uri;
  }
  
  return null;
}
