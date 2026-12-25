import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { requireAccountPath } from "@/lib/auth/account";
import { AppealForm } from "./AppealForm";

export const metadata: Metadata = { title: "Account on hold · SlydThru" };

const COPY: Record<string, { title: string; body: string }> = {
  suspended: {
    title: "Your account is on hold",
    body: "An admin is reviewing it. Until then you can't post, message or buy. If you think this is a mistake, tell us why.",
  },
  banned: {
    title: "Your account has been banned",
    body: "You can no longer use SlydThru with this account.",
  },
  deleted: {
    title: "This account was deleted",
    body: "It's being permanently removed.",
  },
};

/** §4: where suspended (and banned or deleted) accounts land. */
export default async function SuspendedPage() {
  const { profile } = await requireAccountPath("/suspended");
  const status = profile?.status ?? "suspended";
  const copy = COPY[status] ?? COPY.suspended;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="mt-10 space-y-2">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">{copy.title}</h1>
        <p className="text-ink-soft">{copy.body}</p>
      </div>
      {status === "suspended" && <AppealForm />}
      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}
