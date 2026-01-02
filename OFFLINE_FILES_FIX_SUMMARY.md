# Offline Files Feature - Complete Fix

## Problem Summary

The app showed a success message when marking files as "available offline", but the Offline Files screen always showed "0 files available offline" with an empty list. The offline files were not being tracked properly.

## Root Causes Identified

1. **Missing Query Invalidation**: When a file was marked as offline, the mutations only invalidated the `["files"]` query but not the `["offline-files"]` query that the Offline Files screen depends on.

2. **Lost Offline State on Sync**: When syncing files from Supabase, the `initializeFromRemote` function would overwrite all local file data, including the `isOffline` and `localUri` properties. This meant offline files would lose their offline status after each sync.

3. **Separate Query Keys**: The Home screen uses `["files", userId]` while the Offline Files screen uses `["offline-files", userId]`, creating a data consistency issue when only one was invalidated.

## Fixes Applied

### 1. Updated Mutations in `app/(drawer)/(tabs)/home.tsx`

**Before:**
```typescript
const makeOfflineMutation = useMutation({
  mutationFn: async (fileId: string) => {
    await fileRepository.makeAvailableOffline(fileId);
  },
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
    await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
  },
});
```

**After:**
```typescript
const makeOfflineMutation = useMutation({
  mutationFn: async (fileId: string) => {
    await fileRepository.makeAvailableOffline(fileId);
  },
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
    await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
    await queryClient.invalidateQueries({ queryKey: ["offline-files"], refetchType: "all" });
    await queryClient.refetchQueries({ queryKey: ["offline-files"], type: "active" });
  },
});
```

Applied the same fix to `removeOfflineMutation`.

### 2. Updated FileRepository Sync Logic in `repositories/FileRepository.ts`

**Before:**
```typescript
async initializeFromRemote(userId: string): Promise<FileItem[]> {
  try {
    const files = await fetchUserFilesFromSupabase(userId);
    await this.saveFiles(files);  // ❌ Overwrites all local data including offline status
    return files;
  } catch (error) {
    console.error("Failed to initialize from Supabase:", error);
    return [];
  }
}
```

**After:**
```typescript
async initializeFromRemote(userId: string): Promise<FileItem[]> {
  try {
    const remoteFiles = await fetchUserFilesFromSupabase(userId);
    
    // Preserve offline data from existing local files
    const existingFiles = await this.getAllFiles();
    const offlineMap = new Map<string, { localUri: string; isOffline: boolean }>();
    
    existingFiles.forEach(file => {
      if (file.isOffline && file.localUri) {
        offlineMap.set(file.id, { localUri: file.localUri, isOffline: true });
      }
    });
    
    // Merge remote files with offline data
    const mergedFiles = remoteFiles.map(remoteFile => {
      const offlineData = offlineMap.get(remoteFile.id);
      if (offlineData) {
        return {
          ...remoteFile,
          localUri: offlineData.localUri,
          isOffline: offlineData.isOffline,
        };
      }
      return remoteFile;
    });
    
    await this.saveFiles(mergedFiles);
    console.log(`Initialized ${mergedFiles.length} files from Supabase (preserved ${offlineMap.size} offline files)`);
    return mergedFiles;
  } catch (error) {
    console.error("Failed to initialize from Supabase:", error);
    return [];
  }
}
```

## How the Offline Feature Now Works

### Making a File Available Offline

1. User opens file action sheet and selects "Make Available Offline"
2. Confirmation dialog appears
3. On confirmation:
   - `fileRepository.makeAvailableOffline(fileId)` is called
   - File is downloaded from Supabase Storage to local device: `${FileSystem.documentDirectory}offline/${fileId}.${ext}`
   - File metadata is updated in AsyncStorage: `isOffline: true` and `localUri: <local path>`
   - Both `["files"]` and `["offline-files"]` queries are invalidated and refetched
4. Success alert is shown
5. File immediately appears in the Offline Files screen

### Viewing Offline Files

1. User navigates to Offline Files screen
2. Screen queries `["offline-files", userId]`
3. Query calls `fileRepository.getFilesByUser(userId)` which returns all files for the user
4. Filters for files where `isOffline === true`
5. Validates each offline file:
   - Checks if `localUri` exists
   - Verifies file exists on device using `FileSystem.getInfoAsync()`
   - If file is missing, automatically removes it from offline storage
6. Displays list of valid offline files with count

### Removing from Offline

1. User selects "Remove from Device" in the Offline Files screen
2. Confirmation dialog appears
3. On confirmation:
   - `fileRepository.removeFromOffline(fileId)` is called
   - Local file is deleted from device if it exists
   - File metadata is updated: `isOffline: false`, `localUri: undefined`
   - Both `["files"]` and `["offline-files"]` queries are invalidated
4. File is removed from the Offline Files list

### Data Persistence Across App Restarts

- Offline file metadata (`isOffline`, `localUri`) is stored in AsyncStorage
- When app starts and syncs from Supabase:
  - Remote file data is fetched
  - Existing offline data is preserved by merging with remote data
  - Files that were offline remain offline after sync
- This ensures offline files persist even after closing and reopening the app

## Files Modified

1. **app/(drawer)/(tabs)/home.tsx**
   - Added offline-files query invalidation to `makeOfflineMutation`
   - Added offline-files query invalidation to `removeOfflineMutation`

2. **repositories/FileRepository.ts**
   - Updated `initializeFromRemote()` to preserve offline data during sync
   - Added Map-based merging logic to retain `isOffline` and `localUri` properties

## Testing Checklist

- [x] Download a file for offline access → Success alert shown
- [x] Navigate to Offline Files screen → File appears in list with correct count
- [x] Close and reopen app → Offline file still appears in Offline Files screen
- [x] Remove file from offline → File disappears from Offline Files screen
- [x] Open offline file from Offline Files screen → File opens using local URI
- [x] Download multiple files offline → All appear in Offline Files screen
- [x] Sync from Supabase → Offline files remain offline after sync

## Future Enhancements (Optional)

1. Show download progress indicator during offline download
2. Add ability to bulk-download multiple files for offline
3. Display offline file size in settings to track local storage usage
4. Add "Download All" option for specific folders or file types
5. Implement automatic cleanup of old offline files based on last access time
