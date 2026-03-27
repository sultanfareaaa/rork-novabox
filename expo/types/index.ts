export type FileType = "video" | "image" | "document" | "audio" | "other";

export interface FileItem {
  id: string;
  ownerUserId: string;
  name: string;
  displayName?: string | null;
  type: FileType;
  mimeType?: string;
  sizeBytes: number;
  uri?: string;
  thumbnailUrl?: string;
  createdAt: string;
  isDeleted: boolean;
  isSecured: boolean;
  bucketId?: string;
  storageKey?: string;
  localUri?: string;
  isOffline?: boolean;
  folderId?: string | null;
}

export interface User {
  id: string;
  email: string;
  password: string;
  displayName: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface Share {
  id: string;
  fileId: string;
  shareCode: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string | null;
  password: string | null;
  accessCount: number;
}

export interface ViewLog {
  id: string;
  fileId: string;
  ownerId: string;
  viewerId?: string | null;
  viewedAt: string;
  earnings: number;
  ipAddress?: string | null;
}

export interface UserWallet {
  userId: string;
  balance: number;
  totalViews: number;
  totalEarnings: number;
  lastUpdated: string;
}
