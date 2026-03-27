import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fileRepository } from "@/repositories/FileRepository";
import { useAuth } from "@/contexts/AuthContext";

export function useFilesSync() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const hasSyncedRef = useRef<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) {
      hasSyncedRef.current = null;
      setIsSyncing(false);
      return;
    }

    if (hasSyncedRef.current === userId) {
      return;
    }

    const syncFiles = async () => {
      console.log("Starting Supabase file sync for user:", userId);
      setIsSyncing(true);
      
      try {
        await fileRepository.initializeFromRemote(userId);
        
        queryClient.invalidateQueries({ queryKey: ["files"] });
        queryClient.invalidateQueries({ queryKey: ["trash"] });
        
        hasSyncedRef.current = userId;
        console.log("Supabase file sync completed");
      } catch (error) {
        console.error("Error during file sync:", error);
      } finally {
        setIsSyncing(false);
      }
    };

    syncFiles();
  }, [currentUser?.id, queryClient]);

  return { isSyncing };
}
