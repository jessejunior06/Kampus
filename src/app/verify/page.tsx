import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { createUserClient } from "@/lib/supabase/server";
import { VerifyForm } from "./VerifyForm";

export const metadata: Metadata = { title: "Verify you're a student · SlydThru" };

type Latest = { status: "pending" | "approved" | "rejected"; review_notes: string | null } | null;

const LINK = "inline-flex h-10 items-center rounded-pill bg-ink px-5 text-[15px] font-medium text-paper";

/** §9 /verify: Tier 0 → Tier 1. Upload, then a status view: pending, approved or rejected with the reason. */
export default async function VerifyPage() {
  const { user, profile } = await requireActiveAccount();

  // RLS (vs_read_own) limits this to the user's own submissions.
  const { data: latest } = await (await createUserClient())
    .from("verification_submissions").select("status, review_notes")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1)
    .maybeSingle<NonNullable<Latest>>();

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-4">
      <BackLink href="/" label="Back to the feed" />
      <h1 className="mt-4 font-display text-[28px] font-extrabold tracking-tight">Verify you&apos;re a student</h1>
      <Status tier={profile.tier} latest={latest ?? null} />
    </main>
  );
}

function Status({ tier, latest }: { tier: number; latest: Latest }) {
  if (tier >= 1) {
    return (
      <div className="mt-4 space-y-5">
        <p className="text-ink">You&apos;re a confirmed student. You can sell on SlydThru.</p>
        <Link href="/create" className={LINK}>Sell something</Link>
      </div>
    );
  }
  if (latest?.status === "pending") {
    return (
      <p className="mt-4 text-ink">
        We have your document. An admin reviews it within 24 hours, then we delete the file.
      </p>
    );
  }
  return (
    <>
      <p className="mt-4 text-ink-soft">
        Upload a student ID or enrollment letter. We&apos;ll review it, then delete the file within 24 hours.
        We never share it.
      </p>
      {latest?.status === "rejected" && (
        <div className="mt-5 rounded border border-ink/10 p-4">
          <p className="text-sm font-medium">Your last document wasn&apos;t accepted.</p>
          <p className="mt-1 text-sm text-ink-soft">{latest.review_notes}</p>
        </div>
      )}
      <VerifyForm />
    </>
  );
}
