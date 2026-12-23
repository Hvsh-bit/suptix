import { createClient } from "@/lib/supabase/server";
import type { NotificationRow } from "@/types/database.types";

export async function listMyNotifications(
  limit = 25
): Promise<NotificationRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []) as NotificationRow[];
}
