import type { Metadata } from "next";
import { UsernameForm } from "@/components/profile/UsernameForm";
import { requireAccountPath } from "@/lib/auth/account";

export const metadata: Metadata = { title: "Pick a username · SlydThru" };
export const dynamic = "force-dynamic";

/** Asked once of accounts made before usernames (CLAUDE.md §5 "Additions — usernames"). */
export default async function UsernamePage() {
  await requireAccountPath("/username");

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="mt-10 space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Pick a username</h1>
        <p className="text-ink-soft">
          Students can now find each other by username. Pick one so friends and buyers can search for you.
        </p>
      </div>
      <div className="mt-8">
        <UsernameForm initial={null} nextChange={null} mode="pick" />
      </div>
    </main>
  );
}
