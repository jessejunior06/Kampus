import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "@/lib/posts/input";

export type AlertView = {
  id: string; label: string; keywords: string[]; category: Category | null; campusId: string | null; lastUsedAt: string;
};

type Row = { id: string; label: string; keywords: string[]; category: Category | null; campus_id: string | null; last_used_at: string };

/** Your alerts, oldest first. alerts_read_own RLS: only ever your own. */
export async function loadAlerts(supabase: SupabaseClient): Promise<AlertView[]> {
  const { data, error } = await supabase.from("search_alerts")
    .select("id, label, keywords, category, campus_id, last_used_at").order("created_at").returns<Row[]>();
  if (error) throw new Error(`alerts failed: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id, label: r.label, keywords: r.keywords, category: r.category, campusId: r.campus_id, lastUsedAt: r.last_used_at,
  }));
}
