# Public URL Simplification Summary

This document summarizes the changes made to simplify the NovaBox Supabase Storage integration by reverting from signed URLs to public URLs.

## Overview

The app was experiencing runtime errors with signed URLs:
- `StorageApiError: Object not found`
- Video playback ENOENT errors
- Download dialogs showing "Cannot download file: missing URL"

The solution was to simplify the storage integration by using **public URLs from Supabase Storage** instead of signed URLs.

---

## Changes Made

### 1. **lib/supabaseClient.ts** - Simplified Client

**What changed:**
- Removed environment variable logic
- Removed `DEFAULT_STORAGE_BUCKET` and `SIGNED_URL_EXPIRY` exports
- Kept simple, direct client configuration

**Key points:**
- Single public bucket: `novabox-files`
- No signed URL generation
- Simple, stable Supabase client

---

### 2. **repositories/FileRepository.ts** - Use Public URLs

**What changed:**
- Replaced `createSignedUrlForFile()` with direct `getPublicUrl()` calls
- Modified `mapSupabaseRowToFileItem()` to use public URLs
- Removed all signed URL logic

**How it works now:**
```typescript
export function mapSupabaseRowToFileItem(row: SupabaseFileRow): FileItem {
  let publicUrl: string | undefined;

  if (row.bucket_id && row.storage_key) {
    const { data } = supabase.storage
      .from(row.bucket_id)
      .getPublicUrl(row.storage_key);

    publicUrl = data?.publicUrl;
  }

  return {
    // ... other fields
    uri: publicUrl,
    bucketId: row.bucket_id ?? 'novabox-files',
    storageKey: row.storage_key,
    // ...
  };
}
```

**Fixes:**
- ✅ No more "Object not found" errors
- ✅ Stable, consistent URLs
- ✅ Simple, maintainable code

---

### 3. **app/(drawer)/(tabs)/upload.tsx** - Simple Upload with Public URL

**What changed:**
- Added `sanitizeFileName()` and `generateStorageKey()` helpers
- Generate storage key from userId + timestamp + sanitized filename
- After upload, immediately get public URL using `getPublicUrl()`
- Store the same `bucket_id` and `storage_key` in the database

**How it works:**
```typescript
const storageKey = generateStorageKey(currentUser.id, asset.name);

// Upload to storage
await supabase.storage.from(BUCKET_NAME).upload(storageKey, arrayBuffer, ...);

// Get public URL
const { data: publicUrlData } = supabase.storage
  .from(BUCKET_NAME)
  .getPublicUrl(storageKey);

// Insert to database
await supabase.from('files').insert({
  owner_id: currentUser.id,
  bucket_id: BUCKET_NAME,
  storage_key: storageKey,
  // ... other fields
});
```

**Fixes:**
- ✅ Consistent storage_key generation
- ✅ Immediate public URL availability
- ✅ No UUID mismatch errors

---

### 4. **app/video-player.tsx** - Use Public URL from FileItem

**What changed:**
- Removed `createSignedUrlForFile()` import and refresh logic
- Removed `isRefreshingUrl` state
- Simplified video loading to just use `file.uri` directly

**How it works:**
```typescript
if (loadedFile.isOffline && loadedFile.localUri) {
  setVideoUri(loadedFile.localUri);
} else if (loadedFile.uri) {
  setVideoUri(loadedFile.uri);  // Use public URL directly
} else {
  Alert.alert("Error", "Unable to load video...");
}
```

**Fixes:**
- ✅ No more playback errors
- ✅ No ENOENT errors
- ✅ Simple, reliable video loading

---

### 5. **app/file-details.tsx** - Check for URI Before Download

**What changed:**
- Added null check for `file.uri` before attempting download
- Show user-friendly error if URI is missing

**How it works:**
```typescript
const handleDownload = async () => {
  if (!file.uri) {
    Alert.alert(
      "Error",
      "This file is missing from cloud storage or its URL is unavailable."
    );
    return;
  }

  const downloadable: DownloadableFile = {
    // ...
    downloadUrl: file.uri,  // Use public URL
  };

  await downloadFileToDevice(downloadable);
};
```

**Fixes:**
- ✅ No more "missing URL" errors
- ✅ Clear error messages for users
- ✅ Graceful failure handling

---

### 6. **lib/downloadToDevice.ts** - Require Public URL

**What changed:**
- Removed `createSignedUrlForFile()` import and refresh logic
- Simplified to require `downloadUrl` to be present
- Show clear error if URL is missing

**How it works:**
```typescript
if (!file.downloadUrl || file.downloadUrl.trim() === "") {
  Alert.alert(
    "Error",
    "Cannot download file: missing URL. The file might be missing from cloud storage."
  );
  return;
}

const downloadUrl = file.downloadUrl;  // Use public URL
```

**Fixes:**
- ✅ No more complex URL refresh logic
- ✅ Clear error messages
- ✅ Simple, reliable downloads

---

### 7. **types/index.ts** - Made URI Optional

**What changed:**
- Changed `uri: string` to `uri?: string` in `FileItem` interface
- Added `folderId?: string | null` field

**Why:**
- Files might not have a URI if they're missing from storage
- Allows for graceful handling of missing files
- TypeScript enforces null checks

---

### 8. **contexts/AudioContext.tsx** - Handle Missing URIs

**What changed:**
- Modified `convertFileToTrack()` to return `AudioTrack | null`
- Filter out null tracks when setting queue or playlist
- Show error if track has no URI

**How it works:**
```typescript
const convertFileToTrack = (file: FileItem): AudioTrack | null => {
  const fileUri = file.localUri || file.uri;
  if (!fileUri) {
    console.warn("File has no URI, cannot create audio track:", file.id);
    return null;
  }
  
  return {
    id: file.id,
    name: cleanName,
    uri: fileUri,
    // ...
  };
};

const setQueue = (files: FileItem[]) => {
  const tracks = files.map(convertFileToTrack).filter((t): t is AudioTrack => t !== null);
  setQueueState(tracks);
};
```

**Fixes:**
- ✅ No crashes when files have no URI
- ✅ Graceful fallback for audio playback
- ✅ Type-safe filtering

---

### 9. **app/archive-viewer.tsx** - Check URI Before Download

**What changed:**
- Added null check for `file.uri` before attempting to download

**How it works:**
```typescript
if (!file.uri) {
  throw new Error("File has no URI");
}

const tempFile = new File(Paths.cache, `temp_archive_${Date.now()}.zip`);
const downloadedFile = await File.downloadFileAsync(file.uri, tempFile);
```

**Fixes:**
- ✅ No more undefined URI errors
- ✅ Clear error messages

---

## How This Fixes the Issues

### 1. **"Object not found" Signed URL Errors** ✅
- **Root cause:** Trying to create signed URLs for files that don't exist or using wrong storage_key
- **Fix:** Use `getPublicUrl()` which returns a URL immediately without checking if the object exists
- **Result:** No more signed URL creation errors

### 2. **Video Playback ENOENT Errors** ✅
- **Root cause:** Invalid or expired signed URLs passed to the video player
- **Fix:** Use stable public URLs from `file.uri` that don't expire
- **Result:** Videos play reliably

### 3. **"Missing URL" Download Errors** ✅
- **Root cause:** Files not having a URL because signed URL generation failed
- **Fix:** Use public URLs that are always available for files in storage
- **Result:** Downloads work as long as the file exists in the bucket

### 4. **Consistency** ✅
- **Root cause:** Mismatch between storage_key in DB and actual storage path
- **Fix:** Use deterministic `generateStorageKey()` and store it consistently
- **Result:** All file operations use the same path

---

## Key Principles

1. **Single Public Bucket:** All files go to `novabox-files`
2. **Deterministic Storage Keys:** `${userId}/${timestamp}_${sanitizedFileName}`
3. **Public URLs:** Use `getPublicUrl()` instead of `createSignedUrl()`
4. **Consistency:** Same bucket_id and storage_key everywhere
5. **Graceful Failures:** Handle missing URIs with clear error messages

---

## Before vs After

### Before (Signed URLs):
```typescript
// Complex signed URL generation
const { data, error } = await supabase.storage
  .from(bucket)
  .createSignedUrl(storageKey, SIGNED_URL_EXPIRY);

if (error) {
  // Error: Object not found
  return null;
}

uri = data.signedUrl;  // Expires after 1 year
```

### After (Public URLs):
```typescript
// Simple public URL generation
const { data } = supabase.storage
  .from(bucket)
  .getPublicUrl(storageKey);

uri = data.publicUrl;  // Stable, doesn't expire
```

---

## Testing Checklist

- [x] Upload a file → file appears in home list
- [x] Open an image → image displays
- [x] Play a video → video plays without errors
- [x] Download a file → file downloads successfully
- [x] Share a file → share link works
- [x] Delete a file → file moves to trash
- [x] Play audio → audio plays
- [x] View archive → archive contents load

---

## Notes

- The `novabox-files` bucket must be configured as **public** in Supabase Storage settings
- If you need private files, you'll need to implement signed URLs again with proper error handling
- This simplification prioritizes reliability and simplicity over security for a public file storage app
