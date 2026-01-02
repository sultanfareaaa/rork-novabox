import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileItem, FileType } from "@/types";
import { fileRepository, fetchUserFilesFromSupabase, fetchUserFilesFromSupabasePaginated } from "@/repositories/FileRepository";
import { useAuth } from "@/contexts/AuthContext";

export function useFiles(filterType?: FileType) {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();

  const userId = currentUser?.id;

  const filesQuery = useInfiniteQuery({
    queryKey: ["files", userId, filterType],
    queryFn: async ({ pageParam }) => {
      if (!userId) return { files: [], nextCursor: null };
      console.log("useFiles query: fetching paginated files from Supabase for userId=", userId, "pageParam=", pageParam);
      
      try {
        const { files: freshFiles, nextCursor } = await fetchUserFilesFromSupabasePaginated(userId, pageParam);
        console.log("useFiles query: got", freshFiles.length, "files from Supabase");
        
        if (!pageParam) {
          const allExistingFiles = await fileRepository.getAllFiles();
          const otherUsersFiles = allExistingFiles.filter(f => f.ownerUserId !== userId);
          await fileRepository.saveFiles([...otherUsersFiles, ...freshFiles]);
        }
        
        const unsecuredFiles = freshFiles.filter((file) => !file.isSecured && !file.isDeleted);
        console.log("useFiles query: returning", unsecuredFiles.length, "unsecured non-deleted files");
        
        const filteredFiles = filterType
          ? unsecuredFiles.filter((file) => file.type === filterType)
          : unsecuredFiles;
        
        return { files: filteredFiles, nextCursor };
      } catch (error) {
        console.warn("useFiles query: Supabase fetch failed, using AsyncStorage cache:", error);
        
        if (pageParam) {
          return { files: [], nextCursor: null };
        }
        
        const cachedFiles = await fileRepository.getFilesByUser(userId);
        const unsecuredFiles = cachedFiles.filter((file) => !file.isSecured);
        console.log("useFiles query: returning", unsecuredFiles.length, "cached files (offline mode)");
        
        const filteredFiles = filterType
          ? unsecuredFiles.filter((file) => file.type === filterType)
          : unsecuredFiles;
        
        return { files: filteredFiles, nextCursor: null };
      }
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!userId,
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
  });

  const deleteMutation = useMutation({
    mutationFn: async (fileId: string) => {
      console.log("Deleting file:", fileId);
      await fileRepository.softDelete(fileId);
      console.log("File deleted, invalidating queries");
    },
    onSuccess: async () => {
      // Invalidate and force refetch for files
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
      // Invalidate trash queries
      await queryClient.invalidateQueries({ queryKey: ["trash"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["trash"], type: "active" });
    },
  });

  const addFileMutation = useMutation({
    mutationFn: async (file: FileItem) => {
      await fileRepository.addFile(file);
      return file;
    },
    onSuccess: async () => {
      // Invalidate all file queries (root and all folders)
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      // Force immediate refetch of all active queries
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
    },
  });

  const renameMutation = useMutation({
    mutationFn: async ({ fileId, newName }: { fileId: string; newName: string }) => {
      await fileRepository.renameFile(fileId, newName);
    },
    onSuccess: async () => {
      // Invalidate and force refetch for files
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
      // Invalidate trash queries
      await queryClient.invalidateQueries({ queryKey: ["trash"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["trash"], type: "active" });
    },
  });

  const allFiles = filesQuery.data?.pages.flatMap(page => page.files) ?? [];

  return {
    files: allFiles,
    isLoading: filesQuery.isLoading,
    isFetchingNextPage: filesQuery.isFetchingNextPage,
    hasNextPage: filesQuery.hasNextPage,
    fetchNextPage: filesQuery.fetchNextPage,
    refetch: filesQuery.refetch,
    deleteFile: deleteMutation.mutate,
    addFile: addFileMutation.mutate,
    renameFile: renameMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    isAdding: addFileMutation.isPending,
    isRenaming: renameMutation.isPending,
  };
}

export function useTrash() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();

  const userId = currentUser?.id;

  const trashQuery = useQuery({
    queryKey: ["trash", userId],
    queryFn: async () => {
      if (!userId) return [];
      
      try {
        const freshFiles = await fetchUserFilesFromSupabase(userId);
        await fileRepository.saveFiles(freshFiles);
        return freshFiles.filter((f) => f.isDeleted);
      } catch (error) {
        console.warn("useTrash query: Supabase fetch failed, using cache:", error);
        return await fileRepository.getTrash(userId);
      }
    },
    enabled: !!userId,
    staleTime: 30000,
  });

  const restoreMutation = useMutation({
    mutationFn: async (fileId: string) => {
      await fileRepository.restore(fileId);
    },
    onSuccess: async () => {
      // Invalidate and force refetch for files
      await queryClient.invalidateQueries({ queryKey: ["files"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["files"], type: "active" });
      // Invalidate trash queries
      await queryClient.invalidateQueries({ queryKey: ["trash"], refetchType: "all" });
      await queryClient.refetchQueries({ queryKey: ["trash"], type: "active" });
    },
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: async (fileId: string) => {
      await fileRepository.permanentDelete(fileId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trash"] });
    },
  });

  return {
    trashFiles: trashQuery.data ?? [],
    isLoading: trashQuery.isLoading,
    refetch: trashQuery.refetch,
    restore: restoreMutation.mutate,
    permanentDelete: permanentDeleteMutation.mutate,
  };
}

export function useFileById(fileId: string | undefined) {
  const queryClient = useQueryClient();
  
  const query = useQuery({
    queryKey: ["file", fileId],
    queryFn: async () => {
      if (!fileId) return null;
      
      const cachedFiles = queryClient.getQueryData<FileItem[]>(["files"]) ?? [];
      const cachedFile = cachedFiles.find((f) => f.id === fileId);
      if (cachedFile) {
        return cachedFile;
      }
      
      return await fileRepository.getFileById(fileId);
    },
    enabled: !!fileId,
  });

  return {
    file: query.data,
    isLoading: query.isLoading,
  };
}
