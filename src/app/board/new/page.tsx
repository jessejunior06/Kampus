import type { Metadata } from "next";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadCooldown } from "@/lib/messages/load";
import { postsToday } from "@/lib/posts/create";
import { parseBoardFilter } from "@/lib/board/kinds";
import { POSTS_PER_DAY } from "@/lib/posts/input";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import { BoardForm } from "./BoardForm";

export const metadata: Metadata = { title: "Post a notice · SlydThru" };
export const dynamic = "force-dynamic";

/** Post on the noticeboard (migration 31): anyone past their first day, 3 a day across the board. */
export default async function NewBoardPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { user, profile } = await requireActiveAccount();
  const supabase = await createUserClient();
  // The same first-day wait as messaging (§3); the API and RLS check it again.
  const cooldown = await loadCooldown(supabase, user.id);
  const [{ data: campuses }, used] = await Promise.all([
    supabase.from("campuses").select("id, name").eq("is_active", true).order("name"),
    postsToday(createAdminClient(), user.id, "notice"),
  ]);
  const remaining = Math.max(0, POSTS_PER_DAY - used);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/board" label="Back to the noticeboard" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Post a notice</h1>
      {cooldown ? (
        <p className="mt-4 text-ink-soft">New accounts wait a day before posting on the board, the same as for messages. {cooldown}</p>
      ) : remaining === 0 ? (
        <p className="mt-4 text-ink-soft">You&apos;ve posted {POSTS_PER_DAY} times on the board today. Try again tomorrow.</p>
      ) : (
        <BoardForm campuses={campuses ?? []} defaultCampusId={profile.campus_id ?? ""} remaining={remaining}
          initialKind={parseBoardFilter((await searchParams).kind) ?? "lost"} />
      )}
    </main>
  );
}
