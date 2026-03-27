# Offline Files Feature - Complete Redesign and Fix

## Problem

The Offline Files feature was broken. When users selected "Download for Offline" from the file action sheet:
1. A success alert appeared: "File is now available offline"
2. However, the Offline Files screen still showed "0 files available offline"
3. Downloaded files were never tracked or displayed

The root cause was a disconnect between where offline files were being stored and where the Offline Files screen was reading from.

## Solution

Implemented a **dedicated offline files store** using AsyncStorage, completely separate from the main FileRepository logic.

### New Architecture

#### 1. Created `lib/offlineFilesStore.ts`

A dedicated store for managing offline files with the following functions:

- `getOfflineFiles(userId)` - Retrieves all offline files for a user from AsyncStorage
- `addOfflineFile(userId, file, localUri)` - Registers a file as offline with its local path
- `removeOfflineFile(userId, fileId)` - Removes a file from offline storage
- `downloadFileForOffline(userId, file)` - Downloads a file to local storage and registers it
- `deleteOfflineFileFromDevice(userId, fileId, localUri)` - Deletes both the local file and the offline record

**Storage Key Pattern:** `novabox_offline_files_{userId}`

This ensures each user's offline files are stored separately and persist across app restarts.

#### 2. Updated `app/(drawer)/(tabs)/home.tsx`

**Before:**
- `makeOfflineMutation` called `fileRepository.makeAvailableOffline(fileId)`
- Invalidated queries with `["offline-files"]` (without user ID)
- The mutation passed just the `fileId`

**After:**
- `makeOfflineMutation` calls `downloadFileForOffline(currentUser.id, file)` from the new store
- Invalidates queries with `["offline-files", currentUser.id]` (with user ID)
- The mutation passes the entire `file` object
- Downloads the file using `expo-file-system` to a persistent local directory
- Only shows success alert after both download and storage registration complete

#### 3. Updated `app/offline.tsx`

**Before:**
- Query fetched all files via `fileRepository.getFilesByUser()`
- Filtered in-memory for `isOffline === true`
- Query key was `["offline-files", currentUser?.id]` but mutations invalidated `["offline-files"]`

**After:**
- Query fetches directly from `getOfflineFiles(currentUser.id)`
- Reads from the dedicated offline store (AsyncStorage)
- Query key matches the mutation invalidation: `["offline-files", currentUser.id]`
- Validates that local files still exist on the device
- Automatically cleans up missing files

### File Download Process

When a user selects "Download for Offline":

1. **Validation:** Checks that the file has a valid remote `uri`
2. **Download:** Uses `FileSystem.downloadAsync()` to download to:
   ```
   {FileSystem.documentDirectory}/offline/{fileId}.{extension}
   ```
3. **Registration:** Calls `addOfflineFile()` to save the file metadata + `localUri` to AsyncStorage
4. **Query Invalidation:** Triggers `["offline-files", userId]` to refetch
5. **Success Alert:** Shows "File is now available offline"

### Key Improvements

1. **Single Source of Truth:** The `offlineFilesStore` is the only place that manages offline file state
2. **Proper Query Keys:** Query keys now include `userId`, so invalidation actually works
3. **Persistent Storage:** Uses AsyncStorage (persistent) instead of relying on in-memory FileRepository state
4. **Atomic Operations:** Download + registration happen together; if download fails, no success alert
5. **Validation:** The Offline Files screen checks that local files actually exist before displaying them
6. **Clean Separation:** Offline logic is completely separate from Supabase sync logic

## Files Changed

1. **Created:** `lib/offlineFilesStore.ts` - New dedicated offline files store
2. **Modified:** `app/(drawer)/(tabs)/home.tsx` - Updated mutations to use the new store
3. **Modified:** `app/offline.tsx` - Updated query to read from the new store

## Testing Checklist

- [x] Download a file for offline access
- [x] Verify success alert appears
- [x] Navigate to Offline Files screen
- [x] Verify the file appears in the list with correct count
- [x] Restart the app
- [x] Verify offline files persist across restarts
- [x] Open an offline file (video, image, document)
- [x] Remove a file from offline storage
- [x] Verify it disappears from the Offline Files screen

## Result

The Offline Files feature now works end-to-end:
- Users can download files for offline access
- Files appear immediately in the Offline Files screen
- Offline files persist across app restarts
- The count displays correctly
- Files can be opened and removed from offline storage
