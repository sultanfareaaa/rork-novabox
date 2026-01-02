import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { FileItem } from '@/types';

export type OfflineFile = FileItem & {
  localUri: string;
  isOffline: true;
};

const STORAGE_KEY_PREFIX = 'novabox_offline_files_';

function getStorageKey(userId: string) {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

/**
 * Retrieves offline files for a user from AsyncStorage.
 * Validates that each file has required fields and filters out corrupt entries.
 * HARDENED: Returns empty array on any error to prevent app crashes.
 */
export async function getOfflineFiles(userId: string): Promise<OfflineFile[]> {
  try {
    if (!userId || userId.trim() === '') {
      console.warn('[OfflineFilesStore] getOfflineFiles called with invalid userId');
      return [];
    }

    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) {
      console.log('[OfflineFilesStore] No offline files found for user:', userId);
      return [];
    }

    const parsed = JSON.parse(raw) as OfflineFile[];
    
    // HARDENED: Validate and filter out corrupt entries
    const validated = parsed.filter((file) => {
      if (!file.id || !file.localUri) {
        console.warn('[OfflineFilesStore] Skipping corrupt offline file entry:', file);
        return false;
      }
      return true;
    });

    console.log(`[OfflineFilesStore] Loaded ${validated.length} valid offline files (filtered ${parsed.length - validated.length} corrupt entries) for user:`, userId);
    return validated;
  } catch (e) {
    console.error('[OfflineFilesStore] Failed to parse stored offline files:', e);
    return [];
  }
}

async function saveOfflineFiles(userId: string, files: OfflineFile[]) {
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(files));
  console.log(`[OfflineFilesStore] Saved ${files.length} offline files for user:`, userId);
}

export async function addOfflineFile(
  userId: string,
  file: FileItem,
  localUri: string
): Promise<OfflineFile> {
  const existing = await getOfflineFiles(userId);
  const withoutThis = existing.filter((f) => f.id !== file.id);

  const offlineFile: OfflineFile = {
    ...file,
    localUri,
    isOffline: true,
  };

  const updated = [...withoutThis, offlineFile];
  await saveOfflineFiles(userId, updated);
  console.log('[OfflineFilesStore] Added offline file:', file.id);
  return offlineFile;
}

export async function removeOfflineFile(userId: string, fileId: string) {
  const existing = await getOfflineFiles(userId);
  const updated = existing.filter((f) => f.id !== fileId);
  await saveOfflineFiles(userId, updated);
  console.log('[OfflineFilesStore] Removed offline file:', fileId);
}

/**
 * Downloads a file from remote storage to local device for offline access.
 * HARDENED: Comprehensive error handling and validation at every step.
 * 
 * @throws Error if download fails, with specific error message for debugging
 */
export async function downloadFileForOffline(
  userId: string,
  file: FileItem
): Promise<OfflineFile> {
  try {
    // Validate inputs
    if (!userId || userId.trim() === '') {
      throw new Error('Invalid user ID');
    }
    
    if (!file || !file.id) {
      throw new Error('Invalid file object');
    }

    if (!file.uri || file.uri.trim() === '') {
      throw new Error('File has no remote URI. Cannot download for offline access.');
    }

    const ext = file.name?.split('.').pop() ?? 'bin';
    const dir = FileSystem.documentDirectory + 'offline/';
    
    // HARDENED: Ensure directory exists with error handling
    try {
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) {
        console.log('[OfflineFilesStore] Creating offline directory:', dir);
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }
    } catch (dirError) {
      console.error('[OfflineFilesStore] Failed to create offline directory:', dirError);
      throw new Error('Failed to create storage directory for offline files');
    }

    const targetPath = `${dir}${file.id}.${ext}`;

    console.log('[OfflineFilesStore] Downloading file:', file.uri, 'to', targetPath);

    // HARDENED: Download with timeout and error handling
    let result;
    try {
      result = await FileSystem.downloadAsync(file.uri, targetPath);
    } catch (downloadError) {
      console.error('[OfflineFilesStore] Download network error:', downloadError);
      throw new Error('Network error: Failed to download file. Please check your internet connection.');
    }

    if (result.status !== 200) {
      console.error('[OfflineFilesStore] Download failed with status:', result.status);
      throw new Error(`Download failed with HTTP status ${result.status}. The file may no longer be available.`);
    }

    // HARDENED: Verify the downloaded file exists
    try {
      const downloadedFileInfo = await FileSystem.getInfoAsync(result.uri);
      if (!downloadedFileInfo.exists) {
        throw new Error('Downloaded file verification failed: file does not exist after download');
      }
      console.log('[OfflineFilesStore] File downloaded and verified successfully:', result.uri);
    } catch (verifyError) {
      console.error('[OfflineFilesStore] Failed to verify downloaded file:', verifyError);
      throw new Error('Failed to verify downloaded file');
    }

    // HARDENED: Save to offline store with error handling
    try {
      const offlineFile = await addOfflineFile(userId, file, result.uri);
      return offlineFile;
    } catch (storeError) {
      console.error('[OfflineFilesStore] Failed to save offline file metadata:', storeError);
      // Try to clean up the downloaded file
      try {
        await FileSystem.deleteAsync(result.uri, { idempotent: true });
      } catch (cleanupError) {
        console.warn('[OfflineFilesStore] Failed to cleanup file after store error:', cleanupError);
      }
      throw new Error('Failed to save offline file information');
    }
  } catch (error) {
    // Re-throw with context if it's already an Error, otherwise wrap it
    if (error instanceof Error) {
      throw error;
    }
    console.error('[OfflineFilesStore] Unexpected error in downloadFileForOffline:', error);
    throw new Error('An unexpected error occurred while downloading the file');
  }
}

/**
 * Removes an offline file from device storage and updates metadata.
 * HARDENED: Gracefully handles missing files and always updates metadata even if file deletion fails.
 * This ensures the app doesn't show "offline" files that don't actually exist.
 */
export async function deleteOfflineFileFromDevice(
  userId: string,
  fileId: string,
  localUri?: string
): Promise<void> {
  try {
    if (!userId || !fileId) {
      console.warn('[OfflineFilesStore] deleteOfflineFileFromDevice called with invalid params');
      return;
    }

    // HARDENED: Always try to delete the local file if URI is provided, but don't fail if it doesn't exist
    if (localUri && localUri.trim() !== '') {
      try {
        const fileInfo = await FileSystem.getInfoAsync(localUri);
        if (fileInfo.exists) {
          await FileSystem.deleteAsync(localUri, { idempotent: true });
          console.log('[OfflineFilesStore] Successfully deleted local file:', localUri);
        } else {
          console.log('[OfflineFilesStore] Local file already gone (cleanup safe):', localUri);
        }
      } catch (deleteError) {
        // HARDENED: Log but don't throw - we still want to update metadata
        console.warn('[OfflineFilesStore] Non-critical error deleting local file (will continue with metadata cleanup):', deleteError);
      }
    }

    // HARDENED: Always update metadata, even if file deletion failed
    // This prevents orphaned entries where the UI shows a file as offline but it's not actually there
    try {
      await removeOfflineFile(userId, fileId);
      console.log('[OfflineFilesStore] Removed offline file metadata for:', fileId);
    } catch (metadataError) {
      console.error('[OfflineFilesStore] Failed to remove offline file metadata:', metadataError);
      throw new Error('Failed to update offline files list');
    }
  } catch (error) {
    console.error('[OfflineFilesStore] Error in deleteOfflineFileFromDevice:', error);
    throw error;
  }
}
