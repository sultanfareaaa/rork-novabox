import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo } from "react";
import { FileItem } from "@/types";

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

const DEMO_FILES: FileItem[] = [
  {
    id: "demo-1",
    ownerUserId: "demo",
    name: "Vacation Video.mp4",
    type: "video",
    sizeBytes: 15728640,
    uri: "http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    createdAt: "2024-01-15T10:30:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
  {
    id: "demo-2",
    ownerUserId: "demo",
    name: "Family Photo.jpg",
    type: "image",
    sizeBytes: 2097152,
    uri: "https://images.unsplash.com/photo-1511884642898-4c92249e20b6",
    createdAt: "2024-01-14T14:20:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
  {
    id: "demo-3",
    ownerUserId: "demo",
    name: "Project Document.pdf",
    type: "document",
    sizeBytes: 524288,
    uri: "",
    createdAt: "2024-01-13T09:15:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
  {
    id: "demo-4",
    ownerUserId: "demo",
    name: "Meeting Recording.mp4",
    type: "video",
    sizeBytes: 31457280,
    uri: "http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    createdAt: "2024-01-12T16:45:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
  {
    id: "demo-5",
    ownerUserId: "demo",
    name: "Resume.docx",
    type: "document",
    sizeBytes: 102400,
    uri: "",
    createdAt: "2024-01-11T11:00:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
  {
    id: "demo-6",
    ownerUserId: "demo",
    name: "Archive.zip",
    type: "other",
    sizeBytes: 5242880,
    uri: "",
    createdAt: "2024-01-10T08:30:00.000Z",
    isDeleted: false,
    isSecured: false,
  },
];

export const [FileProvider, useFiles] = createContextHook(() => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  const loadInitialFiles = useCallback((ownerUserId: string) => {
    if (isInitialized) return;
    
    console.log("Loading initial demo files for user:", ownerUserId);
    const userFiles = DEMO_FILES.map(file => ({
      ...file,
      ownerUserId,
      id: generateId(),
    }));
    setFiles(userFiles);
    setIsInitialized(true);
  }, [isInitialized]);

  const addFile = useCallback((file: FileItem) => {
    console.log("Adding file:", file.name);
    setFiles(prev => [...prev, file]);
  }, []);

  const updateFile = useCallback((updatedFile: FileItem) => {
    console.log("Updating file:", updatedFile.id);
    setFiles(prev => prev.map(f => f.id === updatedFile.id ? updatedFile : f));
  }, []);

  const softDelete = useCallback((fileId: string) => {
    console.log("Soft deleting file:", fileId);
    setFiles(prev => prev.map(f => f.id === fileId ? { ...f, isDeleted: true } : f));
  }, []);

  const restore = useCallback((fileId: string) => {
    console.log("Restoring file:", fileId);
    setFiles(prev => prev.map(f => f.id === fileId ? { ...f, isDeleted: false } : f));
  }, []);

  const clearForever = useCallback((fileId: string) => {
    console.log("Permanently deleting file:", fileId);
    setFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  const getFilesByUser = useCallback((userId: string, includeDeleted: boolean = false) => {
    return files.filter(f => f.ownerUserId === userId && (includeDeleted || !f.isDeleted));
  }, [files]);

  const getTrash = useCallback((userId: string) => {
    return files.filter(f => f.ownerUserId === userId && f.isDeleted);
  }, [files]);

  return useMemo(
    () => ({
      files,
      loadInitialFiles,
      addFile,
      updateFile,
      softDelete,
      restore,
      clearForever,
      getFilesByUser,
      getTrash,
    }),
    [files, loadInitialFiles, addFile, updateFile, softDelete, restore, clearForever, getFilesByUser, getTrash]
  );
});
