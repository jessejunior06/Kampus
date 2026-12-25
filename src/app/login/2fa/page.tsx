import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { TotpForm } from "@/components/auth/TotpForm";
import { needsSecondFactor } from "@/lib/auth/flow";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Enter your code · SlydThru" };
export const dynamic = "force-dynamic";

/** Second step of sign-in for accounts with an authenticator app (§9, §10). */
export default async function SecondFactorPage() {
  const supabase = await createUserClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!needsSecondFactor(aal)) redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col gap-8 px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Enter your code</h1>
        <p className="text-ink-soft">Open your authenticator app and type the 6-digit code for SlydThru.</p>
      </div>
      <TotpForm enrolled endpoint="/api/auth/mfa" />
      <div className="border-t border-dashed border-ink/15 pt-5">
        <LogoutButton />
      </div>
    </main>
  );
}
