import type { AlertInput } from "@/lib/alerts/input";
import type { Category } from "@/lib/posts/input";
import { api, postJson } from "./api";
import { supabase } from "./supabase";

export type Alert = AlertInput & { id: string; label: string; lastUsedAt: string };
type Row = { id: string; label: string; keywords: string[]; category: Category | null; campus_id: string | null; last_used_at: string };

/** Your alerts, oldest first. alerts_read_own RLS: only ever your own (migration 30). */
export async function loadAlerts(): Promise<Alert[] | null> {
  const { data, error } = await supabase.from("search_alerts")
    .select("id, label, keywords, category, campus_id, last_used_at").order("created_at").returns<Row[]>();
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: r.id, label: r.label, keywords: r.keywords, category: r.category, campusId: r.campus_id, lastUsedAt: r.last_used_at,
  }));
}

export const saveAlert = (alert: AlertInput) => postJson<{ id: string }>("/api/alerts", alert);
export const deleteAlert = (alertId: string) => api(`/api/alerts/${encodeURIComponent(alertId)}`, { method: "DELETE" });
export const resumeAlerts = () => postJson("/api/alerts/resume", {});
