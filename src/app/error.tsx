"use client";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/Button";

type Props = { error: Error & { digest?: string }; reset: () => void };

/** §14: branded 500. Shows no error details; Sentry gets them (scrubbed). */
export default function ErrorPage({ error, reset }: Props) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
      <p className="font-display text-[32px] font-extrabold tracking-tight">
        SlydThru<span className="text-accent">.</span>
      </p>
      <div className="mt-10 space-y-2">
        <p className="font-mono text-sm text-ink-soft">500</p>
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">Something broke on our side</h1>
        <p className="text-ink-soft">Try again. If it keeps happening, come back in a few minutes.</p>
      </div>
      <Button type="button" className="mt-8 w-fit" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
