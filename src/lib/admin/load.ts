import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ReportReason, ReportTarget } from "@/lib/safety/input";
import type { QueueFilters } from "./actions";

// SECURITY: service-role reads. Every caller must have passed requireAdminPage() first (§9).

const QUEUE_LIMIT = 200;
const AUDIT_LIMIT = 100;

type Named = { display_name: string } | null;

export type QueueRow = {
  id: string;
  target_type: ReportTarget;
  reason: ReportReason;
  priority: "normal" | "urgent";
  status: string;
  created_at: string;
};

/** The report queue: urgent first, then oldest first (§9). */
export async function loadQueue(filters: QueueFilters): Promise<QueueRow[]> {
  let query = createAdminClient().from("reports")
    .select("id, target_type, reason, priority, status, created_at");
  if (filters.status === "open") query = query.in("status", ["open", "reviewing"]);
  else if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.reason) query = query.eq("reason", filters.reason);
  const { data, error } = await query
    .order("priority", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(QUEUE_LIMIT)
    .returns<QueueRow[]>();
  if (error) throw new Error(`report queue failed: ${error.code}`);
  return data ?? [];
}

export type ReportRow = QueueRow & {
  target_id: string;
  details: string | null;
  evidence: Record<string, unknown>;
  handled_at: string | null;
  resolution_notes: string | null;
  reporter: Named;
  handler: Named;
};

export type TargetPerson = {
  id: string;
  display_name: string;
  status: string;
  tier: number;
  created_at: string;
  can_send_messages_after: string;
};

export type TargetState = { label: string; visible: boolean } | null;

export type HistoryRow = { id: string; action: string; notes: string | null; created_at: string; admin: Named };

export type ReportDetail = {
  report: ReportRow;
  person: TargetPerson | null;
  target: TargetState;
  otherReports: number;
  history: HistoryRow[];
};

const REPORT_COLUMNS =
  "id, target_type, target_id, reason, priority, status, details, evidence, created_at, handled_at, resolution_notes, " +
  "reporter:profiles!reporter_id(display_name), handler:profiles!handled_by(display_name)";

type Found = { personId: string | null; target: TargetState };

/** Who is behind the target, and whether the target is still visible. */
async function loadTarget(type: ReportTarget, id: string): Promise<Found> {
  const db = createAdminClient();
  if (type === "post" || type === "comment") {
    const table = type === "post" ? "posts" : "comments";
    const { data } = await db.from(table).select("author_id, status").eq("id", id).maybeSingle();
    if (!data) return { personId: null, target: null };
    const noun = type === "post" ? "Post" : "Comment";
    return { personId: data.author_id, target: { label: `${noun} is ${data.status}`, visible: data.status === "published" } };
  }
  if (type === "message") {
    const { data } = await db.from("messages").select("sender_id, deleted_at").eq("id", id).maybeSingle();
    if (!data) return { personId: null, target: null };
    const visible = !data.deleted_at;
    return { personId: data.sender_id, target: { label: visible ? "Message is visible" : "Message is removed", visible } };
  }
  if (type === "review") {
    const { data } = await db.from("reviews").select("reviewer_id, status").eq("id", id).maybeSingle();
    if (!data) return { personId: null, target: null };
    const visible = data.status === "published";
    return { personId: data.reviewer_id, target: { label: visible ? "Review is visible" : "Review is hidden", visible } };
  }
  return { personId: id, target: null };
}

export async function loadReportDetail(id: string): Promise<ReportDetail | null> {
  const db = createAdminClient();
  const { data: report, error } = await db.from("reports").select(REPORT_COLUMNS).eq("id", id).maybeSingle<ReportRow>();
  if (error) throw new Error(`report detail failed: ${error.code}`);
  if (!report) return null;

  const { personId, target } = await loadTarget(report.target_type, report.target_id);
  const [person, others, history] = await Promise.all([
    personId
      ? db.from("profiles").select("id, display_name, status, tier, created_at, can_send_messages_after")
        .eq("id", personId).maybeSingle<TargetPerson>()
      : Promise.resolve({ data: null, error: null }),
    db.from("reports").select("id", { count: "exact", head: true })
      .eq("target_type", report.target_type).eq("target_id", report.target_id).neq("id", id),
    db.from("moderation_actions").select("id, action, notes, created_at, admin:profiles!admin_id(display_name)")
      .eq("report_id", id).order("created_at", { ascending: true }).returns<HistoryRow[]>(),
  ]);
  const failed = person.error ?? others.error ?? history.error;
  if (failed) throw new Error(`report detail failed: ${failed.code}`);

  return { report, person: person.data, target, otherReports: others.count ?? 0, history: history.data ?? [] };
}

export type AuditRow = {
  id: string;
  report_id: string | null;
  action: string;
  notes: string | null;
  created_at: string;
  admin: Named;
  target: Named;
};

/** Newest moderation actions first (§9 /admin/audit). */
export async function loadAudit(): Promise<AuditRow[]> {
  const { data, error } = await createAdminClient().from("moderation_actions")
    .select("id, report_id, action, notes, created_at, admin:profiles!admin_id(display_name), target:profiles!target_user_id(display_name)")
    .order("created_at", { ascending: false })
    .limit(AUDIT_LIMIT)
    .returns<AuditRow[]>();
  if (error) throw new Error(`audit log failed: ${error.code}`);
  return data ?? [];
}
