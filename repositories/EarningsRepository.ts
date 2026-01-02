import { supabase } from "@/lib/supabaseClient";
import { ViewLog, UserWallet } from "@/types";

const EARNINGS_PER_VIEW = 0.0015;

interface SupabaseViewLogRow {
  id: string;
  file_id: string;
  owner_id: string;
  viewer_id?: string | null;
  viewed_at: string;
  earnings: number;
  ip_address?: string | null;
}

interface SupabaseWalletRow {
  user_id: string;
  balance: number;
  total_views: number;
  total_earnings: number;
  last_updated: string;
}

export const earningsRepository = {
  async recordView(fileId: string, ownerId: string, viewerIp?: string): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const viewerId = user?.id || null;

      const { error: logError } = await supabase
        .from("view_logs")
        .insert({
          file_id: fileId,
          owner_id: ownerId,
          viewer_id: viewerId,
          viewed_at: new Date().toISOString(),
          earnings: EARNINGS_PER_VIEW,
          ip_address: viewerIp || null,
        });

      if (logError) {
        console.error("Error recording view log:", logError);
      }

      const { data: wallet, error: fetchError } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", ownerId)
        .maybeSingle();

      if (fetchError) {
        console.error("Error fetching wallet:", fetchError);
        return;
      }

      if (!wallet) {
        const { error: createError } = await supabase
          .from("user_wallets")
          .insert({
            user_id: ownerId,
            balance: EARNINGS_PER_VIEW,
            total_views: 1,
            total_earnings: EARNINGS_PER_VIEW,
            last_updated: new Date().toISOString(),
          });

        if (createError) {
          console.error("Error creating wallet:", createError);
        } else {
          console.log("Created new wallet and recorded first view for user:", ownerId);
        }
      } else {
        const { error: updateError } = await supabase
          .from("user_wallets")
          .update({
            balance: wallet.balance + EARNINGS_PER_VIEW,
            total_views: wallet.total_views + 1,
            total_earnings: wallet.total_earnings + EARNINGS_PER_VIEW,
            last_updated: new Date().toISOString(),
          })
          .eq("user_id", ownerId);

        if (updateError) {
          console.error("Error updating wallet:", updateError);
        } else {
          console.log("Updated wallet for user:", ownerId, "New balance:", wallet.balance + EARNINGS_PER_VIEW);
        }
      }
    } catch (error) {
      console.error("Exception recording view:", error);
    }
  },

  async getUserWallet(userId: string): Promise<UserWallet | null> {
    try {
      const { data, error } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) {
        console.error("Error fetching user wallet:", error);
        return null;
      }

      if (!data) {
        return {
          userId,
          balance: 0,
          totalViews: 0,
          totalEarnings: 0,
          lastUpdated: new Date().toISOString(),
        };
      }

      const row = data as SupabaseWalletRow;

      return {
        userId: row.user_id,
        balance: row.balance,
        totalViews: row.total_views,
        totalEarnings: row.total_earnings,
        lastUpdated: row.last_updated,
      };
    } catch (error) {
      console.error("Exception fetching user wallet:", error);
      return null;
    }
  },

  async getRecentActivity(userId: string, limit: number = 20): Promise<ViewLog[]> {
    try {
      const { data, error } = await supabase
        .from("view_logs")
        .select("*")
        .eq("owner_id", userId)
        .order("viewed_at", { ascending: false })
        .limit(limit);

      if (error) {
        console.error("Error fetching recent activity:", error);
        return [];
      }

      const rows = (data ?? []) as SupabaseViewLogRow[];

      return rows.map((row) => ({
        id: row.id,
        fileId: row.file_id,
        ownerId: row.owner_id,
        viewerId: row.viewer_id,
        viewedAt: row.viewed_at,
        earnings: row.earnings,
        ipAddress: row.ip_address,
      }));
    } catch (error) {
      console.error("Exception fetching recent activity:", error);
      return [];
    }
  },

  async getViewsLast7Days(userId: string): Promise<{ date: string; views: number }[]> {
    try {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data, error } = await supabase
        .from("view_logs")
        .select("viewed_at")
        .eq("owner_id", userId)
        .gte("viewed_at", sevenDaysAgo.toISOString())
        .order("viewed_at", { ascending: true });

      if (error) {
        console.error("Error fetching views for last 7 days:", error);
        return [];
      }

      const rows = (data ?? []) as { viewed_at: string }[];

      const viewsByDate: { [key: string]: number } = {};
      
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        viewsByDate[dateStr] = 0;
      }

      rows.forEach((row) => {
        const dateStr = row.viewed_at.split("T")[0];
        if (viewsByDate[dateStr] !== undefined) {
          viewsByDate[dateStr]++;
        }
      });

      return Object.entries(viewsByDate).map(([date, views]) => ({
        date,
        views,
      }));
    } catch (error) {
      console.error("Exception fetching views for last 7 days:", error);
      return [];
    }
  },
};
