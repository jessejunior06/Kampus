import type { Metadata } from "next";
import { safeNext } from "@/lib/auth/flow";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in · SlydThru" };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <p className="mt-1 text-ink-soft">Slide thru campus.</p>
      <LoginForm siteKey={siteKey} next={safeNext(next)} />
    </main>
  );
}
