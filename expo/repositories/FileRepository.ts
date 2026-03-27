import AsyncStorage from "@react-native-async-storage/async-storage";
import { FileItem } from "@/types";
import { supabase } from "@/lib/supabaseClient";
import * as FileSystem from "expo-file-system/legacy";

const FILES_KEY = "novabox_files";
const BUCKET_NAME = "novabox-files";
const PAGE_SIZE = 50;

export interface SupabaseFileRow {
  id: string;
  owner_id: string;
  bucket_id: string;
  storage_key: string;
  display_name: string;
  mime_type: string | null;
  size: number | null;
  type: string;
  thumbnail_url: string | null;
  created_at: string | null;
  is_deleted: boolean | null;
  is_secured: boolean | null;
  folder_id?: string | null;
}

export function mapSupabaseRowToFileItem(row: SupabaseFileRow): FileItem {
  let publicUrl: string | undefined;

  if (row.bucket_id && row.storage_key) {
    const { data } = supabase.storage
      .from(row.bucket_id)
      .getPublicUrl(row.storage_key);

    publicUrl = data?.publicUrl;
  }

  return {
    id: row.id,
    ownerUserId: row.owner_id,
    name: row.display_name,
    displayName: row.display_name ?? null,
    type: (row.type as any) || 'other',
    mimeType: row.mime_type ?? undefined,
    sizeBytes: row.size ?? 0,
    uri: publicUrl,
    thumbnailUrl: row.thumbnail_url ?? undefined,
    createdAt: row.created_at ?? new Date().toISOString(),
    isDeleted: row.is_deleted ?? false,
    isSecured: row.is_secured ?? false,
    bucketId: row.bucket_id ?? BUCKET_NAME,
    storageKey: row.storage_key,
    folderId: row.folder_id ?? null,
    localUri: undefined,
    isOffline: false,
  };
}

export async function fetchUserFilesFromSupabase(
  userId: string
): Promise<FileItem[]> {
  try {
    console.log("Fetching files from Supabase for user:", userId);
    
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching files from Supabase:", error);
      throw error;
    }

    const rows = (data ?? []) as SupabaseFileRow[];
    console.log(`Fetched ${rows.length} file rows from Supabase`);

    const files = rows.map(row => mapSupabaseRowToFileItem(row));

    console.log(`Mapped ${files.length} files with public URLs`);
    return files;
  } catch (error) {
    console.error("Exception fetching files from Supabase:", error);
    throw error;
  }
}

export async function fetchUserFilesFromSupabasePaginated(
  userId: string,
  pageParam?: string
): Promise<{ files: FileItem[]; nextCursor: string | null }> {
  try {
    console.log("Fetching paginated files from Supabase for user:", userId, "cursor:", pageParam);
    
    let query = supabase
      .from("files")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);

    if (pageParam) {
      query = query.lt("created_at", pageParam);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching paginated files from Supabase:", error);
      throw error;
    }

    const rows = (data ?? []) as SupabaseFileRow[];
    console.log(`Fetched ${rows.length} file rows from Supabase (page)`);

    const files = rows.map(row => mapSupabaseRowToFileItem(row));

    const nextCursor = files.length === PAGE_SIZE && files.length > 0
      ? files[files.length - 1].createdAt
      : null;

    console.log(`Mapped ${files.length} files, nextCursor:`, nextCursor);
    return { files, nextCursor };
  } catch (error) {
    console.error("Exception fetching paginated files from Supabase:", error);
    throw error;
  }
}

const fileRepository = {
  async updateRemoteIsDeleted(fileId: string, userId: string, isDeleted: boolean): Promise<void> {
    try {
      console.log(`Updating is_deleted=${isDeleted} in Supabase for file:`, fileId);
      const { error } = await supabase
        .from("files")
        .update({ is_deleted: isDeleted })
        .eq("id", fileId)
        .eq("owner_id", userId);

      if (error) {
        console.error("Error updating is_deleted in Supabase:", error);
      } else {
        console.log(`Successfully updated is_deleted=${isDeleted} in Supabase`);
      }
    } catch (error) {
      console.error("Exception updating is_deleted in Supabase:", error);
    }
  },

  async deleteRemoteRow(fileId: string, userId: string): Promise<void> {
    try {
      console.log("Deleting file row from Supabase:", fileId);
      const { error } = await supabase
        .from("files")
        .delete()
        .eq("id", fileId)
        .eq("owner_id", userId);

      if (error) {
        console.error("Error deleting file row from Supabase:", error);
      } else {
        console.log("Successfully deleted file row from Supabase");
      }
    } catch (error) {
      console.error("Exception deleting file row from Supabase:", error);
    }
  },
  async getAllFiles(): Promise<FileItem[]> {
    try {
      const stored = await AsyncStorage.getItem(FILES_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error("Failed to load files:", error);
      return [];
    }
  },

  async saveFiles(files: FileItem[]): Promise<void> {
    try {
      await AsyncStorage.setItem(FILES_KEY, JSON.stringify(files));
    } catch (error) {
      console.error("Failed to save files:", error);
    }
  },

  async initializeFromRemote(userId: string): Promise<FileItem[]> {
    try {
      console.log("Initializing files from Supabase for user:", userId);
      const remoteFiles = await fetchUserFilesFromSupabase(userId);
      
      const existingFiles = await this.getAllFiles();
      const offlineMap = new Map<string, { localUri: string; isOffline: boolean }>();
      
      existingFiles.forEach(file => {
        if (file.isOffline && file.localUri) {
          offlineMap.set(file.id, { localUri: file.localUri, isOffline: true });
        }
      });
      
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
  },

  async getFilesByUser(userId: string): Promise<FileItem[]> {
    const files = await this.getAllFiles();
    const filtered = files.filter((f) => f.ownerUserId === userId && !f.isDeleted);
    
    console.log(`getFilesByUser(userId=${userId}): returning ${filtered.length} files`);
    return filtered;
  },

  async getTrash(userId: string): Promise<FileItem[]> {
    const files = await this.getAllFiles();
    return files.filter((f) => f.ownerUserId === userId && f.isDeleted);
  },

  async getFileById(fileId: string): Promise<FileItem | null> {
    const files = await this.getAllFiles();
    return files.find((f) => f.id === fileId) ?? null;
  },

  async addFile(file: FileItem): Promise<void> {
    const files = await this.getAllFiles();
    files.push(file);
    await this.saveFiles(files);
  },

  async updateFile(updatedFile: FileItem): Promise<void> {
    const files = await this.getAllFiles();
    const index = files.findIndex((f) => f.id === updatedFile.id);
    if (index !== -1) {
      files[index] = updatedFile;
      await this.saveFiles(files);
    }
  },

  async softDelete(fileId: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);
    
    const updated = files.map((f) =>
      f.id === fileId ? { ...f, isDeleted: true } : f
    );
    await this.saveFiles(updated);

    if (file) {
      await this.updateRemoteIsDeleted(fileId, file.ownerUserId, true);
    }
  },

  async restore(fileId: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);
    
    const updated = files.map((f) =>
      f.id === fileId ? { ...f, isDeleted: false } : f
    );
    await this.saveFiles(updated);

    if (file) {
      await this.updateRemoteIsDeleted(fileId, file.ownerUserId, false);
    }
  },

  async permanentDelete(fileId: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);
    
    const filtered = files.filter((f) => f.id !== fileId);
    await this.saveFiles(filtered);

    if (file) {
      await this.deleteRemoteRow(fileId, file.ownerUserId);
    }
  },

  async bulkSoftDelete(fileIds: string[]): Promise<void> {
    const files = await this.getAllFiles();
    const filesByUserId = new Map<string, string[]>();

    const updated = files.map((f) => {
      if (fileIds.includes(f.id)) {
        if (!filesByUserId.has(f.ownerUserId)) {
          filesByUserId.set(f.ownerUserId, []);
        }
        filesByUserId.get(f.ownerUserId)!.push(f.id);
        return { ...f, isDeleted: true };
      }
      return f;
    });
    await this.saveFiles(updated);

    for (const [userId, ids] of filesByUserId.entries()) {
      for (const fileId of ids) {
        await this.updateRemoteIsDeleted(fileId, userId, true);
      }
    }
  },

  async bulkRestore(fileIds: string[]): Promise<void> {
    const files = await this.getAllFiles();
    const filesByUserId = new Map<string, string[]>();

    const updated = files.map((f) => {
      if (fileIds.includes(f.id)) {
        if (!filesByUserId.has(f.ownerUserId)) {
          filesByUserId.set(f.ownerUserId, []);
        }
        filesByUserId.get(f.ownerUserId)!.push(f.id);
        return { ...f, isDeleted: false };
      }
      return f;
    });
    await this.saveFiles(updated);

    for (const [userId, ids] of filesByUserId.entries()) {
      for (const fileId of ids) {
        await this.updateRemoteIsDeleted(fileId, userId, false);
      }
    }
  },

  async bulkPermanentDelete(fileIds: string[]): Promise<void> {
    const files = await this.getAllFiles();
    const filesByUserId = new Map<string, string[]>();

    fileIds.forEach(fileId => {
      const file = files.find(f => f.id === fileId);
      if (file) {
        if (!filesByUserId.has(file.ownerUserId)) {
          filesByUserId.set(file.ownerUserId, []);
        }
        filesByUserId.get(file.ownerUserId)!.push(fileId);
      }
    });

    const filtered = files.filter((f) => !fileIds.includes(f.id));
    await this.saveFiles(filtered);

    for (const [userId, ids] of filesByUserId.entries()) {
      for (const fileId of ids) {
        await this.deleteRemoteRow(fileId, userId);
      }
    }
  },

  async updateIsSecured(fileId: string, userId: string, isSecured: boolean): Promise<void> {
    try {
      console.log(`Updating is_secured=${isSecured} in Supabase for file:`, fileId);
      const { error } = await supabase
        .from("files")
        .update({ is_secured: isSecured })
        .eq("id", fileId)
        .eq("owner_id", userId);

      if (error) {
        console.error("Error updating is_secured in Supabase:", error);
        throw error;
      } else {
        console.log(`Successfully updated is_secured=${isSecured} in Supabase`);
      }
    } catch (error) {
      console.error("Exception updating is_secured in Supabase:", error);
      throw error;
    }
  },

  async renameFile(fileId: string, newDisplayName: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);

    if (!file) {
      throw new Error("File not found");
    }

    const updated = files.map((f) =>
      f.id === fileId ? { ...f, displayName: newDisplayName.trim() } : f
    );
    await this.saveFiles(updated);

    try {
      const { error } = await supabase
        .from("files")
        .update({ display_name: newDisplayName.trim() })
        .eq("id", fileId)
        .eq("owner_id", file.ownerUserId);

      if (error) {
        console.error("Error updating display_name in Supabase:", error);
      } else {
        console.log("Successfully updated display_name in Supabase");
      }
    } catch (error) {
      console.error("Exception updating display_name in Supabase:", error);
    }
  },

  async makeAvailableOffline(fileId: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);

    if (!file) {
      throw new Error("File not found");
    }

    if (!file.uri) {
      throw new Error("File has no remote URI");
    }

    const offlineDir = `${FileSystem.documentDirectory}offline/`;
    const dirInfo = await FileSystem.getInfoAsync(offlineDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(offlineDir, { intermediates: true });
    }

    const fileExtension = file.name.split('.').pop() || 'file';
    const localPath = `${offlineDir}${file.id}.${fileExtension}`;

    console.log("Downloading file for offline access:", file.uri, "to", localPath);

    const downloadResult = await FileSystem.downloadAsync(file.uri, localPath);

    if (downloadResult.status !== 200) {
      throw new Error(`Failed to download file: status ${downloadResult.status}`);
    }

    console.log("File downloaded successfully to:", downloadResult.uri);

    const updated = files.map((f) =>
      f.id === fileId ? { ...f, localUri: downloadResult.uri, isOffline: true } : f
    );
    await this.saveFiles(updated);
  },

  async removeFromOffline(fileId: string): Promise<void> {
    const files = await this.getAllFiles();
    const file = files.find(f => f.id === fileId);

    if (!file) {
      throw new Error("File not found");
    }

    if (file.localUri) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(file.localUri);
        if (fileInfo.exists) {
          await FileSystem.deleteAsync(file.localUri);
          console.log("Deleted local file:", file.localUri);
        }
      } catch (error) {
        console.error("Error deleting local file:", error);
      }
    }

    const updated = files.map((f) =>
      f.id === fileId ? { ...f, localUri: undefined, isOffline: false } : f
    );
    await this.saveFiles(updated);
  },


};

/**
 * Fetches a shared file by ID without owner filtering.
 * This is intentionally public for sharing functionality.
 * SECURITY NOTE: This should only be called from share link validation flows
 * where the share record has already been validated (expiry, password, etc.).
 */
export async function fetchSharedFileFromSupabase(fileId: string): Promise<FileItem | null> {
  try {
    console.log("Fetching shared file from Supabase by ID:", fileId);
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("id", fileId)
      .eq("is_deleted", false)
      .single();

    if (error) {
      console.error("Error fetching shared file from Supabase:", error);
      return null;
    }

    if (!data) {
      console.log("Shared file not found in Supabase");
      return null;
    }

    console.log("Fetched shared file from Supabase:", data);
    const row = data as SupabaseFileRow;
    return mapSupabaseRowToFileItem(row);
  } catch (error) {
    console.error("Exception fetching shared file from Supabase:", error);
    return null;
  }
}

export { fileRepository };
export type FileRepository = typeof fileRepository;
