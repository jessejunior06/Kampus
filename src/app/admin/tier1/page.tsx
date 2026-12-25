import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { ReviewPanel } from "@/components/admin/ReviewPanel";
import { ageLabel } from "@/lib/admin/actions";
import { requireAdminPage } from "@/lib/admin/guard";
import { loadPendingSubmissions, type PendingSubmission } from "@/lib/admin/verifications";

export const metadata: Metadata = { title: "Tier 1 review · SlydThru admin" };

const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** §3 review criteria, shown next to every document so each decision uses the same rules. */
function Criteria() {
  return (
    <details className="mt-4 rounded border border-ink/10 p-4 text-sm">
      <summary className="cursor-pointer font-medium">Review criteria</summary>
      <p className="mt-2"><span className="font-medium">Reject</span> if the document is unreadable, the name doesn&apos;t match the display name, it isn&apos;t from a Ghanaian tertiary institution, or the person has an open report.</p>
      <p className="mt-1"><span className="font-medium">Approve</span> if the name matches, the institution is recognisable, and there&apos;s no block history.</p>
    </details>
  );
}

function Submission({ s, now }: { s: PendingSubmission; now: Date }) {
  return (
    <li className="grid gap-5 rounded border border-ink/10 p-4 sm:grid-cols-[240px_1fr]">
      {s.imageUrl ? (
        <a href={s.imageUrl} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- 5-minute signed URL from the private bucket, see §10 */}
          <img src={s.imageUrl} alt={`Document submitted by ${s.name}`} className="w-full rounded-sm border border-ink/10" />
        </a>
      ) : (
        <p className="text-sm text-ink-soft">The document is missing. Reject it as unreadable.</p>
      )}
      <div className="space-y-4">
        <div>
          <p className="font-medium">{s.name}</p>
          <p className="text-sm text-ink-soft">
            {s.campus ?? "No campus"} · member since {monthYear(s.memberSince)} · sent <span className="font-mono">{ageLabel(s.createdAt, now)}</span> ago
          </p>
          <p className="mt-1 text-sm">
            Open reports: <span className="font-mono">{s.openReports}</span>
            {" · "}Blocked by others: <span className="font-mono">{s.timesBlocked}</span>
          </p>
        </div>
        <ReviewPanel submissionId={s.id} name={s.name} />
      </div>
    </li>
  );
}

/** §9 /admin/tier1: pending student-ID submissions, oldest first. Both outcomes delete the file. */
export default async function Tier1Page() {
  await requireAdminPage();
  const pending = await loadPendingSubmissions();
  const now = new Date();

  return (
    <AdminShell active="tier1">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Tier 1 review</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {pending.length === 0 ? "Nothing waiting." : `${pending.length} waiting, oldest first. Links expire after 5 minutes; reload for fresh ones.`}
      </p>
      <Criteria />
      {pending.length > 0 && (
        <ul className="mt-6 space-y-4">
          {pending.map((s) => <Submission key={s.id} s={s} now={now} />)}
        </ul>
      )}
    </AdminShell>
  );
}
