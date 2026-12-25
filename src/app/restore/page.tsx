import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { RestoreButton } from "@/components/settings/RestoreButton";
import { restoreDeadline } from "@/lib/account/deletion";
import { requireAccountPath } from "@/lib/auth/account";

export const metadata: Metadata = { title: "Restore your account · SlydThru" };
export const dynamic = "force-dynamic";

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Shown to an account in its 30-day deletion grace (§9 "Delete my account"). */
export default async function RestorePage() {
  const { profile } = await requireAccountPath("/restore");
  const requested = profile?.deletion_requested_at;
  const deadline = requested ? DATE.format(restoreDeadline(requested)) : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col gap-6 px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Your account is being deleted</h1>
        <p className="text-ink-soft">
          {deadline
            ? `Nobody can see your profile or posts. Everything is deleted for good on ${deadline}. Restore it before then to carry on where you left off.`
            : "Nobody can see your profile or posts."}
        </p>
      </div>
      <RestoreButton />
      <div className="border-t border-dashed border-ink/15 pt-5">
        <LogoutButton />
      </div>
    </main>
  );
}
