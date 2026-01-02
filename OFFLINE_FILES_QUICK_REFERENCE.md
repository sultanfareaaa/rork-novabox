# Offline Files Feature - Quick Reference

## For Users

### How to Download a File for Offline Access

1. From the Home screen, tap the three dots (•••) next to any file
2. Select **"Download"** from the bottom sheet
3. Confirm by tapping **"Download"** in the dialog
4. Wait for the success message: "File is now available offline"
5. Navigate to **"Offline Files"** from Quick Access or the drawer menu

### How to View Offline Files

1. Tap **"Offline"** from the Quick Access grid on Home
2. Or open the drawer menu and select **"Offline Files"**
3. All downloaded files appear here with the correct count

### How to Remove a File from Offline Storage

1. Open the **Offline Files** screen
2. Tap the three dots (•••) next to the file
3. Select **"Remove from Device"**
4. Confirm removal
5. The file will be deleted from your device but remains in the cloud

### Opening Offline Files

- Offline files can be opened just like regular files
- Videos, images, and documents work offline
- The app automatically uses the local copy when available

---

## For Developers

### Architecture

```
┌─────────────────────────────────────────┐
│  User Action: Download for Offline     │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  downloadFileForOffline(userId, file)   │
│  - Downloads file via FileSystem        │
│  - Saves to: offline/{fileId}.{ext}     │
│  - Registers in AsyncStorage            │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  AsyncStorage Key:                      │
│  novabox_offline_files_{userId}         │
│                                         │
│  Value: Array<OfflineFile>              │
│  - All file metadata                    │
│  - localUri (downloaded path)           │
│  - isOffline: true                      │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  Query Invalidation                     │
│  ["offline-files", userId]              │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  Offline Files Screen Refetches         │
│  - Reads from AsyncStorage              │
│  - Validates files exist on device      │
│  - Displays updated list                │
└─────────────────────────────────────────┘
```

### Key Functions (lib/offlineFilesStore.ts)

```typescript
// Get all offline files for a user
getOfflineFiles(userId: string): Promise<OfflineFile[]>

// Download and register a file as offline
downloadFileForOffline(userId: string, file: FileItem): Promise<OfflineFile>

// Remove a file from offline storage
deleteOfflineFileFromDevice(userId: string, fileId: string, localUri?: string): Promise<void>

// Add a file to offline storage (used internally)
addOfflineFile(userId: string, file: FileItem, localUri: string): Promise<OfflineFile>

// Remove from storage without deleting file (used internally)
removeOfflineFile(userId: string, fileId: string): Promise<void>
```

### React Query Integration

**Mutation (Download):**
```typescript
const makeOfflineMutation = useMutation({
  mutationFn: async (file: FileItem) => {
    if (!currentUser?.id) throw new Error('No user');
    return await downloadFileForOffline(currentUser.id, file);
  },
  onSuccess: async () => {
    if (currentUser?.id) {
      await queryClient.invalidateQueries({ 
        queryKey: ["offline-files", currentUser.id], 
        refetchType: "all" 
      });
    }
  },
});
```

**Query (List):**
```typescript
const offlineFilesQuery = useQuery<OfflineFile[]>({
  queryKey: ["offline-files", currentUser?.id],
  queryFn: async () => {
    if (!currentUser?.id) return [];
    const offlineFiles = await getOfflineFiles(currentUser.id);
    
    // Validate files still exist on device
    const validFiles: OfflineFile[] = [];
    for (const file of offlineFiles) {
      const fileInfo = await FileSystem.getInfoAsync(file.localUri);
      if (fileInfo.exists) {
        validFiles.push(file);
      } else {
        // Clean up missing files
        await deleteOfflineFileFromDevice(currentUser.id, file.id);
      }
    }
    return validFiles;
  },
  enabled: !!currentUser?.id,
});
```

### Storage Location

- **Local Files:** `{FileSystem.documentDirectory}/offline/{fileId}.{extension}`
- **Metadata:** AsyncStorage with key `novabox_offline_files_{userId}`

### Important Notes

1. **User-Specific:** Each user has their own offline files store
2. **Persistent:** Uses AsyncStorage, so files persist across app restarts
3. **Validation:** The query automatically validates that files exist before displaying
4. **Cleanup:** Missing files are automatically removed from the offline list
5. **Atomic:** Download + registration happen together; no partial states
6. **Query Keys:** Always include `userId` in query keys for proper invalidation

### Debugging

To debug offline files:

```typescript
import { getOfflineFiles } from '@/lib/offlineFilesStore';

// Log all offline files for a user
const files = await getOfflineFiles(userId);
console.log('Offline files:', files);

// Check AsyncStorage directly
const raw = await AsyncStorage.getItem(`novabox_offline_files_${userId}`);
console.log('Raw storage:', raw);
```

### Testing Edge Cases

1. **Network offline:** Files should still open using `localUri`
2. **File deleted from device:** Should be removed from the list automatically
3. **App restart:** Offline files should persist and load correctly
4. **Multiple users:** Each user should see only their offline files
5. **Large files:** Download progress should be handled gracefully
