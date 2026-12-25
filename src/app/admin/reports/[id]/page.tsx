import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ActionPanel } from "@/components/admin/ActionPanel";
import { AdminShell } from "@/components/admin/AdminShell";
import { ACTION_LABELS, actionsFor, ADMIN_ACTIONS, ageLabel, type AdminAction } from "@/lib/admin/actions";
import { requireAdminPage } from "@/lib/admin/guard";
import { loadReportDetail } from "@/lib/admin/load";
import { isUuid } from "@/lib/posts/input";
import { REPORT_REASONS } from "@/lib/safety/input";

export const metadata: Metadata = { title: "Report · SlydThru admin" };

type Props = { params: Promise<{ id: string }> };

const TIER_LABELS = ["Email confirmed", "Seller confirmed", "Handovers"];
const MUTE_THRESHOLD_MS = 25 * 60 * 60 * 1000; // longer than the 24h new-account cooldown
const stamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " GMT";
const actionLabel = (a: string) => (ADMIN_ACTIONS.includes(a as AdminAction) ? ACTION_LABELS[a as AdminAction] : a);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded border border-ink/10 p-4">
      <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.1em] text-ink-soft">{title}</h2>
      {children}
    </section>
  );
}

type Message = { id?: string; body?: unknown; sent_at?: unknown };

/** What the reporter saw when they filed (captured by report_snapshot, migration 9). */
function Evidence({ evidence }: { evidence: Record<string, unknown> }) {
  const media = Array.isArray(evidence.media) ? evidence.media.length : 0;
  const recent = Array.isArray(evidence.recent_messages) ? (evidence.recent_messages as Message[]) : [];
  const sentAt = text(evidence.sent_at);
  const fields: [string, string][] = [];
  if (text(evidence.title)) fields.push(["Title", evidence.title as string]);
  if (text(evidence.body)) fields.push(["Text", evidence.body as string]);
  if (text(evidence.display_name)) fields.push(["Name", evidence.display_name as string]);
  // Reviews (migration 28): the stars they gave.
  if (typeof evidence.rating === "number") fields.push(["Rating", `${evidence.rating} of 5`]);
  if (sentAt) fields.push(["Sent", stamp(sentAt)]);

  if (fields.length === 0 && recent.length === 0 && media === 0) {
    return <p className="text-sm text-ink-soft">No snapshot was captured for this report.</p>;
  }
  return (
    <dl>
      {fields.map(([k, v]) => (
        <Row key={k} label={k}><span className="whitespace-pre-wrap">{v}</span></Row>
      ))}
      {media > 0 && <Row label="Photos">{media} attached</Row>}
      {recent.length > 0 && (
        <Row label="Messages to reporter">
          <ol className="space-y-2">
            {recent.map((m, i) => (
              <li key={m.id ?? i} className="rounded-sm bg-ink/[0.04] px-3 py-2">
                <p className="whitespace-pre-wrap">{text(m.body) ?? "(photo)"}</p>
                {text(m.sent_at) && <p className="mt-1 font-mono text-xs text-ink-soft">{stamp(m.sent_at as string)}</p>}
              </li>
            ))}
          </ol>
        </Row>
      )}
    </dl>
  );
}

/** §9 /admin/reports/[id]: evidence, the person behind it, actions, history. */
export default async function ReportDetailPage({ params }: Props) {
  await requireAdminPage();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await loadReportDetail(id);
  if (!detail) notFound();
  const { report, person, target, otherReports, history } = detail;
  const reason = REPORT_REASONS.find((r) => r.value === report.reason)?.label ?? report.reason;
  const muted = person !== null && new Date(person.can_send_messages_after).getTime() > Date.now() + MUTE_THRESHOLD_MS;

  return (
    <AdminShell active="reports">
      <Link href="/admin/reports" className="text-sm text-indigo underline-offset-2 hover:underline">Back to queue</Link>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">{reason}</h1>
        {report.priority === "urgent" && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />Urgent
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        <span className="capitalize">{report.target_type}</span> report · <span className="capitalize">{report.status}</span> ·{" "}
        <span className="font-mono">{ageLabel(report.created_at)}</span> old · <span className="font-mono">{report.id.slice(0, 8)}</span>
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card title="Report">
          <dl>
            <Row label="Filed by">{report.reporter?.display_name ?? "SlydThru (automatic)"}</Row>
            <Row label="Filed">{stamp(report.created_at)}</Row>
            {report.details && <Row label="Details"><span className="whitespace-pre-wrap">{report.details}</span></Row>}
            <Row label="Other reports">{otherReports === 0 ? "None" : `${otherReports} on the same ${report.target_type}`}</Row>
            {target && <Row label="Right now">{target.label}</Row>}
            {report.target_type === "post" && (
              <Row label="Post">
                <Link href={`/posts/${report.target_id}`} className="text-indigo underline-offset-2 hover:underline">Open post</Link>
              </Row>
            )}
          </dl>
        </Card>

        <Card title="Person behind it">
          {person ? (
            <dl>
              <Row label="Name">{person.display_name}</Row>
              <Row label="Account"><span className="capitalize">{person.status}</span>{muted && " · muted"}</Row>
              <Row label="Tier">{TIER_LABELS[person.tier] ?? person.tier}</Row>
              <Row label="Member since">{stamp(person.created_at)}</Row>
            </dl>
          ) : (
            <p className="text-sm text-ink-soft">This account no longer exists.</p>
          )}
        </Card>
      </div>

      <div className="mt-4">
        <Card title="Evidence">
          <Evidence evidence={report.evidence ?? {}} />
        </Card>
      </div>

      <div className="mt-4">
        <Card title="Action">
          {report.resolution_notes && (
            <p className="mb-3 text-sm text-ink-soft">
              Last note from {report.handler?.display_name ?? "an admin"}: {report.resolution_notes}
            </p>
          )}
          <ActionPanel reportId={report.id} actions={actionsFor(report.target_type)} personName={person?.display_name ?? null} />
        </Card>
      </div>

      {history.length > 0 && (
        <div className="mt-4">
          <Card title="History">
            <ol className="space-y-2 text-sm">
              {history.map((h) => (
                <li key={h.id}>
                  <span className="font-mono text-xs text-ink-soft">{stamp(h.created_at)}</span>{" "}
                  <span className="font-medium">{h.admin?.display_name ?? "Admin"}</span> · {actionLabel(h.action)}
                  {h.notes && <span className="text-ink-soft"> · {h.notes}</span>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
