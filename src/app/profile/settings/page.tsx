import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/layout/BackLink";
import { UsernameForm } from "@/components/profile/UsernameForm";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { PasskeySection } from "@/components/settings/PasskeySection";
import { SessionsSection } from "@/components/settings/SessionsSection";
import { SettingsBlock } from "@/components/settings/SettingsRow";
import { TwoFactorSection } from "@/components/settings/TwoFactorSection";
import { requireActiveAccount } from "@/lib/auth/account";
import { nextUsernameChange } from "@/lib/profile/username";
import { loadSettings } from "@/lib/settings/load";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings · SlydThru" };
export const dynamic = "force-dynamic";

/** §9 /profile/settings */
export default async function SettingsPage() {
  const { user, profile } = await requireActiveAccount();
  const nextChange = nextUsernameChange(profile.username_changed_at)?.toISOString() ?? null;
  const data = await loadSettings(await createUserClient(), user.id);

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pb-16 pt-6">
      <BackLink href="/profile" label="Profile" />
      <h1 className="font-display text-[32px] font-extrabold tracking-tight">Settings</h1>

      <SettingsBlock title="Username" id="username">
        <UsernameForm initial={profile.username} nextChange={nextChange} mode="settings" />
      </SettingsBlock>

      <PasskeySection passkeys={data.passkeys} />
      <TwoFactorSection enabled={data.twoFactorOn} isAdmin={data.isAdmin} />
      <SessionsSection sessions={data.sessions} />

      <SettingsBlock title="Privacy" id="privacy">
        <p className="text-sm text-ink-soft">
          Anyone signed in can send you a message request. New accounts wait 24 hours before they can send one, and you
          choose whether to accept. This can&apos;t be changed yet.
        </p>
      </SettingsBlock>

      <SettingsBlock title="Download my data" id="download">
        <p className="text-sm text-ink-soft">
          A zip of JSON files: your profile, posts, comments, saves, requests, the messages you sent, handovers and reports.
        </p>
        <a href="/api/account/export" download
          className="inline-flex h-8 items-center rounded-pill border border-ink/20 px-3 text-sm font-medium hover:bg-ink/[0.04]">
          Download
        </a>
      </SettingsBlock>

      <DeleteAccountSection />

      <nav className="flex gap-4 pt-2 text-sm">
        <Link href="/terms" className="text-indigo underline">Terms of Service</Link>
        <Link href="/privacy" className="text-indigo underline">Privacy Policy</Link>
      </nav>
    </main>
  );
}
