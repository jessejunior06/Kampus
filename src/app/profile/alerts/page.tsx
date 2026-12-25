import type { Metadata } from "next";
import { AlertList } from "@/components/alerts/AlertList";
import { BackLink } from "@/components/layout/BackLink";
import { requireActiveAccount } from "@/lib/auth/account";
import { loadAlerts } from "@/lib/alerts/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Alerts · SlydThru" };
export const dynamic = "force-dynamic";

/** Saved-search alerts (migration 30). Price drops need no setup: they come from saved posts. */
export default async function AlertsPage() {
  await requireActiveAccount();
  // SECURITY: user client only — alerts_read_own RLS
  const alerts = await loadAlerts(await createUserClient());
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 pb-10 pt-4">
      <BackLink href="/profile" label="Back to your profile" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Alerts</h1>
      <p className="text-ink-soft">
        We tell you when someone posts something matching a saved search. Posts you&apos;ve saved tell you when their price drops.
      </p>
      <AlertList alerts={alerts} now={new Date().toISOString()} />
    </main>
  );
}
