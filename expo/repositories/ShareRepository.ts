import { supabase } from "@/lib/supabaseClient";
import { Share } from "@/types";
import { hashPassword } from "@/lib/passwordHash";

function generateShareCode(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

interface CreateShareParams {
  fileId: string;
  expiresAt: string | null;
  password: string | null;
}

interface SupabaseShareRow {
  id: string;
  file_id: string;
  share_code: string;
  created_by: string;
  created_at: string;
  expires_at: string | null;
  password: string | null;
  access_count: number;
}

export const shareRepository = {
  /**
   * Creates a new share link for a file.
   * 
   * SECURITY: Share passwords are stored as hashes in Supabase, never in plain text.
   * If a password is provided, it is hashed using bcrypt before storage.
   * 
   * Returns the share record with its UUID `id`, which is used to build
   * the legacy NovaBox share URL format: https://nova1box.com/share?id=<uuid>
   * 
   * The `share_code` field is still generated and stored for internal use,
   * but the public URL uses the share's primary key UUID.
   */
  async createShare(params: CreateShareParams): Promise<Share> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error("Not authenticated");
      }

      const shareCode = generateShareCode();

      // SECURITY: Hash the password before storing it in the database
      let passwordHash: string | null = null;
      if (params.password) {
        console.log("[ShareRepository] Hashing password before storage");
        passwordHash = await hashPassword(params.password);
        console.log("[ShareRepository] Password hashed successfully");
      }

      const { data, error } = await supabase
        .from("shares")
        .insert({
          file_id: params.fileId,
          share_code: shareCode,
          created_by: user.id,
          expires_at: params.expiresAt,
          password: passwordHash,
          access_count: 0,
        })
        .select()
        .single();

      if (error) {
        console.error("Error creating share:", error);
        throw error;
      }

      const row = data as SupabaseShareRow;

      return {
        id: row.id,
        fileId: row.file_id,
        shareCode: row.share_code,
        createdBy: row.created_by,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        password: row.password,
        accessCount: row.access_count,
      };
    } catch (error) {
      console.error("Exception creating share:", error);
      throw error;
    }
  },

  /**
   * Gets a share by its UUID ID and validates expiration.
   * Returns null if expired or not found.
   * Used for URLs like https://nova1box.com/share?id=<uuid>
   * 
   * SECURITY: This does NOT filter by user - shares are meant to be public.
   * The returned password field contains the bcrypt hash, not plain text.
   */
  async getShareById(shareId: string): Promise<Share | null> {
    try {
      const { data, error } = await supabase
        .from("shares")
        .select("*")
        .eq("id", shareId)
        .maybeSingle();

      if (error) {
        console.error("Error fetching share by ID:", error);
        return null;
      }

      if (!data) {
        console.log("Share not found with ID:", shareId);
        return null;
      }

      const row = data as SupabaseShareRow;

      // Validate expiration
      if (row.expires_at) {
        const expiryDate = new Date(row.expires_at);
        if (expiryDate < new Date()) {
          console.log("Share link has expired");
          return null;
        }
      }

      return {
        id: row.id,
        fileId: row.file_id,
        shareCode: row.share_code,
        createdBy: row.created_by,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        password: row.password,
        accessCount: row.access_count,
      };
    } catch (error) {
      console.error("Exception fetching share by ID:", error);
      return null;
    }
  },

  /**
   * Gets a share by its code and validates expiration.
   * Returns null if expired or not found.
   * 
   * SECURITY: This does NOT filter by user - shares are meant to be public.
   * The returned password field contains the bcrypt hash, not plain text.
   */
  async getShareByCode(shareCode: string): Promise<Share | null> {
    try {
      const { data, error } = await supabase
        .from("shares")
        .select("*")
        .eq("share_code", shareCode)
        .maybeSingle();

      if (error) {
        console.error("Error fetching share:", error);
        return null;
      }

      if (!data) {
        console.log("Share not found with code:", shareCode);
        return null;
      }

      const row = data as SupabaseShareRow;

      // Validate expiration
      if (row.expires_at) {
        const expiryDate = new Date(row.expires_at);
        if (expiryDate < new Date()) {
          console.log("Share link has expired");
          return null;
        }
      }

      return {
        id: row.id,
        fileId: row.file_id,
        shareCode: row.share_code,
        createdBy: row.created_by,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        password: row.password,
        accessCount: row.access_count,
      };
    } catch (error) {
      console.error("Exception fetching share:", error);
      return null;
    }
  },

  async incrementAccessCount(shareId: string): Promise<void> {
    try {
      const { error } = await supabase.rpc("increment_share_access", {
        share_id: shareId,
      });

      if (error) {
        console.warn("Error incrementing access count:", error);
      }
    } catch (error) {
      console.warn("Exception incrementing access count:", error);
    }
  },

  /**
   * Gets all shares created by a specific user.
   * 
   * SECURITY: Properly filtered by created_by to ensure users only see their own shares.
   * NOTE: The password field in returned shares contains hashes, not plain text.
   * Plain passwords cannot be recovered from the database.
   */
  async getUserShares(userId: string): Promise<Share[]> {
    try {
      if (!userId) {
        console.warn("getUserShares called without userId");
        return [];
      }

      const { data, error } = await supabase
        .from("shares")
        .select("*")
        .eq("created_by", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching user shares:", error);
        return [];
      }

      const rows = (data ?? []) as SupabaseShareRow[];

      return rows.map((row) => ({
        id: row.id,
        fileId: row.file_id,
        shareCode: row.share_code,
        createdBy: row.created_by,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        password: row.password,
        accessCount: row.access_count,
      }));
    } catch (error) {
      console.error("Exception fetching user shares:", error);
      return [];
    }
  },

  /**
   * Deletes a share by ID.
   * NOTE: This should ideally also check created_by to ensure users can only delete their own shares.
   * Consider adding: .eq("created_by", currentUserId)
   */
  async deleteShare(shareId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from("shares")
        .delete()
        .eq("id", shareId);

      if (error) {
        console.error("Error deleting share:", error);
        throw error;
      }
    } catch (error) {
      console.error("Exception deleting share:", error);
      throw error;
    }
  },
};
