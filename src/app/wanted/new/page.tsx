import type { Metadata } from "next";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadCooldown } from "@/lib/messages/load";
import { postsToday } from "@/lib/posts/create";
import { POSTS_PER_DAY } from "@/lib/posts/input";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import { WantedForm } from "./WantedForm";

export const metadata: Metadata = { title: "Ask for something · SlydThru" };
export const dynamic = "force-dynamic";

/** Post a "Looking for" request (migration 27): anyone past their first day, 3 a day. */
export default async function NewWantedPage() {
  const { user, profile } = await requireActiveAccount();
  const supabase = await createUserClient();
  // The same first-day wait as messaging (§3); the API and RLS check it again.
  const cooldown = await loadCooldown(supabase, user.id);
  const [{ data: campuses }, used] = await Promise.all([
    supabase.from("campuses").select("id, name").eq("is_active", true).order("name"),
    postsToday(createAdminClient(), user.id, "wanted"),
  ]);
  const remaining = Math.max(0, POSTS_PER_DAY - used);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/wanted" label="Back to Looking for" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Ask for something</h1>
      {cooldown ? (
        <p className="mt-4 text-ink-soft">New accounts wait a day before posting requests, the same as for messages. {cooldown}</p>
      ) : remaining === 0 ? (
        <p className="mt-4 text-ink-soft">You&apos;ve asked for {POSTS_PER_DAY} things today. Try again tomorrow.</p>
      ) : (
        <WantedForm campuses={campuses ?? []} defaultCampusId={profile.campus_id ?? ""} remaining={remaining} />
      )}
    </main>
  );
}
