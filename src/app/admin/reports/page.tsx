import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ageLabel, parseQueueFilters, QUEUE_STATUSES, type QueueFilters } from "@/lib/admin/actions";
import { requireAdminPage } from "@/lib/admin/guard";
import { loadQueue } from "@/lib/admin/load";
import { cn } from "@/lib/cn";
import { REPORT_REASONS } from "@/lib/safety/input";

export const metadata: Metadata = { title: "Reports · SlydThru admin" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const reasonLabel = (value: string) => REPORT_REASONS.find((r) => r.value === value)?.label ?? value;

function queueHref(current: QueueFilters, change: Partial<QueueFilters>): string {
  const next = { ...current, ...change };
  const params = new URLSearchParams();
  if (next.status !== "open") params.set("status", next.status);
  if (next.reason) params.set("reason", next.reason);
  const qs = params.toString();
  return qs ? `/admin/reports?${qs}` : "/admin/reports";
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-sm border px-3 py-1.5 text-sm",
        active ? "border-ink bg-ink text-paper" : "border-ink/10 text-ink hover:bg-ink/[0.04]",
      )}
    >
      {children}
    </Link>
  );
}

/** §9 /admin/reports: the queue, urgent first then oldest. */
export default async function ReportsQueuePage({ searchParams }: Props) {
  await requireAdminPage();
  const filters = parseQueueFilters(await searchParams);
  const rows = await loadQueue(filters);
  const now = new Date();

  return (
    <AdminShell active="reports">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Reports</h1>

      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap gap-2">
          {QUEUE_STATUSES.map((s) => (
            <Chip key={s.value} href={queueHref(filters, { status: s.value })} active={filters.status === s.value}>
              {s.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip href={queueHref(filters, { reason: null })} active={!filters.reason}>Any reason</Chip>
          {REPORT_REASONS.map((r) => (
            <Chip key={r.value} href={queueHref(filters, { reason: r.value })} active={filters.reason === r.value}>
              {r.label}
            </Chip>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-10 text-ink-soft">
          {filters.status === "open" ? "Queue is clear. Nothing waiting for review." : "No reports match these filters."}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded border border-ink/10">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Reason</th>
                <th className="px-3 py-2 font-medium">Priority</th>
                <th className="px-3 py-2 font-medium">Age</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-ink/5 last:border-0 hover:bg-ink/[0.03]">
                  <td className="px-3 py-2">
                    <Link href={`/admin/reports/${r.id}`} className="font-mono text-indigo underline-offset-2 hover:underline">
                      {r.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-3 py-2 capitalize">{r.target_type}</td>
                  <td className="px-3 py-2">{reasonLabel(r.reason)}</td>
                  <td className="px-3 py-2">
                    {r.priority === "urgent" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" />Urgent
                      </span>
                    ) : (
                      <span className="text-ink-soft">Normal</span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono">{ageLabel(r.created_at, now)}</td>
                  <td className="px-3 py-2 capitalize">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
