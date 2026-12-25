"use client";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import "./globals.css";

type Props = { error: Error & { digest?: string }; reset: () => void };

/** Last-resort 500 when the root layout itself fails. Replaces the layout, so it brings its own html. */
export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en">
      <body className="bg-paper text-ink">
        <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 pb-10 pt-14">
          <p className="text-[32px] font-extrabold tracking-tight">
            SlydThru<span className="text-accent">.</span>
          </p>
          <div className="mt-10 space-y-2">
            <p className="font-mono text-sm text-ink-soft">500</p>
            <h1 className="text-[28px] font-extrabold tracking-tight">Something broke on our side</h1>
            <p className="text-ink-soft">Try again. If it keeps happening, come back in a few minutes.</p>
          </div>
          <button type="button" onClick={reset}
            className="mt-8 inline-flex h-10 w-fit items-center rounded-pill bg-ink px-5 text-paper hover:bg-ink/90">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
