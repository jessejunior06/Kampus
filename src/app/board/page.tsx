import type { Metadata } from "next";
import Link from "next/link";
import { BoardCard } from "@/components/board/BoardCard";
import { BackLink } from "@/components/layout/BackLink";
import { TabBarDock } from "@/components/layout/TabBar";
import { requireActiveAccount } from "@/lib/auth/account";
import { BOARD_DAYS, BOARD_LIMIT, boardEmptyMessage, parseBoardFilter } from "@/lib/board/kinds";
import { loadBoard } from "@/lib/board/load";
import { loadChatsBadge } from "@/lib/messages/load";
import type { BoardKind } from "@/lib/posts/input";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Noticeboard · SlydThru" };
export const dynamic = "force-dynamic";

const TAB_CLASS = "rounded-pill px-3.5 py-1.5 text-sm";
const FILTERS: { kind: BoardKind | null; label: string }[] = [
  { kind: null, label: "All" }, { kind: "lost", label: "Lost" }, { kind: "found", label: "Found" }, { kind: "notice", label: "Notices" },
];

type Search = { kind?: string; campus?: string };

function href(kind: BoardKind | null, mine: boolean): string {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (mine) params.set("campus", "mine");
  const q = params.toString();
  return q ? `/board?${q}` : "/board";
}

/** Campus noticeboard and lost and found (migration 31): its own section, 14 days on the board. */
export default async function BoardPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { user, profile } = await requireActiveAccount();
  const params = await searchParams;
  const kind = parseBoardFilter(params.kind);
  const mine = params.campus === "mine" && profile.campus_id !== null;
  // SECURITY: user client only — RLS and board_page leave out blocked people (§6)
  const supabase = await createUserClient();
  const [posts, chatsBadge] = await Promise.all([
    loadBoard(supabase, user.id, kind, mine ? profile.campus_id : null, BOARD_LIMIT),
    loadChatsBadge(supabase, user.id),
  ]);
  const tab = (active: boolean) => `${TAB_CLASS} ${active ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`;

  return (
    <div className="min-h-dvh pb-28">
      <main className="mx-auto max-w-md space-y-5 px-4 pt-4">
        <BackLink href="/" label="Back to the feed" />
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-[28px] font-extrabold tracking-tight">Noticeboard</h1>
          <Link href="/board/new" className="inline-flex h-9 shrink-0 items-center rounded-pill bg-ink px-4 text-sm font-medium text-paper hover:bg-ink/90">
            Post a notice
          </Link>
        </div>
        <p className="text-ink-soft">Lost something, found something, or have news for campus. Posts stay up for {BOARD_DAYS} days.</p>
        <nav aria-label="Kind" className="inline-flex rounded-pill bg-ink/[0.05] p-1">
          {FILTERS.map((f) => (
            <Link key={f.label} href={href(f.kind, mine)} aria-current={kind === f.kind ? "page" : undefined} className={tab(kind === f.kind)}>
              {f.label}
            </Link>
          ))}
        </nav>
        {profile.campus_id && (
          <nav aria-label="Campus" className="flex gap-3 text-sm">
            <Link href={href(kind, false)} aria-current={mine ? undefined : "page"} className={mine ? "text-ink-soft hover:text-ink" : "font-medium underline"}>All campuses</Link>
            <Link href={href(kind, true)} aria-current={mine ? "page" : undefined} className={mine ? "font-medium underline" : "text-ink-soft hover:text-ink"}>My campus</Link>
          </nav>
        )}
        {posts.length > 0
          ? <ul className="space-y-3">{posts.map((p) => <li key={p.id}><BoardCard post={p} /></li>)}</ul>
          : <p className="text-ink-soft">{boardEmptyMessage(kind, mine)}{" "}
              <Link href="/board/new" className="text-indigo underline">Post a notice →</Link></p>}
      </main>
      <TabBarDock active="home" chatsBadge={chatsBadge} />
    </div>
  );
}
