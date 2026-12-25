import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { postsToday } from "@/lib/posts/create";
import { POSTS_PER_DAY } from "@/lib/posts/input";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";
import { CreatePostForm } from "./CreatePostForm";

export const metadata: Metadata = { title: "Sell something · SlydThru" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/" label="Back to the feed" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Sell something</h1>
      {children}
    </main>
  );
}

/** §9 /create: Tier 1 only, 3 posts per 24h. */
export default async function CreatePage() {
  const { user, profile } = await requireActiveAccount();

  if (profile.tier < 1) {
    return (
      <Shell>
        <p className="mt-4 text-ink-soft">SlydThru sellers are confirmed students.</p>
        <Link href="/verify" className="mt-4 text-indigo underline">
          To start selling, verify with your student ID →
        </Link>
      </Shell>
    );
  }

  const remaining = Math.max(0, POSTS_PER_DAY - (await postsToday(createAdminClient(), user.id)));
  if (remaining === 0) {
    return (
      <Shell>
        <p className="mt-4 text-ink-soft">
          You&apos;ve posted {POSTS_PER_DAY} times in the last 24 hours. Try again tomorrow.
        </p>
      </Shell>
    );
  }

  const { data: campuses } = await (await createUserClient())
    .from("campuses").select("id, name").eq("is_active", true).order("name");

  return (
    <Shell>
      <CreatePostForm campuses={campuses ?? []} defaultCampusId={profile.campus_id ?? ""} remaining={remaining} />
    </Shell>
  );
}
