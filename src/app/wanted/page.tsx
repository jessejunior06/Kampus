import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/layout/BackLink";
import { TabBarDock } from "@/components/layout/TabBar";
import { WantedCard } from "@/components/wanted/WantedCard";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadChatsBadge } from "@/lib/messages/load";
import { createUserClient } from "@/lib/supabase/server";
import { WANTED_LIMIT, wantedEmptyMessage } from "@/lib/wanted/budget";
import { loadWanted } from "@/lib/wanted/load";

export const metadata: Metadata = { title: "Looking for · SlydThru" };
export const dynamic = "force-dynamic";

const TAB_CLASS = "rounded-pill px-4 py-1.5 text-sm";

/** "Looking for" requests (migration 27): its own section, never mixed into the feed. */
export default async function WantedPage({ searchParams }: { searchParams: Promise<{ campus?: string }> }) {
  const { user, profile } = await requireActiveAccount();
  const myCampusOnly = (await searchParams).campus === "mine" && profile.campus_id !== null;
  // SECURITY: user client only — RLS hides blocked people's requests (§6)
  const supabase = await createUserClient();
  const [requests, chatsBadge] = await Promise.all([
    loadWanted(supabase, user.id, myCampusOnly ? profile.campus_id : null, WANTED_LIMIT),
    loadChatsBadge(supabase, user.id),
  ]);

  return (
    <div className="min-h-dvh pb-28">
      <main className="mx-auto max-w-md space-y-5 px-4 pt-4">
        <BackLink href="/" label="Back to the feed" />
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Looking for</h1>
          <Link href="/wanted/new" className="inline-flex h-9 shrink-0 items-center rounded-pill bg-ink px-4 text-sm font-medium text-paper hover:bg-ink/90">
            Ask for something
          </Link>
        </div>
        <p className="text-ink-soft">What students want. If you have it, tap &ldquo;I have this&rdquo; to message them.</p>
        {profile.campus_id && (
          <nav aria-label="Campus" className="inline-flex rounded-pill bg-ink/[0.05] p-1">
            <Link href="/wanted" aria-current={myCampusOnly ? undefined : "page"}
              className={`${TAB_CLASS} ${myCampusOnly ? "text-ink-soft hover:text-ink" : "bg-ink text-paper"}`}>All campuses</Link>
            <Link href="/wanted?campus=mine" aria-current={myCampusOnly ? "page" : undefined}
              className={`${TAB_CLASS} ${myCampusOnly ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}>My campus</Link>
          </nav>
        )}
        {requests.length > 0
          ? <ul className="space-y-3">{requests.map((p) => <li key={p.id}><WantedCard post={p} /></li>)}</ul>
          : <p className="text-ink-soft">{wantedEmptyMessage(myCampusOnly)}{" "}
              <Link href="/wanted/new" className="text-indigo underline">Ask for something →</Link></p>}
      </main>
      <TabBarDock active="home" chatsBadge={chatsBadge} />
    </div>
  );
}
