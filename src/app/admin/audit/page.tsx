import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { ACTION_LABELS, ADMIN_ACTIONS, type AdminAction } from "@/lib/admin/actions";
import { requireAdminPage } from "@/lib/admin/guard";
import { loadAudit } from "@/lib/admin/load";

export const metadata: Metadata = { title: "Audit log · SlydThru admin" };

const OTHER_LABELS: Record<string, string> = {
  "verification.approve": "Approved student ID",
  "verification.reject": "Rejected student ID",
};

const label = (action: string) =>
  ADMIN_ACTIONS.includes(action as AdminAction) ? ACTION_LABELS[action as AdminAction] : OTHER_LABELS[action] ?? action;

const stamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " GMT";

/** §9 /admin/audit: read-only, newest first. */
export default async function AuditPage() {
  await requireAdminPage();
  const rows = await loadAudit();

  return (
    <AdminShell active="audit">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Audit log</h1>
      <p className="mt-1 text-sm text-ink-soft">Every moderation action, newest first. Last 100 shown.</p>

      {rows.length === 0 ? (
        <p className="mt-10 text-ink-soft">No moderation actions yet.</p>
      ) : (
        <ol className="mt-6 divide-y divide-ink/5 rounded border border-ink/10">
          {rows.map((r) => (
            <li key={r.id} className="space-y-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p>
                  <span className="font-medium">{r.admin?.display_name ?? "Admin"}</span>
                  {" · "}
                  {label(r.action)}
                  {r.target && <> · {r.target.display_name}</>}
                </p>
                <time dateTime={r.created_at} className="font-mono text-xs text-ink-soft">{stamp(r.created_at)}</time>
              </div>
              {r.notes && <p className="text-ink-soft">{r.notes}</p>}
              {r.report_id && (
                <Link href={`/admin/reports/${r.report_id}`} className="text-indigo underline-offset-2 hover:underline">
                  Report {r.report_id.slice(0, 8)}
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </AdminShell>
  );
}
