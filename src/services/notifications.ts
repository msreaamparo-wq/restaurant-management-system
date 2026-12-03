import { supabase } from "@/lib/supabase";
import type { AppNotification } from "@/types/database";

export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase.from("notifications").select("*")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(30);
  if (error) throw error;
  return data as AppNotification[];
}

export async function markRead(ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
  if (error) throw error;
}
