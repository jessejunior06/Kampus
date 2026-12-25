import type { Metadata } from "next";
import { requireAccountPath } from "@/lib/auth/account";
import { MIN_AGE } from "@/lib/signup/age";
import { createUserClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "Set up your profile · SlydThru" };

/** Latest birth date that is 18+ today, as YYYY-MM-DD (for the date picker). */
function latestAdultDob(today: Date): string {
  const y = today.getUTCFullYear() - MIN_AGE;
  return `${y}${today.toISOString().slice(4, 10)}`;
}

export default async function OnboardingPage() {
  await requireAccountPath("/onboarding");
  const supabase = await createUserClient();
  const { data: campuses } = await supabase
    .from("campuses")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="mt-10 space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Set up your profile</h1>
        <p className="text-ink-soft">This is how other students will see you.</p>
      </div>
      <OnboardingForm campuses={campuses ?? []} maxDob={latestAdultDob(new Date())} />
    </main>
  );
}
